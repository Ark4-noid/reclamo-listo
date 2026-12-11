// Qué muestra la página `/a/[token]`. SIN EFECTOS (R2): la abren filtros antispam, vistas previas y antivirus.
// Solo lecturas: la firma del token, `leerSinEfectos` del dominio y el registro `accion:{jti}`. Cero escrituras,
// cero transiciones, el `jti` no se consume.
import type { OpcionAccion } from '@/contracts';
import { inspeccionarAccion } from '@/lib/accion';
import type { DepsConfirmar } from './confirmar';
import { destinoDe, type TipoAccion, type VistaDominio } from './dominio';
import { RESERVA_ABANDONADA_MS } from './registro';

export type EstadoPagina =
  /** Firma inválida o formato roto. Sin detalles: no revela si el caso existe (EV-55). */
  | { estado: 'invalido' }
  /** Token vencido: el enlace del caso sigue sirviendo (EV-56). */
  | { estado: 'vencido'; t: TipoAccion; destino: string }
  /** El registro ya no existe (R8): «Este caso ya venció». */
  | { estado: 'inexistente'; t: TipoAccion }
  /** El dominio tiene la decisión con su efecto terminado: «Ya nos dijiste que…», sin Confirmar. */
  | { estado: 'decidido'; vista: VistaDominio; decision: OpcionAccion; destino: string }
  /** Otra pestaña está confirmando este mismo enlace ahora. */
  | { estado: 'en_curso'; vista: VistaDominio; opcion: OpcionAccion; destino: string }
  /** El caso existe pero todavía (o ya) no admite esta respuesta. */
  | { estado: 'no_disponible'; vista: VistaDominio; destino: string }
  /**
   * Se puede confirmar. `fija`: la decisión quedó a medias en el dominio y solo se puede terminar con esa
   * misma opción («Terminar»).
   */
  | { estado: 'listo'; vista: VistaDominio; marcada: OpcionAccion; fija: boolean; destino: string };

export async function estadoPagina(token: string, secreto: string, deps: DepsConfirmar): Promise<EstadoPagina> {
  const inspeccion = inspeccionarAccion(token, secreto, deps.ahora());
  if (inspeccion.estado === 'invalido') return { estado: 'invalido' };
  const { carga } = inspeccion;
  const destino = destinoDe(carga.t, carga.id);
  // Lectura pura también con el token vencido: si el registro ya no existe, la salida es «empezar uno nuevo»
  // (R8), no un enlace a un caso que ya no está.
  const vista = await deps.dominio.leer(carga.t, carga.id);
  if (!vista) return { estado: 'inexistente', t: carga.t };
  if (inspeccion.estado === 'vencido') return { estado: 'vencido', t: carga.t, destino };
  if (vista.decision?.completa) return { estado: 'decidido', vista, decision: vista.decision.opcion, destino };
  if (vista.decision) return { estado: 'listo', vista, marcada: vista.decision.opcion, fija: true, destino };
  if (!vista.decidible) return { estado: 'no_disponible', vista, destino };

  const registro = await deps.registro.leer(carga.jti);
  if (registro?.estado === 'pendiente' && deps.ahora().getTime() - registro.desde < RESERVA_ABANDONADA_MS) {
    return { estado: 'en_curso', vista, opcion: registro.opcion, destino };
  }
  return { estado: 'listo', vista, marcada: carga.a, fija: false, destino };
}
