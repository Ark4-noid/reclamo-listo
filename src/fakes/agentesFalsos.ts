import type { Agentes } from '@/agents/tipos';
import { Boleta, type Caso, type Contexto } from '@/contracts';
import { analisisPorReglas } from '@/legal';
import { monedaDe } from '@/lib/paises';
import { obtenerModuloTipo } from '@/services/tipos';
import { canalDeRespaldo } from '@/services/tipos/defecto/respaldos';
import { resultadoEjemplo } from './casoEjemplo';
import { estadoCuentaDemo } from '@/services/tipos/cobro/demo';
import { documentoDemo, estadoCuentaDemoImagen, paseDemo, paseDemoSinFecha } from './imagenesDemo';

/** Solo sustituye las E/S del equipo: las reglas y ganchos del módulo siguen siendo reales. */
export function crearAgentesFalsos(caso: Caso): Agentes {
  return {
    // El estado de cuenta de demo también se reconoce por su contenido: otra imagen de demo (ticket, pase,
    // suscripción) no trae movimientos, como no los traería al leerla el lector real.
    ...(caso.tipo === 'cobro' ? { lectorMovimientos: async ({ imagen }: { imagen: { bytes: Uint8Array } }, c: Contexto) => {
      // La imagen de demo trae año y fecha de corte impresos (30 de noviembre de 2026): la lectura falsa los trae igual.
      const demo = documentoDemo(imagen.bytes);
      if (demo === 'estado_cuenta') return estadoCuentaDemoImagen(c.hoy);
      return demo ? { legible: false, movimientos: [], fechaCorte: null } : estadoCuentaDemo(c.hoy);
    } } : {}),
    // El pase de demo se reconoce por su contenido (medidas), igual que lo leería el Lector real.
    lector: async ({ imagen, pais }, c) => (!caso.boleta && documentoDemo(imagen.bytes) === 'pase_abordar' ? paseDemo(c.hoy, paseDemoSinFecha(imagen.bytes))
      : Boleta.parse({ ...(caso.boleta ?? resultadoEjemplo(undefined, c.hoy).boleta), paisDetectado: pais, moneda: monedaDe(pais) })),
    escucha: async (e, c) => ({ ...(caso.relato ?? resultadoEjemplo(undefined, c.hoy).relato),
      transcripcion: e.relatoEscrito ?? resultadoEjemplo(undefined, c.hoy).relato.transcripcion }),
    derechos: async ({ hechos }, c) => analisisPorReglas(hechos, c.hoy),
    detective: async ({ tienda, pais }) => canalDeRespaldo(tienda, pais),
    redactor: async (e, c) => obtenerModuloTipo(caso.tipo).cartaDePlantilla({ ...caso, hechos: e.hechos, derecho: e.derecho },
      { hoy: c.hoy, version: e.version, nombre: e.nombre }),
    revisor: async () => ({ aprobada: true, problemas: [], indicaciones: null }),
  };
}
