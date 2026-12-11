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
afterEach(() => { registrarModuloTipo(original); vi.restoreAllMocks(); });
const nuevo = { tipo: 'retracto' as const, persona: null, pais: 'MX' as const, relatoEscrito: 'Quiero devolver la compra.',
  boleta: { mime: 'image/png' as const, bytes: new Uint8Array([1]) }, audio: null };

describe('límites de autoridad del módulo', () => {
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
    expect(moduloDisponible('vuelo')).toBe(false);
    expect(() => exigirModuloDisponible('vuelo')).toThrow(expect.objectContaining({ codigo: 'CAMINO_NO_DISPONIBLE' }));
    // `plazos` ya tiene módulo (C7): el tipo pendiente de ejemplo es `vuelo`, que usa el resumen por defecto.
    const vuelo = casoV2Ejemplo('vuelo');
    expect(resumenDeCaso(vuelo, 'https://ejemplo.test')).toEqual(resumenDefecto(vuelo, 'https://ejemplo.test'));
  });

  it('solo el integrador persiste el agregado devuelto después de confirmar el cierre', async () => {
    const anterior = obtenerModuloTipo('plazos');
    try {
      const c = crearContenedorFalso({ ahora: () => new Date('2026-12-12T15:00:00.000Z'), correoSilencioso: true });
      const repo = c.servicios.casos;
      const caso = await repo.crear({ ...nuevo, tipo: 'plazos' });
      const plazos = casoV2Ejemplo('plazos').plazos.map(p => ({ ...p, vence: '2027-03-10' }));
      const agregado: AgregadoPlazos = { id: caso.id, pais: 'MX', tienda: 'Tienda Demo', producto: 'Pantalla',
        monto: 1000, moneda: 'MXN', fechaCompra: '2026-12-10', fechaEntrega: null, plazos, correo: null,
        cambiosCorreo: 0, avisos: {}, venceEn: '2027-03-17T23:59:59.999Z', actualizadoEn: '2026-12-12T15:00:00.000Z' };
      registrarModuloTipo({ ...moduloMinimo('plazos', () => {}), datosFaltantes: () => [],
        procesar: async () => ({ estado: 'plazos_guardados', cambios: { plazos }, plazos: { agregado, proximoAviso: null } }) });
      const guardar = vi.spyOn(repo, 'guardarPlazos').mockImplementation(async (a, proximo) => {
        expect((await repo.leer(caso.id))!.estado).toBe('plazos_guardados');
        expect(proximo).toBeNull(); return a;
      });
      const inicio = await repo.iniciarCorrida(caso.id);
      if (inicio.resultado !== 'iniciada') throw new Error('No inició');
      await crearOrquestador(crearAgentesFalsos(caso), { registrar: () => {} })(caso.id, inicio.runId, c.servicios);
      expect(guardar).toHaveBeenCalledOnce();
    } finally { registrarModuloTipo(anterior); }
  });
});
