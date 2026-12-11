// «Avísame»: guarda a dónde avisar y reprograma los avisos (docs/spec/v2/06 §5, R3, R8).
// - El mismo correo otra vez no cuenta como cambio (idempotente).
// - Hasta 3 cambios de destinatario por caso; el nuevo reemplaza al anterior.
// - Un aviso que ya salió no vuelve a salir aunque cambie el destinatario (sus marcas se conservan).
// - Concurrencia: `guardarPlazos` es CAS sobre el agregado vigente. Recalcula el contador desde el
//   valor guardado, rechaza con LIMITE_CAMBIOS_CORREO el cambio que pasaría de 3 y conserva el correo
//   más reciente frente a escritores con un agregado viejo (el despacho, un recálculo).
import { ErrorReclamo, type AgregadoPlazos, type Caso, type RepositorioCasos } from '@/contracts';
import { MARCA_CORREO, MAX_CAMBIOS_CORREO, agregadoDesdeCaso, desdeAvisos, marcaCorreo, tienePlazosConFecha } from './agregado';
import { proximoAviso } from './avisos';

export type DepsCorreoAvisos = {
  casos: Pick<RepositorioCasos, 'leerPlazos' | 'guardarPlazos' | 'leerSinEfectos'>;
  ahora: Date;
  segundosDemo?: number;
};

function normalizar(correo: string): string {
  return correo.trim().toLowerCase();
}

/** El agregado del caso: el guardado o, si el caso vive y aún no se guardó, uno nuevo. */
async function agregadoDe(id: string, d: DepsCorreoAvisos): Promise<AgregadoPlazos> {
  const guardado = await d.casos.leerPlazos(id);
  if (guardado) return guardado;
  const caso: Caso | null = await d.casos.leerSinEfectos(id);
  if (!caso || caso.tipo !== 'plazos' || !tienePlazosConFecha(caso.plazos)) throw new ErrorReclamo('CASO_NO_EXISTE');
  return agregadoDesdeCaso(caso, caso.plazos, d.ahora, null);
}

export async function registrarCorreoAvisos(id: string, correo: string, d: DepsCorreoAvisos): Promise<AgregadoPlazos> {
  const nuevo = normalizar(correo);
  const actual = await agregadoDe(id, d);
  if (actual.correo && normalizar(actual.correo) === nuevo) return actual;

  const cambios = actual.correo ? actual.cambiosCorreo + 1 : actual.cambiosCorreo;
  if (cambios > MAX_CAMBIOS_CORREO) throw new ErrorReclamo('LIMITE_CAMBIOS_CORREO');
  const agregado: AgregadoPlazos = {
    ...actual,
    correo: nuevo,
    cambiosCorreo: cambios,
    avisos: { ...actual.avisos, [MARCA_CORREO]: marcaCorreo(id, cambios, d.ahora) },
    actualizadoEn: d.ahora.toISOString(),
  };
  const proximo = proximoAviso(agregado, { urlBase: '', segundosDemo: d.segundosDemo, desde: desdeAvisos(agregado) });
  return d.casos.guardarPlazos(agregado, proximo);
}
