import { crearRepositorioPlazos } from '@/services/plazos/repositorio';
import type { RepositorioIndiceCorreo } from '@/contracts';
// Repositorio de casos en Redis (docs/spec/02-arquitectura.md, secciones 4 y 6).
//
// Claves:
//   caso:{id}                  JSON del caso, sin imagen ni audio          14 días
//   caso:{id}:boleta           { mime, base64 }                            14 días
//   caso:{id}:audio            { mime, base64 }                            1 hora; se borra al transcribir
//   caso:{id}:eventos          lista de eventos de la corrida vigente      vence con el caso
//   caso:{id}:candado:corrida  runId                                       150 s
//   caso:{id}:candado:envio    marca de quien lo tomó                      60 s
//
// Cómo se escribe: se lee el texto del caso, se calcula y valida el caso nuevo en JavaScript y se
// confirma con un guion Lua que solo escribe si el texto guardado sigue siendo el que se leyó
// (y, en la corrida, si el candado sigue siendo de ese runId). Si otro escribió en medio, se
// vuelve a leer y se repite: dos agentes que guardan a la vez no se pisan.
//
// Los eventos se guardan sin `seq`: es su posición en la lista (la lista solo crece y se borra
// al iniciar otra corrida). Así el cierre agrega los eventos terminales sin saber cuántos hay.
import {
  Caso, decodificarCaso, CorridaObsoleta, ESTADOS_CON_CARTA, ErrorReclamo, EventoCaso, MAX_CORRIDAS,
  TransicionInvalida, puedeTransicionar,
  type Archivo, type CierreCorrida, type EventoNuevo, type RepositorioCasos, type ResultadoIniciarCorrida,
} from '@/contracts';
import { nuevoCasoId, nuevoRunId } from '@/lib/ids';
import type { AlmacenRedis } from './redis/almacen';
import { aplicarDatos, esRecalculoPorDatos } from './datosCaso';
import { huellaEntrada } from './entradaIdempotente';
import { obtenerModuloTipo } from './tipos';
import { datosDeCasoSaneados, sanearRelatosDelCaso } from './tipos/textoPersona';

export const VENCE_CASO_S = 14 * 24 * 3600;
export const VENCE_AUDIO_S = 3600;
export const VENCE_CANDADO_CORRIDA_MS = 150_000;
export const VENCE_CANDADO_ENVIO_MS = 60_000;

/** Reintentos de una escritura cuando otro cambió el caso en medio. */
const MAX_INTENTOS = 12;

export type OpcionesRepositorioRedis = {
  indiceCorreo?: RepositorioIndiceCorreo;
  ahora?: () => Date;
  nuevoId?: () => string;
  nuevoRunId?: () => string;
  /** Prefijo de todas las claves. Solo para pruebas contra un Redis real. */
  prefijo?: string;
  venceCandadoCorridaMs?: number;
  venceCandadoEnvioMs?: number;
};

type ArchivoGuardado = { mime: string; base64: string };

