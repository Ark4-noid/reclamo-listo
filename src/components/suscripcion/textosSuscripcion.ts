// Textos y cálculos de las pantallas de «Cancela a tiempo» (docs/spec/suscripciones/01-flujo-y-pantallas.md).
// Código puro: sin React. Todas las fechas son de México y salen de la hora del servidor.
import {
  MAX_DIAS_COBRO,
  type Aviso, type CodigoError, type DatosSuscripcion, type EstadoSuscripcion, type Fecha, type Suscripcion,
} from '@/contracts';
import { diasEntre, fechaSinAnio, hoyEn, monto, sumarDias } from '@/lib/fechas';
import { correoValido } from '../validarInicio';

export const PASOS_BARRA_SUSCRIPCION = ['Registrar', 'El equipo trabaja', 'Te avisamos', 'Tú decides'] as const;

/** Paso de la barra (0 a 3) y si ya está completo. */
export function pasoDeLaBarra(estado: EstadoSuscripcion, decidiendo: boolean): { actual: number; completo: boolean } {
  if (estado === 'solicitud_enviada' || estado === 'mantenida') return { actual: 3, completo: true };
  if (estado === 'toca_decidir' || (estado === 'vigilando' && decidiendo)) return { actual: 3, completo: false };
  // `preparada`: el equipo terminó; falta que la persona diga a quién avisar.
  if (estado === 'vigilando' || estado === 'preparada') return { actual: 2, completo: false };
  return { actual: 1, completo: false };
}

/** Fecha de México en el instante `ahora` (hora del servidor). */
export function hoyEnMexico(ahora: string | Date): Fecha {
  return hoyEn('MX', typeof ahora === 'string' ? new Date(ahora) : ahora);
}

const importe = (datos: Pick<DatosSuscripcion, 'monto'>) => (datos.monto !== null ? ` ${monto(datos.monto, 'MXN')}` : '');

// --- Tú decides ------------------------------------------------------------------

/** El cobro ya pasó según la fecha de México. */
export function cobroYaPaso(datos: Pick<DatosSuscripcion, 'fechaCobro'>, hoy: Fecha): boolean {
  return diasEntre(hoy, datos.fechaCobro) < 0;
}

/** «Mañana Cine Demo te cobra $149.00.» Sin monto, se omite. */
export function tituloDecision(datos: Pick<DatosSuscripcion, 'servicio' | 'monto' | 'fechaCobro'>, hoy: Fecha): string {
  const faltan = diasEntre(hoy, datos.fechaCobro);
  const cobro = `${datos.servicio} te cobra${importe(datos)}.`;
  if (faltan < 0) return `${datos.servicio} iba a cobrarte${importe(datos)} el ${fechaSinAnio(datos.fechaCobro)}.`;
  if (faltan === 0) return `Hoy ${cobro}`;
  if (faltan === 1) return `Mañana ${cobro}`;
  return `El ${fechaSinAnio(datos.fechaCobro)} ${cobro}`;
}

export function bajadaDecision(datos: Pick<DatosSuscripcion, 'fechaCobro'>, hoy: Fecha): string {
  return cobroYaPaso(datos, hoy)
    ? 'Todavía puedes pedir la cancelación para que no te cobren otra vez.'
    : '¿Qué hacemos con tu suscripción?';
}

// --- El aviso --------------------------------------------------------------------

/** Día del aviso, de `aviso.instante`: el mismo valor que usan el servidor y el correo. */
export function diaDelAviso(aviso: Pick<Aviso, 'instante'>): string {
  return fechaSinAnio(hoyEnMexico(aviso.instante));
}

export type RotuloAdelanto = { texto: string; enLaVidaReal: string };

