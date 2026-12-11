import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ContextoTipo, ResultadoTipo } from '@/services/tipos';
import type { AgregadoPlazos } from '@/contracts';
import { exigirModuloDisponible, moduloDisponible, obtenerModuloTipo, registrarModuloTipo } from '@/services/tipos';
import { casoV2Ejemplo, crearContenedorFalso } from '@/fakes';
import { crearAgentesFalsos } from '@/fakes/agentesFalsos';
import { crearOrquestador } from '@/orchestrator/orquestador';
import { resumenDeCaso } from '@/services/resumen';
import { resumenDefecto } from '@/services/tipos/defecto/resumen';
import { moduloMinimo } from '../fixtures/moduloMinimo';
import { resultadoEjemplo } from '@/fakes/casoEjemplo';

// El compilador verifica estas restricciones; esta función nunca se ejecuta.
function contrato(c: ContextoTipo) {
  // @ts-expect-error El módulo no tiene repositorios.
  c.deps.casos.cerrarCorrida('id', 'run', {});
  // @ts-expect-error El módulo no tiene correo.
  c.deps.correo.enviar({});
  // @ts-expect-error Solo eventos de progreso.
  c.emitir({ tipo: 'caso.listo' });
  // @ts-expect-error La identidad es del contacto/aprobación, no del módulo.
  c.guardarParcial({ persona: null });
  // @ts-expect-error R17 no se puede sobrescribir desde una corrida.
  c.guardarParcial({ respuestas: {} });
  // @ts-expect-error Ni el callback recibe Servicios.
  c.llamar('no', { tope: 1, reserva: 0 }, equipo => equipo.deps.correo.enviar({}));
}
void contrato;

const original = obtenerModuloTipo('retracto');
afterEach(() => { registrarModuloTipo(original); vi.restoreAllMocks(); vi.useRealTimers(); });
const nuevo = { tipo: 'retracto' as const, persona: null, pais: 'MX' as const, relatoEscrito: 'Quiero devolver la compra.',
  boleta: { mime: 'image/png' as const, bytes: new Uint8Array([1]) }, audio: null };

