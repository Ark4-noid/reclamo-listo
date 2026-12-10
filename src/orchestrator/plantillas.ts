// Carta de plantilla: el respaldo del Redactor (docs/spec/03-agentes.md §8). No usa modelo.
// Usa los mismos bloques deterministas y pasa por `validarCarta` como cualquier otra carta;
// si no pasa, la corrida termina en CARTA_NO_VALIDA y no se envía nada.
import type { AnalisisDerecho, Carta, CartaDePlantilla, Escenario, Fecha, Hechos, Norma, Peticion, Problema } from '@/contracts';
import { armarCarta } from './bloques';
import { fechasPermitidas, revisarTextoLibre } from './validadores';

/** Texto fijo de cada tipo de problema. */
export const FALLA_FIJA: Readonly<Record<Problema, string>> = {
  no_funciona: 'El producto dejó de funcionar.',
  falla_intermitente: 'El producto presenta fallas que impiden su uso normal.',
  llego_danado: 'El producto llegó dañado.',
  distinto_a_lo_ofrecido: 'El producto no corresponde a lo ofrecido.',
  incompleto: 'El producto llegó incompleto.',
  otro: 'El producto presenta una falla que impide su uso normal.',
};

/** Cómo se nombra cada petición dentro de una frase. */
export const PETICION_TEXTO: Readonly<Record<Peticion, string>> = {
  cambio: 'el cambio del producto por uno nuevo',
  devolucion_dinero: 'la devolución del dinero que pagué',
  reparacion: 'la reparación del producto sin costo',
};

export const ASUNTO_FIJO = 'Reclamo por producto con falla';
const MAX_ASUNTO = 120;
const MAX_PARRAFO_FALLA = 500;

function conPunto(texto: string): string {
  const limpio = texto.trim().replace(/\s+/g, ' ');
  return /[.!?…]$/.test(limpio) ? limpio : `${limpio}.`;
}

/**
 * El párrafo de la falla. No copia `problemaDetalle` a ciegas: primero lo pasa por la lista negra y
 * los filtros de datos personales, instrucciones, enlaces, citas, importes y fechas. Si falla
 * cualquiera, o viene vacío, usa el texto fijo del tipo de problema.
 */
export function fallaSegura(hechos: Hechos, extra: readonly (Fecha | null)[] = []): string {
  const detalle = hechos.problemaDetalle.trim();
  if (detalle.length < 10) return FALLA_FIJA[hechos.problema];
  const texto = conPunto(detalle);
  // Sin normas: el relato no puede traer artículos ni leyes a la carta.
  const problemas = revisarTextoLibre(texto, hechos, [], fechasPermitidas(hechos, extra));
  return problemas.length === 0 && texto.length <= MAX_PARRAFO_FALLA ? texto : FALLA_FIJA[hechos.problema];
}

/** El párrafo de la petición: texto fijo por petición y escenario. */
export function peticionDePlantilla(escenario: Escenario, peticion: Peticion): string {
  switch (escenario) {
    case 'dentro_de_plazo':
      return `Por lo anterior, solicito ${PETICION_TEXTO[peticion]}.`;
    case 'revisar_garantia':
      return `Solicito que me indiquen la garantía que cubre este producto y que se haga efectiva mediante ${PETICION_TEXTO[peticion]}.`;
    case 'fuera_de_alcance':
      return 'Solicito que revisen mi caso y me propongan una solución.';
  }
}

/** «Reclamo por {producto}», o el asunto fijo si el nombre del producto no pasa los filtros o no cabe. */
export function asuntoDePlantilla(hechos: Hechos): string {
  const asunto = `Reclamo por ${hechos.producto.trim()}`;
  if (asunto.length > MAX_ASUNTO) return ASUNTO_FIJO;
  return revisarTextoLibre(asunto, hechos, [], fechasPermitidas(hechos)).length === 0 ? asunto : ASUNTO_FIJO;
}

export type EntradaPlantilla = {
  hechos: Hechos;
  derecho: AnalisisDerecho;
  normas: Norma[];
  nombre: string;
  version: number;
  /** Fecha de la carta: la de la corrida. */
  hoy: Fecha;
  /** Nombre del canal encontrado por el Detective. Por defecto, «Atención a clientes de {tienda}». */
  destinatario?: string | null;
};

/**
 * Carta estándar. Además de lo que pide el contrato `CartaDePlantilla`, necesita la fecha de la
 * carta (`Carta.fecha` es obligatoria) y acepta el destinatario.
 */
export function cartaDePlantilla(e: EntradaPlantilla): Carta {
  const normas = e.derecho.escenario === 'fuera_de_alcance' ? [] : e.normas;
  return armarCarta({
    hechos: e.hechos,
    normas,
    asunto: asuntoDePlantilla(e.hechos),
    parrafoFalla: fallaSegura(e.hechos, [e.hoy]),
    parrafoPeticion: peticionDePlantilla(e.derecho.escenario, e.derecho.peticionRecomendada),
    version: e.version,
    fecha: e.hoy,
    origen: 'plantilla',
    destinatario: e.destinatario,
  });
}

/** La misma plantilla con la firma exacta del contrato, para quien ya conoce la fecha de la corrida. */
export function plantillaConFecha(hoy: Fecha, destinatario: string | null = null): CartaDePlantilla {
  return e => cartaDePlantilla({ ...e, hoy, destinatario });
}
