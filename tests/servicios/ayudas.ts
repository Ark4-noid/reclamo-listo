// Banco de pruebas del envío: repositorio en Redis simulado, PDF real y Resend simulado.
import { createHash } from 'node:crypto';
import type { Caso, RepositorioCasos, Servicios } from '@/contracts';
import { resultadoEjemplo } from '@/fakes';
import {
  crearAlmacenMemoria, crearCorreoResend, crearRepositorioRedis, crearServicioPdf, type ClienteResend,
} from '@/services';

export const BUZON = 'buzon-demo@reclamolisto.test';
export const PERSONA = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };
export const T0 = Date.parse('2026-12-12T15:00:00.000Z'); // sábado

export const huella = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

type Envio = Parameters<ClienteResend['emails']['send']>[0];
export type LlamadaResend = { mensaje: Envio; clave: string };

export type ResendSimulado = ClienteResend & {
  /** Todas las llamadas a `send`, incluidos reintentos y fallas. */
  llamadas: LlamadaResend[];
  /** Correos que de verdad «salieron»: uno por clave de idempotencia. */
  enviados: (LlamadaResend & { id: string })[];
  cancelados: string[];
  /** La próxima llamada a `send` responde con este error (una vez). */
  fallarProximo: (nombre?: string, estado?: number) => void;
  /** Se ejecuta dentro de cada `send`, antes de responder. */
  alEnviar: (fn: (() => Promise<void>) | null) => void;
};

/** Resend conserva las claves de idempotencia 24 horas. */
export const VENTANA_RESEND_MS = 24 * 3_600_000;

/**
 * Resend simulado con sus reglas de idempotencia: misma clave y mismo contenido → mismo id; otro contenido → 409.
 * Las claves vencen a las 24 horas: después, la misma clave envía OTRO correo.
 */
export function crearResendSimulado(ahora: () => Date = () => new Date()): ResendSimulado {
  const llamadas: LlamadaResend[] = [];
  const enviados: (LlamadaResend & { id: string })[] = [];
  const cancelados: string[] = [];
  const porClave = new Map<string, { id: string; contenido: string; vence: number }>();
  let falla: { name: string; message: string; statusCode: number } | null = null;
  let gancho: (() => Promise<void>) | null = null;

  const contenidoDe = (m: Envio) => JSON.stringify({
    ...m, attachments: m.attachments?.map(a => ({ ...a, content: huella(a.content) })),
  });

  return {
    llamadas, enviados, cancelados,
    fallarProximo(nombre = 'application_error', estado = 500) {
      falla = { name: nombre, message: 'falla simulada', statusCode: estado };
    },
    alEnviar(fn) { gancho = fn; },
    emails: {
      async send(mensaje, { idempotencyKey }) {
        llamadas.push({ mensaje, clave: idempotencyKey });
        if (gancho) await gancho();
        if (falla) {
          const error = falla;
          falla = null;
          return { data: null, error };
        }
        const contenido = contenidoDe(mensaje);
        const previo = porClave.get(idempotencyKey);
        if (previo && previo.vence > ahora().getTime()) {
          if (previo.contenido !== contenido) {
            return { data: null, error: { name: 'invalid_idempotent_request', message: 'otro contenido con la misma clave', statusCode: 409 } };
          }
          return { data: { id: previo.id }, error: null };
        }
        const id = `re_${enviados.length + 1}`;
        porClave.set(idempotencyKey, { id, contenido, vence: ahora().getTime() + VENTANA_RESEND_MS });
        enviados.push({ mensaje, clave: idempotencyKey, id });
        return { data: { id }, error: null };
      },
      async cancel(id) {
        if (!enviados.some(e => e.id === id)) return { data: null, error: { name: 'not_found', message: 'no existe', statusCode: 404 } };
        cancelados.push(id);
        return { data: { id }, error: null };
      },
    },
  };
}

export type Banco = {
  deps: Servicios;
  repo: RepositorioCasos;
  resend: ResendSimulado;
  avanzar: (segundos: number) => void;
  /** Hace fallar una vez la próxima escritura del caso que cumpla la condición. */
  fallarGuardar: (cuando: (cambios: Partial<Caso>) => boolean) => void;
  /** Crea un caso y lo deja en `listo_para_aprobar` con el resultado de ejemplo. */
  casoListo: (persona?: typeof PERSONA) => Promise<Caso>;
};

export function crearBanco(o: { permitidos?: string[] } = {}): Banco {
  let ms = T0;
  const ahora = () => new Date(ms);
  const base = crearRepositorioRedis(crearAlmacenMemoria(ahora), { ahora });
  let condicion: ((cambios: Partial<Caso>) => boolean) | null = null;
  const repo: RepositorioCasos = {
    ...base,
    async guardar(id, cambios) {
      if (condicion?.(cambios)) {
        condicion = null;
        throw new Error('la función murió antes de guardar');
      }
      return base.guardar(id, cambios);
    },
  };
  const resend = crearResendSimulado(ahora);
  const deps: Servicios = {
    casos: repo,
    transcripcion: { transcribir: async () => '' },
    correo: crearCorreoResend({
      modo: 'demo', remitente: 'Reclamo Listo <onboarding@resend.dev>', buzonDemo: BUZON,
      permitidos: o.permitidos ?? [PERSONA.correo], cliente: resend,
    }),
    pdf: crearServicioPdf(),
    limites: { permitir: async () => true },
    ahora,
  };

  return {
    deps, repo, resend,
    avanzar: segundos => { ms += segundos * 1000; },
    fallarGuardar: cuando => { condicion = cuando; },
    async casoListo(persona = PERSONA) {
      const { id } = await repo.crear({
        persona, pais: 'MX', relatoEscrito: 'Compré una pantalla y dejó de encender.',
        boleta: { mime: 'image/png', bytes: new Uint8Array([137, 80, 78, 71, 1, 2, 3]) }, audio: null,
      });
      const corrida = await repo.iniciarCorrida(id);
      if (corrida.resultado !== 'iniciada') throw new Error('debía iniciar');
      return repo.cerrarCorrida(id, corrida.runId, { estado: 'listo_para_aprobar', cambios: resultadoEjemplo(persona.nombre) });
    },
  };
}