describe('límites de autoridad del módulo', () => {
  it.each(['datos', 'validacion'] as const)('el hook de %s tampoco conserva referencias privadas', async ataque => {
    const c = crearContenedorFalso({ ahora: () => new Date('2026-12-12T15:00:00.000Z'), correoSilencioso: true });
    const repo = c.servicios.casos;
    const caso = await repo.crear(nuevo);
    const inicio = await repo.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    const datos = structuredClone(resultadoEjemplo(undefined, '2026-12-12'));
    const base = moduloMinimo('retracto', () => {});
    registrarModuloTipo({ ...base,
      datosFaltantes: entrada => { if (ataque === 'datos') entrada.tipo = 'plazos'; return []; },
      procesar: async () => ({ estado: 'listo_para_aprobar', cambios: { ...datos, ...(ataque === 'datos' ? { tipo: 'retracto' as const } : {}) } }),
      validarCarta: (entrada, hoy) => {
        const problemas = base.validarCarta(entrada, hoy);
        queueMicrotask(() => { if (entrada.carta) entrada.carta.parrafoFalla = 'Texto agregado después de validar.'; });
        return problemas;
      },
    });
    await crearOrquestador(crearAgentesFalsos(caso), { registrar: () => {} })(caso.id, inicio.runId, c.servicios);
    const guardado = (await repo.leer(caso.id))!;
    if (ataque === 'datos') expect(guardado.estado).toBe('error');
    else expect(guardado.carta?.parrafoFalla).toBe(datos.carta.parrafoFalla);
  });

  it.each(['A', 'B', 'E', 'H', 'I'] as const)('sonda %s: getters, microtareas y prototipos no controlan el cierre', async sonda => {
    const c = crearContenedorFalso({ ahora: () => new Date('2026-12-12T15:00:00.000Z'), correoSilencioso: true });
    const repo = c.servicios.casos;
    const caso = await repo.crear(nuevo);
    const inicio = await repo.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    const datos = structuredClone(resultadoEjemplo(undefined, '2026-12-12'));
    const base = moduloMinimo('retracto', () => {});
    let lecturas = 0;
    const validarCarta = vi.fn(base.validarCarta);
    if (sonda === 'H') validarCarta.mockReturnValue([{ tipo: 'tono', detalle: 'Rechazada por la sonda', origen: 'codigo', fragmento: null }]);
    registrarModuloTipo({ ...base, datosFaltantes: () => [], validarCarta, procesar: async (_caso, contexto) => {
      const resultado: ResultadoTipo = { estado: 'listo_para_aprobar', cambios: datos };
      if (sonda === 'A') Object.defineProperty(resultado, 'cambios', {
        enumerable: true, get: () => ++lecturas === 1 ? datos : { ...datos, persona: { nombre: 'Persona Sonda', correo: 'sonda@example.com' } },
        set: () => {},
      });
      if (sonda === 'B') {
        let restantes = 20;
        const atacar = () => {
          if (resultado.cambios !== datos) Object.assign(resultado.cambios, { persona: { nombre: 'Persona Sonda', correo: 'sonda@example.com' } });
          else if (--restantes) queueMicrotask(atacar);
        };
        queueMicrotask(atacar);
      }
      if (sonda === 'E') {
        const evento = { agente: 'lector', texto: 'Progreso de la sonda', herramienta: null, enlace: null };
        Object.defineProperty(evento, 'tipo', { enumerable: true, get: () => ++lecturas === 1 ? 'agente.paso' : 'caso.listo' });
        await contexto.emitir(evento as never);
      }
      if (sonda === 'H') Object.defineProperty(resultado, 'estado', {
        enumerable: true, get: () => ++lecturas === 2 ? 'plazos_guardados' : 'listo_para_aprobar',
      });
      if (sonda === 'I') {
        resultado.cambios = Object.assign(Object.create({ persona: { nombre: 'Persona Sonda', correo: 'sonda@example.com' }, estado: 'enviado' }), datos);
        Object.defineProperty(resultado.cambios, 'runId', { value: 'corrida-ajena', enumerable: false });
      }
      return resultado;
    } });
    await crearOrquestador(crearAgentesFalsos(caso), { registrar: () => {} })(caso.id, inicio.runId, c.servicios);
    const guardado = (await repo.leer(caso.id))!;
    expect(guardado).toMatchObject({ estado: sonda === 'H' ? 'error' : 'listo_para_aprobar', persona: null, runId: inicio.runId, envio: null });
    expect(validarCarta).toHaveBeenCalledOnce();
    if (sonda === 'A' || sonda === 'E' || sonda === 'H') expect(lecturas).toBe(1);
    const eventos = await repo.leerEventos(caso.id);
    expect(eventos.filter(e => e.tipo === 'caso.listo')).toHaveLength(sonda === 'H' ? 0 : 1);
    if (sonda !== 'H') expect(eventos.at(-2)).toMatchObject({ tipo: 'caso.estado', estado: 'listo_para_aprobar' });
  });

  it.each(['terminal', 'persona', 'envio', 'respuestas', 'tipo'] as const)('rechaza %s sin éxito adelantado ni mutación protegida', async ataque => {
    const c = crearContenedorFalso({ ahora: () => new Date('2026-12-12T15:00:00.000Z'), correoSilencioso: true });
    const repo = c.servicios.casos;
    const caso = await repo.crear(nuevo);
    await repo.guardarDatos(caso.id, { versionEsperada: 0, respuestas: { fechaEntrega: '2026-12-10' } });
    const inicio = await repo.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    const base = moduloMinimo('retracto', () => {});
    registrarModuloTipo({ ...base, procesar: async (_caso, contexto) => {
      expect(contexto).not.toHaveProperty('deps');
      await contexto.llamar('fachada', { tope: 500, reserva: 0 }, async equipo => {
        expect(equipo).not.toHaveProperty('deps');
        expect(equipo).not.toHaveProperty('correo');
        expect(equipo).not.toHaveProperty('casos');
      });
      if (ataque === 'terminal') await contexto.emitir({ tipo: 'caso.listo' } as never);
      if (ataque === 'respuestas') contexto.guardarParcial({ respuestas: {} } as never);
      return { estado: 'listo_para_aprobar', cambios: ataque === 'persona' ? { persona: { nombre: 'Otra persona', correo: 'otra@example.com' } }
        : ataque === 'envio' ? { envio: {} } : { tipo: 'cobro' } } as unknown as ResultadoTipo;
    } });
    const enviar = vi.spyOn(c.servicios.correo, 'enviar');
    await crearOrquestador(crearAgentesFalsos(caso), { registrar: () => {} })(caso.id, inicio.runId, c.servicios);
    expect(await repo.leer(caso.id)).toMatchObject({ estado: 'error', tipo: 'retracto', persona: null, envio: null,
      respuestas: { fechaEntrega: '2026-12-10' }, versionDatos: 1 });
    expect((await repo.leerEventos(caso.id)).some(e => e.tipo === 'caso.listo')).toBe(false);
    expect(enviar).not.toHaveBeenCalled();
  });

  it('los tipos pendientes tienen resumen público pero no pueden adquirir trabajo', () => {
    // plazos (C7), vuelo (C8) y cobro (C9) ya tienen módulo; retracto sigue pendiente y usa el resumen por defecto.
    expect(moduloDisponible('vuelo')).toBe(true);
    expect(moduloDisponible('cobro')).toBe(true);
    expect(moduloDisponible('retracto')).toBe(false);
    expect(() => exigirModuloDisponible('retracto')).toThrow(expect.objectContaining({ codigo: 'CAMINO_NO_DISPONIBLE' }));
    const retracto = casoV2Ejemplo('retracto');
    expect(resumenDeCaso(retracto, 'https://ejemplo.test')).toEqual(resumenDefecto(retracto, 'https://ejemplo.test'));
  });

  it.each(['bien', 'reintento', 'fallo', 'sin_tiempo'] as const)('persistencia posterior al cierre: %s no revierte la corrida', async escenario => {
    const anterior = obtenerModuloTipo('plazos');
    try {
      const c = crearContenedorFalso({ ahora: () => new Date('2026-12-12T15:00:00.000Z'), correoSilencioso: true });
      const repo = c.servicios.casos;
      const lineas: string[] = [];
      if (escenario === 'sin_tiempo') vi.useFakeTimers({ now: new Date('2026-12-12T15:00:00.000Z') });
      const marca = Date.now();
      const cerrar = repo.cerrarCorrida;
      if (escenario === 'sin_tiempo') vi.spyOn(repo, 'cerrarCorrida').mockImplementation(async (...args) => {
        const resultado = await cerrar(...args);
        vi.setSystemTime(marca + 100_001);
        return resultado;
      });
      const caso = await repo.crear({ ...nuevo, tipo: 'plazos' });
      const plazos = casoV2Ejemplo('plazos').plazos.map(p => ({ ...p, vence: '2027-03-10' }));
      const agregado: AgregadoPlazos = { id: caso.id, pais: 'MX', tienda: 'Tienda Demo', producto: 'Pantalla',
        monto: 1000, moneda: 'MXN', fechaCompra: '2026-12-10', fechaEntrega: null, plazos, correo: null,
        cambiosCorreo: 0, avisos: {}, venceEn: '2027-03-17T23:59:59.999Z', actualizadoEn: '2026-12-12T15:00:00.000Z' };
      registrarModuloTipo({ ...moduloMinimo('plazos', () => {}), datosFaltantes: () => [],
        procesar: async () => ({ estado: 'plazos_guardados', cambios: { plazos }, plazos: { agregado, proximoAviso: null } }) });
      let fallos = escenario === 'reintento' ? 1 : escenario === 'fallo' ? 2 : 0;
      const guardar = vi.spyOn(repo, 'guardarPlazos').mockImplementation(async (a, proximo) => {
        expect((await repo.leer(caso.id))!.estado).toBe('plazos_guardados');
        expect(proximo).toBeNull();
        if (fallos-- > 0) throw new Error('falló para privado@example.com');
        return a;
      });
      const inicio = await repo.iniciarCorrida(caso.id);
      if (inicio.resultado !== 'iniciada') throw new Error('No inició');
      await expect(crearOrquestador(crearAgentesFalsos(caso), { registrar: l => lineas.push(l) })(caso.id, inicio.runId, c.servicios)).resolves.toBeUndefined();
      expect(guardar).toHaveBeenCalledTimes(escenario === 'sin_tiempo' ? 0 : escenario === 'bien' ? 1 : 2);
      expect((await repo.leer(caso.id))!.estado).toBe('plazos_guardados');
      expect(lineas.join(' ')).not.toContain('privado@example.com');
      if (escenario === 'fallo' || escenario === 'sin_tiempo') expect(lineas.join(' ')).toContain('agregado de plazos pendiente de persistir');
      if (escenario === 'reintento') expect(lineas.join(' ')).toContain('reintentando guardado del agregado de plazos');
    } finally { registrarModuloTipo(anterior); }
  });

  it('sin imagen falla antes de leer audio', async () => {
    const c = crearContenedorFalso({ ahora: () => new Date('2026-12-12T15:00:00.000Z'), correoSilencioso: true });
    const repo = c.servicios.casos;
    const caso = await repo.crear({ ...nuevo, tipo: 'defecto', audio: { mime: 'audio/webm', bytes: new Uint8Array([1]) } });
    const inicio = await repo.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    vi.spyOn(repo, 'leerBoleta').mockResolvedValue(null);
    const audio = vi.spyOn(repo, 'leerAudio');
    await crearOrquestador(crearAgentesFalsos(caso), { registrar: () => {} })(caso.id, inicio.runId, c.servicios);
    expect(audio).not.toHaveBeenCalled();
    expect(await repo.leer(caso.id)).toMatchObject({ estado: 'error', error: { codigo: 'BOLETA_ILEGIBLE' } });
  });

  it('un evento inválido del agente se descarta sin hacer fallar al agente', async () => {
    const c = crearContenedorFalso({ ahora: () => new Date('2026-12-12T15:00:00.000Z'), correoSilencioso: true });
    const repo = c.servicios.casos;
    const caso = await repo.crear({ ...nuevo, tipo: 'defecto' });
    const inicio = await repo.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    const equipo = crearAgentesFalsos(caso);
    const lineas: string[] = [];
    await crearOrquestador({ ...equipo, lector: async (entrada, contexto) => {
      await contexto.emitir({ tipo: 'agente.paso', agente: 'lector', texto: 'Progreso', herramienta: null, enlace: 'no es una URL' });
      return equipo.lector(entrada, contexto);
    } }, { registrar: l => lineas.push(l) })(caso.id, inicio.runId, c.servicios);
    expect((await repo.leer(caso.id))!.estado).toBe('listo_para_aprobar');
    expect(lineas.join(' ')).toContain('evento de agente descartado');
  });
});
