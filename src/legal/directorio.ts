// Directorio de tiendas conocidas. Fuente: docs/spec/03-agentes.md §6.4 y 04-base-legal.md §2.
// El Detective solo busca y abre los dominios de esta lista.
import type { Pais, TiendaConocida } from '@/contracts';

// `concilianet`: la tienda aparece en la muestra de empresas con convenio verificada el 10-12-2026
// (https://concilianet.profeco.gob.mx/Concilianet/proveedores_que_concilian.jsp). `false` significa
// «no la encontramos en la lista», no que no concilie.
//
// Respaldo de Coppel: confirmado el 10-12-2026 abriendo la fuente en un navegador. La página muestra
// «Comunícate a nuestros canales de atención · Correo · atencion@coppel.com». El dato lo pinta
// JavaScript: no está en el HTML que entrega el servidor, así que una descarga simple no lo ve.
export const DIRECTORIO: readonly TiendaConocida[] = [
  {
    pais: 'MX',
    nombres: ['coppel'],
    dominios: ['coppel.com', 'centrodeayuda.coppel.com'],
    respaldo: {
      tipo: 'correo',
      correo: 'atencion@coppel.com',
      nombreCanal: 'Atención a clientes Coppel',
      fuenteUrl: 'https://centrodeayuda.coppel.com/s/',
      verificadoEl: '2026-12-10',
    },
    concilianet: true,
  },
  { pais: 'MX', nombres: ['walmart', 'wal mart'], dominios: ['walmart.com.mx'], respaldo: null, concilianet: true },
  { pais: 'MX', nombres: ['liverpool'], dominios: ['liverpool.com.mx'], respaldo: null, concilianet: false },
  { pais: 'MX', nombres: ['elektra'], dominios: ['elektra.mx'], respaldo: null, concilianet: true },
  { pais: 'MX', nombres: ['amazon'], dominios: ['amazon.com.mx'], respaldo: null, concilianet: true },
  { pais: 'MX', nombres: ['mercado libre', 'mercadolibre'], dominios: ['mercadolibre.com.mx'], respaldo: null, concilianet: true },
  { pais: 'MX', nombres: ['home depot', 'homedepot'], dominios: ['homedepot.com.mx'], respaldo: null, concilianet: true },
];

/** Minúsculas, sin tildes y con cualquier signo convertido en espacio: 'Wal-Mart, S.A.' → 'wal mart s a'. */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Reconoce la tienda de un comprobante. La variante debe aparecer como palabra completa:
 * 'TIENDAS COPPEL S.A. DE C.V.' es Coppel; 'BanCoppel' no.
 */
export function buscarTienda(nombre: string, pais: Pais): TiendaConocida | null {
  const buscado = ` ${normalizar(nombre)} `;
  if (buscado.trim().length === 0) return null;
  return DIRECTORIO.find(t => t.pais === pais && t.nombres.some(n => buscado.includes(` ${n} `))) ?? null;
}
