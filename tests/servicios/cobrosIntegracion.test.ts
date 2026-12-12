import { afterEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { Caso, CorridaObsoleta, Escalamiento, ResumenCaso, type TipoCaso } from '@/contracts';
import { crearAgentesFalsos } from '@/fakes/agentesFalsos';
import { casoV2Ejemplo } from '@/fakes/casosV2Ejemplo';
import { crearContenedorFalso } from '@/fakes';
import { crearRepositorioMemoria } from '@/fakes/repositorioMemoria';
import { crearOrquestador } from '@/orchestrator/orquestador';
import { crearRepositorioRedis } from '@/services/repositorioRedis';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearMensajero } from '@/services/mensajero';
import { crearServicioPdf } from '@/services/pdf';
import { resumenDeCaso } from '@/services/resumen';
import { obtenerModuloTipo, registrarModuloTipo, type ModuloTipo } from '@/services/tipos';
import { moduloDefecto } from '@/services/tipos/defecto';
import { mayusculasExentas } from '@/services/tipos/defecto/validadores';
import { TRAMITE, bajadaEscalamiento } from '@/components/escalamiento/tramite';
import { ORGANISMO } from '@/components/textos';

const ahora = () => new Date('2026-12-12T15:00:00Z');
const originales = ['cobro', 'defecto', 'vuelo', 'plazos'].map(tipo => obtenerModuloTipo(tipo as TipoCaso));
afterEach(() => { originales.forEach(registrarModuloTipo); vi.restoreAllMocks(); });
const nuevo = (tipo: TipoCaso) => ({ tipo, pais: 'MX' as const, persona: { nombre: 'Persona Demo', correo: 'persona@example.com' },
  relatoEscrito: 'Reclamo de demostración.', boleta: { mime: 'image/png' as const, bytes: new Uint8Array([1, 2]) }, audio: null });
function cambios(tipo: TipoCaso) {
  const c = casoV2Ejemplo(tipo);
  return { pais: c.pais, relato: c.relato, boleta: c.boleta, hechos: c.hechos, derecho: c.derecho,
    normas: c.normas, canal: c.canal, carta: c.carta, revision: c.revision, escalamiento: c.escalamiento,
    plazos: c.plazos, vuelo: c.vuelo, cobro: c.cobro };
}
function modulo(tipo: TipoCaso, politicas: Pick<ModuloTipo, 'conservaImagen' | 'adjuntaImagen'> = {}) {
  registrarModuloTipo({ ...moduloDefecto, tipo, ...politicas, datosFaltantes: () => [], validarCarta: () => [] });
}

describe('EV-91: imagen en el cierre atómico', () => {
  it.each(['memoria', 'redis'] as const)('%s: éxito, error y cierre inválido u obsoleto', async variante => {
    expect(obtenerModuloTipo('cobro')).toMatchObject({ conservaImagen: false, adjuntaImagen: false });
    const almacen = crearAlmacenMemoria(ahora);
    const repo = variante === 'memoria' ? crearRepositorioMemoria({ ahora }) : crearRepositorioRedis(almacen, { ahora });
    for (const falla of [false, true]) {
      const caso = await repo.crear(nuevo('cobro'));
      const inicio = await repo.iniciarCorrida(caso.id);
      if (inicio.resultado !== 'iniciada') throw new Error('No inició');
      const error = { estado: 'error' as const, error: { codigo: 'ERROR_INTERNO' as const, mensaje: 'Fallo', agente: null } };
      await expect(repo.cerrarCorrida(caso.id, 'otra-corrida', error)).rejects.toBeInstanceOf(CorridaObsoleta);
      await expect(repo.cerrarCorrida(caso.id, inicio.runId, { estado: 'listo_para_aprobar', cambios: {} })).rejects.toThrow();
      expect(await repo.leerBoleta(caso.id)).not.toBeNull();
      await repo.cerrarCorrida(caso.id, inicio.runId, falla ? error : { estado: 'listo_para_aprobar', cambios: cambios('cobro') });
      expect(await repo.leerBoleta(caso.id)).toBeNull();
      if (variante === 'redis') expect(await almacen.get(`caso:${caso.id}:boleta`)).toBeNull();
      expect((await repo.leerEventos(caso.id)).at(-1)?.tipo).toBe(falla ? 'caso.error' : 'caso.listo');
    }
  });

  it.each(['defecto', 'vuelo', 'plazos'] as const)('%s conserva imagen por defecto; la política también sirve a otros módulos', async tipo => {
    const repo = crearRepositorioRedis(crearAlmacenMemoria(ahora), { ahora });
    const caso = await repo.crear(nuevo(tipo));
    const inicio = await repo.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    await repo.cerrarCorrida(caso.id, inicio.runId, { estado: 'error', error: { codigo: 'ERROR_INTERNO', mensaje: 'Fallo', agente: null } });
    expect(await repo.leerBoleta(caso.id)).not.toBeNull();
    modulo(tipo, { conservaImagen: false });
    const segunda = await repo.iniciarCorrida(caso.id);
    if (segunda.resultado !== 'iniciada') throw new Error('No reinició');
    await repo.cerrarCorrida(caso.id, segunda.runId, { estado: 'error', error: { codigo: 'ERROR_INTERNO', mensaje: 'Fallo', agente: null } });
    expect(await repo.leerBoleta(caso.id)).toBeNull();
  });

  it.each(['ok', 'fallo', 'sensible'] as const)('orquestador %s usa lector ligado con un argumento y borra la imagen', async salida => {
    const c = crearContenedorFalso({ ahora, correoSilencioso: true });
    const repo = c.servicios.casos;
    const caso = await repo.crear(nuevo('cobro'));
    const agentes = crearAgentesFalsos(caso);
    const lector = vi.fn(agentes.lectorMovimientos!);
    if (salida === 'sensible') lector.mockResolvedValue({ legible: true, fechaCorte: null,
      movimientos: [{ n: 1, fecha: '2026-12-12', comercio: '4'.repeat(16), comercioNormalizado: 'DEMO', monto: 1, moneda: 'MXN' }] });
    registrarModuloTipo({ ...moduloDefecto, tipo: 'cobro', conservaImagen: false, adjuntaImagen: false,
      datosFaltantes: () => [], validarCarta: () => [], procesar: async (_caso, ctx) => {
        expect(ctx.agentes.lectorMovimientos).toHaveLength(1);
        const lectura = await ctx.llamar('lector', { tope: 1000, reserva: 0 }, equipo => equipo.lectorMovimientos!({ imagen: ctx.insumos.imagen!, pais: 'MX' }));
        if (salida === 'sensible') expect(lectura.movimientos[0]!.comercio).toBe('•'.repeat(12) + '4444');
        if (salida === 'fallo') throw new Error('Falla de módulo');
        return { estado: 'listo_para_aprobar', cambios: cambios('cobro') };
      } });
    const inicio = await repo.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    await crearOrquestador({ ...agentes, lectorMovimientos: lector }, { registrar: () => {} })(caso.id, inicio.runId, c.servicios);
    expect(lector).toHaveBeenCalledOnce();
    expect(lector.mock.calls[0]).toHaveLength(2);
    expect((await repo.leer(caso.id))?.estado).toBe(salida === 'fallo' ? 'error' : 'listo_para_aprobar');
    expect(await repo.leerBoleta(caso.id)).toBeNull();
  });
});