export function crearRepositorioRedis(almacen: AlmacenRedis, opciones: OpcionesRepositorioRedis = {}): RepositorioCasos {
  const ahora = opciones.ahora ?? (() => new Date());
  const idCaso = opciones.nuevoId ?? nuevoCasoId;
  const idCorrida = opciones.nuevoRunId ?? nuevoRunId;
  const prefijo = opciones.prefijo ?? '';
  const venceCorrida = opciones.venceCandadoCorridaMs ?? VENCE_CANDADO_CORRIDA_MS;
  const venceEnvio = opciones.venceCandadoEnvioMs ?? VENCE_CANDADO_ENVIO_MS;

  const clave = {
    caso: (id: string) => `${prefijo}caso:${id}`,
    boleta: (id: string) => `${prefijo}caso:${id}:boleta`,
    audio: (id: string) => `${prefijo}caso:${id}:audio`,
    eventos: (id: string) => `${prefijo}caso:${id}:eventos`,
    corrida: (id: string) => `${prefijo}caso:${id}:candado:corrida`,
    envio: (id: string) => `${prefijo}caso:${id}:candado:envio`,
  };
  const clavesDeCaso = (id: string) => [clave.caso(id), clave.corrida(id), clave.eventos(id)];

  const iso = () => ahora().toISOString();

  async function leerCrudo(id: string): Promise<{ crudo: string; caso: Caso } | null> {
    const crudo = await almacen.get(clave.caso(id));
    return crudo === null ? null : { crudo, caso: decodificarCaso(crudo) };
  }

  async function exigirCrudo(id: string): Promise<{ crudo: string; caso: Caso }> {
    const leido = await leerCrudo(id);
    if (!leido) throw new ErrorReclamo('CASO_NO_EXISTE');
    return leido;
  }

  /** Aplica cambios al caso. `id`, `runId`, `corridas` y `creadoEn` solo los cambia el repositorio. */
  function fusionar(caso: Caso, cambios: Partial<Caso>, fijos: Partial<Caso> = {}): Caso {
    const { id: _id, runId: _runId, corridas: _corridas, creadoEn: _creadoEn, ...resto } = cambios;
    void _id; void _runId; void _corridas; void _creadoEn;
    const nuevo = { ...caso, ...resto, ...fijos, actualizadoEn: iso() };
    return Caso.parse(nuevo.tipo !== caso.tipo ? sanearRelatosDelCaso(nuevo) : nuevo);
  }

  /** Evento listo para guardar: validado, con `ts` y `runId`, sin `seq`. */
  function serializarEvento(evento: EventoNuevo, runId: string, ts: string): string {
    const { seq: _seq, ...resto } = EventoCaso.parse({ ...evento, seq: 0, ts, runId });
    void _seq;
    return JSON.stringify(resto);
  }

  /**
   * Lee, calcula y confirma; repite si otro escribió en medio. `calcular` puede lanzar para rechazar,
   * o devolver null para no escribir nada (se devuelve el caso tal como está).
   */
  async function actualizar(
    id: string,
    calcular: (caso: Caso) => { caso: Caso; eventos?: string[]; descartarImagen?: boolean } | null,
    corrida?: { runId: string; soltar: boolean },
  ): Promise<Caso> {
    for (let intento = 0; intento < MAX_INTENTOS; intento += 1) {
      const { crudo, caso } = await exigirCrudo(id);
      const nuevo = calcular(caso);
      if (nuevo === null) return caso;
      const claves = [...clavesDeCaso(id), ...(nuevo.descartarImagen ? [clave.boleta(id)] : [])];
      const resultado = await almacen.ejecutar('confirmar', claves, [
        crudo, JSON.stringify(nuevo.caso), corrida?.runId ?? '', corrida?.soltar ? '1' : '0', ...(nuevo.eventos ?? []),
      ]);
      if (resultado === 'ok') return nuevo.caso;
      if (resultado === 'obsoleta') throw new CorridaObsoleta(id, corrida?.runId ?? '');
    }
    throw new Error(`No se pudo escribir el caso ${id}: demasiadas escrituras simultáneas`);
  }

  /** La corrida `runId` es la vigente según el caso. El candado lo comprueba el guion. */
  function exigirCorridaVigente(caso: Caso, runId: string): void {
    if (caso.runId !== runId || caso.estado !== 'procesando') throw new CorridaObsoleta(caso.id, runId);
  }

  async function guardarArchivo(claveArchivo: string, archivo: Archivo, venceS: number): Promise<void> {
    const guardado: ArchivoGuardado = { mime: archivo.mime, base64: Buffer.from(archivo.bytes).toString('base64') };
    await almacen.set(claveArchivo, JSON.stringify(guardado), { ex: venceS });
  }

  async function leerArchivo(claveArchivo: string): Promise<Archivo | null> {
    const crudo = await almacen.get(claveArchivo);
    if (crudo === null) return null;
    const { mime, base64 } = JSON.parse(crudo) as ArchivoGuardado;
    return { mime, bytes: new Uint8Array(Buffer.from(base64, 'base64')) };
  }

  return {
    ...crearRepositorioPlazos(almacen, { ahora, prefijo, indiceCorreo: opciones.indiceCorreo }),
    async crear(datos, opcionesCrear) {
      const d = datosDeCasoSaneados(datos);
      const marca = iso();
      const venceImagenS = obtenerModuloTipo(d.tipo).conservaImagen === false ? VENCE_AUDIO_S : VENCE_CASO_S;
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
      if (opcionesCrear?.claveIdempotencia !== undefined) {
        const recibo = `${prefijo}caso:entrada:${huellaEntrada(opcionesCrear.claveIdempotencia)}`;
        const vence = Date.parse(marca) + VENCE_CASO_S * 1000;
        const claves = [recibo, clave.caso(caso.id), clave.boleta(caso.id)];
        const args = [clave.caso(caso.id), String(vence), JSON.stringify(caso), String(vence),
          JSON.stringify({ mime: d.boleta.mime, base64: Buffer.from(d.boleta.bytes).toString('base64') }), String(Date.parse(marca) + venceImagenS * 1000)];
        if (d.audio) {
          claves.push(clave.audio(caso.id));
          args.push(JSON.stringify({ mime: d.audio.mime, base64: Buffer.from(d.audio.bytes).toString('base64') }), String(Date.parse(marca) + VENCE_AUDIO_S * 1000));
        }
        return decodificarCaso(await almacen.ejecutar('crearIdempotente', claves, args));
      }
      // Primero los archivos: el caso existe recién cuando se escribe `caso:{id}`.
      await guardarArchivo(clave.boleta(caso.id), d.boleta, venceImagenS);
      if (d.audio) await guardarArchivo(clave.audio(caso.id), d.audio, VENCE_AUDIO_S);
      await almacen.set(clave.caso(caso.id), JSON.stringify(caso), { ex: VENCE_CASO_S });
      return caso;
    },

    async leerSinEfectos(id) {
      return (await leerCrudo(id))?.caso ?? null;
    },

    async leer(id) {
      const leido = await leerCrudo(id);
      if (!leido) return null;
      const debe = (c: Caso) => c.estado === 'enviado' && c.seguimiento !== null
        && Date.parse(c.seguimiento.programadoPara) <= ahora().getTime();
      if (!debe(leido.caso)) return leido.caso;
      // Transición perezosa. Ocurre una sola vez: quien pierde la carrera relee y ya no es `enviado`.
      return actualizar(id, c => (debe(c) ? { caso: fusionar(c, { estado: 'toca_seguimiento' }) } : null));
    },

    async guardarDatos(id, peticion) {
      for (let intento = 0; intento < MAX_INTENTOS; intento += 1) {
        const { crudo, caso } = await exigirCrudo(id);
        const nuevo = aplicarDatos(caso, peticion, ahora());
        const resultado = await almacen.ejecutar('datos', [clave.caso(id), clave.corrida(id), clave.envio(id), clave.eventos(id)], [crudo, JSON.stringify(nuevo)]);
        if (resultado === 'ok') return nuevo;
        if (resultado === 'corrida') throw new ErrorReclamo('CORRIDA_EN_CURSO');
        if (resultado === 'envio') throw new ErrorReclamo('ENVIO_EN_CURSO');
      }
      throw new ErrorReclamo('VERSION_DESACTUALIZADA');
    },

    async iniciarCorrida(id): Promise<ResultadoIniciarCorrida> {
      for (let intento = 0; intento < MAX_INTENTOS; intento += 1) {
        const { crudo, caso } = await exigirCrudo(id);
        if (ESTADOS_CON_CARTA.includes(caso.estado)) return { resultado: 'ya_lista' };
        const viva = await almacen.get(clave.corrida(id));
        if (viva !== null) return { resultado: 'en_curso', runId: viva };
        const recalculo = esRecalculoPorDatos(caso);
        if (!recalculo && caso.corridas >= MAX_CORRIDAS) return { resultado: 'sin_reintentos' };

        const runId = idCorrida();
        const nuevo = Caso.parse({
          ...caso, estado: 'procesando', runId, corridas: caso.corridas + (recalculo ? 0 : 1),
          versionDatosProcesada: caso.versionDatos, error: null, actualizadoEn: iso(),
        });
        const resultado = await almacen.ejecutar('iniciar', clavesDeCaso(id), [
          crudo, JSON.stringify(nuevo), runId, String(venceCorrida),
        ]);
        if (resultado === 'ok') return { resultado: 'iniciada', runId };
        // 'ocupado' o 'conflicto': otra petición ganó. Se relee y se responde con lo que haya.
      }
      throw new Error(`No se pudo iniciar la corrida del caso ${id}: demasiadas peticiones simultáneas`);
    },

    async guardarEnCorrida(id, runId, cambios) {
      return actualizar(id, caso => {
        exigirCorridaVigente(caso, runId);
        // El estado solo cambia al cerrar la corrida.
        if (cambios.estado && cambios.estado !== caso.estado) throw new TransicionInvalida(caso.estado, cambios.estado);
        return { caso: fusionar(caso, cambios) };
      }, { runId, soltar: false });
    },

    async agregarEvento(id, runId, evento) {
      const resultado = await almacen.ejecutar(
        'evento',
        [clave.corrida(id), clave.eventos(id), clave.caso(id)],
        [runId, serializarEvento(evento, runId, iso())],
      );
      if (resultado !== 'ok') throw new CorridaObsoleta(id, runId);
    },

    async cerrarCorrida(id, runId, cierre: CierreCorrida) {
      // Caso nuevo, eventos terminales y liberación del candado van en un solo guion: o todo o nada.
      return actualizar(id, caso => {
        exigirCorridaVigente(caso, runId);
        const marca = iso();
        const terminales: EventoNuevo[] = cierre.estado === 'error'
          ? [{ tipo: 'caso.error', codigo: cierre.error.codigo, texto: cierre.error.mensaje }]
          : cierre.estado === 'plazos_guardados'
            ? [{ tipo: 'caso.estado', estado: cierre.estado }, { tipo: 'caso.plazos_guardados', plazos: cierre.cambios.plazos ?? caso.plazos }]
            : [{ tipo: 'caso.estado', estado: cierre.estado }, { tipo: 'caso.listo' }];
        const nuevo = fusionar(caso, cierre.cambios ?? {}, {
          estado: cierre.estado,
          error: cierre.estado === 'error' ? cierre.error : null,
        });
        return { caso: nuevo, eventos: terminales.map(e => serializarEvento(e, runId, marca)),
          descartarImagen: obtenerModuloTipo(caso.tipo).conservaImagen === false };
      }, { runId, soltar: true });
    },

    async guardar(id, cambios) {
      return actualizar(id, caso => {
        if (cambios.estado && cambios.estado !== caso.estado
          && (caso.estado === 'procesando' || !puedeTransicionar(caso.estado, cambios.estado))) {
          throw new TransicionInvalida(caso.estado, cambios.estado);
        }
        return { caso: fusionar(caso, cambios) };
      });
    },

    async tomarCandadoEnvio(id) {
      await exigirCrudo(id);
      // El token identifica esta adquisición. No se guarda en la instancia: lo lleva quien tomó el candado.
      const token = idCorrida();
      const tomado = await almacen.set(clave.envio(id), token, { nx: true, px: venceEnvio });
      return tomado ? token : null;
    },

    async soltarCandadoEnvio(id, token) {
      // Solo borra si el valor guardado es ese token: si venció y lo tiene otra petición, no lo toca.
      await almacen.ejecutar('soltar', [clave.envio(id)], [token]);
    },

    async leerEventos(id, desde = 0) {
      const crudos = await almacen.lrange(clave.eventos(id), desde, -1);
      return crudos.map((crudo, i) => ({ ...(JSON.parse(crudo) as object), seq: desde + i + 1 }) as EventoCaso);
    },

    leerBoleta: id => leerArchivo(clave.boleta(id)),
    leerAudio: id => leerArchivo(clave.audio(id)),

    async borrarAudio(id) {
      await almacen.del(clave.audio(id));
    },
  };
}
