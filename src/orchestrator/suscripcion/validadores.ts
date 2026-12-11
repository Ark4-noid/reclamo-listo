// «Revisor» de «Cancela a tiempo»: validadores de código sobre el texto completo de la solicitud.
// Rótulo en pantalla: «Por reglas». Fuente: docs/spec/suscripciones/02-agentes-y-contratos.md, sección 4.
// Se aplica al cerrar la corrida y otra vez en `decidir`, antes de enviar.
import { PARRAFO_SOLICITUD, textoSolicitud, type Fecha, type ProblemaCarta, type ValidarSolicitud } from '@/contracts';
import { diasEntre, fechaLarga, monto } from '@/lib/fechas';
import {
  plano, problema, revisarDatosPersonales, revisarEnlaces, revisarInstrucciones, revisarListaNegra,
} from '../filtros';

export const MAX_PALABRAS_SOLICITUD = 120;

// --- Importes -----------------------------------------------------------------
const NOMBRE_DE_MONEDA = 'MXN|MN|M\\.N\\.|USD|EUR|CLP|pesos?|d[oó]lar(?:es)?|euros?';
const IMPORTE_CON_SIMBOLO = /[$€£]\s?\d+(?:[.,]\d+)*/g;
const IMPORTE_CON_MONEDA = new RegExp(`(?<![\\d.,$€£]|[$€£]\\s)\\d+(?:[.,]\\d+)*\\s?(?:${NOMBRE_DE_MONEDA})(?![\\p{L}\\p{N}])`, 'giu');

function revisarMonto(texto: string, valor: number | null): ProblemaCarta[] {
  const esperado = valor === null ? null : monto(valor, 'MXN');
  const problemas: ProblemaCarta[] = [];
  const conSimbolo = [...texto.matchAll(IMPORTE_CON_SIMBOLO)].map(m => m[0]);
  if (esperado !== null && !conSimbolo.includes(esperado)) {
    problemas.push(problema('dato_incorrecto', `La solicitud debe decir el cobro completo: ${esperado}.`));
  }
  for (const importe of [...conSimbolo.filter(i => i !== esperado), ...[...texto.matchAll(IMPORTE_CON_MONEDA)].map(m => m[0])]) {
    problemas.push(problema('dato_contradictorio', 'La solicitud menciona un importe que no es el del cobro.', importe));
  }
  return problemas;
}

// --- Fechas -------------------------------------------------------------------
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
// Corre sobre el texto plano (sin tildes, en minúsculas).
const FECHA_LARGA = new RegExp(`(?<![\\d/-])\\d{1,2}(?:\\s+de)?\\s+(?:${MESES.join('|')})\\b(?:\\s+(?:de|del)\\s+\\d{4})?`, 'g');
const FECHA_NUMERICA = /(?<![\d/.-])\d{1,2}[/-]\d{1,2}[/-]\d{2,4}(?![\d/-])|(?<![\d-])\d{4}-\d{2}-\d{2}(?![\d-])/g;

function revisarFechas(texto: string, fechaCobro: Fecha): ProblemaCarta[] {
  const esperada = plano(fechaLarga(fechaCobro));
  const base = plano(texto);
  const problemas: ProblemaCarta[] = [];
  const largas = [...base.matchAll(FECHA_LARGA)].map(m => m[0].replace(/\s+/g, ' '));
  if (!largas.includes(esperada)) {
    problemas.push(problema('dato_incorrecto', `La solicitud debe decir la fecha del cobro: ${fechaLarga(fechaCobro)}.`));
  }
  for (const otra of [...largas.filter(f => f !== esperada), ...[...base.matchAll(FECHA_NUMERICA)].map(m => m[0])]) {
    problemas.push(problema('dato_contradictorio', 'La solicitud menciona una fecha que no es la del cobro.', otra));
  }
  return problemas;
}

