// Textos de la entrada única (docs/spec/v2/01-flujo.md §2 y boceto, pantallas 1 a 3).
import { BellRing, CreditCard, Plane, ReceiptText, type LucideIcon } from 'lucide-react';
import type { Pais } from '@/contracts';
import type { TipoElegible } from './motorEntrada';

export const TITULO_INICIO = '¿Qué te pasó hoy?';
/** La palabra del título que va en cursiva (libro de marca 2.0). */
export const TITULO_INICIO_DESTACADA = 'pasó';
/** Lo que dice Escucha, asomado a la tarjeta de entrada. */
export const FRASE_ESCUCHA = 'Cuéntamelo como a una amiga. Yo armo el reclamo con el equipo.';
export const BAJADA_INICIO =
  'Un ticket de algo que salió malo, una prueba gratis que te van a cobrar, un vuelo cancelado. Lo leemos, lo escribimos y lo enviamos cuando tú lo apruebes.';
export const FRASE_CONFIANZA = 'Sin cuenta, sin banco, sin contraseñas.';
export const FRASE_APROBACION = 'No enviamos ningún reclamo sin que tú lo apruebes.';
/** La foto se sube al elegirla: se dice antes de elegirla. */
export const AYUDA_SUBIDA = 'Al elegirla, subimos tu foto para leerla.';
export const AYUDA_ORDEN = 'Leemos tu foto para saber qué es. Puedes subirla antes o después de contarnos.';
export const FORMATO_NO_LEGIBLE = 'Ese formato no lo podemos leer. Toma una captura de pantalla de la foto.';
export const LEYENDO = 'Leyendo tu foto…';
export const PAIS_NO_HABILITADO = 'Por ahora atendemos compras hechas en México';

/** Lo que aparece según el documento (01 §2.3). */
export const POR_TIPO: Readonly<Record<TipoElegible, { titulo: string; bajada: string; boton: string }>> = {
  boleta: {
    titulo: '¿Qué pasó con tu compra?',
    bajada: 'Ya leímos tu foto. Con tu relato tenemos todo: empezamos solos y puedes deshacer.',
    boton: 'Hacer mi reclamo',
  },
  suscripcion: {
    titulo: 'Te avisamos antes de que te cobren',
    bajada: 'Ya leímos tu captura. Calculamos la fecha del cobro y dejamos lista la solicitud para cancelar.',
    boton: 'Seguir',
  },
  pase_abordar: {
    titulo: '¿Qué pasó con tu vuelo?',
    bajada: 'Ya leímos tu pase. Cuéntanos qué pasó con el vuelo y empezamos.',
    boton: 'Hacer mi reclamo',
  },
  estado_cuenta: {
    titulo: '¿Cuál cobro no reconoces?',
    bajada: 'Ya leímos tu estado de cuenta. Dinos qué cobro no reconoces y empezamos.',
    boton: 'Hacer mi reclamo',
  },
};

/** Ejemplo del relato según el tipo ya elegido o clasificado; neutro mientras aún no se sabe. Datos ficticios. */
export const EJEMPLO_RELATO: Readonly<Record<TipoElegible, string>> = {
  boleta: 'Ejemplo: El 21 de noviembre compré una pantalla. A las dos semanas dejó de encender. Quiero que me la cambien.',
  suscripcion: 'Ejemplo: Me inscribí a una prueba gratis y no quiero que me cobren cuando termine.',
  pase_abordar: 'Ejemplo: Mi vuelo del 21 de noviembre salió con cinco horas de retraso y no nos dieron alimentos. Quiero que me compensen.',
  estado_cuenta: 'Ejemplo: En mi estado de cuenta aparece dos veces un cargo del 21 de noviembre, pero compré una sola vez. Quiero que me devuelvan el cargo repetido.',
};
export const EJEMPLO_RELATO_NEUTRO = 'Ejemplo: Qué pasó, cuándo fue y qué quieres que hagan.';

export function ejemploRelato(tipo: TipoElegible | null): string {
  return tipo ? EJEMPLO_RELATO[tipo] : EJEMPLO_RELATO_NEUTRO;
}

/** Opciones de «¿Qué es esta foto?» y la lista «Qué puedes traer». */
export const TIPOS: Readonly<Record<TipoElegible, { opcion: string; detalle: string; traer: string; para: string; Icono: LucideIcon }>> = {
  boleta: { opcion: 'Un ticket o boleta', detalle: 'Algo que compré', traer: 'Ticket o boleta', para: 'Reclamo, garantía y retracto', Icono: ReceiptText },
  suscripcion: { opcion: 'Una suscripción', detalle: 'Me van a cobrar', traer: 'Correo de una prueba gratis', para: 'Te avisamos antes del cobro', Icono: BellRing },
  pase_abordar: { opcion: 'Un pase de abordar', detalle: 'Vuelo retrasado o cancelado', traer: 'Pase de abordar', para: 'Vuelo retrasado o cancelado', Icono: Plane },
  estado_cuenta: { opcion: 'Un estado de cuenta', detalle: 'Un cobro que no reconozco', traer: 'Estado de cuenta', para: 'Cobro repetido o que no reconoces', Icono: CreditCard },
};

export const NOMBRE_PAIS: Readonly<Record<Pais, string>> = { MX: 'México', CL: 'Chile' };
