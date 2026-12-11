// Banco de pruebas de las acciones de correo (C6). Un solo reloj para todo:
//   - casos: repositorio sembrado con la transición perezosa en `leer` (como el real) y contador de escrituras,
//     con el `responderSeguimiento` REAL;
//   - suscripciones: el banco del mensajero de suscripciones (repositorio de Redis simulado, Resend simulado)
//     con el `decidir` REAL;
//   - registro `accion:{jti}`: almacén en memoria con contador de escrituras.
import {
  ErrorReclamo, type Caso, type Contenedor, type OpcionAccion, type RepositorioCasos, type RepositorioSuscripciones,
  type ServicioCorreo, type ServiciosSuscripcion, type Suscripcion,
} from '@/contracts';
import { PERSONA_EJEMPLO, casoEjemploEnviado, resultadoSuscripcionEjemplo } from '@/fakes';
import { firmarAccion } from '@/lib/accion';
import { hoyEn } from '@/lib/fechas';
import { crearCorreoResend, responderSeguimiento } from '@/services';
import type { DepsConfirmar } from '@/services/acciones/confirmar';
import { crearPuertoDominio } from '@/services/acciones/dominio';
import { crearRegistroAcciones } from '@/services/acciones/registro';
import { crearAlmacenMemoria, type AlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearRepositorioSuscripciones } from '@/services/suscripciones';
import { crearResendSimulado, type ResendSimulado } from '../ayudas';
import { BUZON, CAPTURA, T0, mensajero } from './suscripcionesBanco';

export const SECRETO = 'secreto-de-prueba-de-acciones-0123456789';
export const OTRO_SECRETO = 'otro-secreto-de-prueba-de-acciones-98765';
export const ID_CASO = 'caso_ejemplo_mx_000001';
const DIA_S = 86_400;

export type BancoAcciones = {
  ahora: () => Date;
  avanzar: (segundos: number) => void;
  sus: BancoSus;
  almacen: AlmacenMemoria;
  casos: Map<string, Caso>;
  /** Escrituras en el repositorio de casos y en el almacén de acciones. */
  escrituras: { casos: number; acciones: number };
  contenedor: Contenedor;
  deps: DepsConfirmar;
  /** Siembra un caso enviado, con el recordatorio en `programadoPara` (por defecto, ya llegó). */
  sembrarCaso: (cambios?: Partial<Caso>) => Caso;
  /** Una suscripción en `vigilando` con el aviso programado. */
  suscripcion: () => Promise<string>;
  /** Token firmado. `jti` fijo opcional; `exp` por defecto, dentro de 10 días. */
  token: (t: 'caso' | 'suscripcion', id: string, a: OpcionAccion, o?: { exp?: number; jti?: string; secreto?: string }) => string;
};

/** Lectura directa del registro (sin transición perezosa). */
export const leerSus = async (b: BancoAcciones, id: string): Promise<Suscripcion> => (await b.sus.repo.leerSinEfectos(id))!;
export const solicitudesSus = (b: BancoAcciones) => b.sus.resend.enviados.filter(e => e.clave.startsWith('cancelacion:'));

let contadorJti = 0;
/** 22 caracteres base64url que terminan en A: un `jti` válido distinto en cada llamada. */
export function jtiNuevo(): string {
  contadorJti += 1;
  return `${String(contadorJti).padStart(21, 'j')}A`;
}

/** Suscripciones con ids de 21 caracteres, como los reales (el token los exige). */
export type BancoSus = {
  repo: RepositorioSuscripciones;
  resend: ResendSimulado;
  deps: ServiciosSuscripcion;
  almacen: AlmacenMemoria;
};

