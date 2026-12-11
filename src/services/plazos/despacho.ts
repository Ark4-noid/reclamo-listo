// La tarea diaria de avisos de plazo (docs/spec/v2/06 §6, R2 y R3). La invoca `GET /api/cron/avisos`.
//
// Entrega al menos una vez sin perder ni duplicar avisos:
// - Identidad estable: la clave de idempotencia es `aviso:{id}:{plazo}:{tipoAviso}`, igual en todos los
//   intentos y en cualquier día. El contenido y los destinatarios se congelan en el primer intento
//   (`envio` en el efecto) y cada reintento reenvía exactamente eso.
// - Primero lo durable, después la exclusión: el intento `{plazo}:{tipo}:i{n}` se guarda como `pendiente`
//   (con su copia del envío) y recién entonces se toma la reserva SET NX. Si la función muere en
//   cualquier punto, queda un `pendiente` que se da por abandonado a los 10 minutos y se reintenta.
// - Un rechazo definitivo del proveedor (4xx salvo 408, 409 y 429) cierra el aviso como `fallo`.
//   Un resultado incierto se reintenta en la misma pasada y en las siguientes, hasta MAX_INTENTOS y
//   solo dentro de la ventana de deduplicación del proveedor. Fuera de ella no se reenvía (podría
//   duplicarse): se cierra como `fallo` y queda en el registro para conciliarlo.
// - Presupuesto (R3): cada envío reserva uno del presupuesto global por hora antes de tocar el aviso, y
//   cada pasada tiene su tope. Sin presupuesto, el aviso sigue en la agenda y no consume un intento.
// En modo demostración todo va al buzón de prueba; la persona va en copia solo si su correo está
// en la lista permitida.
import type { AgregadoPlazos, EfectoAviso, EnvioAviso, RepositorioCasos, ServicioCorreo } from '@/contracts';
import { ErrorResend } from '@/services/correo';
import { desdeAvisos } from './agregado';
import { avisosPendientes, contenidoAlDia, proximoAviso } from './avisos';
import type { PresupuestoEnvios } from './presupuesto';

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
  /** Tope de envíos por pasada. */
  maxEnvios?: number;
  /** Presupuesto global por hora (R3). Sin él, solo rige el tope por pasada. */
  presupuesto?: PresupuestoEnvios;
};

export type ResultadoDespacho = { revisados: number; enviados: number; fallidos: number; pospuestos: number };

export const MAX_INTENTOS = 3;
export const MAX_ENVIOS_POR_PASADA = 50;
/** Un intento `pendiente` más viejo que esto se da por abandonado. */
export const ABANDONO_MS = 10 * 60_000;
/** Ventana de deduplicación del proveedor (24 h), con margen. */
export const VENTANA_DEDUPLICACION_MS = 23 * 60 * 60_000;

