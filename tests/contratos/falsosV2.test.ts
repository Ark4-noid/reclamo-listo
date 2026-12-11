import { describe, expect, it, vi } from 'vitest';
import { Caso, type NuevoCaso, type RepositorioCasos, type Servicios, type TipoCaso } from '@/contracts';
import { casoEjemplo, casoV2Ejemplo, crearClasificadorFalso, crearContenedorFalso, crearRepositorioMemoria } from '@/fakes';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearRepositorioRedis } from '@/services/repositorioRedis';
import { crearMensajero } from '@/services/mensajero';
import { obtenerModuloTipo, registrarModuloTipo } from '@/services/tipos';
import { moduloDefecto } from '@/services/tipos/defecto';

const ahora = () => new Date('2026-12-12T15:00:00.000Z');
const imagen = { mime: 'image/png', bytes: new Uint8Array([1]) };
const datos = (tipo: TipoCaso): NuevoCaso => ({ tipo, persona: null, pais: 'MX',
  relatoEscrito: tipo === 'plazos' ? null : 'Mi compra tiene un problema.', boleta: { ...imagen, mime: 'image/png' }, audio: null });

describe('falsos v2', () => {
  it.each([
    ['ticket-tienda-centro.png', 'boleta'], ['cine-demo.png', 'suscripcion'],
    ['aero-demo-ad-214.png', 'pase_abordar'], ['banco-demo.png', 'estado_cuenta'],
  ] as const)('clasifica %s de forma determinista', async (nombreArchivo, tipo) => {
    const clasificar = crearClasificadorFalso({ suscripciones: true, vuelos: true, cobros: true });
    const entrada = { imagen, nombreArchivo };
    const resultado = await clasificar(entrada);
    expect(resultado).toMatchObject({ tipo, pais: 'MX', paisOrigen: 'documento' });
    expect(await clasificar(entrada)).toEqual(resultado);
  });

  it.each(['cine-demo.png', 'aero-demo-ad-214.png', 'banco-demo.png', 'paisaje.png'])('EV-08/83/95: %s va a otro con banderas apagadas', async nombreArchivo => {
    expect((await crearClasificadorFalso()({ imagen, nombreArchivo })).tipo).toBe('otro');
  });

  it('el contenedor conecta el clasificador y no llama servicios reales', async () => {
    const c = crearContenedorFalso({ ahora, correoSilencioso: true, banderasClasificacion: { vuelos: true } });
    expect((await c.clasificarDocumento({ imagen, nombreArchivo: 'AD 214' })).tipo).toBe('pase_abordar');
  });

  it.each(['plazos', 'retracto', 'vuelo', 'cobro'] as const)('el orquestador falso entrega %s desde su módulo sin enviar nada', async tipo => {
    const anterior = obtenerModuloTipo(tipo);
    const procesar = vi.fn(async () => {
      const c = casoV2Ejemplo(tipo);
      const cambios = { pais: c.pais, relato: c.relato, boleta: c.boleta, hechos: c.hechos, derecho: c.derecho,
        normas: c.normas, canal: c.canal, carta: c.carta, revision: c.revision, escalamiento: c.escalamiento,
        plazos: c.plazos, vuelo: c.vuelo, cobro: c.cobro };
      return { estado: tipo === 'plazos' ? 'plazos_guardados' as const : 'listo_para_aprobar' as const, cambios };
    });
    registrarModuloTipo({ ...moduloDefecto, tipo, datosFaltantes: () => [], validarCarta: () => [], procesar });
    try {
    const c = crearContenedorFalso({ ahora, correoSilencioso: true });
    const caso = await c.servicios.casos.crear(datos(tipo));
    const corrida = await c.servicios.casos.iniciarCorrida(caso.id);
    if (corrida.resultado !== 'iniciada') throw new Error('No inició');
    const enviar = vi.spyOn(c.servicios.correo, 'enviar');
    await c.procesarCaso(caso.id, corrida.runId, c.servicios);
    const resultado = await c.servicios.casos.leer(caso.id);
    expect(resultado).toMatchObject({ tipo, estado: tipo === 'plazos' ? 'plazos_guardados' : 'listo_para_aprobar', persona: null });
    expect(Caso.safeParse(resultado).success).toBe(true);
    expect(enviar).not.toHaveBeenCalled();
    expect(procesar).toHaveBeenCalledOnce();
    } finally { registrarModuloTipo(anterior); }
  });

  it('los casos Redis anteriores reciben los valores por defecto al leer', async () => {
    const almacen = crearAlmacenMemoria(ahora);
    const { tipo, plazos, vuelo, cobro, ...viejo } = casoEjemplo();
    void tipo; void plazos; void vuelo; void cobro;
    await almacen.set(`caso:${viejo.id}`, JSON.stringify(viejo), { ex: 3600 });
    const repo = crearRepositorioRedis(almacen, { ahora });
    expect(await repo.leer(viejo.id)).toMatchObject({ tipo: 'defecto', plazos: [], vuelo: null, cobro: null });
  });

  it.each(['memoria', 'redis'] as const)('cierre de plazos atómico en %s, con evento y reapertura', async variante => {
    const repo: RepositorioCasos = variante === 'memoria'
      ? crearRepositorioMemoria({ ahora })
      : crearRepositorioRedis(crearAlmacenMemoria(ahora), { ahora });
    const caso = await repo.crear(datos('plazos'));
    const inicio = await repo.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    const plazos = casoV2Ejemplo('plazos').plazos;
    const cerrado = await repo.cerrarCorrida(caso.id, inicio.runId, { estado: 'plazos_guardados', cambios: { plazos } });
    expect(cerrado.estado).toBe('plazos_guardados');
    expect((await repo.leerEventos(caso.id)).map(e => e.tipo)).toEqual(['caso.estado', 'caso.plazos_guardados']);
    await expect(repo.cerrarCorrida(caso.id, inicio.runId, { estado: 'plazos_guardados', cambios: {} })).rejects.toThrow();
    expect((await repo.iniciarCorrida(caso.id)).resultado).toBe('iniciada');
  });

  it.each(['real', 'falso'] as const)('el mensajero %s rechaza identidad incompleta antes de PDF/correo', async variante => {
    const c = crearContenedorFalso({ ahora, correoSilencioso: true });
    const ejemplo = casoV2Ejemplo('defecto');
    const servicios: Servicios = { ...c.servicios, casos: { ...c.servicios.casos,
      leer: async () => ejemplo,
      tomarCandadoEnvio: async () => 'candado',
      soltarCandadoEnvio: async () => undefined,
    } };
    const enviar = vi.spyOn(servicios.correo, 'enviar');
    const pdf = vi.spyOn(servicios.pdf, 'generar');
    const aprobar = variante === 'real'
      ? crearMensajero({ buzonDemo: 'buzon@example.com', permitidos: [], urlBase: 'https://reclamo.example.com' }).aprobarYEnviar
      : c.aprobarYEnviar;
    await expect(aprobar(ejemplo.id, 1, servicios)).rejects.toMatchObject({ codigo: 'FALTA_PERSONA' });
    expect(enviar).not.toHaveBeenCalled();
    expect(pdf).not.toHaveBeenCalled();
  });
});
