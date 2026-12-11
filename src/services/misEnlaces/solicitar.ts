// «Envíame mis enlaces»: lo que pasa DESPUÉS de responder 202 (docs/spec/v2/04-mis-casos.md §2 y 10 R3-R4).
// La ruta responde siempre igual; aquí se decide en silencio si sale un correo.
//   limite:enlaces:ip:{ip}:{hora}           10 por IP por hora (toda petición cuenta)
//   limite:enlaces:huella:{huella}:{hora}   3 por correo por hora (MIS_ENLACES_LIMITE_HORA)
//   enlaces:reciente:{huella}               un correo de enlaces cada 10 minutos (SET NX EX)
//   limite:envios:global:{hora}             50 envíos por hora en total, presupuesto compartido
// Los contadores usan el guion atómico `contar` (INCR + EXPIRE en un paso). Ninguna clave lleva el correo.
import type { ServicioCorreo } from '@/contracts';
import type { AlmacenRedis } from '../redis/almacen';
import { correoEnlaces, type EnlaceCaso } from './correoEnlaces';
import { correoValido, huellaCorreo } from './huella';
import type { IndicePersonas, MiembroIndice, TipoIndice } from './indice';

export const LIMITE_ENLACES_POR_IP = 10;
export const LIMITE_ENLACES_POR_CORREO = 3;
export const PRESUPUESTO_GLOBAL_POR_HORA = 50;
export const DEDUPLICACION_S = 600;
export const MAXIMO_ENLACES = 20;
/** Página del índice. Se recorren todas las páginas (hasta un tope de seguridad) antes de elegir. */
const PAGINA_INDICE = 50;
/** Tope de miembros que se releen por solicitud: acota el trabajo de un índice anómalo. */
export const MAXIMO_MIEMBROS_LEIDOS = 500;
const HORA_S = 3600;

/** Lo que el correo necesita de un registro, y su correo para comprobar la huella. */
export type RegistroIndexado = EnlaceCaso & {
  /** Correo de la persona tal como está hoy en el registro. null: ya no tiene. */
  correo: string | null;
  creadoEn: string;
};
export type LectorRegistro = (id: string) => Promise<RegistroIndexado | null>;

export type DepsMisEnlaces = {
  pepper: string;
  almacen: Pick<AlmacenRedis, 'set' | 'del' | 'ejecutar'>;
  indice: IndicePersonas;
  /** Un lector por tipo. Un tipo sin lector se omite (su función está apagada o aún no existe). */
  lectores: Partial<Record<TipoIndice, LectorRegistro>>;
  correo: ServicioCorreo;
  /** DEMO_INBOX ∪ ALLOWED_RECIPIENTS. */
  permitido: (correo: string) => boolean;
  demostracion: boolean;
  ahora: () => Date;
  limitePorCorreo?: number;
};

export type ResultadoEnlaces =
  | 'enviado' | 'invalido' | 'limite_ip' | 'limite_correo' | 'no_permitido'
  | 'sin_casos' | 'duplicado' | 'presupuesto' | 'fallo';

/** La IP llega de la plataforma; igual se deja solo lo que puede tener una dirección. */
const limpiarIp = (ip: string) => ip.replace(/[^0-9a-zA-Z.:_-]/g, '').slice(0, 64) || 'desconocida';

/** Clave del presupuesto global de correos por hora. La comparten las rutas que envían a pedido. */
export function clavePresupuestoGlobal(ahora: Date): string {
  return `limite:envios:global:${ahora.toISOString().slice(0, 13)}`;
}

async function contar(almacen: DepsMisEnlaces['almacen'], clave: string): Promise<number> {
  return Number(await almacen.ejecutar('contar', [clave], [String(HORA_S)]));
}

/**
 * Recorre el índice por páginas, relee cada miembro, se queda con los que siguen siendo de esta persona y
 * recién entonces elige los 20 más recientes por fecha de CREACIÓN. El índice está ordenado por vencimiento,
 * que no equivale a creación (una suscripción vive 45 días; un reclamo, 14).
 */
async function casosDe(deps: DepsMisEnlaces, huella: string): Promise<RegistroIndexado[]> {
  const ahora = deps.ahora();
  const propios: RegistroIndexado[] = [];
  for (let inicio = 0; inicio < MAXIMO_MIEMBROS_LEIDOS; inicio += PAGINA_INDICE) {
    const pagina = await deps.indice.leer(huella, ahora, inicio, Math.min(PAGINA_INDICE, MAXIMO_MIEMBROS_LEIDOS - inicio));
    propios.push(...await releer(deps, huella, pagina));
    if (pagina.length < PAGINA_INDICE) break;
  }
  return propios
    .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
    .slice(0, MAXIMO_ENLACES);
}

async function releer(deps: DepsMisEnlaces, huella: string, miembros: MiembroIndice[]): Promise<RegistroIndexado[]> {
  const leidos = await Promise.all(miembros.map(async (m) => {
    const lector = deps.lectores[m.tipo];
    if (!lector) return null;
    try {
      const r = await lector(m.id);
      // El correo del registro debe producir la MISMA huella: si cambió, el enlace no es de esta persona.
      return r && r.correo && huellaCorreo(r.correo, deps.pepper) === huella ? r : null;
    } catch {
      return null;
    }
  }));
  return leidos.filter((r): r is RegistroIndexado => r !== null);
}

export async function procesarSolicitudEnlaces(
  deps: DepsMisEnlaces,
  pedido: { correo: string | null; ip: string },
): Promise<ResultadoEnlaces> {
  const ahora = deps.ahora();
  const hora = ahora.toISOString().slice(0, 13);

  // Toda petición cuenta contra su IP, también las mal escritas.
  if (await contar(deps.almacen, `limite:enlaces:ip:${limpiarIp(pedido.ip)}:${hora}`) > LIMITE_ENLACES_POR_IP) return 'limite_ip';

  const correo = correoValido(pedido.correo);
  if (!correo) return 'invalido';
  const huella = huellaCorreo(correo, deps.pepper);

  const tope = deps.limitePorCorreo ?? LIMITE_ENLACES_POR_CORREO;
  if (await contar(deps.almacen, `limite:enlaces:huella:${huella}:${hora}`) > tope) return 'limite_correo';

  // Modo demostración: el correo solo sale hacia direcciones permitidas. No se busca nada si no.
  if (!deps.permitido(correo)) return 'no_permitido';

  const casos = await casosDe(deps, huella);
  if (casos.length === 0) return 'sin_casos';

  // Un correo de enlaces por persona cada 10 minutos, aunque lleguen diez peticiones a la vez.
  const reciente = `enlaces:reciente:${huella}`;
  if (!(await deps.almacen.set(reciente, '1', { ex: DEDUPLICACION_S, nx: true }))) return 'duplicado';

  if (await contar(deps.almacen, clavePresupuestoGlobal(ahora)) > PRESUPUESTO_GLOBAL_POR_HORA) return 'presupuesto';

  const { asunto, texto, html } = correoEnlaces(casos, { demostracion: deps.demostracion });
  const ventana = Math.floor(ahora.getTime() / (DEDUPLICACION_S * 1000));
  try {
    await deps.correo.enviar({ para: correo, asunto, texto, html, claveIdempotencia: `mis-enlaces:${huella}:${ventana}` });
    return 'enviado';
  } catch (e) {
    // Sin direcciones en el registro. Se libera la deduplicación para que la persona pueda volver a pedirlo.
    console.error('[mis-enlaces] no se pudo enviar', e instanceof Error ? e.name : 'error');
    await deps.almacen.del(reciente).catch(() => undefined);
    return 'fallo';
  }
}
