import { crearRepositorioPlazos } from '@/services/plazos/repositorio';
import type { RepositorioIndiceCorreo } from '@/contracts';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
// Repositorio en memoria con las mismas reglas que el de Redis: candado de corrida (150 s),
// escrituras con runId, tabla de transiciones, candado de envío (60 s) y transición perezosa.
// Guarda en memoria del proceso: NO sirve en Vercel.
import {
  Caso, decodificarCaso, CorridaObsoleta, ESTADOS_CON_CARTA, ErrorReclamo, EventoCaso, MAX_CORRIDAS,
  TransicionInvalida, puedeTransicionar,
  type Archivo, type CierreCorrida, type EventoNuevo, type RepositorioCasos, type ResultadoIniciarCorrida,
} from '@/contracts';
import { nuevoCasoId, nuevoRunId } from '@/lib/ids';
import { aplicarDatos, esRecalculoPorDatos } from '@/services/datosCaso';
import { huellaEntrada } from '@/services/entradaIdempotente';
import { obtenerModuloTipo } from '@/services/tipos';
import { datosDeCasoSaneados, sanearRelatosDelCaso } from '@/services/tipos/textoPersona';

export const VENCE_CANDADO_CORRIDA_MS = 150_000;
export const VENCE_CANDADO_ENVIO_MS = 60_000;

type Registro = {
  caso: Caso;
  boleta: Archivo | null;
  boletaVence: number | null;
  audio: Archivo | null;
  eventos: EventoCaso[];
  candadoCorrida: { runId: string; vence: number } | null;
  candadoEnvio: { token: string; vence: number } | null;
};

export type OpcionesRepositorioMemoria = {
  indiceCorreo?: RepositorioIndiceCorreo;
  ahora?: () => Date;
  nuevoId?: () => string;
  nuevoRunId?: () => string;
};

