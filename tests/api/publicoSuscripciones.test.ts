import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ResumenSuscripcion, type Suscripcion } from '@/contracts';
import {
  PERSONA_EJEMPLO, crearContenedorFalso, suscripcionEjemplo, suscripcionEjemploEnviada, suscripcionEjemploPreparada,
  suscripcionEjemploTocaDecidir,
} from '@/fakes';
import { reiniciarContenedor } from '@/lib/container';
import { reiniciarEnv } from '@/lib/env';
import { resumenDeSuscripcion } from '@/services/resumenSuscripcion';
import { GET, OPTIONS } from '@/app/api/publico/suscripciones/[id]/route';

const BASE = 'http://localhost:3000';
const CAMPOS = ['actualizadoEn', 'estado', 'estadoTexto', 'fechaCobro', 'id', 'montoTexto', 'servicio', 'tipo'];
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const pedir = (id: string) => GET(new Request(`${BASE}/api/publico/suscripciones/${id}`, { headers: { Origin: 'null' } }), params(id));

/** Todo lo privado de una suscripción enviada: nada de esto puede aparecer en el resumen. */
function privados(s: Suscripcion): string[] {
  return [
    PERSONA_EJEMPLO.nombre, PERSONA_EJEMPLO.correo, 'Mariana', 'example.com',
    s.solicitud?.asunto ?? '', s.solicitud?.parrafoSolicitud ?? '', s.aviso?.para ?? '', s.aviso?.correo?.clave ?? '',
    s.decision?.para ?? '', s.decision?.correo?.clave ?? '', s.runId ?? '', s.solicitud?.correoContacto ?? '',
    s.lectura?.observaciones ?? '',
  ].filter(t => typeof t === 'string' && t.length > 3);
}

let registros: Map<string, Suscripcion>;

function instalar(conModulo: boolean) {
  const contenedor = crearContenedorFalso({ pausaMs: () => 1, correoSilencioso: true });
  const suscripciones = { leer: async (id: string) => registros.get(id) ?? null };
  (globalThis as { __reclamoListo?: unknown }).__reclamoListo = conModulo
    ? { ...contenedor, suscripciones: { servicios: { suscripciones } } }
    : contenedor;
}

beforeEach(() => {
  registros = new Map();
  instalar(true);
});
afterEach(() => {
  reiniciarContenedor();
  reiniciarEnv();
});

describe('resumenDeSuscripcion (10 R6)', () => {
  it('tiene exactamente la lista cerrada de campos', () => {
    const r = resumenDeSuscripcion(suscripcionEjemplo());
    expect(Object.keys(r).sort()).toEqual(CAMPOS);
    expect(ResumenSuscripcion.safeParse(r).success).toBe(true);
    expect(r).toMatchObject({ tipo: 'suscripcion', servicio: 'Cine Demo', montoTexto: '$149.00', estado: 'vigilando' });
    expect(r.estadoTexto).toMatch(/^Vigilando\. Te cobran el \d+ de \w+$/);
  });

  it('prueba negativa: sin persona, correo, relato, carta, solicitud ni tokens', () => {
    for (const s of [suscripcionEjemplo(), suscripcionEjemploTocaDecidir(), suscripcionEjemploEnviada(), suscripcionEjemploPreparada()]) {
      const texto = JSON.stringify(resumenDeSuscripcion(s));
      for (const campo of ['persona', 'correo', 'relato', 'carta', 'solicitud', 'aviso', 'decision', 'token', 'runId', 'movimientos', 'reservacion']) {
        expect(texto).not.toContain(`"${campo}"`);
      }
      for (const dato of privados(s)) expect(texto).not.toContain(dato);
    }
  });

  it('el esquema estricto rechaza cualquier campo extra', () => {
    const r = resumenDeSuscripcion(suscripcionEjemplo());
    expect(ResumenSuscripcion.safeParse({ ...r, persona: PERSONA_EJEMPLO }).success).toBe(false);
    expect(ResumenSuscripcion.safeParse({ ...r, token: 'x' }).success).toBe(false);
  });

  it('textos por estado', () => {
    expect(resumenDeSuscripcion(suscripcionEjemploTocaDecidir()).estadoTexto).toBe('Te toca decidir: ¿cancelas o la mantienes?');
    expect(resumenDeSuscripcion(suscripcionEjemploPreparada()).estadoTexto).toBe('Lista. Falta tu correo para avisarte');
    expect(resumenDeSuscripcion(suscripcionEjemploEnviada()).estadoTexto).toBe('Solicitud de cancelación enviada');
  });
});

describe('GET /api/publico/suscripciones/:id', () => {
  it('responde el resumen con CORS abierto y sin datos personales', async () => {
    const s = suscripcionEjemploEnviada();
    registros.set(s.id, s);
    const r = await pedir(s.id);
    expect(r.status).toBe(200);
    expect(r.headers.get('access-control-allow-origin')).toBe('*');
    expect(r.headers.get('cache-control')).toBe('no-store');
    const cuerpo = await r.json();
    expect(Object.keys(cuerpo).sort()).toEqual(CAMPOS);
    const texto = JSON.stringify(cuerpo);
    for (const dato of privados(s)) expect(texto).not.toContain(dato);
  });

  it('404 si no existe, con CORS', async () => {
    const r = await pedir('sus_no_existe_000000000000');
    expect(r.status).toBe(404);
    expect(r.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('404 con el módulo de suscripciones apagado', async () => {
    instalar(false);
    const s = suscripcionEjemplo();
    registros.set(s.id, s);
    expect((await pedir(s.id)).status).toBe(404);
  });

  it('OPTIONS responde 204 con CORS', () => {
    const r = OPTIONS();
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-methods')).toBe('GET, OPTIONS');
  });
});
