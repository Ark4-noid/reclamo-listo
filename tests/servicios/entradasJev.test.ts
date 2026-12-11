import { describe, expect, it, vi } from 'vitest';
vi.mock('ai', () => ({ generateObject: vi.fn() }));
import { generateObject, type LanguageModel } from 'ai';
import { z } from 'zod';
import type { Clasificacion, Contenedor } from '@/contracts';
import { crearJevFalso, type GuionJev } from '@/fakes/jevFalso';
import { clasificarConTope, crearClasificadorReal, SalidaClasificador } from '@/services/entradas/clasificador';
import type { PrepararImagenJev } from '@/services/entradas/imagenJev';
import type { RepositorioEntradas } from '@/services/entradas/persistencia';
import { crearServicioEntradas } from '@/services/entradas/servicio';

const foto = { mime: 'image/png' as const, bytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]) };
const CLAUDE: Clasificacion = {
  tipo: 'boleta', confianza: 0.93, pais: 'MX', paisOrigen: 'documento', senales: ['Moneda MXN'], resumen: 'Ticket de Tienda Demo',
};
const RAPIDO_INVENTADO = { decision: 'usado', tipo: 'pase_abordar', confianza: 1, ms: 1 } as const;
const preparar: PrepararImagenJev = async ({ bytes }) => ({ bytes, formato: 'png', ancho: 800, alto: 600 });
const BANDERAS = {
  SUSCRIPCIONES: false, VUELOS: true, COBROS: false, PLAZOS: false,
  PAISES_HABILITADOS: ['MX' as const], PLAZOS_PAISES: ['MX' as const], COBROS_PAISES: ['MX' as const],
};

describe('Claude nunca ve ni escribe el rastro de Jev', () => {
  it('el esquema que recibe el modelo no tiene rapido', async () => {
    vi.mocked(generateObject).mockResolvedValue({ object: CLAUDE } as Awaited<ReturnType<typeof generateObject>>);
    await crearClasificadorReal({} as LanguageModel)({ imagen: foto }, new AbortController().signal);
    const { schema } = vi.mocked(generateObject).mock.calls[0]![0] as unknown as { schema: typeof SalidaClasificador };
    expect(schema).toBe(SalidaClasificador);
    expect(Object.keys(schema.shape)).not.toContain('rapido');
    expect(JSON.stringify(z.toJSONSchema(schema))).not.toContain('rapido');
  });

  it('un rapido que venga del modelo o de un clasificador inyectado se descarta', async () => {
    const r = await clasificarConTope(async () => ({ ...CLAUDE, rapido: RAPIDO_INVENTADO }), { imagen: foto });
    expect(r).toEqual(CLAUDE);
  });
});

describe('servicio de entradas con el clasificador rápido', () => {
  function servicio(guion: GuionJev | null, banderas = BANDERAS) {
    const claude = vi.fn(async () => CLAUDE);
    const repo = { crear: vi.fn(async (_: unknown, clasificacion: Clasificacion) => ({ id: 'entrada-1', clasificacion })) };
    const jev = guion ? { consultar: crearJevFalso(guion), preparar } : null;
    const s = crearServicioEntradas({
      repo: repo as unknown as RepositorioEntradas, clasificar: claude, banderas, contenedor: {} as Contenedor, jev,
    });
    return { s, claude, repo };
  }

  it('Jev seguro decide el tipo sin llamar a Claude y el rastro queda guardado', async () => {
    const { s, claude, repo } = servicio({ opcion: 'pase_de_abordar', confianza: 0.95 });
    const r = await s.crear(foto, 'ticket.jpg', 'America/Mexico_City');
    expect(claude).not.toHaveBeenCalled();
    expect(r.clasificacion).toMatchObject({
      tipo: 'pase_abordar', confianza: 0.95, pais: 'MX', paisOrigen: 'zona_horaria',
      rapido: { decision: 'usado', tipo: 'pase_abordar', confianza: 0.95 },
    });
    expect(repo.crear.mock.calls[0]![1]).toEqual(r.clasificacion);
  });

  it('las banderas de camino (R18) se aplican igual al tipo que diga Jev', async () => {
    const { s, claude } = servicio({ opcion: 'pase_de_abordar', confianza: 0.95 }, { ...BANDERAS, VUELOS: false });
    const r = await s.crear(foto, 'ticket.jpg');
    expect(claude).not.toHaveBeenCalled();
    expect(r.clasificacion).toMatchObject({ tipo: 'otro', confianza: 0 });
  });

  it('si Jev duda, clasifica Claude y el rastro lo cuenta', async () => {
    const { s, claude } = servicio({ opcion: 'boleta_o_ticket', confianza: 0.5 });
    const r = await s.crear(foto, 'ticket.jpg');
    expect(claude).toHaveBeenCalledOnce();
    expect(r.clasificacion).toEqual({ ...CLAUDE, rapido: { decision: 'duda', tipo: 'boleta', confianza: 0.5, ms: expect.any(Number) } });
  });

  it('sin Jev (bandera apagada o sin clave) todo queda como hoy', async () => {
    const { s, claude } = servicio(null);
    const r = await s.crear(foto, 'ticket.jpg');
    expect(claude).toHaveBeenCalledOnce();
    expect(r.clasificacion).toEqual(CLAUDE);
  });
});
