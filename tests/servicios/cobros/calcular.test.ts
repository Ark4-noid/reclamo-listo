import { describe, expect, it } from 'vitest';
import { NORMAS_COBROS } from '@/legal/cobros';
import { calcularPlazosCobro, COBROS_PAISES_POR_DEFECTO, type ContextoPlazosCobro, type EntradaPlazosCobro, type PlazosCobro } from '@/services/cobros';

const HOY = '2026-12-11';
const MX: EntradaPlazosCobro = { pais: 'MX', via: 'banco', fechaOperacion: '2026-11-01' };
const CL: EntradaPlazosCobro = {
  pais: 'CL', via: 'banco', fechaOperacion: '2026-10-01', fechaConocimiento: '2026-11-01',
  fechaAviso: '2026-11-02', fechaReclamo: '2026-11-03', tipoOperacion: 'compra', baseRestitucion: 'reclamo', superaUmbral: false,
};
const CHILE: ContextoPlazosCobro = { paisesHabilitados: ['MX', 'CL'] };
const COMPLETO: ContextoPlazosCobro = { ...CHILE, feriadosBancarios: [], calendarioBancarioCompleto: true };
function calcular(entrada = MX, contexto: ContextoPlazosCobro = {}, hoy = HOY): PlazosCobro {
  const r = calcularPlazosCobro(entrada, hoy, contexto);
  expect(r.error).toBeNull();
  if (!r.resultado) throw new Error('Se esperaba cálculo');
  for (const p of [...r.resultado.plazos, ...r.resultado.fundamentos]) {
    expect(p.id).toBeTruthy();
    expect(p.cita).toContain('artículo');
    expect(p.fuenteUrl).toMatch(/^https:\/\//);
    expect(['confirmada', 'estimada', 'minimo_legal']).toContain(p.certeza);
  }
  return r.resultado;
}
const plazo = (r: PlazosCobro, id: string) => r.plazos.find(p => p.plazo === id)!;

describe('México R14', () => {
  it('EV-125: 90 días desde el corte, no desde la operación', () => {
    expect(plazo(calcular({ ...MX, fechaCorte: '2026-11-30' }), 'aclaracion')).toMatchObject({
      desde: '2026-11-30', vence: '2027-02-28', certeza: 'confirmada', unidad: 'corridos',
      id: 'mx-ltosf23-plazo', dias: 90,
    });
  });
  it('EV-126/EV-88: sin corte estima desde la operación y no cierra vías', () => {
    expect(plazo(calcular(), 'aclaracion')).toMatchObject({
      desde: '2026-11-01', vence: '2027-01-30', certeza: 'estimada',
      texto: expect.stringContaining('no cierra ninguna vía'),
    });
    expect(plazo(calcular({ ...MX, fechaOperacion: '2026-01-01' }), 'aclaracion').estado).toBe('pudo_terminar');
  });
  it.each([
    ['2026-12-01', 'vigente'], ['2026-12-02', 'ultimo_dia'], ['2026-12-03', 'vencido'],
  ])('borde de 90 días desde corte: hoy %s = %s', (hoy, estado) => {
    const r = calcular({ ...MX, fechaOperacion: '2026-09-01', fechaCorte: '2026-09-03' }, {}, hoy);
    expect(plazo(r, 'aclaracion')).toMatchObject({ vence: '2026-12-02', estado });
  });
  it('año bisiesto: suma días naturales sin cambiar la zona', () => {
    expect(plazo(calcular({ ...MX, fechaOperacion: '2024-02-29', fechaCorte: '2024-02-29' }), 'aclaracion').vence).toBe('2024-05-29');
  });
  it('la suspensión es condicional y nunca ordena dejar de pagar', () => {
    const r = calcular();
    expect(r.suspensionPago).toContain('Podrías no estar obligado');
    expect(r.suspensionPago).toContain('si corresponde a los cargos que determine la Condusef');
    expect(r.suspensionPago).toContain('confírmalo');
    expect(r.suspensionPago).not.toMatch(/deja de pagar|te abonan|48 horas/i);
    expect(r.fundamentos.map(n => n.id)).toEqual(['mx-ltosf23-plazo', 'mx-ltosf23-dictamen', 'mx-ltosf23-buro']);
    expect(r.pasos.join(' ')).toContain('no puede reportar como vencida');
  });
  it('dictamen local: 45 días se expresa como estimación y exige recepción', () => {
    expect(plazo(calcular(), 'dictamen')).toMatchObject({ desde: null, vence: null, estado: 'falta_dato', dias: 45 });
    expect(plazo(calcular({ ...MX, fechaReclamo: '2026-11-02' }), 'dictamen')).toMatchObject({
      desde: '2026-11-02', vence: '2026-12-17', certeza: 'estimada',
    });
  });
  it('dictamen extranjero: 180 días naturales desde recepción', () => {
    expect(plazo(calcular({ ...MX, fechaReclamo: '2026-11-02', operacionExtranjera: true }), 'dictamen')).toMatchObject({
      desde: '2026-11-02', vence: '2027-05-01', certeza: 'confirmada', dias: 180,
    });
  });
  it('comercio MX cita solo art7 y no inventa plazo bancario', () => {
    const r = calcular({ ...MX, via: 'comercio' });
    expect(r.plazos).toEqual([]);
    expect(r.fundamentos.map(n => n.id)).toEqual(['mx-art7']);
    expect(r.pasos.join(' ')).toContain('queja ante Profeco');
    expect(r.suspensionPago).toBeNull();
  });
});

describe('Chile R13: cuatro plazos separados', () => {
  it('apagado por defecto: camino no disponible, sin fechas', () => {
    expect(COBROS_PAISES_POR_DEFECTO).toEqual(['MX']);
    expect(calcularPlazosCobro(CL, HOY)).toMatchObject({ resultado: null, error: { codigo: 'CAMINO_NO_DISPONIBLE', seRecupera: true } });
    expect(calcularPlazosCobro(MX, HOY, { paisesHabilitados: [] }).error?.codigo).toBe('CAMINO_NO_DISPONIBLE');
  });
  it('aviso urgente sin días; reclamo desde aviso; respaldo desde reclamo; restitución desde base explícita', () => {
    const r = calcular(CL, CHILE);
    expect(r.plazos.map(p => p.plazo)).toEqual(['aviso', 'reclamo', 'respaldo', 'restitucion']);
    expect(plazo(r, 'aviso')).toMatchObject({ desde: '2026-11-01', vence: null, dias: null, estado: 'urgente' });
    expect(plazo(r, 'reclamo')).toMatchObject({ desde: '2026-11-02', vence: '2026-12-14', dias: 30, unidad: 'bancarios', certeza: 'estimada' });
    expect(plazo(r, 'respaldo')).toMatchObject({ desde: '2026-11-03', vence: '2026-12-03', dias: 30, unidad: 'corridos', certeza: 'confirmada' });
    expect(plazo(r, 'restitucion')).toMatchObject({ desde: '2026-11-03', vence: '2026-11-17', dias: 10, unidad: 'bancarios' });
    expect(r.pasos[0]).toBe('Avisa a tu banco ahora y bloquea la tarjeta.');
    expect(r.pasos.join(' ')).toContain('La denuncia la presentas tú');
    expect(r.fundamentos.every(n => n.id.startsWith('cl-ley20009'))).toBe(true);
  });
  it.each([
    ['2026-12-13', 'vigente'], ['2026-12-14', 'ultimo_dia'], ['2026-12-15', 'vencido'],
  ])('borde de reclamo con calendario confirmado: %s = %s', (hoy, estado) => {
    expect(plazo(calcular(CL, COMPLETO, hoy), 'reclamo').estado).toBe(estado);
  });
  it.each([
    ['2026-12-02', 'vigente'], ['2026-12-03', 'ultimo_dia'], ['2026-12-04', 'vencido'],
  ])('borde de respaldo (corridos): %s = %s', (hoy, estado) => {
    expect(plazo(calcular(CL, CHILE, hoy), 'respaldo').estado).toBe(estado);
  });
  it('feriado bancario desplaza solo los plazos bancarios', () => {
    const r = calcular(CL, { ...COMPLETO, feriadosBancarios: ['2026-11-04'] });
    expect(plazo(r, 'reclamo').vence).toBe('2026-12-15');
    expect(plazo(r, 'respaldo').vence).toBe('2026-12-03');
    expect(plazo(r, 'restitucion').vence).toBe('2026-11-18');
  });
  it('sin calendario confirmado las fechas pasadas no se declaran vencidas', () => {
    expect(plazo(calcular(CL, CHILE, '2026-12-20'), 'reclamo')).toMatchObject({ estado: 'pudo_terminar', certeza: 'estimada' });
  });
  it.each([['2026-09-03', true], ['2026-09-02', false]])('ventana de 60 días, operación %s incluible %s', (fechaOperacion, operacionIncluible) => {
    expect(calcular({ ...CL, fechaOperacion }, CHILE)).toMatchObject({ operacionesDesde: '2026-09-03', operacionIncluible });
  });
  it.each([['compra', 10, '2026-11-17'], ['avance', 15, '2026-11-24'], ['giro', 15, '2026-11-24']] as const)('restitución %s: %i días', (tipoOperacion, dias, vence) => {
    const p = plazo(calcular({ ...CL, tipoOperacion }, COMPLETO), 'restitucion');
    expect(p).toMatchObject({ dias, vence });
    expect(p.condiciones.join(' ')).toContain('suspensión de cualquier monto');
    expect(p.condiciones.join(' ')).toContain('tres días hábiles');
  });
  it('daño patrimonial es una base distinta, no se reemplaza por reclamo', () => {
    expect(plazo(calcular({ ...CL, fechaDanoPatrimonial: '2026-11-04', baseRestitucion: 'dano_patrimonial' }, COMPLETO), 'restitucion')).toMatchObject({
      desde: '2026-11-04', vence: '2026-11-18',
    });
  });
  it.each([
    { baseRestitucion: undefined }, { tipoOperacion: undefined }, { superaUmbral: undefined },
    { baseRestitucion: 'dano_patrimonial' as const },
  ])('sin dato clave no calcula restitución %j', faltante => {
    expect(plazo(calcular({ ...CL, ...faltante }, CHILE), 'restitucion')).toMatchObject({ vence: null, estado: 'falta_dato' });
  });
  it('sobre umbral nunca promete restitución fija ni escribe cifra UF', () => {
    const r = calcular({ ...CL, superaUmbral: true }, COMPLETO);
    const p = plazo(r, 'restitucion');
    expect(p.vence).toBe('2026-11-17');
    expect(p.texto).toContain('solo a la parte hasta el monto');
    expect(p.texto).toContain('siete días adicionales');
    expect(p.texto).toContain('demandar con antecedentes');
    expect(JSON.stringify(r)).not.toMatch(/35 UF|15 UF/);
  });
  it.each([['2026-11-16', 'a_tiempo'], ['2026-11-17', 'sin_datos'], ['2026-11-18', 'tardio']] as const)('respaldo %s: %s', (fechaRespaldo, estadoRespaldo) => {
    const r = calcular({ ...CL, fechaRespaldo }, COMPLETO);
    expect(r.estadoRespaldo).toBe(estadoRespaldo);
    expect(plazo(r, 'respaldo').condiciones.join(' ')).toContain('24 horas desde que lo recibe');
  });
  it('sin respaldo se informa ese estado; calendario incierto no juzga su puntualidad', () => {
    expect(calcular(CL, CHILE).estadoRespaldo).toBe('sin_respaldo');
    expect(calcular({ ...CL, fechaRespaldo: '2026-11-16' }, CHILE).estadoRespaldo).toBe('sin_datos');
  });
  it.each([['2026-11-16', 'vigente'], ['2026-11-17', 'ultimo_dia'], ['2026-11-18', 'pudo_terminar']] as const)('borde de restitución condicional: %s = %s', (hoy, estado) => {
    expect(plazo(calcular(CL, COMPLETO, hoy), 'restitucion').estado).toBe(estado);
  });
  it('sin fechas de hitos no inventa bases ni fechas', () => {
    const r = calcular({ pais: 'CL', via: 'banco', fechaOperacion: '2026-11-01' }, CHILE);
    expect(r.plazos.every(p => p.vence === null && p.desde === null)).toBe(true);
    expect(r.operacionesDesde).toBeNull();
  });
  it('comercio CL requiere norma del integrador; no fabrica una fuente ausente', () => {
    expect(calcularPlazosCobro({ ...CL, via: 'comercio' }, HOY, CHILE).error?.codigo).toBe('NORMA_NO_DISPONIBLE');
    const r = calcular({ ...CL, via: 'comercio' }, { ...CHILE, normas: [{
      id: 'cl-art12', pais: 'CL', cita: 'artículo 12 de la Ley N.º 19.496',
      fuenteUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=1160403',
    }] });
    expect(r.plazos).toEqual([]);
    expect(r.fundamentos.map(n => n.id)).toEqual(['cl-art12']);
    expect(r.pasos[0]).toContain('reclamo ante el SERNAC');
  });
  it('misma entrada congelada y contexto producen idéntica salida', () => {
    expect(calcular(Object.freeze(CL), Object.freeze(CHILE))).toEqual(calcular(CL, CHILE));
    expect(NORMAS_COBROS.every(n => n.verificadoEl === '2026-12-11')).toBe(true);
  });
});

describe('validación recuperable', () => {
  it.each([null, undefined, [], 'texto', 42])('entrada inválida %j', entrada => {
    expect(calcularPlazosCobro(entrada, HOY)).toMatchObject({ resultado: null, error: { seRecupera: true } });
  });
  it.each(['toString', '__proto__', 'constructor'])('enums propios: %s', valor => {
    for (const campo of ['pais', 'via', 'tipoOperacion', 'baseRestitucion']) {
      expect(calcularPlazosCobro({ ...MX, [campo]: valor }, HOY).error?.seRecupera).toBe(true);
    }
    expect(calcularPlazosCobro(MX, HOY, { paisesHabilitados: [valor as 'MX'] }).error?.codigo).toBe('PAIS_NO_VALIDO');
  });
  it.each([
    { fechaOperacion: '2026-02-30' }, { fechaOperacion: '2026-12-12' }, { fechaCorte: '2026-10-01' },
    { fechaCorte: '2026-12-12' }, { fechaCorte: null }, { operacionExtranjera: 'si' }, { superaUmbral: 1 },
    { fechaConocimiento: '2026-11-10', fechaAviso: '2026-11-09' },
    { fechaAviso: '2026-11-10', fechaReclamo: '2026-11-09' },
    { fechaReclamo: '2026-11-10', fechaRespaldo: '2026-11-09' },
    { numeroTarjeta: '1234567890123456' },
  ])('rechaza fechas incoherentes, datos sensibles y flags inválidos %j', datos => {
    expect(calcularPlazosCobro({ ...MX, ...datos }, HOY)).toMatchObject({ resultado: null, error: { seRecupera: true } });
  });
  it.each([
    { feriadosBancarios: ['2026-02-30'] }, { calendarioBancarioCompleto: true },
    { feriadosBancarios: null }, { paisesHabilitados: null }, { normas: null },
    { normas: [{ id: 'cl-art12', pais: 'CL', cita: '', fuenteUrl: 'http://invalido' }] },
  ])('contexto inválido %j', contexto => {
    expect(calcularPlazosCobro(MX, HOY, contexto as ContextoPlazosCobro).error?.seRecupera).toBe(true);
  });
  it('hoy y contexto inválidos se devuelven como errores', () => {
    expect(calcularPlazosCobro(MX, 'mal').error?.codigo).toBe('FECHA_INVALIDA');
    expect(calcularPlazosCobro(MX, HOY, null as unknown as ContextoPlazosCobro).error?.codigo).toBe('DATO_INVALIDO');
  });
  it.each(['toString', '__proto__', 'constructor'])('id de norma propio: %s', id => {
    expect(calcularPlazosCobro(MX, HOY, { normas: [{ id, pais: 'CL', cita: 'artículo 12', fuenteUrl: 'https://www.bcn.cl/leychile/' }] } as ContextoPlazosCobro).error?.codigo).toBe('NORMA_NO_DISPONIBLE');
  });
  it.each(['https://', 'https://ejemplo.test/ley', 'http://www.bcn.cl/leychile/', 'https://clave@www.bcn.cl/leychile/'])('fuente adicional inválida: %s', fuenteUrl => {
    expect(calcularPlazosCobro(MX, HOY, { normas: [{ id: 'cl-art12', pais: 'CL', cita: 'artículo 12', fuenteUrl }] }).error?.codigo).toBe('NORMA_NO_DISPONIBLE');
  });
  it('las normas inyectadas no permiten texto con números sensibles', () => {
    const r = calcularPlazosCobro(MX, HOY, { normas: [{ id: 'cl-art12', pais: 'CL', cita: 'artículo 12, cuenta 1234567890123456', fuenteUrl: 'https://www.bcn.cl/leychile/' }] });
    expect(r.error?.codigo).toBe('NORMA_NO_DISPONIBLE');
    expect(JSON.stringify(r)).not.toContain('1234567890123456');
  });
});
