// Corte C3 · reglas de la pantalla de aprobación (docs/spec/v2/01-flujo.md §3, EV-11; R5 y R17).
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Clasificacion } from '@/contracts';
import { CLAVE_PRUEBA_EDICION, edicionCartaEnPrueba } from '@/components/aprobacion/edicionCarta';
import {
  bloqueoAprobar, faltantesPersona, firmaDe, otroPais, paisDelCaso, paisSinCerteza, personaDe, pidePersona,
  textoFalta, versionEsperadaDatos,
} from '@/components/aprobacion/reglasAprobacion';

const clasificacion = (paisOrigen: Clasificacion['paisOrigen']): Clasificacion => ({
  tipo: 'boleta', confianza: 0.9, pais: 'MX', paisOrigen, senales: [], resumen: 'Ticket de Tienda Centro',
});

describe('nombre y correo en la aprobación (EV-11)', () => {
  it('con los dos vacíos dice qué falta, en el orden de los campos', () => {
    const faltan = faltantesPersona({ nombre: '', correo: '' });
    expect(faltan).toEqual(['nombre', 'correo']);
    expect(textoFalta(faltan)).toBe('Te falta: tu nombre y tu correo.');
  });

  it('con solo el nombre, falta el correo', () => {
    expect(textoFalta(faltantesPersona({ nombre: 'Mariana Torres', correo: '  ' }))).toBe('Te falta: tu correo.');
  });

  it('un correo mal escrito no alcanza', () => {
    expect(textoFalta(faltantesPersona({ nombre: 'Mariana', correo: 'mariana@' }))).toBe('Te falta: un correo válido.');
  });

  it('un nombre de una letra no alcanza (mínimo del contrato)', () => {
    expect(faltantesPersona({ nombre: ' M ', correo: 'm@correo.example' })).toEqual(['nombre']);
  });

  it('completo: nada falta y la persona sale sin espacios de más', () => {
    const borrador = { nombre: '  Mariana Torres ', correo: ' mariana@correo.example ' };
    expect(textoFalta(faltantesPersona(borrador))).toBeNull();
    expect(personaDe(borrador)).toEqual({ nombre: 'Mariana Torres', correo: 'mariana@correo.example' });
  });

  it('incompleto: no hay persona que enviar', () => {
    expect(personaDe({ nombre: 'Mariana', correo: '' })).toBeNull();
  });

  it('un caso que ya trae persona (anterior a la v2) no la pide', () => {
    expect(pidePersona({ persona: { nombre: 'Mariana Torres', correo: 'mariana@example.com' } })).toBe(false);
    expect(pidePersona({ persona: null })).toBe(true);
  });
});

describe('firma de la carta', () => {
  it('sin nombre escrito queda el hueco «[Tu nombre]» (null)', () => {
    expect(firmaDe({ persona: null }, { nombre: ' ', correo: '' })).toEqual({ nombre: null, correo: null });
  });

  it('se actualiza con lo que se escribe', () => {
    expect(firmaDe({ persona: null }, { nombre: 'Mariana', correo: '' })).toEqual({ nombre: 'Mariana', correo: null });
  });

  it('con persona en el caso, firma esa persona', () => {
    const persona = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };
    expect(firmaDe({ persona }, { nombre: 'Otra', correo: 'otra@example.com' })).toEqual(persona);
  });
});

describe('país sin certeza (01 §3, R17)', () => {
  const base = { pais: 'MX' as const, clasificacion: null };

  it('un caso del formulario (sin clasificación) eligió su país: no se pregunta', () => {
    expect(paisSinCerteza(base)).toBe(false);
  });

  it('país leído del documento: no se pregunta', () => {
    expect(paisSinCerteza({ ...base, clasificacion: clasificacion('documento') })).toBe(false);
  });

  it('país por zona horaria o supuesto: se ofrece cambiarlo', () => {
    expect(paisSinCerteza({ ...base, clasificacion: clasificacion('zona_horaria') })).toBe(true);
    expect(paisSinCerteza({ ...base, clasificacion: clasificacion('supuesto') })).toBe(true);
  });

  it('sin país en un caso de la entrada única: se pregunta', () => {
    expect(paisSinCerteza({ pais: null, clasificacion: clasificacion('supuesto') })).toBe(true);
  });

  it('un caso del formulario actual nunca ofrece cambiar el país, aunque no traiga país (la ruta /datos es de la entrada única)', () => {
    expect(paisSinCerteza({ pais: null, clasificacion: null })).toBe(false);
  });

  it('el otro país y el país del caso', () => {
    expect(otroPais('MX')).toBe('CL');
    expect(otroPais('CL')).toBe('MX');
    expect(paisDelCaso({ pais: null, hechos: null })).toBe('MX');
    expect(paisDelCaso({ pais: 'CL', hechos: null })).toBe('CL');
  });

  it('versionEsperada es la versión de los datos del caso', () => {
    expect(versionEsperadaDatos({ versionDatos: 0 })).toBe(0);
    expect(versionEsperadaDatos({ versionDatos: 3 })).toBe(3);
  });
});

describe('guarda única de la aprobación (revisión del PR #68)', () => {
  it('con el editor de la carta abierto no se aprueba, aunque nombre y correo estén completos', () => {
    expect(bloqueoAprobar({ faltan: [], editando: true, ocupado: false })).toBe('editando');
  });

  it('mientras se envía o se cambia el país, tampoco', () => {
    expect(bloqueoAprobar({ faltan: [], editando: false, ocupado: true })).toBe('ocupado');
  });

  it('si falta un dato, lo dice; con todo listo, se puede', () => {
    expect(bloqueoAprobar({ faltan: ['correo'], editando: false, ocupado: false })).toBe('falta');
    expect(bloqueoAprobar({ faltan: [], editando: false, ocupado: false })).toBeNull();
  });
});

describe('interruptor de pruebas de «Editar la carta» (recotejo #68)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const conClave = () => vi.stubGlobal('window', { localStorage: { getItem: (k: string) => (k === CLAVE_PRUEBA_EDICION ? '1' : null) } });

  it('en un build de producción nunca se enciende, aunque la clave esté en el navegador', () => {
    vi.stubEnv('NODE_ENV', 'production');
    conClave();
    expect(edicionCartaEnPrueba()).toBe(false);
  });

  it('en desarrollo (servidor de pruebas e2e) la enciende la clave explícita', () => {
    vi.stubEnv('NODE_ENV', 'development');
    conClave();
    expect(edicionCartaEnPrueba()).toBe(true);
  });

  it('sin la clave, apagada', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubGlobal('window', { localStorage: { getItem: () => null } });
    expect(edicionCartaEnPrueba()).toBe(false);
  });
});
