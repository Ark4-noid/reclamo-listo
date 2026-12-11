// Variables de entorno, validadas con Zod. Fuente: docs/spec/06-api-y-contratos.md, sección 6.
// Se valida al iniciar el runtime (src/instrumentation.ts → validarArranque): si falta una obligatoria
// o EMAIL_MODE no es 'demo', la aplicación no arranca y dice cuál. No se valida al compilar.
import { z } from 'zod';

const opcional = z.preprocess(v => (typeof v === 'string' && v.trim() === '' ? undefined : v), z.string().trim().optional());
const obligatoria = z.preprocess(v => (typeof v === 'string' ? v.trim() : v), z.string().min(1));
const secretoOpcional = opcional.refine(v => v === undefined || v.length >= 32,
  'El secreto debe tener al menos 32 caracteres');
const paises = z.preprocess(
  v => typeof v === 'string' && v.trim() ? v.split(',').map(p => p.trim().toUpperCase()).filter(Boolean) : ['MX'],
  z.array(z.enum(['MX', 'CL'])).min(1).transform(v => [...new Set(v)]),
);
const bandera = z.preprocess(v => v === '1' || v === 'true', z.boolean());
const enteroOpcional = z.preprocess(
  v => (typeof v === 'string' && v.trim() !== '' ? Number(v) : undefined),
  z.number().int().positive().optional(),
);
const lista = z.preprocess(
  v => (typeof v === 'string' ? v.split(',').map(x => x.trim().toLowerCase()).filter(Boolean) : []),
  z.array(z.email()),
);

const Comunes = {
  ALLOWED_RECIPIENTS: lista,
  FOLLOWUP_SECONDS: enteroOpcional,
  MODEL_MAIN: opcional.transform(v => v ?? 'claude-sonnet-5-5'),
  MODEL_FAST: opcional.transform(v => v ?? 'claude-haiku-5-5'),
  DAILY_CASE_LIMIT: enteroOpcional.transform(v => v ?? 150),
  MAINTENANCE: bandera,
  USE_FAKE_ORCHESTRATOR: bandera,
  USE_FAKE_EMAIL: bandera,
  USE_FAKES: bandera,
  // Módulo «Cancela a tiempo» (docs/spec/suscripciones/02-agentes-y-contratos.md, sección 8)
  SUSCRIPCIONES: bandera,
  SUBS_DAILY_LIMIT: enteroOpcional.transform(v => v ?? 30),
  ENTRADA_UNICA: bandera,
  PLAZOS: bandera,
  VUELOS: bandera,
  COBROS: bandera,
  // Clasificador rápido (Jev) de la entrada única, antes de Claude. Sin TYPESAFE_API_KEY no se llama nunca.
  JEV_CLASIFICADOR: bandera,
  TYPESAFE_API_KEY: opcional,
  // v2/09 §3 manda: sin secretos, las funciones correspondientes se ocultan; el arranque sigue.
  ACTION_TOKEN_SECRET: secretoOpcional,
  CORREO_PEPPER: secretoOpcional,
  CRON_SECRET: secretoOpcional,
  PLAZOS_DEMO_SECONDS: enteroOpcional,
  PLAZOS_PAISES: paises,
  COBROS_PAISES: paises,
  PAISES_HABILITADOS: paises,
};

const EnvReal = z.object({
  ...Comunes,
  ANTHROPIC_API_KEY: obligatoria,
  ELEVENLABS_API_KEY: obligatoria,
  RESEND_API_KEY: obligatoria,
  KV_REST_API_URL: obligatoria,
  KV_REST_API_TOKEN: obligatoria,
  EMAIL_FROM: obligatoria,
  EMAIL_MODE: z.literal('demo', { error: 'EMAIL_MODE debe ser "demo"' }),
  DEMO_INBOX: z.preprocess(v => (typeof v === 'string' ? v.trim().toLowerCase() : v), z.email()),
  NEXT_PUBLIC_BASE_URL: z.preprocess(v => (typeof v === 'string' ? v.trim().replace(/\/+$/, '') : v), z.url()),
});

// Con USE_FAKE_EMAIL=1 (solo vistas previas y local, nunca producción) todo es real menos el correo,
// que se escribe en el registro del servidor: las variables de Resend dejan de ser obligatorias.
const EnvCorreoSimulado = EnvReal.extend({
  RESEND_API_KEY: opcional.transform(v => v ?? 're_correo_simulado'),
  EMAIL_FROM: opcional.transform(v => v ?? 'Reclamo Listo <onboarding@resend.dev>'),
  DEMO_INBOX: opcional.transform(v => (v ?? 'buzon-demo@reclamolisto.test').toLowerCase()),
});

// Con USE_FAKES=1 las demás no son obligatorias.
const EnvFalso = z.object({
  ...Comunes,
  ANTHROPIC_API_KEY: opcional,
  ELEVENLABS_API_KEY: opcional,
  RESEND_API_KEY: opcional,
  KV_REST_API_URL: opcional,
  KV_REST_API_TOKEN: opcional,
  EMAIL_FROM: opcional.transform(v => v ?? 'Reclamo Listo <onboarding@resend.dev>'),
  EMAIL_MODE: opcional.transform(() => 'demo' as const),
  DEMO_INBOX: opcional.transform(v => (v ?? 'buzon-demo@reclamolisto.test').toLowerCase()),
  NEXT_PUBLIC_BASE_URL: opcional.transform(v => (v ?? 'http://localhost:3000').replace(/\/+$/, '')),
});

export type Env = z.infer<typeof EnvReal>;
export type EnvFalso = z.infer<typeof EnvFalso>;

