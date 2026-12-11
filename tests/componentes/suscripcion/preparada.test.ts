// R7 · suscripción `preparada` y el paso de contacto, del lado de la interfaz
// (docs/spec/v2/10-cambios-de-revision.md, EV-115 y EV-116). La ruta `POST /contacto` es del
// corte C2a: aquí se prueba contra un doble local con el contrato de C0.
import type { ContactoSuscripcionPeticion, ContactoSuscripcionRespuesta, Suscripcion } from '@/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi, ErrorRed } from '@/components/clienteApi';
import {
  TEXTO_CONTACTO_DISTINTO, enviarContactoSuscripcion, sinErrores, validarContacto,
} from '@/components/suscripcion/contactoSuscripcion';
import { crearMotorSuscripcion, type ApiSuscripcion, type EstadoMotorSuscripcion } from '@/components/suscripcion/motorSuscripcion';
import { BAJADA_PREPARADA, TITULO_PREPARADA, lineaDeTiempo, pasoDeLaBarra } from '@/components/suscripcion/textosSuscripcion';
import { suscripcionEjemplo, suscripcionEjemploPreparada } from '@/fakes';

const INICIO = new Date('2026-12-12T15:00:00.000Z');
const DESFASE = 3 * 3_600_000;
const ahoraServidor = () => new Date(Date.now() + DESFASE).toISOString();
const avanzar = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const CONTACTO = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };

/** Lo que deja la entrada única: equipo terminado, sin persona y sin aviso. */
const preparada = (): Suscripcion => suscripcionEjemploPreparada({ runId: 'run_s' });

/**
 * Doble local del servidor: lectura y `POST /contacto` con las reglas de R7
 * (idempotente con los mismos datos, 409 con datos distintos tras el primer éxito).
 */
function servidor(inicial: Suscripcion, avisoEnSegundos = 30) {
  const s = { registro: inicial, lecturas: 0, procesar: 0, contactos: 0, colgarLecturas: false };
  const api: ApiSuscripcion = {
    leer() {
      s.lecturas += 1;
      // Lectura que no responde: el motor la corta con su propio aborto.
      if (s.colgarLecturas) return new Promise(() => {});
      const r = s.registro;
      if (r.estado === 'vigilando' && r.aviso && Date.parse(r.aviso.instante) <= Date.parse(ahoraServidor())) {
        s.registro = { ...r, estado: 'toca_decidir' };
      }
      return Promise.resolve({ suscripcion: s.registro, eventos: [], ahora: ahoraServidor() });
    },
    procesar() {
      s.procesar += 1;
      return Promise.resolve({});
    },
  };
  const contacto = vi.fn((_id: string, c: ContactoSuscripcionPeticion): Promise<ContactoSuscripcionRespuesta> => {
    s.contactos += 1;
    const r = s.registro;
    if (r.persona) {
      if (r.persona.nombre !== c.nombre || r.persona.correo !== c.correo) {
        return Promise.reject(new ErrorApi('DATOS_INVALIDOS', 'Otro contacto', 409));
      }
      return Promise.resolve({ suscripcion: r });
    }
    const base = suscripcionEjemplo({ runId: 'run_s' });
    const instante = new Date(Date.now() + DESFASE + avisoEnSegundos * 1000).toISOString();
    s.registro = { ...r, estado: 'vigilando', persona: c, aviso: { ...base.aviso!, para: c.correo, instante } };
    return Promise.resolve({ suscripcion: s.registro });
  });
  return { s, api, contacto };
}

