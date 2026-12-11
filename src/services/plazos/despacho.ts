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
//   Un aviso que nunca tuvo un envío aceptado no se cierra por antigüedad: mientras su plazo siga
//   vigente se reintenta en las pasadas siguientes (hasta MAX_INTENTOS_POR_DIA por día local), con la
//   misma clave y el envío congelado. Solo se cierra como `fallo` ante un rechazo definitivo o cuando el
//   plazo ya venció. Entre perder un aviso de plazo legal y un duplicado excepcional fuera de la
//   ventana de deduplicación del proveedor, se prefiere el duplicado (decisión del director).
// - Si un intento quedó `hecho`, o el proveedor responde que la clave ya se usó con otro contenido
//   (409 invalid_idempotent_request), hubo una entrega aceptada: no se reenvía.
// - Intentos de revisiones anteriores sin `envio`: se respeta su clave persistida y se congela el envío
//   en ese momento, con el contenido del día del primer intento.
// - Presupuesto (R3): la tarea tiene su propio cupo por hora (no lo comparte con ninguna ruta pública) y
//   su tope por pasada. Sin cupo, el aviso sigue en la agenda y no consume un intento.
// En modo demostración todo va al buzón de prueba; la persona va en copia solo si su correo está
// en la lista permitida.
import type { AgregadoPlazos, EfectoAviso, EnvioAviso, RepositorioCasos, ServicioCorreo } from '@/contracts';
import { ErrorResend } from '@/services/correo';
import { desdeAvisos } from './agregado';
import { hoyEn } from '@/lib/fechas';
import { avisosPendientes, contenidoAlDia, proximoAviso } from './avisos';
import type { Presupuesto } from './presupuesto';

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
  /** Tope de llamadas al proveedor por pasada (los intentos inciertos también cuentan). */
  maxEnvios?: number;
  /** Cupo propio por hora de la tarea (R3). Sin él, solo rige el tope por pasada. */
  presupuesto?: Presupuesto;
};

export type ResultadoDespacho = { revisados: number; enviados: number; fallidos: number; pospuestos: number };

/** Intentos por aviso y por día local; al día siguiente se reintenta si el plazo sigue vigente. */
export const MAX_INTENTOS_POR_DIA = 3;
export const MAX_ENVIOS_POR_PASADA = 50;
/** Un intento `pendiente` más viejo que esto se da por abandonado. */
export const ABANDONO_MS = 10 * 60_000;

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

/** El proveedor ya aceptó un envío con esta clave (y otro contenido): hubo entrega. */
function claveYaUsada(e: unknown): boolean {
  return e instanceof ErrorResend && e.estado === 409 && e.tipo === 'invalid_idempotent_request';
}

/** Solo campos acotados: nunca el mensaje del transporte, que puede traer direcciones. */
function codigoSeguro(e: unknown): string {
  if (e instanceof ErrorResend) return `${e.tipo.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40)}${e.estado ? ` ${e.estado}` : ''}`;
  return e instanceof Error ? e.name.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) : typeof e;
}

/** Intentos ya registrados de un aviso, en orden. */
function intentosDe(a: AgregadoPlazos, clave: string): { n: number; k: string; e: EfectoAviso }[] {
  const patron = new RegExp(`^${clave.replace(/[^A-Za-z0-9]/g, c => `\\${c}`)}:i(\\d+)$`);
  return Object.entries(a.avisos)
    .flatMap(([k, e]) => { const m = patron.exec(k); return m ? [{ n: Number(m[1]), k, e }] : []; })
    .sort((x, y) => x.n - y.n);
}

class SinPresupuesto extends Error {}

