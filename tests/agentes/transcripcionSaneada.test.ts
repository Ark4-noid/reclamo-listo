import { afterEach, describe, expect, it, vi } from 'vitest';
import { crearEscucha } from '@/agents/escucha';
import { BOLETA, crearContenedorFalso, RELATO } from '@/fakes';
import { crearAgentesFalsos } from '@/fakes/agentesFalsos';
import { ErrorAgente, ErrorReclamo, type Relato, type Servicios } from '@/contracts';
import { crearRepositorioMemoria } from '@/fakes/repositorioMemoria';
import { crearRepositorioRedis } from '@/services/repositorioRedis';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { obtenerModuloTipo, registrarModuloTipo } from '@/services/tipos';
import { moduloDefecto } from '@/services/tipos/defecto';
import { crearOrquestador } from '@/orchestrator/orquestador';
import { modeloEnOrden, textoDe } from './simulados';

const original = obtenerModuloTipo('cobro');
afterEach(() => { registrarModuloTipo(original); vi.restoreAllMocks(); });
const RAW = 'Mi tarjeta SECRETO_NUMERO pertenece a SECRETO_TITULAR y tiene SECRETO_SALDO.';
const SAFE = 'Me hicieron un cobro que no reconozco en mi compra.';
const audio = { mime: 'audio/webm', bytes: new Uint8Array([7, 8, 9]) };
const ahora = () => new Date('2026-12-12T15:00:00Z');
const tiempos = { tope: 5000, reserva: 0 };

