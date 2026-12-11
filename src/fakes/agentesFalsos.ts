import type { Agentes } from '@/agents/tipos';
import { Boleta, type Caso, type Contexto } from '@/contracts';
import { analisisPorReglas } from '@/legal';
import { monedaDe } from '@/lib/paises';
import { obtenerModuloTipo } from '@/services/tipos';
import { canalDeRespaldo } from '@/services/tipos/defecto/respaldos';
import { resultadoEjemplo } from './casoEjemplo';
import { estadoCuentaDemo } from './estadoCuentaDemo';
import { documentoDemo, paseDemo, paseDemoSinFecha } from './imagenesDemo';

/** Solo sustituye las E/S del equipo: las reglas y ganchos del módulo siguen siendo reales. */
export function crearAgentesFalsos(caso: Caso): Agentes {
  return {
    ...(caso.tipo === 'cobro' ? { lectorMovimientos: async (_e: unknown, c: Contexto) => estadoCuentaDemo(c.hoy) } : {}),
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
