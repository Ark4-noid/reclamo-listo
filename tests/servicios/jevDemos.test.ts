// Los cuatro documentos de demo, con el navegador en Santiago y en Ciudad de México (ocho casos), por el camino
// completo del servicio: imagen real del repo, preparación con sharp, petición a un Jev falso que reconoce la imagen
// recibida y decisión del motor de la entrada. Es el mismo guion de la prueba real del PR.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Clasificacion, Contenedor, TipoDocumento } from '@/contracts';
import { ENTRADA_INICIAL, paisNoHabilitado, vista } from '@/components/entrada/motorEntrada';
import { crearJevFalso } from '@/fakes/jevFalso';
import { documentoDemo } from '@/fakes/imagenesDemo';
import { OPCIONES_JEV } from '@/services/entradas/jev';
import type { RepositorioEntradas } from '@/services/entradas/persistencia';
import { crearServicioEntradas } from '@/services/entradas/servicio';

const DOCUMENTOS = [
  ['demo/mx/ticket-coppel.png', 'boleta'],
  ['demo/vuelo/pase-abordar-aero-demo.png', 'pase_abordar'],
  ['demo/mx/estado-cuenta-banco-demo.png', 'estado_cuenta'],
  ['demo/suscripcion/bienvenida-cine-demo.png', 'suscripcion'],
] as const;
const ZONAS = ['America/Santiago', 'America/Mexico_City'] as const;
const CASOS = DOCUMENTOS.flatMap(([ruta, tipo]) => ZONAS.map(zona => [ruta, tipo, zona] as const));

const BANDERAS = {
  SUSCRIPCIONES: true, VUELOS: true, COBROS: true, PLAZOS: true,
  PAISES_HABILITADOS: ['MX' as const], PLAZOS_PAISES: ['MX' as const], COBROS_PAISES: ['MX' as const],
};
const CONFIG = { suscripciones: true, plazos: true, vuelos: true, cobros: true, paisesHabilitados: ['MX'] as const };

/** Jev falso que mira la imagen que de verdad recibió: por sus medidas reconoce el documento de demo. */
const jevQueMira = crearJevFalso(peticion => {
  const { assets } = peticion as { assets: Record<string, { data_base64: string }> };
  const bytes = new Uint8Array(Buffer.from(Object.values(assets)[0]!.data_base64, 'base64'));
  const tipo = documentoDemo(bytes);
  const opcion = Object.entries(OPCIONES_JEV).find(([, o]) => o.tipo === tipo)?.[0] ?? 'otro';
  return { opcion, confianza: 0.97, pais: 'mexico', confianzaPais: 0.96 };
});

describe('documentos de demo × zona horaria con Jev seguro de tipo y país', () => {
  // La primera carga de sharp, en frío y con la suite en paralelo, puede pasar el tope de 3 s de Jev: se precalienta.
  beforeAll(async () => {
    const { default: sharp } = await import('sharp');
    await sharp(readFileSync(DOCUMENTOS[0][0])).metadata();
  }, 30_000);

  it.each(CASOS)('%s (%s) en %s: tipo de Jev, MX por documento, sin «¿Dónde fue?»', { timeout: 15_000 }, async (ruta, tipo, zona) => {
    const claude = vi.fn(async (): Promise<Clasificacion> => { throw new Error('No debería llamarse'); });
    const repo = { crear: vi.fn(async (_: unknown, clasificacion: Clasificacion) => ({ id: 'e1', clasificacion })) };
    const servicio = crearServicioEntradas({
      repo: repo as unknown as RepositorioEntradas, clasificar: claude, banderas: BANDERAS, contenedor: {} as Contenedor,
      jev: { consultar: jevQueMira },
    });
    const { clasificacion } = await servicio.crear({ mime: 'image/png', bytes: new Uint8Array(readFileSync(ruta)) }, 'ticket.jpg', zona);
    expect(claude).not.toHaveBeenCalled();
    expect(clasificacion).toMatchObject({
      tipo: tipo satisfies TipoDocumento, pais: 'MX', paisOrigen: 'documento',
      rapido: { decision: 'usado', tipo, pais: 'MX' },
    });
    const estado = { ...ENTRADA_INICIAL, foto: { fase: 'leida' as const, turno: 1, entradaId: 'e1', clasificacion } };
    expect(paisNoHabilitado(estado, CONFIG)).toBe(false);
    expect(vista(estado, CONFIG)).toBe('inicio');
  });
});
