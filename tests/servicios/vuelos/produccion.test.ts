// Falla real en producción (VUELOS, IA real): el clasificador respondió «boleta» o el respaldo «otro», y el vuelo
// corría el Lector común, que marca legible: false todo lo que no es un comprobante de compra. Dobles que se
// comportan como la IA real.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PROMPT_LECTOR_PASE, acotarLecturaPase, type LecturaPase } from '@/agents/lectorPase';
import { PROMPT_CLASIFICADOR, clasificarConTope } from '@/services/entradas/clasificador';
import { aerolineaConocida } from '@/services/vuelos/aerolineas';
import { boletaDeLecturaPase, paseLeido } from '@/services/vuelos/pase';

afterEach(() => { vi.restoreAllMocks(); });

const lectura = (cambios: Partial<LecturaPase> = {}): LecturaPase =>
  ({ esPase: true, aerolinea: 'Aero Demo', numeroVuelo: 'AD 214', origen: 'MEX', destino: 'GDL', fecha: '2026-12-05', ...cambios });

describe('lectura del pase con las variantes de escritura de la IA real', () => {
  it.each([
    ['AERO DEMO'], ['Aero Demo S.A. de C.V.'], ['Aerolínea Aero-Demo'], ['aero demo'], ['AERO DEMO AIRLINES'],
  ])('aerolínea «%s» → Aero Demo', nombre => {
    expect(aerolineaConocida(nombre)?.nombre).toBe('Aero Demo');
  });

  it.each([
    [{ numeroVuelo: 'AD214' }], [{ numeroVuelo: 'ad 214' }], [{ numeroVuelo: 'AD-214' }],
    [{ origen: 'Ciudad de México (MEX)', destino: 'Guadalajara (GDL)' }],
    [{ origen: 'Ciudad de México', destino: 'Guadalajara' }],
    [{ aerolinea: 'AERO DEMO', numeroVuelo: 'AD214', origen: 'MEX', destino: 'Guadalajara (GDL)' }],
  ])('%o es un pase con evidencia: Aero Demo, AD 214, Ciudad de México → Guadalajara', cambios => {
    const p = paseLeido(boletaDeLecturaPase(lectura(cambios)));
    expect(p).toMatchObject({ aerolinea: { nombre: 'Aero Demo' }, numero: 'AD 214', origen: 'Ciudad de México', destino: 'Guadalajara' });
  });

  it.each([
    ['no es un pase', { esPase: false }],
    ['aerolínea fuera de la lista', { aerolinea: 'Tienda Centro' }],
    ['número de otra aerolínea (código de producto)', { numeroVuelo: 'TV 55' }],
    ['sin destino reconocido', { destino: 'Mi casa' }],
  ])('%s: sin evidencia, no hay pase', (_n, cambios) => {
    expect(paseLeido(boletaDeLecturaPase(lectura(cambios as Partial<LecturaPase>)))).toBeNull();
  });

  it('la salida no tiene dónde poner nombre ni reservación: se descartan y los textos largos se recortan', () => {
    const l = acotarLecturaPase({ ...lectura(), pasajero: 'MARIANA TORRES', reservacion: 'XK7Q2P', origen: 'x'.repeat(200), fecha: '05/12/2026' } as never);
    expect(JSON.stringify(l)).not.toMatch(/MARIANA|XK7Q2P/);
    expect(l.origen).toHaveLength(60);
    expect(l.fecha).toBeNull();
  });
});

describe('clasificador real: el respaldo «otro» ya no tapa el motivo', () => {
  const entrada = { imagen: { mime: 'image/jpeg' as const, bytes: new Uint8Array([1]) }, zonaHoraria: 'America/Santiago' };

  it('una salida demasiado larga se recorta en vez de caer a «otro» con confianza 0', async () => {
    const c = await clasificarConTope(async () => ({
      tipo: 'pase_abordar', confianza: 0.97, pais: 'MX', paisOrigen: 'documento',
      senales: ['Aerolínea Aero Demo', 'Vuelo AD 214', 'MEX → GDL', 'Puerta 12', 'Asiento 14C', 'x'.repeat(200)],
      resumen: `Pase de abordar de Aero Demo, vuelo AD 214 de Ciudad de México (MEX) a Guadalajara (GDL) ${'y'.repeat(200)}`,
    }) as never, entrada);
    expect(c.tipo).toBe('pase_abordar');
    expect(c.pais).toBe('MX');
    expect(c.senales).toHaveLength(4);
    expect(c.resumen.length).toBeLessThanOrEqual(120);
  });

  it('con un documento de México gana el documento, aunque el navegador esté en Chile', async () => {
    const c = await clasificarConTope(async () => ({ tipo: 'pase_abordar', confianza: 0.9, pais: 'MX', paisOrigen: 'documento', senales: [], resumen: 'Pase de abordar' }), entrada);
    expect(c.pais).toBe('MX');
  });

  it.each([
    ['proveedor', Object.assign(new Error('fallo'), { name: 'APICallError', statusCode: 529 }), /motivo=proveedor \(APICallError 529\)/],
    ['esquema', Object.assign(new Error('no valida'), { name: 'AI_NoObjectGeneratedError' }), /motivo=salida fuera del esquema/],
  ])('un error del %s queda registrado (sin contenido) y cae al respaldo', async (_n, error, patron) => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const c = await clasificarConTope(async () => { throw error; }, entrada);
    expect(c).toMatchObject({ tipo: 'otro', confianza: 0 });
    expect(aviso.mock.calls[0]![0]).toMatch(patron);
    expect(aviso.mock.calls[0]![0]).toMatch(/etapa=clasificar/);
  });

  it('el tope de tiempo queda registrado como tal', async () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await clasificarConTope(() => new Promise(() => {}), entrada, 10);
    expect(aviso.mock.calls[0]![0]).toMatch(/motivo=tope de tiempo/);
  });
});

describe('contrato de los prompts', () => {
  it('el clasificador describe cada tipo que existe', () => {
    for (const t of ['boleta:', 'pase_abordar:', 'estado_cuenta:', 'suscripcion:']) expect(PROMPT_CLASIFICADOR).toContain(t);
    expect(PROMPT_CLASIFICADOR).toMatch(/número de vuelo, origen y destino/);
    expect(PROMPT_CLASIFICADOR).toMatch(/pase de abordar NO es una boleta/i);
    expect(PROMPT_CLASIFICADOR).toMatch(/movimientos/);
  });

  it('el lector del pase pide sus campos y prohíbe nombre y reservación', () => {
    for (const campo of ['aerolinea', 'numeroVuelo', 'origen y destino', 'fecha', 'esPase']) expect(PROMPT_LECTOR_PASE).toContain(campo);
    expect(PROMPT_LECTOR_PASE).toMatch(/No copies el nombre del pasajero, la clave de reservación/);
    expect(PROMPT_LECTOR_PASE).toMatch(/No la deduzcas/);
  });
});
