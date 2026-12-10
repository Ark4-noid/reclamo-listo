// Validadores de código de la carta (docs/spec/03-agentes.md §7).
// `validarCarta` se aplica a TODA carta: la del Redactor, la corregida, la de plantilla y,
// otra vez, en la ruta `aprobar` antes de enviar. El modelo propone; este código comprueba.
import { textoCarta, type Caso, type Fecha, type Hechos, type Norma, type ProblemaCarta, type ValidarCarta } from '@/contracts';
import { REGLA_DE_PAIS, normasPorId, plazo } from '@/legal';
import { fechaLarga, monto } from '@/lib/fechas';
import { armarBloqueCompra, armarBloqueLey } from './bloques';
import {
  palabrasEnMayusculas, plano, problema, revisarDatosPersonales, revisarEnlaces,
  revisarInstrucciones, revisarListaNegra, revisarMayusculas,
} from './filtros';

export const MAX_PALABRAS = 250;

// ---------------------------------------------------------------------------
// Citas
// ---------------------------------------------------------------------------

const SUFIJO = '(?:\\s*(?:bis|ter|qu[áa]ter)\\b)?';
const NUMERO = `\\d+${SUFIJO}`;
// «artículo 92 TER», «art. 93», «arts. 82, 92 y 93»: la palabra y la lista de números que la sigue.
const ARTICULOS = new RegExp(`\\b(?:art[íi]culos?|arts?\\b\\.?)\\s*(${NUMERO}(?:\\s*(?:,|y|e|o)\\s*${NUMERO})*)`, 'gi');
const UN_NUMERO = new RegExp(`(\\d+)(?:\\s*(bis|ter|qu[áa]ter)\\b)?`, 'gi');

/** Claves de los artículos mencionados en un texto: '92', '92ter'. El sufijo forma parte de la clave. */
export function articulosMencionados(texto: string): string[] {
  const claves: string[] = [];
  for (const mencion of texto.matchAll(ARTICULOS)) {
    for (const n of (mencion[1] ?? '').matchAll(UN_NUMERO)) {
      claves.push(`${n[1]}${n[2] ? plano(n[2]) : ''}`);
    }
  }
  return claves;
}

// Menciones de una ley por su nombre. «la ley» o «la misma ley», en minúsculas, no nombran ninguna.
const LEY_NOMBRADA = /\bLey\b|\bley\s+(?:federal|general|org[aá]nica|n[.º°o]*\s*\d|\d)/gu;
const OTRO_CUERPO_LEGAL = /\bc[oó]digo\s+(?:civil|penal|de\s+comercio|fiscal)\b|\bconstituci[oó]n\b|\bNOM-\d+|\bnorma\s+oficial\b|\breglamento\b/gi;
const SIGLAS_DE_LEY: Readonly<Record<string, Norma['pais']>> = { LFPC: 'MX' };

function revisarCitas(texto: string, normas: readonly Norma[]): ProblemaCarta[] {
  const problemas: ProblemaCarta[] = [];
  const permitidos = new Set(normas.flatMap(n => articulosMencionados(n.articulo)));
  for (const clave of new Set(articulosMencionados(texto))) {
    if (!permitidos.has(clave)) {
      problemas.push(problema('cita_no_respaldada', `La carta menciona el artículo ${clave}, que no está entre las normas de este caso.`, clave));
    }
  }
  for (const m of texto.matchAll(LEY_NOMBRADA)) {
    const desde = m.index;
    const respaldada = normas.some(n => texto.slice(desde, desde + n.ley.length).toLowerCase() === n.ley.toLowerCase());
    if (!respaldada) {
      problemas.push(problema('cita_no_respaldada', 'La carta nombra una ley que no está entre las normas de este caso.', texto.slice(desde, desde + 60)));
    }
  }
  for (const m of texto.matchAll(OTRO_CUERPO_LEGAL)) {
    problemas.push(problema('cita_no_respaldada', 'La carta nombra una norma que no está en la base legal.', m[0]));
  }
  for (const [sigla, pais] of Object.entries(SIGLAS_DE_LEY)) {
    if (new RegExp(`\\b${sigla}\\b`).test(texto) && !normas.some(n => n.pais === pais)) {
      problemas.push(problema('cita_no_respaldada', 'La carta nombra una ley que no está entre las normas de este caso.', sigla));
    }
  }
  return problemas;
}

