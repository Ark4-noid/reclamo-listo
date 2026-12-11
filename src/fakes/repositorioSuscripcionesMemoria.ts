// Repositorio de suscripciones en memoria, con las mismas reglas que tendrá el de Redis: candado de corrida
// (150 s), escrituras con runId, tabla de transiciones, candado de envío (60 s), transición perezosa
// `vigilando` → `toca_decidir` y vencimiento absoluto fijado al crear. Guarda en memoria del proceso: NO sirve en Vercel.
import {
  CorridaObsoleta, DIAS_VIDA_SUSCRIPCION, ESTADOS_SUSCRIPCION_LISTA, ErrorReclamo, EventoCaso, MAX_CORRIDAS_SUSCRIPCION,
  NuevaSuscripcion, Suscripcion, decodificarSuscripcion, preparadaVencida, TransicionInvalida, puedeTransicionarSuscripcion,
  type Archivo, type CierreCorridaSuscripcion, type EventoNuevo, type RepositorioSuscripciones, type ResultadoIniciarCorrida,
} from '@/contracts';
import { nuevoCasoId, nuevoRunId } from '@/lib/ids';
import { huellaEntrada } from '@/services/entradaIdempotente';

const VENCE_CANDADO_CORRIDA_MS = 150_000;
const VENCE_CANDADO_ENVIO_MS = 60_000;
const VENCE_ENVIO_EN_VUELO_MS = 330_000;
const MS_DIA = 86_400_000;
const ESTADOS_CON_RESULTADO = new Set(['preparada', ...ESTADOS_SUSCRIPCION_LISTA]);

type Registro = {
  suscripcion: Suscripcion;
  captura: Archivo;
  eventos: EventoCaso[];
  candadoCorrida: { runId: string; vence: number } | null;
  candadoEnvio: { token: string; vence: number } | null;
  envioEnVuelo?: { marca: string; vence: number } | null;
};

export type OpcionesRepositorioSuscripcionesMemoria = {
  ahora?: () => Date;
  nuevoId?: () => string;
  nuevoRunId?: () => string;
};