// --- Datos personales y palabras vetadas ---------------------------------------
// Un correo es el token completo: «otra+x@a.com» no es «x@a.com».
const CORREO = /(?<![\p{L}\p{N}._%+@-])[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+(?![\p{L}\p{N}_%+@-])/giu;

function revisarCorreos(texto: string, correoContacto: string): ProblemaCarta[] {
  const permitido = correoContacto.trim().toLowerCase();
  const problemas: ProblemaCarta[] = [];
  const completos = [...texto.matchAll(CORREO)].map(m => m[0]);
  for (const correo of completos) {
    if (correo.toLowerCase() !== permitido) problemas.push(problema('dato_personal_de_mas', 'La solicitud solo puede llevar el correo de contacto.', correo));
  }
  // Una arroba que no es parte de un correo reconocido tampoco pasa.
  if ((texto.match(/@/g) ?? []).length !== completos.length) {
    problemas.push(problema('dato_personal_de_mas', 'La solicitud solo puede llevar el correo de contacto.'));
  }
  return problemas;
}

// La lista negra de reclamos, más lo que una solicitud de cancelación nunca debe llevar.
const VETADAS: readonly { patron: RegExp; tipo: ProblemaCarta['tipo'] }[] = [
  { patron: /\bcontrasen\w*/g, tipo: 'dato_personal_de_mas' },
  { patron: /\bclaves?\b/g, tipo: 'dato_personal_de_mas' },
  { patron: /\breembols\w*/g, tipo: 'peticion_confusa' },
];

function revisarVetadas(texto: string): ProblemaCarta[] {
  const base = plano(texto);
  return VETADAS.flatMap(({ patron, tipo }) =>
    [...base.matchAll(patron)].map(m => problema(tipo, `La solicitud no puede usar la expresión «${m[0]}».`, m[0])));
}

function sinRepetir(problemas: ProblemaCarta[]): ProblemaCarta[] {
  const vistos = new Set<string>();
  return problemas.filter((p) => {
    const clave = `${p.tipo}|${p.detalle}|${p.fragmento ?? ''}`;
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
}

const contarPalabras = (texto: string) => texto.split(/\s+/).filter(Boolean).length;

/**
 * Valida la solicitud contra los datos del cruce. Lista vacía = se puede enviar.
 * Trabaja sobre el texto completo (`textoSolicitud`: datos, párrafo fijo y cierre), no campo por campo.
 */
export const validarSolicitud: ValidarSolicitud = (solicitud, datos, hoy) => {
  const texto = textoSolicitud(solicitud);
  const problemas: ProblemaCarta[] = [];

  // La solicitud es una plantilla: su párrafo de petición es el fijo, sin cambios.
  if (solicitud.parrafoSolicitud !== PARRAFO_SOLICITUD) {
    problemas.push(problema('peticion_confusa', 'El párrafo de la solicitud no es el de la solicitud estándar.', solicitud.parrafoSolicitud));
  }
  if (diasEntre(solicitud.fecha, hoy) < 0) {
    problemas.push(problema('dato_incorrecto', 'La solicitud tiene una fecha posterior a hoy.', solicitud.fecha));
  }
  // Servicio
  if (!plano(texto).includes(plano(datos.servicio))) {
    problemas.push(problema('dato_incorrecto', `La solicitud debe nombrar el servicio: ${datos.servicio}.`));
  }
  problemas.push(...revisarMonto(texto, datos.monto));
  problemas.push(...revisarFechas(texto, datos.fechaCobro));
  // Datos personales: sin 13 a 19 dígitos seguidos, CURP ni RFC; el único correo permitido es el de contacto.
  problemas.push(...revisarDatosPersonales(texto));
  problemas.push(...revisarCorreos(texto, solicitud.correoContacto ?? ''));
  // Lista negra, instrucciones y enlaces.
  problemas.push(...revisarListaNegra(texto), ...revisarVetadas(texto));
  problemas.push(...revisarEnlaces(texto), ...revisarInstrucciones(texto));
  // Largo
  const palabras = contarPalabras(texto);
  if (palabras > MAX_PALABRAS_SOLICITUD) {
    problemas.push(problema('largo', `La solicitud tiene ${palabras} palabras; el máximo es ${MAX_PALABRAS_SOLICITUD}.`));
  }
  return sinRepetir(problemas);
};
