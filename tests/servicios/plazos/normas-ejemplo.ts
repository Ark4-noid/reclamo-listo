// Tabla de normas de ejemplo para las pruebas del núcleo de plazos. mx-art77 y mx-art93 son las
// reales de la base de México; mx-art56 y las de Chile tienen la forma de la tabla verificada de
// L0 (src/legal/plazos.ts, PR #53). Cuando L0 esté en main, estas pruebas usan su tabla.
import { BASE_MX } from '@/legal';
import type { NormaPlazo } from '@/services/plazos/calcular';

const deBase = (id: string): NormaPlazo => {
  const n = BASE_MX.find(x => x.id === id);
  if (!n) throw new Error(`falta ${id} en BASE_MX`);
  return { id: n.id, pais: 'MX', ley: n.ley, articulo: n.articulo, cita: n.cita, fuenteUrl: n.fuenteUrl };
};

const LFPC = 'Ley Federal de Protección al Consumidor';
const LEY_19496 = 'Ley N.º 19.496';

export const NORMAS_EJEMPLO: readonly NormaPlazo[] = [
  {
    id: 'mx-art56', pais: 'MX', ley: LFPC, articulo: 'artículo 56',
    cita: `artículo 56 de la ${LFPC}`, fuenteUrl: 'https://www.ordenjuridico.gob.mx/Documentos/Federal/wo120869.doc',
  },
  deBase('mx-art77'),
  deBase('mx-art93'),
  {
    id: 'cl-art3bis', pais: 'CL', ley: LEY_19496, articulo: 'artículo 3.º bis',
    cita: `artículo 3.º bis de la ${LEY_19496}`, fuenteUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=1160403&idParte=10239814',
  },
  {
    id: 'cl-art20', pais: 'CL', ley: LEY_19496, articulo: 'artículo 20',
    cita: `artículo 20 de la ${LEY_19496}`, fuenteUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=1160403&idParte=10239857',
  },
  {
    id: 'cl-art21', pais: 'CL', ley: LEY_19496, articulo: 'artículo 21',
    cita: `artículo 21 de la ${LEY_19496}`, fuenteUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=1160403&idParte=10239858',
  },
];