export async function despacharAvisos(d: DepsDespacho): Promise<ResultadoDespacho> {
  const ids = await d.casos.plazosConAvisoHasta(d.ahora, d.limite ?? 50);
  const resultado: ResultadoDespacho = { revisados: ids.length, enviados: 0, fallidos: 0, pospuestos: 0 };
  const en = d.ahora.toISOString();
  const maxEnvios = d.maxEnvios ?? MAX_ENVIOS_POR_PASADA;
  let llamadas = 0;
  // Reserva del presupuesto: por pasada y global. Se pide antes de tocar el aviso.
  const hayPresupuesto = async (): Promise<boolean> =>
    llamadas < maxEnvios && (!d.presupuesto || await d.presupuesto(d.ahora));

  try {
    for (const id of ids) {
      const leido = await d.casos.leerPlazos(id);
      if (!leido?.correo) continue;
      let agregado: AgregadoPlazos = leido;
      const opciones = { urlBase: d.urlBase, segundosDemo: d.segundosDemo, desde: desdeAvisos(agregado), ahora: d.ahora };
      // Guarda solo efectos: el repositorio conserva el correo y el contador más recientes (CAS).
      const guardar = async (a: AgregadoPlazos, efectos: Record<string, EfectoAviso>): Promise<AgregadoPlazos> => {
        const siguiente = { ...a, avisos: { ...a.avisos, ...efectos } };
        return d.casos.guardarPlazos(siguiente, proximoAviso(siguiente, opciones));
      };
      for (const aviso of avisosPendientes(agregado, opciones)) {
        for (;;) {
          const previos = intentosDe(agregado, aviso.clave);
          const ultimo = previos.at(-1)?.e;
          const primero = previos[0];
          // Identidad: la clave persistida del primer intento (revisiones anteriores incluidas).
          const clave = primero?.e.clave ?? aviso.claveIdempotencia;
          const cerrar = async (estado: 'hecho' | 'fallo' | 'cancelado', idProveedor: string | null = null) => {
            agregado = await guardar(agregado, { [aviso.clave]: { estado, clave, idProveedor, en } });
          };
          const aceptado = previos.find(x => x.e.estado === 'hecho');
          if (aceptado) { await cerrar('hecho', aceptado.e.idProveedor); break; }
          if (ultimo?.estado === 'pendiente' && d.ahora.getTime() - Date.parse(ultimo.en ?? en) < ABANDONO_MS) break;
          // Vigencia hoy: si el plazo ya venció, no se reenvía (fallo si hubo intentos, cancelado si no).
          const hoy = contenidoAlDia(agregado, aviso, d.ahora, opciones);
          if (!hoy) {
            if (previos.length > 0) {
              console.error('[plazos] aviso sin entrega confirmada y con el plazo vencido', aviso.clave);
              await cerrar('fallo');
              resultado.fallidos += 1;
            } else await cerrar('cancelado');
            break;
          }
          const dia = hoyEn(agregado.pais, d.ahora);
          if (previos.filter(x => x.e.en && hoyEn(agregado.pais, new Date(x.e.en)) === dia).length >= MAX_INTENTOS_POR_DIA) break;
          // Contenido y destinatarios: los congelados en el primer intento. Si el primer intento es de una
          // revisión sin copia, se congela ahora con el contenido del día de ese intento.
          let envio: EnvioAviso | undefined = primero?.e.envio;
          if (!envio) {
            const momento = primero?.e.en && hoyEn(agregado.pais, new Date(primero.e.en)) === dia ? new Date(primero.e.en) : d.ahora;
            const contenido = contenidoAlDia(agregado, aviso, momento, opciones) ?? hoy;
            envio = { para: d.buzonDemo, cc: copiaPermitida(agregado.correo, d), asunto: contenido.asunto, texto: contenido.texto, html: contenido.html ?? null };
            if (primero) agregado = await guardar(agregado, { [primero.k]: { ...primero.e, envio } });
          }
          if (!(await hayPresupuesto())) throw new SinPresupuesto();
          const intento = `${aviso.clave}:i${previos.length + 1}`;
          // 1) Lo durable primero: si la función muere desde aquí, el pendiente permite recuperarlo.
          agregado = await guardar(agregado, { [intento]: { estado: 'pendiente', clave, idProveedor: null, en, envio } });
          // 2) La exclusión: otra pasada simultánea con el mismo intento no envía.
          if (!(await d.casos.reservarAvisoPlazo(id, intento))) break;
          try {
            llamadas += 1;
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
            if (claveYaUsada(e)) {
              agregado = await guardar(agregado, { [intento]: { ...fallo, envio }, [aviso.clave]: { estado: 'hecho', clave, idProveedor: null, en } });
              resultado.enviados += 1;
              break;
            }
            if (rechazoDefinitivo(e)) {
              agregado = await guardar(agregado, { [intento]: { ...fallo, envio }, [aviso.clave]: fallo });
              resultado.fallidos += 1;
              break;
            }
            // Incierto: se reintenta con la misma clave y el mismo envío (en esta pasada, hasta el tope del día).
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