// ---------------------------------------------------------------------------
// Montos
// ---------------------------------------------------------------------------

const IMPORTE_CON_SIMBOLO = /\$\s?\d+(?:[.,]\d+)*/g;
const IMPORTE_CON_MONEDA = /(?<![\d.,$]|\$\s)(\d+(?:[.,]\d+)*)\s?(?:MXN|CLP|USD|pesos|d[oó]lares)\b/gi;

function valorDe(numero: string, moneda: Hechos['moneda']): number {
  // México: 8,999.00 · Chile: 59.990
  return moneda === 'CLP'
    ? Number(numero.replace(/\./g, '').replace(',', '.'))
    : Number(numero.replace(/,/g, ''));
}

/** Importes con símbolo o nombre de moneda que no son el precio del comprobante. */
function importesAjenos(texto: string, hechos: Pick<Hechos, 'precio' | 'moneda'>): string[] {
  const esperado = hechos.precio === null ? null : monto(hechos.precio, hechos.moneda);
  const ajenos: string[] = [];
  for (const m of texto.matchAll(IMPORTE_CON_SIMBOLO)) {
    if (m[0].replace(/\s/g, '') !== esperado) ajenos.push(m[0]);
  }
  for (const m of texto.matchAll(IMPORTE_CON_MONEDA)) {
    const valor = valorDe(m[1] ?? '', hechos.moneda);
    if (hechos.precio === null || !(Math.abs(valor - hechos.precio) < 0.005)) ajenos.push(m[0]);
  }
  return ajenos;
}

function revisarMontos(texto: string, hechos: Pick<Hechos, 'precio' | 'moneda'>): ProblemaCarta[] {
  return importesAjenos(texto, hechos).map(i =>
    problema('dato_contradictorio', 'La carta menciona un importe que no es el del comprobante.', i));
}

function faltaElImporte(texto: string, hechos: Pick<Hechos, 'precio' | 'moneda'>): boolean {
  if (hechos.precio === null) return false;
  const esperado = monto(hechos.precio, hechos.moneda);
  return ![...texto.matchAll(IMPORTE_CON_SIMBOLO)].some(m => m[0].replace(/\s/g, '') === esperado);
}

// ---------------------------------------------------------------------------
// Fechas
// ---------------------------------------------------------------------------

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const FECHA_LARGA = new RegExp(
  `(?<!\\d)(\\d{1,2})(?:\\.?º)?\\s+de\\s+(${MESES.join('|')}|setiembre)(?:\\s+(?:de|del)\\s+(\\d{4}))?(?!\\d)`, 'gi');
const FECHA_NUMERICA = /(?<![\d/.-])(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?![\d/-])/g;
const FECHA_ISO = /(?<![\d-])(\d{4})-(\d{2})-(\d{2})(?![\d-])/g;

const dos = (n: number) => String(n).padStart(2, '0');

/** Fechas que la carta puede mencionar: las de los hechos, la fecha límite del plazo legal, hoy y las `extra`. */
export function fechasPermitidas(hechos: Hechos, extra: readonly (Fecha | null)[] = []): Set<Fecha> {
  const fechas = new Set<Fecha>([hechos.fechaCompra, hechos.fechaRecepcion]);
  if (hechos.fechaFalla) fechas.add(hechos.fechaFalla);
  for (const f of extra) if (f) fechas.add(f);
  try {
    const r = plazo(
      { regla: REGLA_DE_PAIS[hechos.pais], fechaRecepcion: hechos.fechaRecepcion, fechaComprobante: hechos.fechaCompra, peticion: hechos.peticion ?? 'cambio' },
      hechos.fechaCompra,
    );
    fechas.add(r.fechaLimite);
  } catch {
    // País sin regla de plazo construida: no hay fecha límite que permitir.
  }
  return fechas;
}