function copiaPermitida(correo: string | null, d: DepsDespacho): string | null {
  if (!correo) return null;
  const normal = correo.trim().toLowerCase();
  const lista = new Set(d.permitidos.map(c => c.trim().toLowerCase()));
  return lista.has(normal) && normal !== d.buzonDemo.trim().toLowerCase() ? normal : null;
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
function intentosDe(a: AgregadoPlazos, clave: string): EfectoAviso[] {
  const patron = new RegExp(`^${clave.replace(/[^A-Za-z0-9]/g, c => `\\${c}`)}:i(\\d+)$`);
  return Object.entries(a.avisos)
    .flatMap(([k, e]) => { const m = patron.exec(k); return m ? [{ n: Number(m[1]), e }] : []; })
    .sort((x, y) => x.n - y.n)
    .map(x => x.e);
}

class SinPresupuesto extends Error {}

export async function despacharAvisos(d: DepsDespacho): Promise<ResultadoDespacho> {
  const ids = await d.casos.plazosConAvisoHasta(d.ahora, d.limite ?? 50);
  const resultado: ResultadoDespacho = { revisados: ids.length, enviados: 0, fallidos: 0, pospuestos: 0 };
  const en = d.ahora.toISOString();
  const maxEnvios = d.maxEnvios ?? MAX_ENVIOS_POR_PASADA;
  // Reserva del presupuesto: por pasada y global. Se pide antes de tocar el aviso.
  const hayPresupuesto = async (): Promise<boolean> =>
    resultado.enviados + resultado.fallidos < maxEnvios && (!d.presupuesto || await d.presupuesto(d.ahora));

  try {
    for (const id of ids) {
      let agregado = await d.casos.leerPlazos(id);
      if (!agregado?.correo) continue;
      const opciones = { urlBase: d.urlBase, segundosDemo: d.segundosDemo, desde: desdeAvisos(agregado), ahora: d.ahora };
      // Guarda solo efectos: el repositorio conserva el correo y el contador más recientes (CAS).
      const guardar = async (a: AgregadoPlazos, efectos: Record<string, EfectoAviso>): Promise<AgregadoPlazos> => {
        const siguiente = { ...a, avisos: { ...a.avisos, ...efectos } };
        return d.casos.guardarPlazos(siguiente, proximoAviso(siguiente, opciones));
      };
      for (const aviso of avisosPendientes(agregado, opciones)) {
        const clave = aviso.claveIdempotencia;
        for (;;) {
          const previos = intentosDe(agregado, aviso.clave);
          const ultimo = previos.at(-1);
          if (ultimo?.estado === 'pendiente' && d.ahora.getTime() - Date.parse(ultimo.en ?? en) < ABANDONO_MS) break;
          const primero = previos[0];
          const fueraDeVentana = primero?.en ? d.ahora.getTime() - Date.parse(primero.en) > VENTANA_DEDUPLICACION_MS : false;
          if (previos.length >= MAX_INTENTOS || fueraDeVentana) {
            if (fueraDeVentana) console.error('[plazos] aviso incierto fuera de la ventana de deduplicación', aviso.clave);
            agregado = await guardar(agregado, { [aviso.clave]: { estado: 'fallo', clave, idProveedor: null, en } });
            resultado.fallidos += 1;
            break;
          }
          // Contenido y destinatarios: los del primer intento; si no hay, los de hoy.
          let envio: EnvioAviso | undefined = primero?.envio;
          if (!envio) {
            const contenido = contenidoAlDia(agregado, aviso, d.ahora, opciones);
            if (!contenido) {
              agregado = await guardar(agregado, { [aviso.clave]: { estado: 'cancelado', clave, idProveedor: null, en } });
              break;
            }
            envio = { para: d.buzonDemo, cc: copiaPermitida(agregado.correo, d), asunto: contenido.asunto, texto: contenido.texto, html: contenido.html ?? null };
          }
          if (!(await hayPresupuesto())) throw new SinPresupuesto();
          const intento = `${aviso.clave}:i${previos.length + 1}`;
          // 1) Lo durable primero: si la función muere desde aquí, el pendiente permite recuperarlo.
          agregado = await guardar(agregado, { [intento]: { estado: 'pendiente', clave, idProveedor: null, en, envio } });
          // 2) La exclusión: otra pasada simultánea con el mismo intento no envía.
          if (!(await d.casos.reservarAvisoPlazo(id, intento))) break;
          try {
            const { id: idProveedor } = await d.correo.enviar({
              para: envio.para, cc: envio.cc ?? undefined, asunto: envio.asunto, texto: envio.texto,
              html: envio.html ?? undefined, claveIdempotencia: clave,
            });
            const hecho: EfectoAviso = { estado: 'hecho', clave, idProveedor, en };
            agregado = await guardar(agregado, { [intento]: { ...hecho, envio }, [aviso.clave]: hecho });
            resultado.enviados += 1;
            break;
          } catch (e) {
            console.error('[plazos] aviso no enviado', aviso.clave, codigoSeguro(e));
            const fallo: EfectoAviso = { estado: 'fallo', clave, idProveedor: null, en };
            if (rechazoDefinitivo(e)) {
              agregado = await guardar(agregado, { [intento]: { ...fallo, envio }, [aviso.clave]: fallo });
              resultado.fallidos += 1;
              break;
            }
            // Incierto: se reintenta enseguida (dentro de la ventana), con la misma clave y el mismo envío.
            agregado = await guardar(agregado, { [intento]: { ...fallo, envio } });
          }
        }
      }
    }
  } catch (e) {
    if (!(e instanceof SinPresupuesto)) throw e;
    // Lo que no alcanzó a salir sigue en la agenda para la pasada siguiente.
    resultado.pospuestos += 1;
  }
  return resultado;
}
