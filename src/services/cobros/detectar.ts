import type { Anomalia } from '@/contracts';
import { RECONOCE_COMERCIO, type MovimientoCentavos, type ResultadoDeteccionCobros, type ResultadoViaCobro } from './tipos';
import { campos, diasEntre, error, fechaValida, normalizar, objeto, propia, textoSeguro, ultimosValidos } from './validacion';

const MONEDAS = { MXN: true, CLP: true } as const;
const ORIGENES = { relato: true, persona: true } as const;
const CAMPOS_MOVIMIENTO = ['n', 'fecha', 'comercio', 'comercioNormalizado', 'montoCentavos', 'moneda', 'fechaCorte', 'ultimosCuatro'];

function compatibles(a: MovimientoCentavos, b: MovimientoCentavos): boolean {
  return normalizar(a.comercioNormalizado) === normalizar(b.comercioNormalizado) &&
    a.moneda === b.moneda && a.montoCentavos === b.montoCentavos;
}
function duplicados(a: MovimientoCentavos, b: MovimientoCentavos): boolean {
  return compatibles(a, b) && Math.abs(diasEntre(a.fecha, b.fecha)) <= 3;
}

/** Uses extracted rows and structured narrative signals; never infers wrongdoing. */
export function detectarAnomalias(entrada: unknown, hoy: string): ResultadoDeteccionCobros {
  const fallar = (codigo: string, campo: string, mensaje: string): ResultadoDeteccionCobros =>
    ({ deteccion: null, error: error(codigo, campo, mensaje) });
  if (!fechaValida(hoy)) return fallar('FECHA_INVALIDA', 'hoy', 'Indica hoy como una fecha AAAA-MM-DD válida.');
  if (!objeto(entrada)) return fallar('DATO_INVALIDO', 'entrada', 'Indica los movimientos extraídos.');
  const extra = campos(entrada, ['movimientos', 'senal', 'senalados', 'ultimosCuatro']);
  if (extra) return { deteccion: null, error: extra };
  if (!ultimosValidos(entrada.ultimosCuatro)) return fallar('DATO_SENSIBLE', 'ultimosCuatro', 'Aceptamos solo los últimos cuatro dígitos.');
  if (!Array.isArray(entrada.movimientos) || entrada.movimientos.length > 40) {
    return fallar('DATO_INVALIDO', 'movimientos', 'Indica un máximo de 40 movimientos.');
  }
  if (!entrada.movimientos.length) return fallar('CAPTURA_SIN_MOVIMIENTOS', 'movimientos', 'No encontramos cobros; sube una captura con fecha, comercio y monto.');
  const posiciones = new Set<number>();
  const movimientos: MovimientoCentavos[] = [];
  for (const fila of entrada.movimientos) {
    if (!objeto(fila)) return fallar('DATO_INVALIDO', 'movimientos', 'Cada movimiento debe ser una fila válida.');
    const extraFila = campos(fila, CAMPOS_MOVIMIENTO);
    if (extraFila) return { deteccion: null, error: extraFila };
    if (!Number.isSafeInteger(fila.n) || (fila.n as number) < 0 || (fila.n as number) > 999 || posiciones.has(fila.n as number)) {
      return fallar('DATO_INVALIDO', 'n', 'Las posiciones deben ser enteros únicos entre 0 y 999.');
    }
    posiciones.add(fila.n as number);
    if (!fechaValida(fila.fecha) || (fila.fechaCorte !== undefined && !fechaValida(fila.fechaCorte))) {
      return fallar('FECHA_INVALIDA', 'fecha', 'Las fechas deben ser AAAA-MM-DD válidas.');
    }
    if (fila.fecha > hoy || (typeof fila.fechaCorte === 'string' && fila.fechaCorte > hoy)) {
      return fallar('FECHA_FUTURA', 'fecha', 'La operación y el corte no pueden ser posteriores a hoy.');
    }
    if (typeof fila.fechaCorte === 'string' && fila.fechaCorte < fila.fecha) {
      return fallar('FECHA_INCOHERENTE', 'fechaCorte', 'El corte no puede ser anterior a la operación.');
    }
    if (!textoSeguro(fila.comercio) || !textoSeguro(fila.comercioNormalizado) || !ultimosValidos(fila.ultimosCuatro)) {
      return fallar('DATO_SENSIBLE', 'comercio', 'Usa nombres de comercio de hasta 80 caracteres, sin números de cuenta o tarjeta, y solo los últimos cuatro dígitos.');
    }
    if (!propia(MONEDAS, fila.moneda) || !Number.isSafeInteger(fila.montoCentavos)) {
      return fallar('DATO_INVALIDO', 'montoCentavos', 'Usa MXN o CLP y dinero en centavos enteros seguros.');
    }
    if ((fila.montoCentavos as number) > 0) movimientos.push({
      n: fila.n as number, fecha: fila.fecha, comercio: fila.comercio,
      comercioNormalizado: fila.comercioNormalizado, montoCentavos: fila.montoCentavos as number,
      moneda: fila.moneda, ...(fila.fechaCorte === undefined ? {} : { fechaCorte: fila.fechaCorte as string }),
      ...(fila.ultimosCuatro === undefined ? {} : { ultimosCuatro: fila.ultimosCuatro as string }),
    });
  }
  if (!movimientos.length) return fallar('CAPTURA_SIN_MOVIMIENTOS', 'movimientos', 'No encontramos cargos positivos en la captura.');
  movimientos.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.n - b.n));
  let senal: Record<string, unknown> | undefined;
  if (entrada.senal !== undefined) {
    if (!objeto(entrada.senal)) return fallar('DATO_INVALIDO', 'senal', 'Indica un comercio o un monto para buscar el cobro.');
    senal = entrada.senal;
    const extraSenal = campos(senal, ['comercio', 'montoCentavos']);
    if (extraSenal) return { deteccion: null, error: extraSenal };
    if ((senal.comercio === undefined && senal.montoCentavos === undefined) ||
      (senal.comercio !== undefined && !textoSeguro(senal.comercio)) ||
      (senal.montoCentavos !== undefined && (!Number.isSafeInteger(senal.montoCentavos) || (senal.montoCentavos as number) <= 0))) {
      return fallar('DATO_INVALIDO', 'senal', 'Indica un comercio sin datos sensibles o un monto positivo en centavos.');
    }
  }
  const manual = entrada.senalados;
  if (manual !== undefined && (!Array.isArray(manual) || manual.length < 1 || manual.length > 5 ||
    new Set(manual).size !== manual.length || manual.some(n => !Number.isSafeInteger(n) || !movimientos.some(m => m.n === n)))) {
    return fallar('DATO_INVALIDO', 'senalados', 'Elige entre una y cinco filas de cargos positivos, sin repetir.');
  }
  const anomalias: Anomalia[] = [];
  const repetidos = new Set<number>();
  for (let i = 0; i < movimientos.length; i++) {
    const a = movimientos[i]!;
    for (const b of movimientos.slice(i + 1)) {
      if (!compatibles(a, b)) continue;
      const dias = diasEntre(a.fecha, b.fecha);
      if (dias <= 3) {
        repetidos.add(b.n);
        anomalias.push({ tipo: 'duplicado', movimientos: [a.n, b.n], confianza: dias === 0 ? 'alta' : 'media',
          texto: `Filas ${a.n} y ${b.n}: mismo comercio normalizado, importe y moneda; ${dias} días de diferencia.` });
      } else if (dias >= 27 && dias <= 33 && a.fecha.slice(0, 7) !== b.fecha.slice(0, 7)) {
        anomalias.push({ tipo: 'recurrente', movimientos: [a.n, b.n], confianza: 'media',
          texto: `Filas ${a.n} y ${b.n}: mismo comercio, importe y moneda en meses distintos, a ${dias} días; ¿es una suscripción? Mira Cancela a tiempo.` });
      }
    }
  }
  const coincidencias = senal ? movimientos.filter(m =>
    (typeof senal.comercio === 'string' && [m.comercio, m.comercioNormalizado].some(c => normalizar(c) === normalizar(senal.comercio as string))) ||
    (senal.montoCentavos !== undefined && m.montoCentavos === senal.montoCentavos)) : [];
  if (senal && !coincidencias.length && !manual) {
    return { deteccion: null, error: { ...error('COBRO_NO_ENCONTRADO', 'senal', '¿Cuál de estos cobros es? Elige una de las filas extraídas.'), movimientos } };
  }
  const elegidos = manual as number[] | undefined;
  const senaladas = movimientos.filter(m => elegidos ? elegidos.includes(m.n) : coincidencias.some(c => c.n === m.n));
  for (const m of senaladas) {
    const exacto = senal?.montoCentavos === m.montoCentavos;
    anomalias.push({ tipo: 'senalado', movimientos: [m.n], confianza: elegidos || exacto ? 'alta' : 'media',
      texto: `Fila ${m.n}: ${elegidos ? 'seleccionada por la persona' : exacto ? 'el importe coincide exactamente con el señalado' : 'el comercio coincide con el señalado'}.` });
  }
  // Manual selection wins. Otherwise claim only extra copies, never both copies of a duplicate.
  const seleccion = elegidos ? senaladas : senal ? senaladas.filter(m => repetidos.has(m.n) ||
    !senaladas.some(otra => otra.n !== m.n && duplicados(m, otra))) : movimientos.filter(m => repetidos.has(m.n));
  if (new Set(seleccion.map(m => m.moneda)).size > 1) {
    return fallar('MONEDA_INCONSISTENTE', 'senalados', 'Elige cargos de una sola moneda; no se suman MXN y CLP.');
  }
  const total = seleccion.reduce((suma, m) => suma + BigInt(m.montoCentavos), 0n);
  if (seleccion.length > 5 || total > BigInt(Number.MAX_SAFE_INTEGER)) {
    return fallar('SELECCION_INVALIDA', 'senalados', 'Elige hasta cinco cargos cuyo total sea un entero seguro en centavos.');
  }
  return { deteccion: { movimientos, anomalias, senalados: seleccion.map(m => m.n), montoReclamadoCentavos: Number(total) }, error: null };
}

