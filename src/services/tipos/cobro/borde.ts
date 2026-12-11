// Borde del módulo de cobros: convierte entre el contrato (unidades mayores) y el núcleo (centavos),
// sanea textos y saca del relato, por código, las señales que el núcleo sabe usar.
import type { Anomalia, Caso, Cobro, Fecha, LecturaMovimientos, Movimiento, Relato, RespuestasDatos } from '@/contracts';
import type { MovimientoCentavos, SenalCobro } from '@/services/cobros';

export type Reconoce = NonNullable<RespuestasDatos['reconoceComercio']>;

export type { LecturaMovimientos };

export const MAX_FILAS = 40;
export const MAX_ANOMALIAS = 5;

/**
 * Pesos a centavos. MXN tiene dos decimales; `Math.round` absorbe el error binario (0.29 * 100 = 28.999…).
 * CLP no tiene decimales, pero Chile está apagado (R13): el módulo nunca convierte CLP.
 */
export function aCentavos(monto: number): number {
  // toFixed(4) elimina el error binario antes de redondear: 1.005 * 100 = 100.4999… → 101.
  return Math.round(Number((monto * 100).toFixed(4)));
}
export function aPesos(centavos: number): number {
  return centavos / 100;
}

/** Cuenta dígitos después de NFKC, con cualquier separador entre ellos (revisión del PR #72). */
export function digitos(texto: string): number {
  return texto.normalize('NFKC').match(/\p{Nd}/gu)?.length ?? 0;
}

/**
 * Saneamiento de §5: un texto con 8 dígitos o más pierde todos sus dígitos. Sin caracteres de control,
 * espacios compactados y a lo más `maximo` caracteres. Nunca devuelve el dato original en un error.
 */
export function sanear(texto: string, maximo = 80): string {
  let limpio = texto.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu, ' ');
  if (digitos(limpio) >= 8) limpio = limpio.replace(/\p{Nd}/gu, '');
  return limpio.replace(/[#*]{2,}/g, '').replace(/\s+/g, ' ').trim().slice(0, maximo).trim();
}

/** «Tienda Centro S.A. de C.V. Suc 12» → «TIENDA CENTRO». */
export function normalizarComercio(comercio: string): string {
  return sanear(comercio)
    .normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/\b(s\.?\s?a\.?(\s?de\s?c\.?\s?v\.?)?|s\.?\s?de\s?r\.?\s?l\.?|suc(ursal)?\.?\s*\S*)$/i, '')
    .replace(/[^\p{L}\p{N} &]/gu, ' ').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 80);
}

/** Filas del lector, saneadas, sin repetidos de posición y con un máximo de 40. Descarta lo que no sirve. */
export function filasSaneadas(movimientos: readonly Movimiento[], fechaCorte: Fecha | null): MovimientoCentavos[] {
  const vistas = new Set<number>();
  const filas: MovimientoCentavos[] = [];
  for (const m of movimientos) {
    if (filas.length >= MAX_FILAS) break;
    const comercio = sanear(m.comercio);
    const comercioNormalizado = normalizarComercio(m.comercioNormalizado || m.comercio) || normalizarComercio(comercio);
    if (!comercio || !comercioNormalizado || vistas.has(m.n) || !Number.isFinite(m.monto) || m.moneda !== 'MXN') continue;
    vistas.add(m.n);
    const corte = m.fechaCorte ?? fechaCorte ?? undefined;
    filas.push({
      n: m.n, fecha: m.fecha, comercio, comercioNormalizado, montoCentavos: aCentavos(m.monto), moneda: m.moneda,
      ...(corte && corte >= m.fecha ? { fechaCorte: corte } : {}),
    });
  }
  return filas;
}

export function aMovimiento(m: MovimientoCentavos): Movimiento {
  return {
    n: m.n, fecha: m.fecha, comercio: m.comercio, comercioNormalizado: m.comercioNormalizado,
    monto: aPesos(m.montoCentavos), moneda: m.moneda, ...(m.fechaCorte ? { fechaCorte: m.fechaCorte } : {}),
  };
}

export function deMovimiento(m: Movimiento): MovimientoCentavos {
  return {
    n: m.n, fecha: m.fecha, comercio: m.comercio, comercioNormalizado: m.comercioNormalizado,
    montoCentavos: aCentavos(m.monto), moneda: m.moneda, ...(m.fechaCorte ? { fechaCorte: m.fechaCorte } : {}),
  };
}

const PRIORIDAD: Record<Anomalia['tipo'], number> = { senalado: 0, duplicado: 1, recurrente: 2 };

