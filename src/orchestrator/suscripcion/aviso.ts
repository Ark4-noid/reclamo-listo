// El aviso de «Cancela a tiempo»: un solo instante, calculado al cerrar la corrida.
// Código puro. Fuente: docs/spec/suscripciones/02-agentes-y-contratos.md, sección 5.
import type { Aviso, DatosSuscripcion, Fecha, Persona } from '@/contracts';
import { diasEntre, fechaLarga, hoyEn, monto, sumarDias } from '@/lib/fechas';

export const ZONA_MEXICO = 'America/Mexico_City';
/** Hora local de México a la que sale el aviso el día anterior al cobro. */
export const HORA_AVISO = 9;

/** Lo que marca el reloj de `zona` en un instante, leído como si fuera UTC. */
function relojLocalComoUtc(instante: number, zona: string): number {
  const formato = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const p = Object.fromEntries(formato.formatToParts(new Date(instante)).map(x => [x.type, Number(x.value)]));
  return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
}

/** El instante en que el reloj de `zona` marca `hora`:00 del día `fecha`. No supone un desfase fijo. */
export function instanteLocal(fecha: Fecha, hora: number, zona: string = ZONA_MEXICO): Date {
  const [a, m, d] = fecha.split('-').map(Number) as [number, number, number];
  const buscado = Date.UTC(a, m - 1, d, hora);
  let instante = buscado;
  // Dos pasadas bastan también en zonas con cambio de hora.
  for (let i = 0; i < 2; i += 1) instante -= relojLocalComoUtc(instante, zona) - buscado;
  return new Date(instante);
}

/** 09:00 de México del día anterior al cobro: la fecha comercial del aviso. */
export function instanteRealDelAviso(fechaCobro: Fecha): Date {
  return instanteLocal(sumarDias(fechaCobro, -1), HORA_AVISO);
}

/** Asunto del correo de aviso: usa la fecha, no «mañana», para que valga aunque salga adelantado o tarde. */
export function asuntoAviso(datos: Pick<DatosSuscripcion, 'servicio' | 'monto' | 'fechaCobro'>): string {
  const importe = datos.monto !== null ? ` ${monto(datos.monto, 'MXN')}` : '';
  return `${datos.servicio} te cobra${importe} el ${fechaLarga(datos.fechaCobro)}`;
}

export type EntradaAviso = {
  id: string;
  datos: DatosSuscripcion;
  persona: Persona;
  /** Instante en que cierra la corrida (`deps.ahora()`). De él sale también el «hoy» de México. */
  cierre: Date;
  /** FOLLOWUP_SECONDS: adelanta el instante a N segundos después del cierre. */
  segundosAviso?: number;
  /** false = el correo de la persona no está permitido: `correo` queda en null. */
  correoPermitido: boolean;
};

/**
 * El aviso que se guarda en el cierre. `instante` es el único valor que gobierna el correo programado,
 * la transición a `toca_decidir`, el despertar de la página y el día que muestran las pantallas.
 *
 * | Cobro            | instanteReal                          | instante            | adelantado |
 * | hoy o mañana     | cierre                                | cierre              | no         |
 * | en 2 a 30 días   | 09:00 de México del día anterior      | igual, o cierre + N | solo con N |
 *
 * Si la hora comercial ya pasó (no ocurre con cobros a 2 días o más), el aviso es inmediato.
 */
export function calcularAviso(e: EntradaAviso): Aviso {
  const cierreMs = e.cierre.getTime();
  const dias = diasEntre(hoyEn('MX', e.cierre), e.datos.fechaCobro);
  const comercial = instanteRealDelAviso(e.datos.fechaCobro).getTime();
  const inmediato = dias <= 1 || comercial <= cierreMs;
  const segundos = e.segundosAviso !== undefined && Number.isInteger(e.segundosAviso) && e.segundosAviso > 0 ? e.segundosAviso : null;
  const adelantado = !inmediato && segundos !== null;

  const instanteReal = inmediato ? cierreMs : comercial;
  const instante = adelantado ? cierreMs + segundos * 1000 : instanteReal;
  return {
    instante: new Date(instante).toISOString(),
    instanteReal: new Date(instanteReal).toISOString(),
    adelantado,
    segundosAdelanto: adelantado ? segundos : null,
    programado: instante > cierreMs,
    para: e.persona.correo,
    asunto: asuntoAviso(e.datos).slice(0, 160),
    correo: e.correoPermitido ? { estado: 'pendiente', clave: `aviso-sus:${e.id}`, idProveedor: null, en: null } : null,
  };
}