/** Rótulo de demo. Existe solo si el aviso va adelantado. */
export function rotuloAdelanto(aviso: Pick<Aviso, 'adelantado' | 'segundosAdelanto' | 'instanteReal'> | null): RotuloAdelanto | null {
  if (!aviso?.adelantado || aviso.segundosAdelanto === null) return null;
  const n = aviso.segundosAdelanto;
  return {
    texto: `Tiempo adelantado para demo: ${n} ${n === 1 ? 'segundo' : 'segundos'}.`,
    enLaVidaReal: `En la vida real: el ${fechaSinAnio(hoyEnMexico(aviso.instanteReal))}, un día antes del cobro.`,
  };
}

/** Qué pasa con el correo de aviso. */
export function notaDelAviso(aviso: Pick<Aviso, 'para' | 'correo'>): string {
  if (aviso.correo === null) return 'En la demostración no enviamos el aviso a este correo. Guarda el enlace y vuelve ese día.';
  if (aviso.correo.estado === 'fallo') return 'No pudimos programar el correo. Guarda el enlace y vuelve ese día.';
  return 'El aviso se envía al buzón de prueba.';
}

/** Tras decidir: existe solo si el aviso programado no se pudo cancelar y puede llegar igual. */
export function notaAvisoSinCancelar(aviso: Pick<Aviso, 'sinCancelar'> | null): string | null {
  return aviso?.sinCancelar ? 'Puede que igual te llegue el recordatorio programado; ignóralo.' : null;
}

// --- Lo que entendimos -----------------------------------------------------------

/** De dónde salió el día del cobro, si hay algo que decir. */
export function origenDeLaFecha(datos: Pick<DatosSuscripcion, 'fechaCobroOrigen' | 'fechaInicio' | 'diasPrueba'>): string | null {
  if (datos.fechaCobroOrigen === 'persona') return 'Fecha que tú indicaste';
  if (datos.fechaCobroOrigen === 'calculada' && datos.fechaInicio && datos.diasPrueba !== null) {
    return `Calculada: ${fechaSinAnio(datos.fechaInicio)} + ${datos.diasPrueba} días de prueba`;
  }
  return null;
}

export type HitoSuscripcion = { estado: 'hecho' | 'pendiente' | 'eventual'; cuando: string; texto: string };

export const TEXTO_AVISO_POR_CORREO = 'Te avisamos por correo. Decides desde el correo: Cancelar o Mantener.';
export const TEXTO_AVISO_SIN_CORREO = 'Te avisamos, con la cancelación lista';

// R7: una suscripción `preparada` no tiene aviso programado. Nada de su pantalla sugiere que lo tenga:
// el día del aviso solo se dice en `vigilando`, cuando el servidor lo programó.
export const TITULO_PREPARADA = 'Ya leímos tu captura. ¿A quién le avisamos?';
export const BAJADA_PREPARADA = 'Dejamos lista la cancelación. Todavía no hay ningún aviso programado: falta tu nombre y tu correo. No cancelamos nada sin que tú lo decidas.';
export const HITO_PREPARADA_FALTA = { cuando: 'Falta tu correo', texto: 'Sin correo no hay aviso. Cuando nos lo des, te decimos qué día te avisamos.' } as const;

export function lineaDeTiempo(s: Pick<Suscripcion, 'datos' | 'aviso' | 'estado'>): HitoSuscripcion[] {
  if (!s.datos) return [];
  const cobro: HitoSuscripcion = { estado: 'eventual', cuando: fechaSinAnio(s.datos.fechaCobro), texto: `${s.datos.servicio} cobra${importe(s.datos)}` };
  if (s.estado === 'preparada') {
    return [
      { estado: 'hecho', cuando: 'Hoy', texto: 'Leímos tu captura y dejamos lista la cancelación' },
      { estado: 'pendiente', ...HITO_PREPARADA_FALTA },
      cobro,
    ];
  }
  if (!s.aviso) return [];
  // Solo se promete decidir desde el correo si el correo de aviso quedó programado.
  const conCorreo = s.aviso.correo !== null && s.aviso.correo.estado !== 'fallo';
  return [
    { estado: 'hecho', cuando: 'Hoy', texto: 'Registrada' },
    { estado: 'pendiente', cuando: diaDelAviso(s.aviso), texto: conCorreo ? TEXTO_AVISO_POR_CORREO : TEXTO_AVISO_SIN_CORREO },
    cobro,
  ];
}

