import { afterEach, describe, expect, it, vi } from 'vitest';
import { cierreCarta, conPlazoRespuesta } from '@/contracts';
import { casoEjemploEnviado, casoV2Ejemplo } from '@/fakes';
import { instanteSeguimiento } from '@/lib/fechas';
import { crearMensajero } from '@/services/mensajero';
import { obtenerModuloTipo, registrarModuloTipo } from '@/services/tipos';
import { moduloDefecto } from '@/services/tipos/defecto';
import { BUZON, PERSONA, T0, crearBanco } from './ayudas';

const original = obtenerModuloTipo('vuelo');
afterEach(() => { registrarModuloTipo(original); vi.restoreAllMocks(); });
const MS_DIA = 86400_000;
const plazo = { dias: 10, unidad: 'naturales' as const };

describe('recordatorio coherente con la carta congelada', () => {
  it('el módulo común y el mensajero programan diez días naturales y citan el plazo de la carta', async () => {
    registrarModuloTipo({ ...moduloDefecto, tipo: 'vuelo', plazoRespuesta: plazo, validarCarta: () => [] });
    const b = crearBanco();
    const anterior = await b.casoListo();
    const vuelo = casoV2Ejemplo('vuelo');
    await b.repo.guardar(anterior.id, { tipo: 'vuelo', hechos: vuelo.hechos, derecho: vuelo.derecho,
      normas: vuelo.normas, canal: vuelo.canal, vuelo: vuelo.vuelo, escalamiento: vuelo.escalamiento,
      carta: conPlazoRespuesta(vuelo.carta!, plazo) });
    const enviar = vi.spyOn(b.deps.correo, 'enviar');
    const resultado = await crearMensajero({ buzonDemo: BUZON, permitidos: [PERSONA.correo], urlBase: 'https://ejemplo.test' })
      .aprobarYEnviar(anterior.id, 1, b.deps);
    const aviso = enviar.mock.calls.map(([m]) => m).find(m => m.claveIdempotencia.startsWith('aviso:'))!;
    expect(resultado.caso.seguimiento?.programadoPara).toBe(new Date(T0 + 10 * MS_DIA).toISOString());
    expect(aviso.programarPara).toEqual(new Date(T0 + 10 * MS_DIA));
    expect(aviso.texto).toContain(cierreCarta(10, 'naturales'));
    expect(aviso.html).toContain(cierreCarta(10, 'naturales'));
    expect(resultado.caso.envio?.carta?.plazoRespuesta).toEqual(plazo);
  });

  it('un reintento usa el plazo congelado y la fecha original, aunque la carta actual discrepe', () => {
    const caso = casoEjemploEnviado();
    const carta = conPlazoRespuesta(caso.carta!, plazo);
    caso.envio = { ...caso.envio!, carta };
    caso.carta = conPlazoRespuesta(caso.carta!, { dias: 20, unidad: 'naturales' });
    const entrada = { ahora: new Date(T0 + 3 * MS_DIA), enviadoEn: new Date(T0).toISOString(), urlBase: 'https://ejemplo.test' };
    const aviso = moduloDefecto.avisos(caso, entrada);
    expect(aviso.programadoPara).toEqual(new Date(T0 + 10 * MS_DIA));
    expect(aviso.correo?.texto).toContain('10 días naturales');
    expect(aviso.correo?.texto).not.toContain('20 días naturales');
    expect(moduloDefecto.avisos(caso, { ...entrada, segundosSeguimiento: 60 }).programadoPara)
      .toEqual(new Date(entrada.ahora.getTime() + 60_000));
  });

  it('sin declaración conserva cinco hábiles y el texto anterior; la aceleración sigue mandando', () => {
    const caso = casoEjemploEnviado();
    const entrada = { ahora: new Date(T0), enviadoEn: new Date(T0).toISOString(), urlBase: 'https://ejemplo.test' };
    const aviso = moduloDefecto.avisos(caso, entrada);
    expect(aviso.programadoPara).toEqual(new Date(T0 + 6 * MS_DIA)); // Saturday to Friday.
    expect(aviso.correo?.texto).not.toContain('En la carta pediste');
    expect(instanteSeguimiento(new Date(T0), 'MX')).toEqual(aviso.programadoPara);
    expect(instanteSeguimiento(new Date(T0), 'MX', 60, plazo)).toEqual(new Date(T0 + 60_000));
    expect(instanteSeguimiento(new Date(T0), 'MX', undefined, { dias: 2, unidad: 'habiles' })).toEqual(new Date(T0 + 3 * MS_DIA));
  });
});
