// Cruce de «Cancela a tiempo»: de la lectura de la captura a los datos con los que se arma todo lo demás.
// Código puro. Fuente: docs/spec/suscripciones/02-agentes-y-contratos.md, secciones 3 y 4.
import {
  ErrorAgente, MAX_DIAS_COBRO,
  type AgenteId, type CodigoError, type DatosSuscripcion, type Fecha, type LecturaSuscripcion,
} from '@/contracts';
import { diasEntre, fechaLarga, sumarDias } from '@/lib/fechas';
import { revisarEnlaces, revisarInstrucciones } from '../filtros';

export const MAX_NOMBRE = 60;

// Solo letras, números, espacios y + & . ' -
const SOLO_PERMITIDOS = /^[\p{L}\p{N} +&.'-]+$/u;
// De 13 a 19 dígitos, seguidos o separados por espacios, puntos o guiones: una tarjeta o una cuenta.
const TARJETA = /(?<!\d)\d(?:[ .-]?\d){12,18}(?!\d)/;

/**
 * Nombre de servicio o de plan listo para entrar a un bloque fijo, o null si no pasa.
 * No se «arregla» un nombre sospechoso: si trae algo que no debe, se rechaza entero.
 */
export function nombreSaneado(crudo: string | null): string | null {
  if (crudo === null) return null;
  // El apóstrofo tipográfico cuenta como apóstrofo.
  const texto = crudo.normalize('NFC').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
  if (texto.length === 0 || texto.length > MAX_NOMBRE) return null;
  if (!SOLO_PERMITIDOS.test(texto)) return null;          // deja fuera «@», «/», «:», comillas dobles, saltos…
  if (!/[\p{L}\p{N}]/u.test(texto)) return null;          // algo que leer
  if (TARJETA.test(texto)) return null;
  if (revisarEnlaces(texto).length > 0) return null;      // «www.…»
  if (revisarInstrucciones(texto).length > 0) return null;
  return texto;
}

/** true si la fecha existe en el calendario ('2026-02-30' no). */
function fechaReal(fecha: Fecha | null): fecha is Fecha {
  if (fecha === null || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  try {
    return sumarDias(fecha, 0) === fecha;
  } catch {
    return false;
  }
}

function fatal(codigo: CodigoError, agente: AgenteId): ErrorAgente {
  return new ErrorAgente(codigo, { seRecupera: false, agente });
}

/**
 * Comprueba que la fecha del cobro se puede registrar: hoy, mañana o hasta 30 días después (fecha de México).
 * Lanza `COBRO_YA_PASO` o `COBRO_MUY_LEJOS`.
 */
export function comprobarFechaCobro(fechaCobro: Fecha, hoy: Fecha): void {
  const dias = diasEntre(hoy, fechaCobro);
  if (dias < 0) throw fatal('COBRO_YA_PASO', 'coordinador');
  if (dias > MAX_DIAS_COBRO) throw fatal('COBRO_MUY_LEJOS', 'coordinador');
}

/**
 * Cruce por código. `hoy` es la fecha de México (`hoyEn('MX', deps.ahora())`), nunca la UTC.
 *
 * Fecha del cobro, en orden: la que escribió la persona; la explícita de la captura; inicio + días de prueba.
 * Si la explícita y la calculada difieren, manda la explícita y se anota la discrepancia.
 *
 * Lanza `ErrorAgente` no recuperable: `CAPTURA_ILEGIBLE` (sin servicio legible), `FALTA_FECHA_COBRO`,
 * `COBRO_YA_PASO` o `COBRO_MUY_LEJOS`.
 */
export function cruzarSuscripcion(lectura: LecturaSuscripcion, fechaCobroManual: Fecha | null, hoy: Fecha): DatosSuscripcion {
  const servicio = lectura.legible ? nombreSaneado(lectura.servicio) : null;
  if (servicio === null) throw fatal('CAPTURA_ILEGIBLE', 'lector');

  const fechaInicio = fechaReal(lectura.fechaInicio) ? lectura.fechaInicio : null;
  const diasPrueba = lectura.diasPrueba !== null && Number.isInteger(lectura.diasPrueba) && lectura.diasPrueba >= 1 && lectura.diasPrueba <= 31
    ? lectura.diasPrueba
    : null;
  const explicita = fechaReal(lectura.fechaCobro) ? lectura.fechaCobro : null;
  const calculada = fechaInicio !== null && diasPrueba !== null ? sumarDias(fechaInicio, diasPrueba) : null;
  const manual = fechaReal(fechaCobroManual) ? fechaCobroManual : null;

  const fechaCobro = manual ?? explicita ?? calculada;
  if (fechaCobro === null) throw fatal('FALTA_FECHA_COBRO', 'coordinador');
  comprobarFechaCobro(fechaCobro, hoy);

  const discrepancias: string[] = [];
  if (explicita !== null && calculada !== null && explicita !== calculada) {
    discrepancias.push(`La captura dice que el cobro es el ${fechaLarga(explicita)}, pero el inicio más ${diasPrueba} días da el ${fechaLarga(calculada)}.`);
  }
  const deLaCaptura = explicita ?? calculada;
  if (manual !== null && deLaCaptura !== null && manual !== deLaCaptura) {
    discrepancias.push(`Indicaste el ${fechaLarga(manual)}; en la captura leímos el ${fechaLarga(deLaCaptura)}. Usamos la fecha que indicaste.`);
  }

  // Sin monto, o con un monto que no sirve: no se menciona.
  const monto = lectura.monto !== null && Number.isFinite(lectura.monto) && lectura.monto > 0
    ? Math.round(lectura.monto * 100) / 100
    : null;

  return {
    servicio,
    plan: nombreSaneado(lectura.plan),
    monto,
    moneda: 'MXN',
    fechaInicio,
    diasPrueba,
    fechaCobro,
    fechaCobroOrigen: manual !== null ? 'persona' : explicita !== null ? 'captura' : 'calculada',
    discrepancias: discrepancias.slice(0, 3),
  };
}
