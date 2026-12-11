// Avisos de plazo (docs/spec/v2/06-garantia-retracto.md §6, con R2, R3 y R8). Puro: dice qué
// avisar y cuándo; quien envía es la tarea diaria (`GET /api/cron/avisos`) con su clave de
// deduplicación. Los correos no llevan acciones con token: arrepentirse o reclamar exige abrir
// la página y aprobar la carta.
import type { ContenidoAvisoTipo } from '@/services/tipos/contrato';
import type { Fecha, Pais, Plazo, PlazoId } from '@/contracts';
import { diasEntre, fechaLarga, hoyEn, sumarDias } from '@/lib/fechas';
import { PAISES } from '@/lib/paises';
import type { AgregadoPlazos } from './agregado';
import { plazoAlDia } from './vigencia';

export type TipoAviso = 'antes' | 'demo';

export type AvisoPlazo = {
  /** Clave del efecto y de la reserva: `{plazo}:{tipoAviso}`. */
  clave: string;
  /** Clave de idempotencia del proveedor (R2): `aviso:{id}:{plazo}:{tipoAviso}`. */
  claveIdempotencia: string;
  plazoId: PlazoId;
  tipoAviso: TipoAviso;
  programadoPara: Date;
  correo: ContenidoAvisoTipo;
};

export type OpcionesAvisos = {
  urlBase: string;
  /** PLAZOS_DEMO_SECONDS: adelanta el aviso de retracto. */
  segundosDemo?: number;
  /** Desde cuándo se programa: el momento en que la persona dejó su correo. */
  desde: Date;
};

export const ROTULO_DEMO = 'Tiempo adelantado para la demostración.';
export const NOTA_BUZON = 'Este correo se envió a un buzón de prueba: es una demostración de Reclamo Listo.';
/** Hora local a la que sale un aviso de calendario. */
const HORA_AVISO = 9;

/** Días antes del vencimiento: retracto 2 (1 si quedan menos de 3); los demás, 15. */
function diasAntes(id: PlazoId, quedan: number): number {
  if (id !== 'retracto') return 15;
  return quedan < 3 ? 1 : 2;
}

/** El instante de las `hora`:00 de `fecha` en la zona del país. */
export function instanteLocal(fecha: Fecha, hora: number, pais: Pais): Date {
  const supuesto = Date.parse(`${fecha}T${String(hora).padStart(2, '0')}:00:00.000Z`);
  const zona = PAISES[pais].zonaHoraria;
  const partes = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date(supuesto)).map(p => [p.type, p.value]));
  const comoLocal = Date.UTC(Number(partes.year), Number(partes.month) - 1, Number(partes.day), Number(partes.hour), Number(partes.minute));
  return new Date(supuesto - (comoLocal - supuesto));
}

function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

function asuntoDe(a: AgregadoPlazos, p: Plazo & { vence: Fecha }, quedan: number): string {
  const tienda = a.tienda ? ` en ${a.tienda}` : '';
  if (p.id === 'retracto') {
    return quedan === 1
      ? `Te queda 1 día para arrepentirte de tu compra${tienda}`
      : `Te quedan ${quedan} días para arrepentirte de tu compra${tienda}`;
  }
  const producto = a.producto ?? 'compra';
  const fecha = fechaLarga(p.vence);
  if (p.certeza === 'minimo_legal') return `La garantía de tu ${producto} dura al menos hasta el ${fecha}`;
  const estimacion = p.certeza === 'estimada' || p.diasHabilesSinFeriados ? ' (estimación)' : '';
  return `La garantía de tu ${producto} vence el ${fecha}${estimacion}`;
}