export function resolverViaCobro(entrada: unknown): ResultadoViaCobro {
  const fallar = (codigo: string, mensaje: string): ResultadoViaCobro =>
    ({ resultado: null, error: error(codigo, 'reconoceComercio', mensaje) });
  if (!objeto(entrada)) return fallar('DATO_INVALIDO', 'Indica si le compraste al comercio.');
  const extra = campos(entrada, ['reconoceComercio', 'origen']);
  if (extra) return { resultado: null, error: extra };
  if (entrada.reconoceComercio == null) return fallar('FALTA_RECONOCE_COMERCIO', '¿Le compraste algo al comercio?');
  if (!propia(RECONOCE_COMERCIO, entrada.reconoceComercio) ||
    (entrada.origen !== undefined && !propia(ORIGENES, entrada.origen))) return fallar('DATO_INVALIDO', 'Indica si, no o no_seguro y un origen válido.');
  const incierto = entrada.reconoceComercio === 'no_seguro';
  return { resultado: {
    via: entrada.reconoceComercio === 'si' ? 'comercio' : 'banco',
    viaOrigen: incierto ? 'por_defecto' : (entrada.origen as 'relato' | 'persona' | undefined) ?? 'relato',
    texto: incierto ? 'Como no estás seguro, usamos la vía del banco para cuidar el plazo más corto.' :
      entrada.reconoceComercio === 'si' ? 'Pide al comercio que devuelva el cobro indebido.' : 'Solicita al banco la aclaración del cargo que no reconoces.',
  }, error: null };
}