describe('EV-92 y escalamiento ampliado', () => {
  it.each(['real', 'falso'] as const)('mensajero %s respeta adjuntaImagen y conserva el comportamiento previo', async variante => {
    for (const tipo of ['cobro', 'defecto', 'vuelo'] as const) {
      modulo(tipo, tipo === 'cobro' ? { adjuntaImagen: false } : {});
      const c = crearContenedorFalso({ ahora, correoSilencioso: true });
      const repo = c.servicios.casos;
      const caso = await repo.crear(nuevo(tipo));
      const inicio = await repo.iniciarCorrida(caso.id);
      if (inicio.resultado !== 'iniciada') throw new Error('No inició');
      await repo.cerrarCorrida(caso.id, inicio.runId, { estado: 'listo_para_aprobar', cambios: cambios(tipo) });
      const leer = vi.spyOn(repo, 'leerBoleta');
      const enviar = vi.spyOn(c.servicios.correo, 'enviar');
      const aprobar = variante === 'real' ? crearMensajero({ buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [], urlBase: 'https://ejemplo.test' }).aprobarYEnviar : c.aprobarYEnviar;
      await aprobar(caso.id, 1, c.servicios);
      const carta = enviar.mock.calls.find(([m]) => m.claveIdempotencia.startsWith('correo:'))![0];
      // En un vuelo la foto es el pase de abordar: el adjunto se llama así, no «ticket».
      const foto = tipo === 'vuelo' ? 'pase' : 'ticket';
      expect(carta.adjuntos?.map(a => a.nombre)).toEqual(tipo === 'cobro' ? ['reclamo.pdf'] : ['reclamo.pdf', variante === 'real' ? `${foto}.png` : `${foto}.jpg`]);
      expect(leer).toHaveBeenCalledTimes(tipo === 'cobro' ? 0 : 1);
    }
  });

  it('CONDUSEF pasa contrato, resumen público, PDF y textos de pantalla sin alterar los anteriores', async () => {
    modulo('cobro');
    const escalamiento = Escalamiento.parse({ ...casoV2Ejemplo('cobro').escalamiento, organismo: 'CONDUSEF', via: 'condusef_portal' });
    const caso = Caso.parse({ ...casoV2Ejemplo('cobro'), escalamiento });
    expect(mayusculasExentas(caso.hechos!, []).has('CONDUSEF')).toBe(true);
    expect(ResumenCaso.safeParse(resumenDeCaso(caso, 'https://ejemplo.test')).success).toBe(true);
    expect((await PDFDocument.load(await crearServicioPdf().generar(caso))).getPageCount()).toBeGreaterThan(0);
    expect(TRAMITE.CONDUSEF.titulo).toContain('Condusef');
    expect(ORGANISMO.CONDUSEF.ante).toBe('ante Condusef');
    expect(bajadaEscalamiento(escalamiento, 'Banco Demo')).toContain('la presentas tú');
    expect(TRAMITE.PROFECO.titulo).toBe('Sigamos: tu queja ante Profeco está lista');
    expect(TRAMITE.SERNAC.titulo).toBe('Sigamos: tu reclamo ante el SERNAC está listo');
  });
});