/** `Cobro.anomalias` admite cinco: primero la señalada, luego duplicados de confianza alta. Nunca toca `senalados`. */
export function recortarAnomalias(anomalias: readonly Anomalia[]): Anomalia[] {
  return [...anomalias]
    .map((a, i) => ({ a, i }))
    .sort((x, y) => PRIORIDAD[x.a.tipo] - PRIORIDAD[y.a.tipo]
      || (x.a.confianza === y.a.confianza ? 0 : x.a.confianza === 'alta' ? -1 : 1) || x.i - y.i)
    .slice(0, MAX_ANOMALIAS)
    .map(({ a }) => ({ ...a, texto: a.texto.slice(0, 160) }));
}

function plano(texto: string): string {
  return texto.normalize('NFKC').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ');
}

// --- Datos sensibles en texto libre (§5, EV-90) ------------------------------------------------
// Una tarjeta o cuenta puede venir junta o en grupos separados por espacios, guiones, barras o puntos,
// y en cualquier sistema de dígitos. Las fechas numéricas no son identificadores y se respetan.
const CIFRAS = /\p{Nd}+(?:[\s\-/._·]{1,2}\p{Nd}+)*/gu;
const FECHA_NUMERICA = /^(?:\p{Nd}{1,2}[/.-]\p{Nd}{1,2}[/.-]\p{Nd}{2,4}|\p{Nd}{4}[/.-]\p{Nd}{1,2}[/.-]\p{Nd}{1,2})$/u;
const TITULAR = /\b(titular(?: de la (?:tarjeta|cuenta))?|a nombre de|mi nombre es|me llamo)\b[\s:]*(?:[\p{L}'’-]+\s*){1,4}/giu;
const SALDO = /\b(saldo|disponible|l[ií]mite de cr[eé]dito)\b[^.;\n]{0,40}/giu;
export const OMITIDO = '[dato omitido]';

/** Secuencias con 8 dígitos o más, aunque vayan en grupos. No cuenta fechas numéricas. */
export function cifrasLargas(texto: string): string[] {
  return [...texto.normalize('NFKC').matchAll(CIFRAS)].map(m => m[0].trim())
    .filter(t => digitos(t) >= 8 && !FECHA_NUMERICA.test(t));
}

/** Tapa números largos, titular y saldo. Se aplica antes de guardar, emitir o usar un texto de la persona. */
export function taparDatos(texto: string): string {
  return texto.normalize('NFKC')
    .replace(CIFRAS, t => (digitos(t) >= 8 && !FECHA_NUMERICA.test(t.trim()) ? OMITIDO : t))
    .replace(TITULAR, (_t, etiqueta: string) => `${etiqueta} ${OMITIDO} `)
    .replace(SALDO, (_t, etiqueta: string) => `${etiqueta} ${OMITIDO}`)
    .replace(/[ \t]{2,}/g, ' ').trim();
}

/** El Relato que se guarda: todos sus campos de texto libre pasan por `taparDatos`. */
export function relatoSaneado(r: Relato): Relato {
  const tapar = (t: string | null, max: number) => (t === null ? null : taparDatos(t).slice(0, max));
  return {
    ...r,
    transcripcion: tapar(r.transcripcion, 4000) || OMITIDO,
    resumen: tapar(r.resumen, 400) ?? '',
    producto: tapar(r.producto, 120),
    problemaDetalle: tapar(r.problemaDetalle, 300) ?? '',
    gestionesPrevias: tapar(r.gestionesPrevias, 300),
  };
}

/**
 * La persona excluye o niega un cobro («no reclamo esos», «ese sí lo hice», «revisen los demás»).
 * Entonces el relato no selecciona nada: se pide la selección explícita (§4, «revísalo tú»).
 */
export function niegaReclamo(relato: string): boolean {
  const t = plano(relato);
  return /\bno (lo |la |los |las |le |les )?(reclamo|reclames|reclamen|quiero reclamar|voy a reclamar)\b/.test(t)
    || /\b(ese|esa|esos|esas|este|esta|estos|estas|eso|lo|la|los|las) si (lo |la |los |las )?(hice|compre|reconozco|autorice|pedi|pague)\b/.test(t)
    || /\b(ese|esa|esos|esas|este|esta|estos|estas) no\b/.test(t)
    || /\b(excepto|salvo|menos (el|la|los|las|ese|esa|esos|esas))\b/.test(t)
    || /\b(los|las) (demas|otros|otras)\b/.test(t);
}

/**
 * Si la persona reconoce al comercio, según su relato. null = no lo dice: se pregunta.
 * «No estoy seguro» va primero: «no sé si lo compré» no debe leerse como «no lo compré».
 */
export function reconoceDelRelato(relato: string | null): Reconoce | null {
  if (!relato) return null;
  const t = plano(relato);
  if (/\bno (estoy|toy) segur|\bno se si\b|\bno me acuerdo\b|\bno recuerdo\b/.test(t)) return 'no_seguro';
  if (/\bno (lo |la |los |las )?(compre|reconozco|hice|autorice|pedi|contrate)\b|\byo no (compre|hice|fui)\b|\bno fui yo\b|\bno es mio\b|\bno se que es\b/.test(t)) return 'no';
  if (/\bdos veces\b|\bdoble\b|\bduplicad|\brepetid|\bde mas\b|\bcobr\w* (mal|mas)\b|\bya (lo |la )?cancele\b|\bdespues de cancelar\b/.test(t)) return 'si';
  return null;
}

/** Montos escritos en el relato, en centavos: «$1,299.00», «1299 pesos», «$1,299». */
export function montosDelRelato(relato: string): number[] {
  const t = relato.normalize('NFKC');
  const montos: number[] = [];
  for (const m of t.matchAll(/(\$\s?)?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(\s?(?:pesos|mxn))?/gi)) {
    if (!m[1] && !m[4] && !m[3]) continue;
    const entero = Number(m[2]!.replace(/,/g, ''));
    const decimales = m[3] ? Number(m[3].padEnd(2, '0')) : 0;
    if (Number.isSafeInteger(entero) && entero < 10_000_000) montos.push(entero * 100 + decimales);
  }
  return montos;
}

/**
 * Señal para el núcleo, por código: un comercio de las filas nombrado en el relato y un monto escrito
 * que coincide con alguna fila. Si el relato nombra dos comercios distintos, no hay señal de comercio.
 */
export function senalDelRelato(relato: string | null, filas: readonly MovimientoCentavos[]): SenalCobro | undefined {
  if (!relato || niegaReclamo(relato)) return undefined;
  const t = ` ${plano(relato).replace(/[^\p{L}\p{N} ]/gu, ' ')} `.replace(/\s+/g, ' ');
  const nombrados = new Map<string, string>();
  for (const f of filas) {
    for (const nombre of [f.comercioNormalizado, f.comercio]) {
      const clave = plano(nombre).replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
      if (clave.length >= 3 && t.includes(` ${clave} `)) nombrados.set(normalizarComercio(f.comercioNormalizado), f.comercio);
    }
  }
  const montos = montosDelRelato(relato).filter(c => filas.some(f => f.montoCentavos === c));
  const senal: SenalCobro = {};
  if (nombrados.size === 1) senal.comercio = [...nombrados.values()][0]!;
  if (new Set(montos).size === 1) senal.montoCentavos = montos[0]!;
  return senal.comercio === undefined && senal.montoCentavos === undefined ? undefined : senal;
}

/** Texto del relato disponible sin agentes: respuesta escrita, relato escrito o transcripción guardada. */
export function textoRelato(caso: Pick<Caso, 'respuestas' | 'relatoEscrito' | 'relato'>): string | null {
  return caso.respuestas.relato ?? caso.relatoEscrito ?? caso.relato?.transcripcion ?? null;
}

/** La selección está confirmada cuando hay una anomalía `senalado` (relato inequívoco o elección de la persona). */
export function seleccionConfirmada(cobro: Cobro | null): boolean {
  return !!cobro && cobro.anomalias.some(a => a.tipo === 'senalado');
}

/** Hay filas leídas y falta que la persona elija: «revísalo tú». */
export function pendienteDeSeleccion(caso: Pick<Caso, 'cobro' | 'respuestas'>): boolean {
  return !!caso.cobro && !caso.respuestas.senalados?.length && !seleccionConfirmada(caso.cobro);
}

export function reconoceDe(caso: Pick<Caso, 'respuestas' | 'relatoEscrito' | 'relato'>): { valor: Reconoce; origen: 'persona' | 'relato' } | null {
  if (caso.respuestas.reconoceComercio) return { valor: caso.respuestas.reconoceComercio, origen: 'persona' };
  const delRelato = reconoceDelRelato(textoRelato(caso));
  return delRelato ? { valor: delRelato, origen: 'relato' } : null;
}

/** Comercio de las filas que entran a la carta (o de la primera candidata). */
export function comercioPrincipal(cobro: Cobro): string {
  const fila = cobro.movimientos.find(m => cobro.senalados.includes(m.n)) ?? cobro.movimientos[0];
  return fila?.comercio ?? 'este comercio';
}