function revisarFechas(texto: string, permitidas: ReadonlySet<Fecha>): ProblemaCarta[] {
  const problemas: ProblemaCarta[] = [];
  const ajena = (fragmento: string) =>
    problemas.push(problema('dato_contradictorio', 'La carta menciona una fecha que no es de este caso.', fragmento));
  const diasYMeses = new Set([...permitidas].map(f => f.slice(5)));

  for (const m of texto.matchAll(FECHA_LARGA)) {
    const nombreMes = (m[2] ?? '').toLowerCase();
    const mes = nombreMes === 'setiembre' ? 9 : MESES.indexOf(nombreMes) + 1;
    const mesYDia = `${dos(mes)}-${dos(Number(m[1]))}`;
    if (m[3] ? !permitidas.has(`${m[3]}-${mesYDia}`) : !diasYMeses.has(mesYDia)) ajena(m[0]);
  }
  for (const m of texto.matchAll(FECHA_NUMERICA)) {
    if (!permitidas.has(`${m[3]}-${dos(Number(m[2]))}-${dos(Number(m[1]))}`)) ajena(m[0]);
  }
  for (const m of texto.matchAll(FECHA_ISO)) {
    if (!permitidas.has(m[0])) ajena(m[0]);
  }
  return problemas;
}

// ---------------------------------------------------------------------------
// Texto libre
// ---------------------------------------------------------------------------

const SIGLAS_FIJAS = ['LFPC', 'PROFECO', 'SERNAC'];

/** Palabras en mayúsculas que no son enojo: siglas de la base legal y las que trae el comprobante. */
export function mayusculasExentas(hechos: Hechos, normas: readonly Norma[]): Set<string> {
  const fuentes = [hechos.tienda, hechos.producto, hechos.folio ?? '', ...normas.flatMap(n => [n.ley, n.articulo, n.resumen])];
  return new Set([...SIGLAS_FIJAS, ...fuentes.flatMap(palabrasEnMayusculas)]);
}

/**
 * Revisa un texto que no escribió el código: lista negra, instrucciones, enlaces, datos personales,
 * mayúsculas, citas, importes y fechas. Lo usan `validarCarta` (sobre el asunto y los dos párrafos
 * del modelo) y la plantilla (sobre `problemaDetalle`, antes de copiarlo).
 */
export function revisarTextoLibre(texto: string, hechos: Hechos, normas: readonly Norma[], permitidas: ReadonlySet<Fecha>): ProblemaCarta[] {
  return [
    ...revisarListaNegra(texto),
    ...revisarInstrucciones(texto),
    ...revisarEnlaces(texto),
    ...revisarDatosPersonales(texto),
    ...revisarMayusculas(texto, mayusculasExentas(hechos, normas)),
    ...revisarCitas(texto, normas),
    ...revisarMontos(texto, hechos),
    ...revisarFechas(texto, permitidas),
  ];
}

// ---------------------------------------------------------------------------
// La carta completa
// ---------------------------------------------------------------------------

function contiene(texto: string, dato: string): boolean {
  const compacto = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  return compacto(texto).includes(compacto(dato));
}