function contenido(a: AgregadoPlazos, p: Plazo & { vence: Fecha }, quedan: number, o: OpcionesAvisos, demo: boolean): ContenidoAvisoTipo {
  const url = `${o.urlBase.replace(/\/+$/, '')}/plazos/${a.id}`;
  const asunto = asuntoDe(a, p, quedan).slice(0, 120);
  const lineas = [
    ...(demo ? [ROTULO_DEMO] : []),
    `${p.titulo}: ${p.textoFecha ?? fechaLarga(p.vence)}.`,
    ...p.supuestos,
    ...(p.fuenteUrl ? [`Lo respalda el ${p.cita}. Fuente: ${p.fuenteUrl}`] : []),
    `Abrir mis plazos: ${url}`,
    NOTA_BUZON,
  ];
  const html = [
    ...(demo ? [`<p><strong>${escapar(ROTULO_DEMO)}</strong></p>`] : []),
    `<p><strong>${escapar(p.titulo)}</strong>: ${escapar(p.textoFecha ?? fechaLarga(p.vence))}.</p>`,
    ...p.supuestos.map(s => `<p>${escapar(s)}</p>`),
    ...(p.fuenteUrl ? [`<p>Lo respalda el ${escapar(p.cita)}. <a href="${escapar(p.fuenteUrl)}">Ver la ley</a></p>`] : []),
    `<p><a href="${escapar(url)}">Abrir mis plazos</a></p>`,
    `<p><small>${escapar(NOTA_BUZON)}</small></p>`,
  ].join('\n');
  return { asunto, texto: lineas.join('\n\n'), html };
}

/** Plazos que merecen aviso: con fecha y todavía por delante. Una estimación pasada no se avisa. */
function avisable(p: Plazo): p is Plazo & { vence: Fecha } {
  return p.vence !== null && (p.estado === 'vigente' || p.estado === 'por_vencer');
}

/** Todos los avisos del agregado, hechos o no. Sin correo no hay avisos. */
export function avisosDePlazos(a: AgregadoPlazos, o: OpcionesAvisos): AvisoPlazo[] {
  if (!a.correo) return [];
  const hoy = hoyEn(a.pais, o.desde);
  const avisos: AvisoPlazo[] = [];
  for (const p of a.plazos.map(x => plazoAlDia(x, hoy))) {
    if (!avisable(p) || p.vence < hoy) continue;
    const demo = p.id === 'retracto' && (o.segundosDemo ?? 0) > 0;
    let programadoPara: Date;
    let quedan: number;
    if (demo) {
      programadoPara = new Date(o.desde.getTime() + (o.segundosDemo as number) * 1000);
      quedan = Math.max(1, diasEntre(hoy, p.vence));
    } else {
      const dia = sumarDias(p.vence, -diasAntes(p.id, diasEntre(hoy, p.vence)));
      const fecha = dia < hoy ? hoy : dia;
      const instante = instanteLocal(fecha, HORA_AVISO, a.pais);
      programadoPara = instante.getTime() < o.desde.getTime() ? o.desde : instante;
      quedan = Math.max(1, diasEntre(fecha, p.vence));
    }
    const tipoAviso: TipoAviso = demo ? 'demo' : 'antes';
    avisos.push({
      clave: `${p.id}:${tipoAviso}`,
      claveIdempotencia: `aviso:${a.id}:${p.id}:${tipoAviso}`,
      plazoId: p.id,
      tipoAviso,
      programadoPara,
      correo: contenido(a, p, quedan, o, demo),
    });
  }
  return avisos;
}

/** Avisos que ya tocan y no han salido. */
export function avisosPendientes(a: AgregadoPlazos, o: OpcionesAvisos & { ahora: Date }): AvisoPlazo[] {
  return avisosDePlazos(a, o).filter(x => x.programadoPara.getTime() <= o.ahora.getTime() && a.avisos[x.clave]?.estado !== 'hecho');
}

/** El siguiente aviso por salir, o null: es la puntuación del índice `plazos:avisos`. */
export function proximoAviso(a: AgregadoPlazos, o: OpcionesAvisos): Date | null {
  const fechas = avisosDePlazos(a, o)
    .filter(x => a.avisos[x.clave]?.estado !== 'hecho')
    .map(x => x.programadoPara.getTime());
  return fechas.length > 0 ? new Date(Math.min(...fechas)) : null;
}

/** El momento en que se marcó `avisoEl` en cada plazo, para mostrarlo en la tarjeta. */
export function conAvisoEl(a: AgregadoPlazos, o: OpcionesAvisos): Plazo[] {
  const porPlazo = new Map(avisosDePlazos(a, o).map(x => [x.plazoId, x.programadoPara.toISOString()]));
  return a.plazos.map(p => ({ ...p, avisoEl: porPlazo.get(p.id) ?? null }));
}
