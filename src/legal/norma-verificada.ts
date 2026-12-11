// Forma común de las normas de la v2 (corte L0, docs/spec/v2/L0-verificacion.md).
// Sigue la forma de `Norma` de src/contracts, pero el id es de texto: los ids nuevos
// (mx-art56, cl-art3bis, mx-lac47bis-vi, …) todavía no están en el enum `NormaId`; los agrega C0.
// Cada norma se cotejó con el texto oficial: `citaTextual` es un fragmento corto de ese texto.
import type { Fecha, Norma, Pais } from '@/contracts';

export type NormaVerificada = Omit<Norma, 'id' | 'escenarios' | 'requiere'> & {
  id: string;
  pais: Pais;
  /** Fragmento corto y literal del texto oficial que respalda el resumen. */
  citaTextual: string;
  /** Versión del texto leída (última reforma que consta en la fuente). */
  version: string;
  /** Enlace https al texto oficial que se leyó. */
  fuenteUrl: string;
  /** Fecha ISO en que se cotejó con el texto oficial. */
  verificadoEl: Fecha;
  /**
   * Condiciones del texto oficial que limitan el resumen y que el producto debe modelar o mostrar
   * antes de presentar el plazo como cierto (R11, R13). Ausente si no hay.
   */
  salvedades?: readonly string[];
};

/** Día en que el corte L0 cotejó estas normas con el texto oficial. */
export const VERIFICADO_L0 = '2026-12-11';

// Fuentes oficiales que se pudieron leer el 11-12-2026. La Cámara de Diputados
// (diputados.gob.mx) no aceptó conexiones; se usó Orden Jurídico Nacional (Secretaría de Gobernación).
export const FUENTE_OJN_LFPC = 'https://www.ordenjuridico.gob.mx/Documentos/Federal/wo120869.doc';
export const FUENTE_OJN_LAC = 'https://www.ordenjuridico.gob.mx/Documentos/Federal/wo83106.doc';
// LTOSF: la Condusef publica el texto de la Cámara de Diputados con la última reforma (DOF 14-11-2025).
export const FUENTE_LTOSF = 'https://www.condusef.gob.mx/documentos/marco_legal/LTOSF.pdf';

// Chile: Biblioteca del Congreso Nacional (LeyChile), con el artículo exacto (`idParte`).
// La Ley 19.496 vigente es el texto refundido del DFL 3 de 2019 (idNorma 1160403).
export const leyChile = (idNorma: number, idParte: number): string =>
  `https://www.bcn.cl/leychile/navegar?idNorma=${idNorma}&idParte=${idParte}`;
