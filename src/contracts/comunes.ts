import { z } from 'zod';

export const Pais = z.enum(['MX', 'CL']);
export type Pais = z.infer<typeof Pais>;
export const Moneda = z.enum(['MXN', 'CLP']);
export type Moneda = z.infer<typeof Moneda>;

// Los ids habilitan el contrato; la verificación y los textos legales los aporta L0.
export const NormaId = z.enum([
  'mx-art82', 'mx-art92', 'mx-art93', 'mx-art92ter', 'mx-art79', 'mx-art77', 'mx-art7',
  'cl-art20', 'cl-art21', 'cl-art12', 'cl-art3e',
  'mx-art56', 'cl-art3bis',
  'mx-lac47bis-v-a', 'mx-lac47bis-v-b', 'mx-lac47bis-vi', 'mx-lac47bis-pago',
  'mx-ltosf23-plazo', 'mx-ltosf23-dictamen', 'mx-ltosf23-buro',
  'cl-ley20009-aviso', 'cl-ley20009-respaldo', 'cl-ley20009-restitucion',
]);
export type NormaId = z.infer<typeof NormaId>;