export function crearBancoAcciones(): BancoAcciones {
  let ms = T0;
  const ahora = () => new Date(ms);
  let n = 0;
  const almacenSus = crearAlmacenMemoria(ahora);
  const repoSus = crearRepositorioSuscripciones(almacenSus, {
    ahora, nuevoId: () => `sus_acciones_${String(n += 1).padStart(9, '0')}`, nuevoRunId: () => `run_${String(n += 1).padStart(3, '0')}`,
  });
  const resend = crearResendSimulado(ahora);
  const sus: BancoSus = {
    repo: repoSus, resend, almacen: almacenSus,
    deps: {
      suscripciones: repoSus,
      correo: crearCorreoResend({
        modo: 'demo', remitente: 'Reclamo Listo <onboarding@resend.dev>', buzonDemo: BUZON, permitidos: [PERSONA_EJEMPLO.correo], cliente: resend,
      }),
      limites: { permitir: async () => true },
      ahora,
    },
  };
  const escrituras = { casos: 0, acciones: 0 };

  const casos = new Map<string, Caso>();
  const candados = new Map<string, string>();
  const copia = <T>(v: T): T => structuredClone(v);
  const repoCasos = {
    async leerSinEfectos(id: string) {
      const c = casos.get(id);
      return c ? copia(c) : null;
    },
    async leer(id: string) {
      const c = casos.get(id);
      if (!c) return null;
      if (c.estado === 'enviado' && c.seguimiento && Date.parse(c.seguimiento.programadoPara) <= ahora().getTime()) {
        escrituras.casos += 1;
        casos.set(id, { ...c, estado: 'toca_seguimiento' });
      }
      return copia(casos.get(id)!);
    },
    async guardar(id: string, cambios: Partial<Caso>) {
      const c = casos.get(id);
      if (!c) throw new ErrorReclamo('CASO_NO_EXISTE');
      escrituras.casos += 1;
      const nuevo = { ...c, ...cambios, actualizadoEn: ahora().toISOString() };
      casos.set(id, nuevo);
      return copia(nuevo);
    },
    async tomarCandadoEnvio(id: string) {
      if (candados.has(id)) return null;
      const token = `candado_${Math.random()}`;
      candados.set(id, token);
      return token;
    },
    async soltarCandadoEnvio(id: string, token: string) {
      if (candados.get(id) === token) candados.delete(id);
    },
  } as unknown as RepositorioCasos;
  const correoCasos: ServicioCorreo = {
    async enviar() { return { id: 'falso' }; },
    async cancelar() {},
  };

  const almacenBase = crearAlmacenMemoria(ahora);
  const almacen: AlmacenMemoria = {
    ...almacenBase,
    async set(clave, valor, opciones) {
      escrituras.acciones += 1;
      return almacenBase.set(clave, valor, opciones);
    },
    async del(...claves) {
      escrituras.acciones += 1;
      return almacenBase.del(...claves);
    },
    async ejecutar(guion, claves, args) {
      escrituras.acciones += 1;
      return almacenBase.ejecutar(guion, claves, args);
    },
  };

  const m = mensajero();
  const contenedor = {
    servicios: { casos: repoCasos, correo: correoCasos, ahora, limites: { permitir: async () => true } },
    responderSeguimiento,
    suscripciones: { servicios: sus.deps, decidir: m.decidir, asegurarAviso: m.asegurarAviso, retirarAvisos: m.retirarAvisos },
  } as unknown as Contenedor;

  return {
    ahora,
    avanzar(segundos) { ms += segundos * 1000; },
    sus,
    almacen,
    casos,
    escrituras,
    contenedor,
    deps: { registro: crearRegistroAcciones(almacen, ahora), dominio: crearPuertoDominio(contenedor), ahora },
    sembrarCaso(cambios = {}) {
      const base = casoEjemploEnviado();
      const caso: Caso = {
        ...base,
        creadoEn: ahora().toISOString(),
        seguimiento: { ...base.seguimiento!, programadoPara: ahora().toISOString(), aviso: null },
        ...cambios,
      };
      casos.set(caso.id, caso);
      return caso;
    },
    async suscripcion() {
      const { id, persona } = await repoSus.crear({ persona: PERSONA_EJEMPLO, captura: CAPTURA });
      const corrida = await repoSus.iniciarCorrida(id);
      if (corrida.resultado !== 'iniciada') throw new Error('no se pudo iniciar la corrida');
      await repoSus.cerrarCorrida(id, corrida.runId, {
        estado: 'vigilando',
        cambios: resultadoSuscripcionEjemplo({ id, persona, hoy: hoyEn('MX', ahora()), cierre: ahora(), segundosAviso: 60 }),
      });
      await m.asegurarAviso(id, sus.deps);
      return id;
    },
    token(t, id, a, o = {}) {
      return firmarAccion({
        v: 1, t, id, a,
        exp: o.exp ?? Math.floor(ahora().getTime() / 1000) + 10 * DIA_S,
        jti: o.jti ?? jtiNuevo(),
      }, o.secreto ?? SECRETO);
    },
  };
}