function sinRepetir(problemas: ProblemaCarta[]): ProblemaCarta[] {
  const vistos = new Set<string>();
  return problemas.filter(p => {
    const clave = `${p.tipo}|${p.detalle}|${p.fragmento ?? ''}`;
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
}

/**
 * Devuelve los problemas de una carta; una lista vacía significa que puede mostrarse y enviarse.
 * `normas` son las normas que este caso puede citar (la principal y las de apoyo del análisis).
 */
export const validarCarta: ValidarCarta = (carta, hechos, normas, hoy) => {
  const problemas: ProblemaCarta[] = [];
  const texto = textoCarta(carta);
  const permitidas = fechasPermitidas(hechos, [hoy, carta.fecha]);
  const delModelo = [carta.asunto, carta.parrafoFalla, carta.parrafoPeticion];

  // Los bloques de datos son deterministas: tienen que ser exactamente los que arma el código.
  if (carta.bloqueCompra !== armarBloqueCompra(hechos)) {
    problemas.push(problema('dato_incorrecto', 'Los datos de la compra no coinciden con el comprobante.', carta.bloqueCompra));
  }
  const idsPermitidos = new Set(normas.map(n => n.id));
  for (const id of carta.normasCitadas) {
    if (!idsPermitidos.has(id)) {
      problemas.push(problema('cita_no_respaldada', `La carta cita ${id}, que no está entre las normas de este caso.`, id));
    }
  }
  const citadas = normas.filter(n => carta.normasCitadas.includes(n.id));
  const ordenadas = carta.normasCitadas.map(id => citadas.find(n => n.id === id)).filter((n): n is Norma => n !== undefined);
  const leyEsperada = armarBloqueLey(ordenadas);
  if (carta.bloqueLey !== leyEsperada.texto || leyEsperada.citadas.length !== carta.normasCitadas.length) {
    problemas.push(problema('cita_no_respaldada', 'El texto de la ley no coincide con la base legal.', carta.bloqueLey));
  }

  // Citas, importes y fechas: sobre el asunto y todo el texto. Solo valen las normas citadas.
  const todo = `${carta.asunto}\n${texto}`;
  problemas.push(...revisarCitas(todo, ordenadas), ...revisarMontos(todo, hechos), ...revisarFechas(todo, permitidas));
  if (faltaElImporte(texto, hechos)) {
    problemas.push(problema('dato_incorrecto', 'Falta el importe completo de la compra.', hechos.precio === null ? null : monto(hechos.precio, hechos.moneda)));
  }
  if (!texto.includes(fechaLarga(hechos.fechaCompra))) {
    problemas.push(problema('dato_incorrecto', 'Falta la fecha de compra.', fechaLarga(hechos.fechaCompra)));
  }
  if (!contiene(texto, hechos.tienda)) problemas.push(problema('dato_incorrecto', 'Falta el nombre de la tienda.', hechos.tienda));
  if (!contiene(texto, hechos.producto)) problemas.push(problema('dato_incorrecto', 'Falta el producto.', hechos.producto));

  // Lista negra e instrucciones: solo sobre lo que no escribió el código (los bloques citan la ley tal cual).
  for (const parte of delModelo) problemas.push(...revisarListaNegra(parte), ...revisarInstrucciones(parte));
  if (carta.parrafoFalla.trim().length < 10) problemas.push(problema('dato_incorrecto', 'Falta describir la falla del producto.'));
  if (carta.parrafoPeticion.trim().length < 10) problemas.push(problema('peticion_confusa', 'Falta decir qué se solicita.'));

  problemas.push(
    ...revisarMayusculas(todo, mayusculasExentas(hechos, ordenadas)),
    ...revisarDatosPersonales(todo),
    ...revisarEnlaces(todo),
  );

  const palabras = texto.split(/\s+/).filter(p => p.length > 0).length;
  if (palabras > MAX_PALABRAS) {
    problemas.push(problema('largo', `La carta tiene ${palabras} palabras; el máximo es ${MAX_PALABRAS}.`));
  }
  return sinRepetir(problemas);
};

/**
 * `validarCarta` sobre un caso guardado: toma las normas de `caso.derecho`. Para la ruta `aprobar`.
 * Un caso sin carta, sin hechos o sin análisis devuelve un problema: no se puede enviar.
 */
export function validarCartaDeCaso(caso: Pick<Caso, 'carta' | 'hechos' | 'derecho'>, hoy: Fecha): ProblemaCarta[] {
  if (!caso.carta || !caso.hechos || !caso.derecho) {
    return [problema('dato_incorrecto', 'El caso todavía no tiene una carta completa.')];
  }
  const ids = [caso.derecho.normaPrincipal, ...caso.derecho.normasApoyo].filter(id => id !== null);
  return validarCarta(caso.carta, caso.hechos, normasPorId(ids), hoy);
}