function arrancar(inicial: Suscripcion, avisoEnSegundos?: number) {
  const { s, api, contacto } = servidor(inicial, avisoEnSegundos);
  const cambios: EstadoMotorSuscripcion[] = [];
  const motor = crearMotorSuscripcion('sus_1', api, e => cambios.push(e));
  motor.iniciar();
  const ultimo = () => cambios.at(-1)!;
  return { s, motor, contacto, ultimo };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(INICIO);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('EV-115 · primera visita: queda `preparada`', () => {
  it('se muestra sin aviso, sin procesar y sin volver a leer con el tiempo', async () => {
    const { s, ultimo } = arrancar(preparada());
    await avanzar(0);
    expect(ultimo().suscripcion).toMatchObject({ estado: 'preparada', persona: null, aviso: null });
    await avanzar(3 * 3_600_000);
    expect(s.lecturas, 'sin aviso programado no hay despertar ni sondeo').toBe(1);
    expect(s.procesar).toBe(0);
  });

  it('al recuperar el foco lee: el contacto pudo darse en otra pestaña', async () => {
    const { s, motor } = arrancar(preparada());
    await avanzar(0);
    motor.alVolver();
    await avanzar(0);
    expect(s.lecturas).toBe(2);
  });

  it('la barra queda en «Te avisamos» y nada sugiere un aviso programado (R7)', () => {
    const p = preparada();
    expect(pasoDeLaBarra('preparada', false)).toEqual({ actual: 2, completo: false });
    const hitos = lineaDeTiempo(p);
    expect(hitos).toEqual([
      { estado: 'hecho', cuando: 'Hoy', texto: 'Leímos tu captura y dejamos lista la cancelación' },
      { estado: 'pendiente', cuando: 'Falta tu correo', texto: 'Sin correo no hay aviso. Cuando nos lo des, te decimos qué día te avisamos.' },
      { estado: 'eventual', cuando: '19 de diciembre', texto: 'Cine Demo cobra $149.00' },
    ]);
    // Ni fecha del aviso ni «te avisamos el…», ni promesa de decidir desde el correo.
    const textos = [TITULO_PREPARADA, BAJADA_PREPARADA, ...hitos.flatMap(h => [h.cuando, h.texto])].join(' ');
    expect(textos).not.toMatch(/18 de diciembre|Te avisamos el|Decides desde el correo|Te avisamos por correo/);
  });
});

describe('EV-116 · «Avísame aquí»', () => {
  it('pasa a `vigilando`, arma el despertar con la hora del servidor y llega sola a «Tú decides»', async () => {
    const { s, motor, contacto, ultimo } = arrancar(preparada(), 30);
    await avanzar(0);

    const r = await enviarContactoSuscripcion('sus_1', { nombre: '  Mariana Torres ', correo: ' mariana@example.com ' }, motor, contacto);
    expect(r).toEqual({ ok: true });
    expect(contacto).toHaveBeenCalledWith('sus_1', CONTACTO);
    await avanzar(0);
    expect(ultimo().suscripcion).toMatchObject({ estado: 'vigilando', persona: CONTACTO });
    expect(s.lecturas, 'vuelve a leer para tener `ahora`').toBe(2);

    await avanzar(31_000);
    expect(ultimo().suscripcion?.estado).toBe('toca_decidir');
  });

  it('si el contacto termina con una lectura de foco en curso, igual lee de nuevo y el aviso llega solo', async () => {
    const { s, motor, contacto, ultimo } = arrancar(preparada(), 30);
    await avanzar(0);
    expect(s.lecturas).toBe(1);

    // La página recupera el foco: sale un GET que todavía no responde.
    s.colgarLecturas = true;
    motor.alVolver();
    await avanzar(0);
    expect(s.lecturas).toBe(2);

    // «Avísame aquí» termina mientras ese GET sigue pendiente: `aplicar` lo aborta.
    s.colgarLecturas = false;
    expect(await enviarContactoSuscripcion('sus_1', CONTACTO, motor, contacto)).toEqual({ ok: true });
    await avanzar(0);
    expect(s.lecturas, 'una lectura nueva tras la abortada, con la hora del servidor').toBe(3);
    expect(ultimo().suscripcion?.estado).toBe('vigilando');

    await avanzar(60_000);
    expect(ultimo().suscripcion?.estado, 'el despertar quedó armado').toBe('toca_decidir');
  });

  it('con los mismos datos es idempotente; con otros, 409 y se relee el registro', async () => {
    const { s, motor, contacto, ultimo } = arrancar(preparada(), 3_600);
    await avanzar(0);
    await enviarContactoSuscripcion('sus_1', CONTACTO, motor, contacto);
    expect(await enviarContactoSuscripcion('sus_1', CONTACTO, motor, contacto)).toEqual({ ok: true });

    const lecturas = s.lecturas;
    const otro = await enviarContactoSuscripcion('sus_1', { nombre: 'Otra Persona', correo: 'otra@example.com' }, motor, contacto);
    expect(otro).toEqual({ ok: false, mensaje: TEXTO_CONTACTO_DISTINTO });
    await avanzar(0);
    expect(s.lecturas).toBe(lecturas + 1);
    expect(ultimo().suscripcion?.persona).toEqual(CONTACTO);
  });

  it('sin conexión devuelve el texto de siempre y no cambia el registro', async () => {
    const { motor, ultimo } = arrancar(preparada());
    await avanzar(0);
    const r = await enviarContactoSuscripcion('sus_1', CONTACTO, motor, () => Promise.reject(new ErrorRed()));
    expect(r.ok).toBe(false);
    expect(ultimo().suscripcion?.estado).toBe('preparada');
  });
});

describe('validar el contacto', () => {
  it('pide nombre y un correo con forma de correo', () => {
    expect(validarContacto({ nombre: '', correo: '' })).toEqual({ nombre: 'Escribe tu nombre.', correo: 'Escribe tu correo.' });
    expect(validarContacto({ nombre: 'M', correo: 'mariana@' })).toEqual({ nombre: 'Escribe tu nombre.', correo: 'Revisa el correo: le falta algo.' });
    expect(sinErrores(validarContacto(CONTACTO))).toBe(true);
    expect(sinErrores(validarContacto({ nombre: ' Mariana ', correo: ' mariana@example.com ' }))).toBe(true);
  });
});
