// R1 al pie de la letra (docs/spec/v2/10-cambios-de-revision.md). El token ya viene verificado.
//
//   1. Opción efectiva: la del cuerpo o la del token, siempre dentro del par de su tipo.
//   2. Reconciliar con el dominio (lectura pura):
//        misma decisión y efecto terminado   → `hecho`, 200
//        misma decisión con efecto a medias  → continuar con la función idempotente del dominio, `hecho`, 200
//        decisión contraria                  → 409 YA_DECIDIDO, sin cambiar nada
//   3. Sin decisión: `SET accion:{jti} NX` con `pendiente`.
//        `pendiente` con la misma opción, < 30 s     → 202 EN_CURSO
//        `pendiente` con la misma opción, ≥ 30 s     → reserva abandonada: se toma y se vuelve a llamar al dominio
//        con otra opción (viva o abandonada)         → 409 YA_DECIDIDO, el registro se conserva
//   4. Llamar al dominio. Solo si confirma: `hecho` y 200. Si falla, el registro queda `pendiente` y caduca solo.
import { ErrorReclamo, type CargaAccion, type OpcionAccion } from '@/contracts';
import { destinoDe, enPar, type PuertoDominio, type VistaDominio } from './dominio';
import { RESERVA_ABANDONADA_MS, type RegistroAcciones, type RegistroPendiente } from './registro';

export type DepsConfirmar = {
  registro: RegistroAcciones;
  dominio: PuertoDominio;
  ahora(): Date;
};

export type ResultadoConfirmar =
  | { resultado: 'hecho'; opcion: OpcionAccion; destino: string }
  | { resultado: 'en_curso'; destino: string }
  | { resultado: 'ya_decidido'; decision: OpcionAccion; destino: string };

/** Errores del dominio que significan «el estado cambió mientras tanto»: se reconcilia otra vez. */
const CAMBIO_DE_ESTADO = new Set(['DECISION_YA_TOMADA', 'ESTADO_INVALIDO', 'ENVIO_EN_CURSO']);

/** Opción efectiva de R1, paso 2. Lanza DATOS_INVALIDOS si sale del par del token. */
export function opcionEfectiva(carga: CargaAccion, pedida: OpcionAccion | undefined): OpcionAccion {
  const opcion = pedida ?? carga.a;
  if (!enPar(carga.t, opcion)) throw new ErrorReclamo('DATOS_INVALIDOS');
  return opcion;
}

function noExiste(carga: CargaAccion): ErrorReclamo {
  return new ErrorReclamo(carga.t === 'caso' ? 'CASO_NO_EXISTE' : 'SUSCRIPCION_NO_EXISTE');
}

export async function confirmarAccion(
  carga: CargaAccion, pedida: OpcionAccion | undefined, deps: DepsConfirmar,
): Promise<ResultadoConfirmar> {
  const opcion = opcionEfectiva(carga, pedida);
  const destino = destinoDe(carga.t, carga.id);
  const venceEn = carga.exp * 1000;
  const hecho = async (): Promise<ResultadoConfirmar> => {
    await deps.registro.marcarHecho(carga.jti, { estado: 'hecho', opcion, destino }, venceEn);
    return { resultado: 'hecho', opcion, destino };
  };

  /** Paso 2. Devuelve un resultado final, o null si el dominio no tiene decisión. */
  const reconciliar = async (vista: VistaDominio | null, alCambiar: boolean): Promise<ResultadoConfirmar | null> => {
    if (!vista) throw noExiste(carga);
    if (!vista.decision) return null;
    if (vista.decision.opcion !== opcion) return { resultado: 'ya_decidido', decision: vista.decision.opcion, destino };
    if (vista.decision.completa) return hecho();
    // Misma decisión con el efecto a medias. Si otro proceso la está terminando, se espera su resultado.
    if (alCambiar) return { resultado: 'en_curso', destino };
    try {
      await deps.dominio.ejecutar(carga.t, carga.id, opcion);
    } catch (e) {
      // Otro proceso tiene el candado del dominio (o lo terminó): se reconcilia otra vez, sin marcar `hecho`
      // ni repetir el efecto. Ocupado → 202 EN_CURSO y el cliente reintenta.
      if (e instanceof ErrorReclamo && CAMBIO_DE_ESTADO.has(e.codigo)) {
        return await reconciliar(await deps.dominio.leer(carga.t, carga.id), true) ?? { resultado: 'en_curso', destino };
      }
      throw e;
    }
    return hecho();
  };

  const previo = await reconciliar(await deps.dominio.leer(carga.t, carga.id), false);
  if (previo) return previo;

  // Paso 3: la reserva.
  const reserva: RegistroPendiente = { estado: 'pendiente', opcion, desde: deps.ahora().getTime() };
  if (!await deps.registro.reservar(carga.jti, reserva, venceEn)) {
    const actual = await deps.registro.leer(carga.jti);
    if (actual === null) {
      // Venció entre el SET y la lectura: un segundo intento, y si tampoco, que el cliente reintente.
      if (!await deps.registro.reservar(carga.jti, reserva, venceEn)) return { resultado: 'en_curso', destino };
    } else if (actual.opcion !== opcion) {
      // R1: un registro con otra opción es 409, viva o abandonada la reserva. El registro se conserva.
      return { resultado: 'ya_decidido', decision: actual.opcion, destino };
    } else if (actual.estado === 'pendiente') {
      if (reserva.desde - actual.desde < RESERVA_ABANDONADA_MS) return { resultado: 'en_curso', destino };
      // Reserva abandonada con la misma opción (el proceso murió): se toma y se vuelve a llamar al dominio.
      if (!await deps.registro.tomarAbandonada(carga.jti, actual, reserva, venceEn)) return { resultado: 'en_curso', destino };
    }
    // `hecho` con la misma opción y el dominio sin decisión: el dominio manda; se llama otra vez (es idempotente).
  }

  // Paso 4: el dominio.
  try {
    await deps.dominio.ejecutar(carga.t, carga.id, opcion);
  } catch (e) {
    if (e instanceof ErrorReclamo && CAMBIO_DE_ESTADO.has(e.codigo)) {
      const despues = await reconciliar(await deps.dominio.leer(carga.t, carga.id), true);
      if (despues) return despues;
      if (e.codigo === 'ENVIO_EN_CURSO') return { resultado: 'en_curso', destino };
    }
    throw e;
  }
  return hecho();
}
