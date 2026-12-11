// La tarea diaria de avisos de plazo (docs/spec/v2/06 §6, R2 y R3). La invoca `GET /api/cron/avisos`.
//
// Entrega al menos una vez sin perder avisos:
// - Cada intento toma su propia reserva (`{plazo}:{tipo}:i{n}`, SET NX) y deja un efecto `pendiente`
//   durable ANTES de llamar al proveedor. Un intento abandonado (la función murió entre reservar y
//   enviar) se reconoce por ese efecto viejo y se reintenta en la pasada siguiente.
// - Un rechazo definitivo del proveedor (4xx salvo 408, 409 y 429) cierra el aviso como `fallo`.
//   Un resultado incierto (red, 5xx, límite) deja el intento en `fallo` y el aviso sigue en la agenda.
// - Hasta MAX_INTENTOS. Los intentos del mismo día local reusan la clave de idempotencia y el contenido
//   (ventana de deduplicación del proveedor); un día después el contenido se recalcula con ese día.
// En modo demostración todo va al buzón de prueba; la persona va en copia solo si su correo está
// en la lista permitida.
import type { AgregadoPlazos, Efecto, RepositorioCasos, ServicioCorreo } from '@/contracts';
import { hoyEn } from '@/lib/fechas';
import { ErrorResend } from '@/services/correo';
import { desdeAvisos } from './agregado';
import { avisosPendientes, contenidoAlDia, proximoAviso } from './avisos';

export type DepsDespacho = {
  casos: Pick<RepositorioCasos, 'leerPlazos' | 'guardarPlazos' | 'plazosConAvisoHasta' | 'reservarAvisoPlazo'>;
  correo: ServicioCorreo;
  ahora: Date;
  urlBase: string;
  buzonDemo: string;
  permitidos: readonly string[];
  segundosDemo?: number;
  /** Agregados por tanda. El repositorio acepta de 1 a 100. */
  limite?: number;
};

export type ResultadoDespacho = { revisados: number; enviados: number; fallidos: number };

export const MAX_INTENTOS = 3;
/** Un intento `pendiente` más viejo que esto se da por abandonado. */
export const ABANDONO_MS = 10 * 60_000;

function copiaPermitida(correo: string, d: DepsDespacho): string | undefined {
  const normal = correo.trim().toLowerCase();
  const lista = new Set(d.permitidos.map(c => c.trim().toLowerCase()));
  return lista.has(normal) && normal !== d.buzonDemo.trim().toLowerCase() ? normal : undefined;
}

/** El proveedor dijo que no de forma definitiva: repetir no cambia nada. */
export function rechazoDefinitivo(e: unknown): boolean {
  return e instanceof ErrorResend && e.estado !== null && e.estado >= 400 && e.estado < 500
    && e.estado !== 408 && e.estado !== 409 && e.estado !== 429;
}

/** Solo campos acotados: nunca el mensaje del transporte, que puede traer direcciones. */
function codigoSeguro(e: unknown): string {
  if (e instanceof ErrorResend) return `${e.tipo.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40)}${e.estado ? ` ${e.estado}` : ''}`;
  return e instanceof Error ? e.name.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) : typeof e;
}

/** Intentos ya registrados de un aviso, en orden. */
function intentosDe(a: AgregadoPlazos, clave: string): Efecto[] {
  const patron = new RegExp(`^${clave.replace(/[^A-Za-z0-9]/g, c => `\\${c}`)}:i(\\d+)$`);
  return Object.entries(a.avisos)
    .flatMap(([k, e]) => { const m = patron.exec(k); return m ? [{ n: Number(m[1]), e }] : []; })
    .sort((x, y) => x.n - y.n)
    .map(x => x.e);
}

export async function despacharAvisos(d: DepsDespacho): Promise<ResultadoDespacho> {
  const ids = await d.casos.plazosConAvisoHasta(d.ahora, d.limite ?? 50);
  const resultado: ResultadoDespacho = { revisados: ids.length, enviados: 0, fallidos: 0 };
  const en = d.ahora.toISOString();
  for (const id of ids) {
    let agregado = await d.casos.leerPlazos(id);
    if (!agregado?.correo) continue;
    const opciones = { urlBase: d.urlBase, segundosDemo: d.segundosDemo, desde: desdeAvisos(agregado), ahora: d.ahora };
    // Guarda solo efectos: el repositorio conserva el correo y el contador más recientes (CAS).
    const guardar = async (a: AgregadoPlazos, efectos: Record<string, Efecto>): Promise<AgregadoPlazos> => {
      const siguiente = { ...a, avisos: { ...a.avisos, ...efectos } };
      return d.casos.guardarPlazos(siguiente, proximoAviso(siguiente, opciones));
    };
    for (const aviso of avisosPendientes(agregado, opciones)) {
      const previos = intentosDe(agregado, aviso.clave);
      const ultimo = previos.at(-1);
      if (ultimo?.estado === 'pendiente' && d.ahora.getTime() - Date.parse(ultimo.en ?? en) < ABANDONO_MS) continue;
      if (previos.length >= MAX_INTENTOS) {
        agregado = await guardar(agregado, { [aviso.clave]: { estado: 'fallo', clave: ultimo?.clave ?? aviso.claveIdempotencia, idProveedor: null, en } });
        resultado.fallidos += 1;
        continue;
      }
      // Mismo día local que el primer intento: mismo contenido y misma clave. Si no, se recalcula con hoy.
      const primero = previos[0]?.en ? new Date(previos[0].en) : null;
      const momento = primero && hoyEn(agregado.pais, primero) === hoyEn(agregado.pais, d.ahora) ? primero : d.ahora;
      const contenido = contenidoAlDia(agregado, aviso, momento, opciones);
      if (!contenido) {
        agregado = await guardar(agregado, { [aviso.clave]: { estado: 'cancelado', clave: aviso.claveIdempotencia, idProveedor: null, en } });
        continue;
      }
      const claveIdempotencia = `${aviso.claveIdempotencia}:${hoyEn(agregado.pais, momento)}`;
      const intento = `${aviso.clave}:i${previos.length + 1}`;
      if (!(await d.casos.reservarAvisoPlazo(id, intento))) continue;
      agregado = await guardar(agregado, { [intento]: { estado: 'pendiente', clave: claveIdempotencia, idProveedor: null, en } });
      try {
        const { id: idProveedor } = await d.correo.enviar({
          para: d.buzonDemo,
          cc: agregado.correo ? copiaPermitida(agregado.correo, d) : undefined,
          asunto: contenido.asunto,
          texto: contenido.texto,
          html: contenido.html,
          claveIdempotencia,
        });
        const hecho: Efecto = { estado: 'hecho', clave: claveIdempotencia, idProveedor, en };
        agregado = await guardar(agregado, { [intento]: hecho, [aviso.clave]: hecho });
        resultado.enviados += 1;
      } catch (e) {
        console.error('[plazos] aviso no enviado', aviso.clave, codigoSeguro(e));
        const fallo: Efecto = { estado: 'fallo', clave: claveIdempotencia, idProveedor: null, en };
        agregado = await guardar(agregado, rechazoDefinitivo(e) ? { [intento]: fallo, [aviso.clave]: fallo } : { [intento]: fallo });
        resultado.fallidos += 1;
      }
    }
  }
  return resultado;
}