export class ErrorDeEntorno extends Error {
  readonly variables: string[];

  constructor(variables: string[]) {
    super(`Variables de entorno faltantes o inválidas: ${variables.join(', ')}. Revisa .env.example.`);
    this.name = 'ErrorDeEntorno';
    this.variables = variables;
  }
}

export function usaFalsos(fuente: Record<string, string | undefined> = process.env): boolean {
  return fuente.USE_FAKES === '1';
}

export function usaCorreoSimulado(fuente: Record<string, string | undefined> = process.env): boolean {
  return fuente.USE_FAKE_EMAIL === '1';
}

/** En Vercel, si no se fijó NEXT_PUBLIC_BASE_URL, se usa la dirección del propio despliegue. */
function conUrlBase(fuente: Record<string, string | undefined>): Record<string, string | undefined> {
  if (fuente.NEXT_PUBLIC_BASE_URL?.trim()) return fuente;
  const dominio = fuente.VERCEL_ENV === 'production' ? fuente.VERCEL_PROJECT_PRODUCTION_URL : fuente.VERCEL_URL;
  return dominio ? { ...fuente, NEXT_PUBLIC_BASE_URL: `https://${dominio}` } : fuente;
}

export function enMantenimiento(fuente: Record<string, string | undefined> = process.env): boolean {
  return fuente.MAINTENANCE === '1';
}

/** Bandera del módulo «Cancela a tiempo». Apagada: el inicio no muestra el enlace y sus rutas responden 404. */
export function suscripcionesActivas(fuente: Record<string, string | undefined> = process.env): boolean {
  return fuente.SUSCRIPCIONES === '1' || fuente.SUSCRIPCIONES === 'true';
}

export function entradaUnicaActiva(fuente: Record<string, string | undefined> = process.env): boolean {
  return fuente.ENTRADA_UNICA === '1' || fuente.ENTRADA_UNICA === 'true';
}

export function plazosActivos(fuente: Record<string, string | undefined> = process.env): boolean {
  return fuente.PLAZOS === '1' || fuente.PLAZOS === 'true';
}

export function vuelosActivos(fuente: Record<string, string | undefined> = process.env): boolean {
  return fuente.VUELOS === '1' || fuente.VUELOS === 'true';
}

export function cobrosActivos(fuente: Record<string, string | undefined> = process.env): boolean {
  return fuente.COBROS === '1' || fuente.COBROS === 'true';
}

/** Clasificador rápido: bandera encendida y clave presente. Sin la clave la función no existe y nada falla. */
export function jevClasificadorActivo(fuente: Record<string, string | undefined> = process.env): boolean {
  return (fuente.JEV_CLASIFICADOR === '1' || fuente.JEV_CLASIFICADOR === 'true')
    && (fuente.TYPESAFE_API_KEY?.trim().length ?? 0) > 0;
}

export function accionesCorreoActivas(fuente: Record<string, string | undefined> = process.env): boolean {
  return (fuente.ACTION_TOKEN_SECRET?.trim().length ?? 0) >= 32;
}

export function misEnlacesActivos(fuente: Record<string, string | undefined> = process.env): boolean {
  return (fuente.CORREO_PEPPER?.trim().length ?? 0) >= 32;
}

export function avisosPlazosActivos(fuente: Record<string, string | undefined> = process.env): boolean {
  return (fuente.CRON_SECRET?.trim().length ?? 0) >= 32;
}

/** Valida y devuelve el entorno. Lanza ErrorDeEntorno nombrando lo que falta (nunca imprime valores). */
export function leerEnv(fuente: Record<string, string | undefined> = process.env): Env | EnvFalso {
  // El correo simulado nunca se admite en producción: ahí no se pasa a servicios falsos en silencio.
  if (!usaFalsos(fuente) && usaCorreoSimulado(fuente) && fuente.VERCEL_ENV === 'production') {
    throw new ErrorDeEntorno(['USE_FAKE_EMAIL']);
  }
  const esquema = usaFalsos(fuente) ? EnvFalso : usaCorreoSimulado(fuente) ? EnvCorreoSimulado : EnvReal;
  const resultado = esquema.safeParse(conUrlBase(fuente));
  if (!resultado.success) {
    const variables = [...new Set(resultado.error.issues.map(i => String(i.path[0] ?? '?')))];
    throw new ErrorDeEntorno(variables);
  }
  return resultado.data;
}

let cache: Env | EnvFalso | null = null;

export function obtenerEnv(): Env | EnvFalso {
  cache ??= leerEnv();
  return cache;
}

/** Entorno completo para servicios reales. Lanza si se pide estando en modo falso. */
export function obtenerEnvReal(): Env {
  if (usaFalsos()) throw new Error('obtenerEnvReal() no está disponible con USE_FAKES=1');
  return obtenerEnv() as Env;
}

/**
 * Validación de arranque. La llama `register()` de src/instrumentation.ts cuando inicia el servidor.
 * Si el entorno no es válido, escribe en el registro qué variables fallan (nunca sus valores) y lanza:
 * el servidor no arranca. No corre durante `next build`. Con USE_FAKES=1 no exige claves.
 */
export function validarArranque(fuente: Record<string, string | undefined> = process.env): void {
  if (fuente.NEXT_PHASE === 'phase-production-build') return;
  try {
    cache = leerEnv(fuente);
  } catch (e) {
    if (e instanceof ErrorDeEntorno) console.error(`[arranque] Reclamo Listo no puede iniciar. ${e.message}`);
    throw e;
  }
}

/** Solo para pruebas. */
export function reiniciarEnv(): void {
  cache = null;
}
