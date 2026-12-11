// Tabla de normas que usa el cálculo de plazos: las verificadas por L0 (src/legal/plazos.ts) y las
// de México que ya vivían en la base (mx-art77, mx-art92, mx-art93). Solo datos: no se inventa
// ninguna norma aquí, se eligen de las tablas de src/legal.
import { BASE_MX } from '@/legal/base.mx';
import { NORMAS_PLAZOS } from '@/legal/plazos';
import type { NormaPlazo } from './calcular';

const DE_LA_BASE_MX = ['mx-art77', 'mx-art92', 'mx-art93'] as const;

function aNormaPlazo(n: NormaPlazo): NormaPlazo {
  return { id: n.id, pais: n.pais, ley: n.ley, articulo: n.articulo, cita: n.cita, fuenteUrl: n.fuenteUrl };
}

export const NORMAS_TABLA: readonly NormaPlazo[] = [
  ...NORMAS_PLAZOS.map(aNormaPlazo),
  ...DE_LA_BASE_MX.map(id => {
    const n = BASE_MX.find(x => x.id === id);
    if (!n) throw new Error(`normas: falta ${id} en BASE_MX`);
    return aNormaPlazo(n);
  }),
];
