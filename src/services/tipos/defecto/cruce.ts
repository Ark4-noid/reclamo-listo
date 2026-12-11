// Cruce del Coordinador: arma `Hechos` con el relato y el comprobante (docs/spec/03-agentes.md §4,
// pasos 3 y 4). Es código: la boleta manda en tienda, fecha y monto; el relato manda en problema y
// petición. Las diferencias quedan en `discrepancias`.
import { ErrorAgente, type Boleta, type Cruce, type Contexto, type Fecha, type Hechos, type Pais, type Relato } from '@/contracts';
import { diasEntre, fechaLarga } from '@/lib/fechas';
import { PAISES, monedaDe, paisActivo } from '@/lib/paises';
import { plano } from './filtros';

const MAX_DISCREPANCIAS = 5;
export const PRODUCTO_SIN_NOMBRE = 'Producto del comprobante';

/**
 * Los tickets suelen venir en mayúsculas. Deja en mayúsculas las palabras cortas, que son siglas
 * (LED, 4K), y pasa las demás a tipo título: 'PANTALLA LED SMART' → 'Pantalla LED Smart'.
 */
export function normalizarProducto(descripcion: string): string {
  return descripcion
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/(?<![\p{L}\p{N}])\p{Lu}{4,}(?![\p{L}\p{N}])/gu, p => p.charAt(0) + p.slice(1).toLowerCase())
    .slice(0, 160);
}

/** Con varios productos en el comprobante: el que más se parece al que nombró la persona; si ninguno, el más caro. */
function elegirItem(boleta: Boleta, relato: Relato): Boleta['items'][number] | null {
  if (boleta.items.length <= 1) return boleta.items[0] ?? null;
  const palabras = plano(`${relato.producto ?? ''} ${relato.resumen}`).split(/[^a-z0-9]+/).filter(p => p.length >= 4);
  const puntos = (descripcion: string) => {
    const d = plano(descripcion);
    return palabras.filter(p => d.includes(p)).length;
  };
  const ordenados = [...boleta.items].sort((a, b) => puntos(b.descripcion) - puntos(a.descripcion) || (b.precio ?? 0) - (a.precio ?? 0));
  return ordenados[0] ?? null;
}

const entre = (f: Fecha | null, desde: Fecha, hasta: Fecha): f is Fecha =>
  f !== null && diasEntre(desde, f) >= 0 && diasEntre(f, hasta) >= 0;

export function cruzar(relato: Relato, boleta: Boleta, paisElegido: Pais, hoy: Fecha): Hechos {
  const discrepancias: string[] = [];
  const tienda = boleta.tienda?.trim() ?? '';
  if (!boleta.legible || tienda.length === 0) throw new ErrorAgente('BOLETA_ILEGIBLE', { seRecupera: false, agente: 'lector' });

  // País: el que eligió la persona, salvo que el comprobante indique otro con confianza alta y ese país esté activo.
  let pais = paisElegido;
  if (boleta.paisDetectado && boleta.paisDetectado !== paisElegido && boleta.confianza === 'alta' && paisActivo(boleta.paisDetectado)) {
    pais = boleta.paisDetectado;
    discrepancias.push(`Elegiste ${PAISES[paisElegido].nombre}, pero el comprobante es de ${PAISES[pais].nombre}. Usamos el del comprobante.`);
  }
  const moneda = monedaDe(pais);
  if (boleta.moneda && boleta.moneda !== moneda) {
    discrepancias.push(`El comprobante indica ${boleta.moneda}; la moneda de ${PAISES[pais].nombre} es ${moneda}.`);
  }

  // Fecha de compra: manda el comprobante. Una fecha futura es una mala lectura.
  const delTicket = boleta.fechaCompra && diasEntre(boleta.fechaCompra, hoy) >= 0 ? boleta.fechaCompra : null;
  const dicha = relato.fechaCompraDicha && diasEntre(relato.fechaCompraDicha, hoy) >= 0 ? relato.fechaCompraDicha : null;
  const fechaCompra = delTicket ?? dicha;
  if (!fechaCompra) throw new ErrorAgente('FALTA_FECHA', { seRecupera: false, agente: 'lector' });
  if (delTicket && dicha && delTicket !== dicha) {
    discrepancias.push(`El comprobante dice que compraste el ${fechaLarga(delTicket)}; contaste que fue el ${fechaLarga(dicha)}. Usamos la del comprobante.`);
  }

  // Recepción: la del comprobante, si la indica; si no, la que contó la persona; si no, la de compra.
  const entregaTicket = entre(boleta.fechaEntrega, fechaCompra, hoy) ? boleta.fechaEntrega : null;
  const entregaDicha = entre(relato.fechaRecepcionDicha, fechaCompra, hoy) ? relato.fechaRecepcionDicha : null;
  const fechaRecepcion = entregaTicket ?? entregaDicha ?? fechaCompra;
  if (entregaTicket && entregaDicha && entregaTicket !== entregaDicha) {
    discrepancias.push(`El comprobante indica la entrega el ${fechaLarga(entregaTicket)}; contaste que fue el ${fechaLarga(entregaDicha)}. Usamos la del comprobante.`);
  }

  const item = elegirItem(boleta, relato);
  if (boleta.items.length > 1 && item) {
    discrepancias.push(`El comprobante trae ${boleta.items.length} productos. Tomamos «${normalizarProducto(item.descripcion).slice(0, 80)}».`);
  }
  const producto = normalizarProducto(item?.descripcion || relato.producto || PRODUCTO_SIN_NOMBRE);
  const precio = item?.precio ?? (boleta.items.length <= 1 ? boleta.total : null);

  return {
    pais,
    tienda: tienda.slice(0, 120),
    producto,
    precio,
    moneda,
    fechaCompra,
    fechaRecepcion,
    fechaRecepcionSupuesta: entregaTicket === null && entregaDicha === null,
    fechaFalla: entre(relato.fechaFallaDicha, fechaCompra, hoy) ? relato.fechaFallaDicha : null,
    folio: boleta.folio?.trim() || null,
    problema: relato.problema,
    problemaDetalle: relato.problemaDetalle,
    peticion: relato.peticion,
    gestionesPrevias: relato.gestionesPrevias,
    // Consta la garantía si la persona la menciona o si el comprobante habla de ella.
    ofrecidoConGarantia: boleta.mencionaGarantia ? true : relato.ofrecidoConGarantia,
    discrepancias: discrepancias.slice(0, MAX_DISCREPANCIAS).map(d => d.slice(0, 200)),
  };
}

/** El cruce con la firma del contrato. No llama a ningún modelo. */
export const cruce: (e: Parameters<Cruce>[0], c: Pick<Contexto, 'hoy'>) => ReturnType<Cruce> = async (e, c) => cruzar(e.relato, e.boleta, e.pais, c.hoy);