// --- Fecha del cobro -------------------------------------------------------------

export type CodigoFecha = 'FALTA_FECHA_COBRO' | 'COBRO_YA_PASO' | 'COBRO_MUY_LEJOS';

export function esCodigoDeFecha(codigo: CodigoError): codigo is CodigoFecha {
  return codigo === 'FALTA_FECHA_COBRO' || codigo === 'COBRO_YA_PASO' || codigo === 'COBRO_MUY_LEJOS';
}

export const TITULO_FECHA: Readonly<Record<CodigoFecha, string>> = {
  FALTA_FECHA_COBRO: '¿Qué día te cobran?',
  COBRO_YA_PASO: 'Ese cobro ya pasó',
  COBRO_MUY_LEJOS: 'Ese cobro está muy lejos',
};

/** La fecha que la corrida usó y no sirvió: la escrita por la persona, la de la captura o la calculada. */
export function fechaLeida(s: Pick<Suscripcion, 'fechaCobroManual' | 'lectura'>): Fecha | null {
  if (s.fechaCobroManual) return s.fechaCobroManual;
  const l = s.lectura;
  if (!l) return null;
  if (l.fechaCobro) return l.fechaCobro;
  return l.fechaInicio && l.diasPrueba !== null ? sumarDias(l.fechaInicio, l.diasPrueba) : null;
}

export function bajadaFecha(codigo: CodigoFecha, leida: Fecha | null): string {
  if (codigo === 'FALTA_FECHA_COBRO') return 'No encontramos la fecha del cobro en tu captura.';
  const leimos = leida ? `Leímos ${fechaSinAnio(leida)}. ` : '';
  if (codigo === 'COBRO_YA_PASO') return `${leimos}Si está mal, corrígela.`;
  return `${leimos}Por ahora solo avisamos cobros de los próximos 30 días. Si está mal, corrígela.`;
}

/** Fechas que acepta el campo: de hoy en México a hoy + 30 días, con la hora del servidor. */
export function limitesDeFecha(ahora: string | Date): { minimo: Fecha; maximo: Fecha } {
  const minimo = hoyEnMexico(ahora);
  return { minimo, maximo: sumarDias(minimo, MAX_DIAS_COBRO) };
}

export function fechaEnRango(fecha: string, limites: { minimo: Fecha; maximo: Fecha }): fecha is Fecha {
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha) && fecha >= limites.minimo && fecha <= limites.maximo;
}

// --- Error ----------------------------------------------------------------------

export type SalidaDelError = 'subir_captura' | 'empezar_de_nuevo' | 'reintentar';

/** Qué se ofrece en la pantalla de error. Sin reintentos, repetir la corrida ya no es posible. */
export function salidaDelError(codigo: CodigoError): SalidaDelError {
  if (codigo === 'CAPTURA_ILEGIBLE') return 'subir_captura';
  if (codigo === 'SIN_REINTENTOS') return 'empezar_de_nuevo';
  return 'reintentar';
}

// --- Registro --------------------------------------------------------------------

/** Lo que falta para poder tocar «Avísame a tiempo», en el orden de la pantalla. */
export function loQueFaltaParaRegistrar(datos: { tieneCaptura: boolean; nombre: string; correo: string }): string[] {
  const falta: string[] = [];
  if (!datos.tieneCaptura) falta.push('la captura del correo');
  if (datos.nombre.trim().length < 2) falta.push('tu nombre');
  if (!correoValido(datos.correo)) falta.push(datos.correo.trim() === '' ? 'tu correo' : 'un correo válido');
  return falta;
}