describe.each(['memoria', 'redis'] as const)('transcripción en el límite común (%s)', variante => {
  it.each([false, true])('Escucha real, caché y consumidor posterior; gancho=%s', async conGancho => {
    for (const fallaModelo of [false, true]) {
      const sanear = vi.fn(() => SAFE);
      let recuperada: string | null = null;
      let posterior: Relato | undefined;
      registrarModuloTipo({ ...moduloDefecto, tipo: 'cobro', datosFaltantes: () => [],
        ...(conGancho ? { sanearTextoPersona: sanear } : {}),
        procesar: async (caso, c) => {
          let relato: Relato;
          try {
            relato = await c.llamar('escucha', tiempos, a => a.escucha({ audio: c.insumos.audio, relatoEscrito: null, pais: caso.pais! }));
          } catch {
            relato = { ...RELATO, transcripcion: c.insumos.transcripcionRecuperada()! };
          }
          recuperada = c.insumos.transcripcionRecuperada();
          c.guardarParcial({ relato });
          await c.emitir({ tipo: 'agente.resultado', agente: 'escucha', texto: relato.transcripcion, datos: [] });
          await c.llamar('cruce', tiempos, a => a.cruce!({ relato, boleta: BOLETA, pais: 'MX' }));
          throw new ErrorReclamo('COBRO_NO_ENCONTRADO');
        } });
      const almacen = crearAlmacenMemoria(ahora);
      const casos = variante === 'memoria' ? crearRepositorioMemoria({ ahora }) : crearRepositorioRedis(almacen, { ahora });
      const transcribir = vi.fn(async () => RAW);
      const servicios: Servicios = { ...crearContenedorFalso({ ahora, correoSilencioso: true }).servicios, casos, transcripcion: { transcribir } };
      const caso = await casos.crear({ tipo: 'cobro', pais: 'MX', persona: null, relatoEscrito: null,
        boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio });
      const corrida = await casos.iniciarCorrida(caso.id);
      if (corrida.resultado !== 'iniciada') throw new Error('No inició');
      const { transcripcion: _transcripcion, ...objeto } = RELATO;
      void _transcripcion;
      const modelo = modeloEnOrden(fallaModelo ? { error: new Error(RAW) } : { objeto });
      const agentes = { ...crearAgentesFalsos(caso), escucha: crearEscucha(modelo),
        cruce: vi.fn(async (e: { relato: Relato }) => { posterior = e.relato; throw new ErrorReclamo('COBRO_NO_ENCONTRADO'); }) };
      const logs: string[] = [];
      const consola = vi.spyOn(console, 'info').mockImplementation(() => {});
      await crearOrquestador(agentes, { registrar: linea => logs.push(linea) })(caso.id, corrida.runId, servicios);
      const esperado = conGancho ? SAFE : RAW;
      expect(transcribir).toHaveBeenCalledWith(audio, expect.any(AbortSignal));
      expect(modelo.doGenerateCalls).toHaveLength(1);
      expect(textoDe(modelo.doGenerateCalls[0]!)).toContain(esperado);
      expect(recuperada).toBe(esperado);
      expect(posterior?.transcripcion).toBe(esperado);
      expect((await casos.leer(caso.id))?.relato?.transcripcion).toBe(esperado);
      const eventos = await casos.leerEventos(caso.id);
      expect(eventos).toContainEqual(expect.objectContaining({ tipo: 'agente.resultado', texto: esperado }));
      if (conGancho) {
        expect(sanear).toHaveBeenCalledExactlyOnceWith(RAW);
        expect(textoDe(modelo.doGenerateCalls[0]!)).not.toContain('SECRETO');
        expect(JSON.stringify([await casos.leer(caso.id), eventos])).not.toContain('SECRETO');
        for (const clave of almacen.claves()) expect(JSON.stringify(await almacen.get(clave))).not.toContain('SECRETO');
      }
      expect(logs.join('\n')).not.toContain('SECRETO');
      expect(JSON.stringify(consola.mock.calls)).not.toContain('SECRETO');
      if (fallaModelo) expect(logs.join('\n')).toMatch(/escucha\s+\d+ ms\s+falló: ERROR_INTERNO/);
    }
  });

  it.each(['transcriptor', 'gancho', 'llamar', 'flujo'] as const)('el error de %s nunca imprime contenido original', async origen => {
    const proveedor = () => Object.assign(new Error(RAW), { name: 'AI_APICallError', statusCode: 502,
      responseHeaders: { 'x-request-id': 'req_011CZgRKP9aBcDeFgHiJkLmN' }, responseBody: RAW });
    let recuperada: string | null | undefined;
    registrarModuloTipo({ ...moduloDefecto, tipo: 'cobro', datosFaltantes: () => [],
      sanearTextoPersona: () => { if (origen === 'gancho') throw new Error(RAW); return SAFE; },
      procesar: async (_caso, c) => {
        if (origen === 'flujo') throw proveedor();
        try {
          await c.llamar('escucha', tiempos, async a => {
            if (origen === 'llamar') throw new ErrorAgente('ERROR_INTERNO', { seRecupera: true, mensaje: RAW, causa: proveedor() });
            return a.escucha({ audio: c.insumos.audio, relatoEscrito: null, pais: 'MX' });
          });
        } finally { recuperada = c.insumos.transcripcionRecuperada(); }
        throw new ErrorReclamo('COBRO_NO_ENCONTRADO');
      } });
    const casos = variante === 'memoria' ? crearRepositorioMemoria({ ahora }) : crearRepositorioRedis(crearAlmacenMemoria(ahora), { ahora });
    const modelo = modeloEnOrden({ error: new Error('No debería recibir texto') });
    const servicios: Servicios = { ...crearContenedorFalso({ ahora, correoSilencioso: true }).servicios, casos,
      transcripcion: { transcribir: async () => { if (origen === 'transcriptor') throw proveedor(); return RAW; } } };
    const caso = await casos.crear({ tipo: 'cobro', pais: 'MX', persona: null, relatoEscrito: null,
      boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio });
    const corrida = await casos.iniciarCorrida(caso.id);
    if (corrida.resultado !== 'iniciada') throw new Error('No inició');
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await crearOrquestador({ ...crearAgentesFalsos(caso), escucha: crearEscucha(modelo) })(caso.id, corrida.runId, servicios);
    expect(JSON.stringify([info.mock.calls, error.mock.calls, warn.mock.calls, await casos.leer(caso.id), await casos.leerEventos(caso.id)])).not.toContain('SECRETO');
    expect(info).toHaveBeenCalled();
    if (origen !== 'gancho') {
      const registros = JSON.stringify(info.mock.calls);
      expect(registros).toContain('AI_APICallError');
      expect(registros).toContain('http=502 peticion=req_011CZgRKP9aBcDeFgHiJkLmN');
    }
    expect(modelo.doGenerateCalls).toHaveLength(0);
    if (origen !== 'flujo') expect(recuperada).toBeNull();
  });
});
