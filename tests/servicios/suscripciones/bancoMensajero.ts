// Banco de pruebas del mensajero de suscripciones: repositorio de Redis simulado, correo real sobre un
// Resend simulado (con sus reglas de idempotencia) y ganchos para simular caídas.
import { ErrorReclamo, type ServiciosSuscripcion, type Suscripcion, type ValidarSolicitud } from '@/contracts';
import { PERSONA_EJEMPLO } from '@/fakes';
import { crearCorreoResend } from '@/services';
import { crearMensajeroSuscripciones } from '@/services/suscripciones';
import type { RepositorioSuscripcionesCercado } from '@/services/suscripciones/repositorio';
import { crearResendSimulado, type ResendSimulado } from '../ayudas';
import { crearBancoSuscripciones, type BancoSuscripciones } from './ayudas';

export const BUZON = 'buzon-demo@reclamolisto.test';
export const URL_BASE = 'https://reclamolisto.test';
export const HORA = 3600;

export type BancoMensajero = BancoSuscripciones & {
  resend: ResendSimulado;
  deps: ServiciosSuscripcion;
  /** Hace fallar una vez la próxima escritura que cumpla la condición (la función «muere» ahí). */
  fallarGuardar: (cuando: (cambios: Partial<Suscripcion>) => boolean) => void;
  /** Las próximas `veces` cancelaciones en Resend responden con este estado HTTP. */
  fallarCancelar: (estado: number, veces?: number) => void;
  /** Hace fallar una vez el próximo registro en el índice de avisos programados. */
  fallarIndice: () => void;
  /**
   * Retiene la respuesta del próximo envío a Resend. `enVuelo` se resuelve cuando la llamada ya está
   * detenida; `soltar()` la deja terminar.
   */
  retenerEnvio: () => { enVuelo: Promise<void>; soltar: () => void };
};

export function preparar(o: { permitidos?: string[] } = {}): BancoMensajero {
  const b = crearBancoSuscripciones();
  const resend = crearResendSimulado(b.ahora);
  let condicion: ((cambios: Partial<Suscripcion>) => boolean) | null = null;
  const base = b.repo as RepositorioSuscripcionesCercado;
  const morir = (cambios: Partial<Suscripcion>) => {
    if (!condicion?.(cambios)) return;
    condicion = null;
    throw new Error('la función murió antes de guardar');
  };
  let fallaIndice = false;
  const repo: RepositorioSuscripcionesCercado = {
    ...base,
    async guardar(id, cambios) {
      morir(cambios);
      return base.guardar(id, cambios);
    },
    async guardarConCandado(id, token, cambios) {
      morir(cambios);
      return base.guardarConCandado(id, token, cambios);
    },
    async registrarAvisoProgramado(id) {
      if (fallaIndice) {
        fallaIndice = false;
        throw new Error('Redis no respondió al indexar');
      }
      return base.registrarAvisoProgramado(id);
    },
  };
  let fallaCancelar: { estado: number; veces: number } | null = null;
  const cancelar = resend.emails.cancel.bind(resend.emails);
  resend.emails.cancel = async (id) => {
    if (fallaCancelar && fallaCancelar.veces > 0) {
      fallaCancelar.veces -= 1;
      return { data: null, error: { name: 'falla_simulada', message: 'x', statusCode: fallaCancelar.estado } };
    }
    return cancelar(id);
  };
  const deps: ServiciosSuscripcion = {
    suscripciones: repo,
    correo: crearCorreoResend({
      modo: 'demo', remitente: 'Reclamo Listo <onboarding@resend.dev>', buzonDemo: BUZON,
      permitidos: o.permitidos ?? [PERSONA_EJEMPLO.correo], cliente: resend,
    }),
    limites: { permitir: async () => true },
    ahora: b.ahora,
  };
  return {
    ...b, repo, resend, deps,
    fallarGuardar(cuando) { condicion = cuando; },
    fallarCancelar(estado, veces = 1) { fallaCancelar = { estado, veces }; },
    fallarIndice() { fallaIndice = true; },
    retenerEnvio() {
      let detenida = () => {};
      let soltar = () => {};
      const enVuelo = new Promise<void>(r => { detenida = r; });
      const espera = new Promise<void>(r => { soltar = r; });
      resend.alEnviar(async () => {
        resend.alEnviar(null);
        detenida();
        await espera;
      });
      return { enVuelo, soltar };
    },
  };
}

export const mensajero = (o: { validar?: ValidarSolicitud; permitidos?: string[] } = {}) => crearMensajeroSuscripciones({
  buzonDemo: BUZON, permitidos: o.permitidos ?? [PERSONA_EJEMPLO.correo], urlBase: URL_BASE, validar: o.validar,
});

export const codigo = async (p: Promise<unknown>): Promise<string> => {
  const e = await p.then(() => null, (x: unknown) => x);
  if (!(e instanceof ErrorReclamo)) throw new Error(`se esperaba un ErrorReclamo y llegó ${String(e)}`);
  return e.codigo;
};

export const avisos = (b: BancoMensajero) => b.resend.enviados.filter(e => e.clave.startsWith('aviso-sus:'));
export const solicitudes = (b: BancoMensajero) => b.resend.enviados.filter(e => e.clave.startsWith('cancelacion:'));
export const leer = async (b: BancoMensajero, id: string) => (await b.repo.leer(id))!;

/** Registro en vigilando con el aviso ya programado en Resend (re_1), a 60 s. */
export async function conAviso(b: BancoMensajero): Promise<string> {
  const s = await b.vigilando({ segundosAviso: 60 });
  await mensajero().asegurarAviso(s.id, b.deps);
  return s.id;
}