export function crearRepositorioMemoria(opciones: OpcionesRepositorioMemoria = {}): RepositorioCasos {
  const ahora = opciones.ahora ?? (() => new Date());
  const idCaso = opciones.nuevoId ?? nuevoCasoId;
  const idCorrida = opciones.nuevoRunId ?? nuevoRunId;
  const registros = new Map<string, Registro>();
  const recibos = new Map<string, string>();

  const iso = () => ahora().toISOString();
  const copia = <T>(v: T): T => structuredClone(v);

  function registro(id: string): Registro {
    const r = registros.get(id);
    if (!r) throw new ErrorReclamo('CASO_NO_EXISTE');
    return r;
  }

  function corridaViva(r: Registro): string | null {
    if (r.candadoCorrida && r.candadoCorrida.vence > ahora().getTime()) return r.candadoCorrida.runId;
    return null;
  }

  function exigirCorridaVigente(r: Registro, id: string, runId: string): void {
    if (r.caso.runId !== runId || corridaViva(r) !== runId || r.caso.estado !== 'procesando') {
      throw new CorridaObsoleta(id, runId);
    }
  }

  function escribir(r: Registro, cambios: Partial<Caso>): Caso {
    // id, runId y corridas solo los cambia el repositorio.
    const { id: _id, runId: _runId, corridas: _corridas, creadoEn: _creadoEn, ...resto } = cambios;
    void _id; void _runId; void _corridas; void _creadoEn;
    const nuevo = { ...r.caso, ...copia(resto), actualizadoEn: iso() };
    r.caso = Caso.parse(nuevo.tipo !== r.caso.tipo ? sanearRelatosDelCaso(nuevo) : nuevo);
    return decodificarCaso(copia(r.caso));
  }

  return {
    ...crearRepositorioPlazos(crearAlmacenMemoria(ahora), { ahora, indiceCorreo: opciones.indiceCorreo }),
    async crear(datos, opcionesCrear) {
      const d = datosDeCasoSaneados(datos);
      const huella = opcionesCrear?.claveIdempotencia !== undefined ? huellaEntrada(opcionesCrear.claveIdempotencia) : null;
      const existente = huella ? registros.get(recibos.get(huella) ?? '') : undefined;
      if (existente) return decodificarCaso(copia(existente.caso));
      const marca = iso();
      const caso = Caso.parse({
        id: idCaso(),
        creadoEn: marca,
        actualizadoEn: marca,
        estado: 'recibido',
        runId: null,
        corridas: 0,
        tipo: d.tipo,
        plazos: [], vuelo: null, cobro: null, clasificacion: null,
        respuestas: {}, versionDatos: 0, enviosDatos: 0, versionDatosProcesada: 0,
        pais: d.pais,
        persona: d.persona,
        relatoEscrito: d.relatoEscrito,
        tieneAudio: d.audio !== null,
        relato: null, boleta: null, hechos: null, derecho: null, normas: [],
        canal: null, carta: null, revision: null, escalamiento: null,
        envio: null, seguimiento: null, error: null,
      } satisfies Caso);
      registros.set(caso.id, {
        caso,
        boleta: { mime: d.boleta.mime, bytes: d.boleta.bytes.slice() },
        boletaVence: obtenerModuloTipo(d.tipo).conservaImagen === false ? Date.parse(marca) + 3600_000 : null,
        audio: d.audio ? { mime: d.audio.mime, bytes: d.audio.bytes.slice() } : null,
        eventos: [],
        candadoCorrida: null,
        candadoEnvio: null,
      });
      if (huella) recibos.set(huella, caso.id);
      return copia(caso);
    },

    async leerSinEfectos(id) {
      const r = registros.get(id);
      return r ? decodificarCaso(copia(r.caso)) : null;
    },

    async leer(id) {
      const r = registros.get(id);
      if (!r) return null;
      // Transición perezosa: ocurre una sola vez, porque después el estado ya no es `enviado`.
      if (r.caso.estado === 'enviado' && r.caso.seguimiento
        && Date.parse(r.caso.seguimiento.programadoPara) <= ahora().getTime()) {
        escribir(r, { estado: 'toca_seguimiento' });
      }
      return decodificarCaso(copia(r.caso));
    },

    async guardarDatos(id, peticion) {
      const r = registro(id);
      const nuevo = aplicarDatos(r.caso, peticion, ahora());
      if (corridaViva(r)) throw new ErrorReclamo('CORRIDA_EN_CURSO');
      if (r.candadoEnvio && r.candadoEnvio.vence > ahora().getTime()) throw new ErrorReclamo('ENVIO_EN_CURSO');
      r.caso = nuevo;
      r.eventos = [];
      return copia(nuevo);
    },

    async iniciarCorrida(id): Promise<ResultadoIniciarCorrida> {
      const r = registro(id);
      if (ESTADOS_CON_CARTA.includes(r.caso.estado)) return { resultado: 'ya_lista' };
      const viva = corridaViva(r);
      if (viva) return { resultado: 'en_curso', runId: viva };
      const recalculo = esRecalculoPorDatos(r.caso);
      if (!recalculo && r.caso.corridas >= MAX_CORRIDAS) return { resultado: 'sin_reintentos' };

      const runId = idCorrida();
      r.candadoCorrida = { runId, vence: ahora().getTime() + VENCE_CANDADO_CORRIDA_MS };
      r.eventos = [];
      r.caso = Caso.parse({
        ...r.caso, estado: 'procesando', runId, corridas: r.caso.corridas + (recalculo ? 0 : 1),
        versionDatosProcesada: r.caso.versionDatos, error: null, actualizadoEn: iso(),
      });
      return { resultado: 'iniciada', runId };
    },

    async guardarEnCorrida(id, runId, cambios) {
      const r = registro(id);
      exigirCorridaVigente(r, id, runId);
      // El estado solo cambia al cerrar la corrida.
      if (cambios.estado && cambios.estado !== r.caso.estado) throw new TransicionInvalida(r.caso.estado, cambios.estado);
      return escribir(r, cambios);
    },

    async agregarEvento(id, runId, evento: EventoNuevo) {
      const r = registro(id);
      exigirCorridaVigente(r, id, runId);
      r.eventos.push(EventoCaso.parse({ ...evento, seq: r.eventos.length + 1, ts: iso(), runId }));
    },

    async cerrarCorrida(id, runId, cierre: CierreCorrida) {
      const r = registro(id);
      exigirCorridaVigente(r, id, runId);
      const marca = iso();
      const terminales: EventoNuevo[] = cierre.estado === 'error'
        ? [{ tipo: 'caso.error', codigo: cierre.error.codigo, texto: cierre.error.mensaje }]
        : cierre.estado === 'plazos_guardados'
          ? [{ tipo: 'caso.estado', estado: cierre.estado }, { tipo: 'caso.plazos_guardados', plazos: cierre.cambios.plazos ?? r.caso.plazos }]
          : [{ tipo: 'caso.estado', estado: cierre.estado }, { tipo: 'caso.listo' }];

      // Primero se valida todo; solo si todo es válido se escribe. Aquí no hay `await`:
      // ninguna lectura puede ver un estado intermedio.
      const { id: _id, runId: _runId, corridas: _corridas, creadoEn: _creadoEn, ...resto } = cierre.cambios ?? {};
      void _id; void _runId; void _corridas; void _creadoEn;
      const nuevo = {
        ...r.caso, ...copia(resto),
        estado: cierre.estado,
        error: cierre.estado === 'error' ? cierre.error : null,
        actualizadoEn: marca,
      };
      const caso = Caso.parse(nuevo.tipo !== r.caso.tipo ? sanearRelatosDelCaso(nuevo) : nuevo);
      const eventos = terminales.map((e, i) => EventoCaso.parse({ ...e, seq: r.eventos.length + 1 + i, ts: marca, runId }));

      if (obtenerModuloTipo(r.caso.tipo).conservaImagen === false) r.boleta = null;
      r.caso = caso;
      r.eventos.push(...eventos);
      r.candadoCorrida = null;
      return decodificarCaso(copia(r.caso));
    },

    async guardar(id, cambios) {
      const r = registro(id);
      if (cambios.estado && cambios.estado !== r.caso.estado
        && (r.caso.estado === 'procesando' || !puedeTransicionar(r.caso.estado, cambios.estado))) {
        throw new TransicionInvalida(r.caso.estado, cambios.estado);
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

    async leerEventos(id, desde = 0) {
      const r = registros.get(id);
      if (!r) return [];
      return copia(r.eventos.filter(e => e.seq > desde));
    },

    async leerBoleta(id) {
      const r = registros.get(id);
      if (r && r.boletaVence !== null && r.boletaVence <= ahora().getTime()) r.boleta = null;
      const b = r?.boleta;
      return b ? { mime: b.mime, bytes: b.bytes.slice() } : null;
    },

    async leerAudio(id) {
      const a = registros.get(id)?.audio;
      return a ? { mime: a.mime, bytes: a.bytes.slice() } : null;
    },

    async borrarAudio(id) {
      const r = registros.get(id);
      if (r) r.audio = null;
    },
  };
}
