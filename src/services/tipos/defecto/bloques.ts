// Bloques deterministas de la carta (docs/spec/03-agentes.md §6.5): los datos de la compra y lo que
// dispone la ley los escribe el código, tanto en la carta del Redactor como en la de plantilla.
import type { Carta, Fecha, Hechos, Norma, NormaId } from '@/contracts';
import { fechaLarga, montoConMoneda } from '@/lib/fechas';
import { PAISES } from '@/lib/paises';
import { revisarDatosPersonales, revisarEnlaces } from './filtros';

export const MAX_BLOQUE_COMPRA = 400;
export const MAX_BLOQUE_LEY = 900;
const MAX_NORMAS_CITADAS = 4;

/** El folio se escribe solo si no parece un dato personal (tarjeta, RUT, RFC) ni un enlace. */
export function folioSeguro(folio: string | null): string | null {
  const limpio = folio?.trim() ?? '';
  if (limpio.length === 0) return null;
  if (revisarDatosPersonales(limpio).length > 0 || revisarEnlaces(limpio).length > 0) return null;
  return limpio;
}

/**
 * Qué se compró, cuándo, dónde, por cuánto y con qué folio. Si el texto no cabe en el tope de
 * `Carta.bloqueCompra`, deja fuera primero el folio y después la entrega.
 */
export function armarBloqueCompra(hechos: Hechos): string {
  const comprobante = PAISES[hechos.pais].comprobante;
  const folio = folioSeguro(hechos.folio);
  const compra =
    `El ${fechaLarga(hechos.fechaCompra)} compré en ${hechos.tienda.trim()} el siguiente producto: ${hechos.producto.trim()}` +
    (hechos.precio === null ? '' : `, por ${montoConMoneda(hechos.precio, hechos.moneda)}`);
  const conFolio = folio === null ? '' : `, según ${comprobante === 'boleta' ? 'la boleta' : 'el ticket'} con folio ${folio}`;
  const entrega = hechos.fechaRecepcionSupuesta
    ? ''
    : hechos.fechaRecepcion === hechos.fechaCompra
      ? ' El producto me fue entregado ese mismo día.'
      : ` El producto me fue entregado el ${fechaLarga(hechos.fechaRecepcion)}.`;

  const variantes = [`${compra}${conFolio}.${entrega}`, `${compra}.${entrega}`, `${compra}.`];
  return variantes.find(v => v.length <= MAX_BLOQUE_COMPRA) ?? variantes[variantes.length - 1]!;
}

function minusculaInicial(texto: string): string {
  return texto.charAt(0).toLowerCase() + texto.slice(1);
}

// El resumen del art. 93 nombra al art. 92: solo se cita junto a él.
const EXIGE_JUNTO_A: Partial<Record<NormaId, NormaId>> = { 'mx-art93': 'mx-art92' };

function fraseDeNorma(norma: Norma, anterior: Norma | undefined): string {
  const sujeto = anterior && anterior.ley === norma.ley ? `El ${norma.articulo}` : `El ${norma.cita}`;
  return `${sujeto} dispone que ${minusculaInicial(norma.resumen.trim())}`;
}

function redactarLey(normas: Norma[]): string {
  return normas.map((n, i) => fraseDeNorma(n, normas[i - 1])).join(' ');
}

/**
 * Citas y resúmenes de la base, con el texto exacto de `Norma.cita` y `Norma.resumen`.
 * Devuelve también las normas que quedaron escritas: si el bloque no cabe en el tope de
 * `Carta.bloqueLey`, deja fuera las últimas (las de apoyo). Sin normas, el bloque es null.
 */
export function armarBloqueLey(normas: readonly Norma[]): { texto: string | null; citadas: NormaId[] } {
  const ids = new Set(normas.map(n => n.id));
  let usadas = normas.filter((n, i) => {
    const junto = EXIGE_JUNTO_A[n.id];
    return normas.findIndex(o => o.id === n.id) === i && (junto === undefined || ids.has(junto));
  }).slice(0, MAX_NORMAS_CITADAS);
  while (usadas.length > 0 && redactarLey(usadas).length > MAX_BLOQUE_LEY) usadas = usadas.slice(0, -1);
  // Al recortar pudo quedar una norma sin la que la acompaña.
  usadas = usadas.filter(n => {
    const junto = EXIGE_JUNTO_A[n.id];
    return junto === undefined || usadas.some(o => o.id === junto);
  });
  if (usadas.length === 0) return { texto: null, citadas: [] };
  return { texto: redactarLey(usadas), citadas: usadas.map(n => n.id) };
}

export function destinatarioPorDefecto(tienda: string): string {
  return `Atención a clientes de ${tienda.trim()}`.slice(0, 160);
}

/**
 * Completa una `Carta` a partir de lo único que no es dato fijo: el asunto y los dos párrafos.
 * La usan el Redactor (con lo que escribió el modelo) y la plantilla.
 */
export function armarCarta(e: {
  hechos: Hechos;
  normas: readonly Norma[];
  asunto: string;
  parrafoFalla: string;
  parrafoPeticion: string;
  version: number;
  fecha: Fecha;
  origen: Carta['origen'];
  destinatario?: string | null;
}): Carta {
  const ley = armarBloqueLey(e.normas);
  return {
    asunto: e.asunto.trim(),
    destinatario: e.destinatario?.trim() || destinatarioPorDefecto(e.hechos.tienda),
    bloqueCompra: armarBloqueCompra(e.hechos),
    bloqueLey: ley.texto,
    parrafoFalla: e.parrafoFalla.trim(),
    parrafoPeticion: e.parrafoPeticion.trim(),
    plazoRespuestaDiasHabiles: 5,
    normasCitadas: ley.citadas,
    version: e.version,
    fecha: e.fecha,
    origen: e.origen,
  };
}
