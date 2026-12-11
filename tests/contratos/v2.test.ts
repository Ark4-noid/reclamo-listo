import { describe, expect, it } from 'vitest';
import {
  AccionPeticion, AprobarPeticion, CargaAccion, Caso, CasoGuardado, Cobro,
  CrearEntradaPeticion, CrearEntradaRespuesta, ESTADOS_ENVIADOS,
  IniciarEntradaPeticion, IniciarEntradaRespuesta, MisEnlacesPeticion, MisEnlacesRespuesta,
  TipoCaso, httpDeError,
} from '@/contracts';
import { casoEjemplo, casoEjemploEnviado, casoV2Ejemplo } from '@/fakes';

describe('contratos v2 y compatibilidad', () => {
  it('hidrata registros anteriores sin tipo ni campos v2', () => {
    const { tipo, plazos, vuelo, cobro, ...anterior } = casoEjemplo();
    void tipo; void plazos; void vuelo; void cobro;
    expect(Caso.parse(anterior)).toMatchObject({ tipo: 'defecto', plazos: [], vuelo: null, cobro: null });
  });

  it('admite persona y país nulos antes de aprobar, también con carta', () => {
    expect(Caso.parse(casoEjemplo({ persona: null, pais: null })).persona).toBeNull();
  });

  it.each(ESTADOS_ENVIADOS)('EV-12: %s exige persona y país', estado => {
    expect(Caso.safeParse(casoEjemploEnviado({ estado, persona: null })).success).toBe(false);
    expect(Caso.safeParse(casoEjemploEnviado({ estado, pais: null })).success).toBe(false);
  });

  it.each(TipoCaso.options)('el ejemplo de %s valida sin datos personales', tipo => {
    const c = casoV2Ejemplo(tipo);
    expect(c.tipo).toBe(tipo);
    expect(c.persona).toBeNull();
    expect(Caso.safeParse(c).success).toBe(true);
  });

  it('plazos_guardados no exige carta, canal ni persona', () => {
    const c = casoV2Ejemplo('plazos');
    expect(c).toMatchObject({ estado: 'plazos_guardados', carta: null, canal: null, persona: null });
    expect(Caso.safeParse({ ...c, plazos: Array(5).fill(c.plazos[0]) }).success).toBe(false);
  });

  it('un vuelo no admite una norma de protección de compras', () => {
    const c = casoV2Ejemplo('vuelo');
    expect(Caso.safeParse({ ...c, normas: casoEjemplo().normas }).success).toBe(false);
  });

  it('la vía banco no admite normas del comercio', () => {
    const c = casoV2Ejemplo('cobro');
    expect(Caso.safeParse({ ...c, cobro: { ...c.cobro, via: 'banco' } }).success).toBe(false);
  });

  it('el monto de un duplicado reclama una sola fila, sin inventar filas ni repetirlas', () => {
    const cobro = casoV2Ejemplo('cobro').cobro!;
    expect(cobro.montoReclamado).toBe(1299);
    expect(Cobro.safeParse({ ...cobro, montoReclamado: 2598 }).success).toBe(false);
    expect(Cobro.safeParse({ ...cobro, senalados: [99] }).success).toBe(false);
    expect(Cobro.safeParse({ ...cobro, senalados: [2, 2], montoReclamado: 2598 }).success).toBe(false);
    expect(Cobro.safeParse({ ...cobro, movimientos: [...cobro.movimientos, cobro.movimientos[0]] }).success).toBe(false);
  });

  it('el contrato de aprobación conserva el cliente anterior y valida la nueva persona', () => {
    expect(AprobarPeticion.parse({ cartaVersion: 1 })).toEqual({ cartaVersion: 1 });
    expect(AprobarPeticion.safeParse({ cartaVersion: 1, persona: { nombre: 'Ana', correo: 'mal' } }).success).toBe(false);
  });

  it('entrada: valida el archivo y conserva clasificación, elección y modo', () => {
    const foto = { mime: 'image/png', bytes: new Uint8Array([1]) };
    expect(CrearEntradaPeticion.parse({ foto }).foto).toEqual(foto);
    expect(CrearEntradaPeticion.parse({ foto, zonaHoraria: ' America/Santiago ' }).zonaHoraria).toBe('America/Santiago');
    expect(CrearEntradaPeticion.safeParse({ foto, zonaHoraria: '' }).success).toBe(false);
    expect(CrearEntradaPeticion.safeParse({ foto, zonaHoraria: 'a'.repeat(101) }).success).toBe(false);
    expect(CrearEntradaPeticion.safeParse({ foto: { ...foto, mime: 'image/heic' } }).success).toBe(false);
    expect(CrearEntradaPeticion.safeParse({ foto: { ...foto, bytes: new Uint8Array(1_000_001) } }).success).toBe(false);
    expect(IniciarEntradaPeticion.parse({ modo: 'plazos' })).toEqual({ modo: 'plazos' });
    expect(IniciarEntradaPeticion.parse({ pais: 'MX' }).pais).toBe('MX');
    expect(IniciarEntradaPeticion.safeParse({ pais: 'US' }).success).toBe(false);
    expect(IniciarEntradaPeticion.parse({ tipoElegido: 'boleta', relato: 'Mi pantalla dejó de encender.' }).tipoElegido).toBe('boleta');
    expect(IniciarEntradaRespuesta.parse({ tipo: 'vuelo', id: 'id', url: '/caso/id' }).tipo).toBe('vuelo');
    expect(CrearEntradaRespuesta.safeParse({ id: 'id', clasificacion: { confianza: 2 } }).success).toBe(false);
  });

  it('EV-42: la lista mínima rechaza datos personales', () => {
    const fila = { tipo: 'reclamo', id: 'x'.repeat(21), titulo: 'Tienda Centro', subtipo: 'plazos', guardadoEn: '2026-12-12T15:00:00.000Z' };
    expect(CasoGuardado.safeParse(fila).success).toBe(true);
    expect(CasoGuardado.safeParse({ ...fila, correo: 'persona@example.com' }).success).toBe(false);
  });

  it('EV-44: el contrato de recuperación no revela si el correo es válido', () => {
    for (const correo of ['permitido@example.com', 'sin-casos@example.com', 'mal escrito', '']) {
      expect(MisEnlacesPeticion.parse({ correo }).correo).toBe(correo);
      expect(MisEnlacesRespuesta.parse({ ok: true })).toEqual({ ok: true });
    }
  });

  it('EV-57: la carga de un caso no autoriza decisiones de suscripción', () => {
    const carga = { v: 1, t: 'caso', id: 'x'.repeat(21), a: 'resuelto', exp: 2_000_000_000, jti: `${'j'.repeat(21)}g` };
    expect(CargaAccion.safeParse(carga).success).toBe(true);
    expect(CargaAccion.safeParse({ ...carga, a: 'cancelar' }).success).toBe(false);
    expect(CargaAccion.safeParse({ ...carga, t: 'suscripcion' }).success).toBe(false);
    expect(CargaAccion.safeParse({ ...carga, t: 'suscripcion', a: 'mantener' }).success).toBe(true);
    expect(CargaAccion.safeParse({ ...carga, jti: 'corto' }).success).toBe(false);
    expect(AccionPeticion.parse({ token: 'token', opcion: 'sin_respuesta' }).opcion).toBe('sin_respuesta');
  });

  it.each([
    ['ENTRADA_VENCIDA', 410], ['TOKEN_INVALIDO', 400], ['TOKEN_VENCIDO', 410],
  ] as const)('el código %s mantiene su HTTP', (codigo, http) => {
    expect(httpDeError(codigo)).toBe(http);
  });
});
