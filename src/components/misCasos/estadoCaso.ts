// De un resumen público a lo que muestra cada fila de «Mis casos» (04 §1, «Qué muestra cada fila»).
import type { CasoGuardado, EstadoCaso, EstadoSuscripcion, ResumenCaso, ResumenSuscripcion } from '@/contracts';
import type { EstadoChip } from '@/components/ui/ChipEstado';

/** Lo que se sabe hoy de un caso guardado. */
export type EstadoFila =
  | { tipo: 'cargando' }
  | { tipo: 'vencido' }
  | { tipo: 'sin-datos' }
  | { tipo: 'listo'; chip: EstadoChip; chipTexto?: string; vigilando?: boolean; siguiente: string; titulo: string | null };

const CHIP_CASO: Record<EstadoCaso, { chip: EstadoChip; chipTexto?: string; vigilando?: boolean }> = {
  recibido: { chip: 'preparacion' },
  procesando: { chip: 'preparacion' },
  listo_para_aprobar: { chip: 'te-toca' },
  toca_seguimiento: { chip: 'te-toca' },
  escalado: { chip: 'te-toca' },
  enviado: { chip: 'enviado' },
  resuelto: { chip: 'resuelto' },
  error: { chip: 'problema' },
  plazos_guardados: { chip: 'preparacion', chipTexto: 'Vigilando', vigilando: true },
};

const CHIP_SUSCRIPCION: Record<EstadoSuscripcion, { chip: EstadoChip; chipTexto?: string; vigilando?: boolean }> = {
  recibido: { chip: 'preparacion' },
  procesando: { chip: 'preparacion' },
  preparada: { chip: 'te-toca' },
  toca_decidir: { chip: 'te-toca' },
  vigilando: { chip: 'preparacion', chipTexto: 'Vigilando', vigilando: true },
  solicitud_enviada: { chip: 'enviado' },
  mantenida: { chip: 'resuelto', chipTexto: 'Mantenida' },
  error: { chip: 'problema' },
};

/** Lo que dice la fila de un caso resuelto junto al chip «Resuelto»: no repite la palabra del chip. */
export const SIGUIENTE_RESUELTO = 'Caso cerrado. No queda nada por hacer.';

export function filaDeResumenCaso(r: Pick<ResumenCaso, 'estado' | 'estadoTexto' | 'tienda'>): EstadoFila {
  // El resumen público dice «Resuelto» y el chip también: la fila se leía «Resuelto · Resuelto».
  const siguiente = r.estado === 'resuelto' && r.estadoTexto.trim() === 'Resuelto' ? SIGUIENTE_RESUELTO : r.estadoTexto;
  return { tipo: 'listo', ...CHIP_CASO[r.estado], siguiente, titulo: r.tienda };
}

export function filaDeResumenSuscripcion(r: Pick<ResumenSuscripcion, 'estado' | 'estadoTexto' | 'servicio'>): EstadoFila {
  return { tipo: 'listo', ...CHIP_SUSCRIPCION[r.estado], siguiente: r.estadoTexto, titulo: r.servicio };
}

export const teToca = (e: EstadoFila | undefined) => e?.tipo === 'listo' && e.chip === 'te-toca';

/** Primero lo que le toca a la persona; después, del más reciente al más antiguo. */
export function ordenarCasos(casos: readonly CasoGuardado[], estados: ReadonlyMap<string, EstadoFila>): CasoGuardado[] {
  return [...casos].sort((a, b) => {
    const ta = teToca(estados.get(llaveCaso(a))) ? 0 : 1;
    const tb = teToca(estados.get(llaveCaso(b))) ? 0 : 1;
    return ta - tb || b.guardadoEn.localeCompare(a.guardadoEn);
  });
}

export type GrupoCasos = 'te-toca' | 'en-curso' | 'cerrados';

/** Grupo de la lista: lo que espera a la persona, lo que sigue su curso y lo que ya terminó (resuelto o vencido). */
export function grupoDe(e: EstadoFila | undefined): GrupoCasos {
  if (teToca(e)) return 'te-toca';
  if (e?.tipo === 'vencido' || (e?.tipo === 'listo' && e.chip === 'resuelto')) return 'cerrados';
  return 'en-curso';
}

export const llaveCaso = (c: Pick<CasoGuardado, 'tipo' | 'id'>) => `${c.tipo}:${c.id}`;

const TIPO_TEXTO: Record<NonNullable<CasoGuardado['subtipo']>, string> = {
  defecto: 'Reclamo', retracto: 'Reclamo', plazos: 'Plazos', vuelo: 'Vuelo', cobro: 'Cobro',
};

export function tipoTexto(c: Pick<CasoGuardado, 'tipo' | 'subtipo'>): string {
  if (c.tipo === 'suscripcion') return 'Suscripción';
  return c.subtipo ? TIPO_TEXTO[c.subtipo] : 'Reclamo';
}

/**
 * Lo que distingue a los casos que en la lista se leen igual (mismo título y mismo tipo, por ejemplo dos
 * «Coppel · Reclamo»): el día en que se guardaron y, si también coincide, la hora. Los casos únicos no llevan nada.
 * `zona` es para las pruebas; en el navegador se usa la de la persona.
 */
export function distintivos(casos: readonly CasoGuardado[], zona?: string): ReadonlyMap<string, string> {
  const dia = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', timeZone: zona });
  const hora = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zona });
  const grupos = new Map<string, CasoGuardado[]>();
  for (const c of casos) {
    const clave = `${tipoTexto(c)}|${c.titulo.trim().toLocaleLowerCase('es')}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), c]);
  }
  const salida = new Map<string, string>();
  for (const grupo of grupos.values()) {
    if (grupo.length < 2) continue;
    const dias = grupo.map(c => dia.format(new Date(c.guardadoEn)));
    grupo.forEach((c, i) => {
      const repetido = dias.filter(d => d === dias[i]).length > 1;
      salida.set(llaveCaso(c), repetido ? `${dias[i]}, ${hora.format(new Date(c.guardadoEn))}` : dias[i]!);
    });
  }
  return salida;
}

/** URL del resumen público de cada tipo. */
export function urlResumen(c: Pick<CasoGuardado, 'tipo' | 'id'>): string {
  const id = encodeURIComponent(c.id);
  return c.tipo === 'suscripcion' ? `/api/publico/suscripciones/${id}` : `/api/publico/casos/${id}`;
}

/** URL de la página del caso. */
export function urlCaso(c: Pick<CasoGuardado, 'tipo' | 'id'>): string {
  const id = encodeURIComponent(c.id);
  return c.tipo === 'suscripcion' ? `/suscripcion/${id}` : `/caso/${id}`;
}

/** Ejecuta `tareas` con a lo más `tope` a la vez (04 §1: «tope de 10 a la vez»). */
export async function enParalelo<T>(entradas: readonly T[], tope: number, tarea: (e: T) => Promise<void>): Promise<void> {
  let siguiente = 0;
  const trabajador = async () => {
    while (siguiente < entradas.length) {
      const e = entradas[siguiente++] as T;
      await tarea(e);
    }
  };
  await Promise.all(Array.from({ length: Math.min(tope, entradas.length) }, trabajador));
}