export function crearRepositorioSuscripcionesMemoria(opciones: OpcionesRepositorioSuscripcionesMemoria = {}): RepositorioSuscripciones {
  const ahora = opciones.ahora ?? (() => new Date());
  const idNuevo = opciones.nuevoId ?? nuevoCasoId;
  const idCorrida = opciones.nuevoRunId ?? nuevoRunId;
  const registros = new Map<string, Registro>();
  const recibos = new Map<string, string>();
  const avisosProgramados: string[] = [];

  const iso = () => ahora().toISOString();
  const copia = <T>(v: T): T => structuredClone(v);

  /** Un registro vencido ya no existe, igual que una clave de Redis. */
  function buscar(id: string): Registro | undefined {
    const r = registros.get(id);
    if (r && (Date.parse(r.suscripcion.venceEn) <= ahora().getTime() || preparadaVencida(r.suscripcion, ahora()))) {
      registros.delete(id);
      return undefined;
    }
    return r;
  }

  function registro(id: string): Registro {
    const r = buscar(id);
    if (!r) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');
    return r;
  }

  function corridaViva(r: Registro): string | null {
    if (r.candadoCorrida && r.candadoCorrida.vence > ahora().getTime()) return r.candadoCorrida.runId;
    return null;
  }

  function exigirCorridaVigente(r: Registro, id: string, runId: string): void {
    if (r.suscripcion.runId !== runId || corridaViva(r) !== runId || r.suscripcion.estado !== 'procesando') {
      throw new CorridaObsoleta(id, runId);
    }
  }

  /** id, runId, corridas, creadoEn y venceEn solo los fija el repositorio. */
  function limpiar(cambios: Partial<Suscripcion>): Partial<Suscripcion> {
    const { id: _id, runId: _runId, corridas: _corridas, creadoEn: _creadoEn, venceEn: _venceEn, ...resto } = cambios;
    void _id; void _runId; void _corridas; void _creadoEn; void _venceEn;
    return copia(resto);
  }

  function escribir(r: Registro, cambios: Partial<Suscripcion>): Suscripcion {
    r.suscripcion = Suscripcion.parse({ ...r.suscripcion, ...limpiar(cambios), actualizadoEn: iso() });
    return decodificarSuscripcion(copia(r.suscripcion));
  }

  /** El candado de envío existe, no venció y es de `token`. */
  const candadoEnvioDe = (r: Registro, token: string): boolean =>
    r.candadoEnvio !== null && r.candadoEnvio.token === token && r.candadoEnvio.vence > ahora().getTime();

  const enVuelo = (r: Registro): boolean => !!r.envioEnVuelo && r.envioEnVuelo.vence > ahora().getTime();

  return {
    async crear(datos, opcionesCrear) {
      const d = NuevaSuscripcion.parse(datos);
      const huella = opcionesCrear?.claveIdempotencia !== undefined ? huellaEntrada(opcionesCrear.claveIdempotencia) : null;
      const existente = huella ? buscar(recibos.get(huella) ?? '') : undefined;
      if (existente) return decodificarSuscripcion(copia(existente.suscripcion));
      const creado = ahora();
      const suscripcion = Suscripcion.parse({
        id: idNuevo(),
        creadoEn: creado.toISOString(),
        actualizadoEn: creado.toISOString(),
        venceEn: new Date(creado.getTime() + DIAS_VIDA_SUSCRIPCION * MS_DIA).toISOString(),
        estado: 'recibido',
        runId: null,
        corridas: 0,
        persona: d.persona,
        fechaCobroManual: null,
        lectura: null, datos: null, canal: null, solicitud: null, aviso: null, decision: null, error: null,
      } satisfies Suscripcion);
      registros.set(suscripcion.id, {
        suscripcion,
        captura: { mime: d.captura.mime, bytes: d.captura.bytes.slice() },
        eventos: [],
        candadoCorrida: null,
        candadoEnvio: null,
      });
      if (huella) recibos.set(huella, suscripcion.id);
      return copia(suscripcion);
    },

    async leerSinEfectos(id) {
      const r = registros.get(id);
      if (!r || Date.parse(r.suscripcion.venceEn) <= ahora().getTime() || preparadaVencida(r.suscripcion, ahora())) return null;
      return decodificarSuscripcion(copia(r.suscripcion));
    },

    async leer(id) {
      const r = buscar(id);
      if (!r) return null;
      // Transición perezosa: ocurre una sola vez, porque después el estado ya no es `vigilando`.
      // La gobierna `aviso.instante`, y solo ese valor; no depende de que el correo haya salido.
      const { estado, aviso } = r.suscripcion;
      if (estado === 'vigilando' && aviso && Date.parse(aviso.instante) <= ahora().getTime()) {
        escribir(r, { estado: 'toca_decidir' });
      }
      return decodificarSuscripcion(copia(r.suscripcion));
    },

    async iniciarCorrida(id, cambios): Promise<ResultadoIniciarCorrida> {
      const r = registro(id);
      if (ESTADOS_CON_RESULTADO.has(r.suscripcion.estado)) return { resultado: 'ya_lista' };
      const viva = corridaViva(r);
      if (viva) return { resultado: 'en_curso', runId: viva };
      if (r.suscripcion.corridas >= MAX_CORRIDAS_SUSCRIPCION) return { resultado: 'sin_reintentos' };

      const runId = idCorrida();
      const suscripcion = Suscripcion.parse({
        ...r.suscripcion,
        estado: 'procesando',
        runId,
        corridas: r.suscripcion.corridas + 1,
        fechaCobroManual: cambios?.fechaCobroManual ?? r.suscripcion.fechaCobroManual,
        error: null,
        actualizadoEn: iso(),
      });
      r.candadoCorrida = { runId, vence: ahora().getTime() + VENCE_CANDADO_CORRIDA_MS };
      r.eventos = [];
      r.suscripcion = suscripcion;
      return { resultado: 'iniciada', runId };
    },

    async agregarEvento(id, runId, evento: EventoNuevo) {
      const r = registro(id);
      exigirCorridaVigente(r, id, runId);
      r.eventos.push(EventoCaso.parse({ ...evento, seq: r.eventos.length + 1, ts: iso(), runId }));
    },

    async cerrarCorrida(id, runId, cierre: CierreCorridaSuscripcion) {
      const r = registro(id);
      exigirCorridaVigente(r, id, runId);
      const marca = iso();
      const terminal: EventoNuevo = cierre.estado !== 'error'
        ? { tipo: 'caso.listo' }
        : { tipo: 'caso.error', codigo: cierre.error.codigo, texto: cierre.error.mensaje };

      // Primero se valida todo; solo si todo es válido se escribe. Aquí no hay `await`:
      // ninguna lectura puede ver el estado `vigilando` sin su aviso.
      const suscripcion = Suscripcion.parse({
        ...r.suscripcion, ...limpiar(cierre.cambios ?? {}),
        estado: cierre.estado,
        error: cierre.estado === 'error' ? cierre.error : null,
        actualizadoEn: marca,
      });
      const evento = EventoCaso.parse({ ...terminal, seq: r.eventos.length + 1, ts: marca, runId });

      r.suscripcion = suscripcion;
      r.eventos.push(evento);
      r.candadoCorrida = null;
      return decodificarSuscripcion(copia(r.suscripcion));
    },

    async guardar(id, cambios) {
      const r = registro(id);
      const de = r.suscripcion.estado;
      if (cambios.estado && cambios.estado !== de && (de === 'procesando' || !puedeTransicionarSuscripcion(de, cambios.estado))) {
        throw new TransicionInvalida(de, cambios.estado);
      }
      return escribir(r, cambios);
    },

    async tomarCandadoEnvio(id) {
      const r = registro(id);
      if (r.candadoEnvio !== null && r.candadoEnvio.vence > ahora().getTime()) return null;
      const token = idCorrida();
      r.candadoEnvio = { token, vence: ahora().getTime() + VENCE_CANDADO_ENVIO_MS };
      return token;
    },

    async soltarCandadoEnvio(id, token) {
      const r = registros.get(id);
      // Solo lo suelta quien lo tomó: un candado vencido y readquirido es de otra petición.
      if (r && r.candadoEnvio?.token === token) r.candadoEnvio = null;
    },

    async guardarConCandado(id, token, cambios) {
      const r = registro(id);
      // Sin `await` entre la comprobación y la escritura: son un solo paso, como en el guion de Redis.
      if (!candadoEnvioDe(r, token)) throw new ErrorReclamo('ENVIO_EN_CURSO');
      const de = r.suscripcion.estado;
      if (cambios.estado && cambios.estado !== de && (de === 'procesando' || !puedeTransicionarSuscripcion(de, cambios.estado))) {
        throw new TransicionInvalida(de, cambios.estado);
      }
      return escribir(r, cambios);
    },

    async marcarEnvioEnVuelo(id, token) {
      const r = registro(id);
      if (enVuelo(r)) return null;
      // La marca se pone primero y el candado se comprueba después, en el mismo orden que en Redis.
      const marca = idCorrida();
      r.envioEnVuelo = { marca, vence: ahora().getTime() + VENCE_ENVIO_EN_VUELO_MS };
      if (!candadoEnvioDe(r, token)) {
        r.envioEnVuelo = null;
        throw new ErrorReclamo('ENVIO_EN_CURSO');
      }
      return marca;
    },

    async desmarcarEnvioEnVuelo(id, marca) {
      const r = registros.get(id);
      if (r && r.envioEnVuelo?.marca === marca) r.envioEnVuelo = null;
    },

    async hayEnvioEnVuelo(id) {
      const r = buscar(id);
      return r !== undefined && enVuelo(r);
    },

    async leerEventos(id, desde = 0) {
      const r = buscar(id);
      if (!r) return [];
      return copia(r.eventos.filter(e => e.seq > desde));
    },

    async leerCaptura(id) {
      const c = buscar(id)?.captura;
      return c ? { mime: c.mime, bytes: c.bytes.slice() } : null;
    },

    async registrarAvisoProgramado(id) {
      if (!avisosProgramados.includes(id)) avisosProgramados.push(id);
    },

    async listarAvisosProgramados() {
      return [...avisosProgramados];
    },
  };
}
