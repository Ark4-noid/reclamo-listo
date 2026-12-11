import { afterEach, describe, expect, it } from 'vitest';
import { Carta, cierreCarta, conPlazoRespuesta, parrafosCarta, textoCarta, type TipoCaso } from '@/contracts';
import { CARTA, casoV2Ejemplo, crearContenedorFalso } from '@/fakes';
import { crearAgentesFalsos } from '@/fakes/agentesFalsos';
import { crearOrquestador } from '@/orchestrator/orquestador';
import { obtenerModuloTipo, registrarModuloTipo } from '@/services/tipos';
import { moduloDefecto } from '@/services/tipos/defecto';
import { cuerpoCarta } from '@/services/cuerpoCarta';

const original = obtenerModuloTipo('vuelo');
afterEach(() => registrarModuloTipo(original));
const cierreAnterior = 'Agradeceré su respuesta por escrito dentro de 5 días hábiles.';

describe('cierre común de carta por módulo', () => {
  it.each(['defecto', 'plazos', 'cobro'] as const)('%s conserva exactamente el plazo anterior por omisión', tipo => {
    expect(conPlazoRespuesta(CARTA, obtenerModuloTipo(tipo).plazoRespuesta)).toEqual(CARTA);
    expect(parrafosCarta(CARTA).at(-1)).toBe(cierreAnterior);
    expect(cierreCarta(5)).toBe(cierreAnterior);
  });

  it('Carta anterior sigue válida y un modelo no puede cambiar el plazo del módulo por omisión', () => {
    expect(Carta.parse(CARTA)).toEqual(CARTA);
    const propuesta = { ...CARTA, plazoRespuesta: { dias: 20, unidad: 'naturales' as const } };
    expect(conPlazoRespuesta(propuesta)).toEqual(CARTA);
  });

  it('el integrador fija diez días naturales antes de validar y los comparte con texto, PDF y correo', async () => {
    const tipo: TipoCaso = 'vuelo';
    const ejemplo = casoV2Ejemplo(tipo);
    const plazo = { dias: 10, unidad: 'naturales' as const };
    let validada = '';
    let plazoAgente: unknown;
    registrarModuloTipo({ ...moduloDefecto, tipo, plazoRespuesta: plazo, datosFaltantes: () => [],
      validarCarta: caso => { validada = textoCarta(caso.carta!); return []; },
      procesar: async (_caso, contexto) => {
        const carta = await contexto.agentes.redactor({ hechos: ejemplo.hechos!, derecho: ejemplo.derecho!,
          normas: [], nombre: 'Persona Demo', version: 1, correccion: null });
        return { estado: 'listo_para_aprobar', cambios: {
        pais: ejemplo.pais, hechos: ejemplo.hechos, derecho: ejemplo.derecho, normas: ejemplo.normas,
        canal: ejemplo.canal, carta, escalamiento: ejemplo.escalamiento, vuelo: ejemplo.vuelo,
      } }; },
    });
    const c = crearContenedorFalso({ ahora: () => new Date('2026-12-12T15:00:00Z'), correoSilencioso: true });
    const repo = c.servicios.casos;
    const caso = await repo.crear({ tipo, pais: 'MX', persona: { nombre: 'Persona Demo', correo: 'persona@example.com' },
      relatoEscrito: 'Mi vuelo tuvo un retraso.', boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null });
    const inicio = await repo.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    await crearOrquestador({ ...crearAgentesFalsos(caso), redactor: async (_e, contexto) => {
      plazoAgente = structuredClone(contexto.plazoRespuesta);
      if (contexto.plazoRespuesta) contexto.plazoRespuesta.dias = 99;
      return ejemplo.carta!;
    } }, { registrar: () => {} })(caso.id, inicio.runId, c.servicios);
    const listo = (await repo.leer(caso.id))!;
    expect(listo.estado).toBe('listo_para_aprobar');
    expect(listo.carta?.plazoRespuesta).toEqual(plazo);
    expect(plazoAgente).toEqual(plazo);
    plazo.dias = 30;
    const cierre = 'Agradeceré su respuesta por escrito dentro de 10 días naturales.';
    expect(validada).toContain(cierre);
    expect(textoCarta(listo.carta!)).toContain(cierre);
    expect(obtenerModuloTipo(tipo).documento(listo, listo.carta!).parrafos.at(-1)).toBe(cierre);
    expect(cuerpoCarta(listo, listo.carta!, null).texto).toContain(cierre);
    expect(cuerpoCarta(listo, listo.carta!, null).html).toContain(cierre);
    expect(textoCarta(listo.carta!)).not.toContain('5 días hábiles');
  });
});
