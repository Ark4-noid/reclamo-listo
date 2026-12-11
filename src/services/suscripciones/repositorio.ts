// Repositorio de suscripciones en Redis (docs/spec/suscripciones/02-agentes-y-contratos.md, sección 8).
//
// Claves:
//   sus:{id}                  JSON del registro                          hasta `venceEn` (creación + 45 días)
//   sus:{id}:captura          { mime, base64 }                           hasta `venceEn`
//   sus:{id}:eventos          eventos de la corrida vigente              lo que le quede a sus:{id}
//   sus:{id}:candado:corrida  runId                                      150 s
//   sus:{id}:candado:envio    token de quien lo tomó                     60 s
//   sus:{id}:envio:vuelo      marca de una llamada de envío en curso     330 s (se borra al terminar la llamada)
//   sus:avisos:seq            contador del índice de avisos programados  45 días
//   sus:avisos:{n}            id de un registro con aviso programado     45 días
//
// El vencimiento es ABSOLUTO y se fija una sola vez, al crear: registro y captura se escriben en un solo
// guion (`crearJuntas`) con PXAT = `venceEn`, así que vencen en ese instante exacto, tarde lo que tarde la
// petición. Ninguna escritura posterior lo cambia: los guiones de reclamos se usan sin modificarlos
// (`iniciar`, `confirmar`, `evento`, `soltar`, `contar`) y todos conservan el vencimiento de la clave
// (KEEPTTL) o le dan a los eventos lo que le queda al registro, dentro del mismo guion.
//
// Cómo se escribe: igual que en reclamos. Se lee el texto del registro, se calcula y valida el nuevo en
// JavaScript y se confirma con un guion que solo escribe si el texto guardado sigue siendo el que se leyó
// (y, en la corrida, si el candado sigue siendo de ese runId). Si otro escribió en medio, se relee y se repite.
import {
  CorridaObsoleta, DIAS_VIDA_SUSCRIPCION, ESTADOS_SUSCRIPCION_LISTA, ErrorReclamo, EventoCaso, MAX_CORRIDAS_SUSCRIPCION,
  NuevaSuscripcion, Suscripcion, decodificarSuscripcion, preparadaVencida, TransicionInvalida, puedeTransicionarSuscripcion,
  type Archivo, type CierreCorridaSuscripcion, type EventoNuevo, type RepositorioSuscripciones, type ResultadoIniciarCorrida,
} from '@/contracts';
import { nuevoCasoId, nuevoRunId } from '@/lib/ids';
import type { AlmacenRedis } from '../redis/almacen';
import { huellaEntrada } from '../entradaIdempotente';

export const VENCE_SUSCRIPCION_MS = DIAS_VIDA_SUSCRIPCION * 86_400_000;
export const VENCE_INDICE_AVISOS_S = DIAS_VIDA_SUSCRIPCION * 86_400;
export const VENCE_CANDADO_CORRIDA_MS = 150_000;
export const VENCE_CANDADO_ENVIO_MS = 60_000;
const ESTADOS_CON_RESULTADO = new Set(['preparada', ...ESTADOS_SUSCRIPCION_LISTA]);

/** Reintentos de una escritura cuando otro cambió el registro en medio. */
const MAX_INTENTOS = 12;

export type OpcionesRepositorioSuscripciones = {
  ahora?: () => Date;
  nuevoId?: () => string;
  nuevoRunId?: () => string;
  /** Prefijo ADICIONAL, delante de `sus:`. Solo para pruebas contra un Redis real. */
  prefijo?: string;
  venceCandadoCorridaMs?: number;
  venceCandadoEnvioMs?: number;
};

/**
 * Una llamada de envío al proveedor no puede seguir viva más que la función que la hizo (300 s como máximo
 * en este proyecto). La marca dura un poco más: mientras exista, no se puede asegurar que el envío terminó.
 */
export const VENCE_ENVIO_EN_VUELO_MS = 330_000;

type ArchivoGuardado = { mime: string; base64: string };
type Leido = { crudo: string; suscripcion: Suscripcion };

export function crearRepositorioSuscripciones(almacen: AlmacenRedis, opciones: OpcionesRepositorioSuscripciones = {}): RepositorioSuscripciones {
  const ahora = opciones.ahora ?? (() => new Date());
  const idNuevo = opciones.nuevoId ?? nuevoCasoId;
  const idCorrida = opciones.nuevoRunId ?? nuevoRunId;
  const raiz = `${opciones.prefijo ?? ''}sus:`;
  const venceCorrida = opciones.venceCandadoCorridaMs ?? VENCE_CANDADO_CORRIDA_MS;
  const venceEnvio = opciones.venceCandadoEnvioMs ?? VENCE_CANDADO_ENVIO_MS;

  const clave = {
    registro: (id: string) => `${raiz}${id}`,
    captura: (id: string) => `${raiz}${id}:captura`,
    eventos: (id: string) => `${raiz}${id}:eventos`,
    corrida: (id: string) => `${raiz}${id}:candado:corrida`,
    envio: (id: string) => `${raiz}${id}:candado:envio`,
    vuelo: (id: string) => `${raiz}${id}:envio:vuelo`,
    avisosSeq: `${raiz}avisos:seq`,
    aviso: (n: number) => `${raiz}avisos:${n}`,
  };
  // El orden es el que esperan los guiones `iniciar` y `confirmar`: registro, candado, eventos.
  const clavesDe = (id: string) => [clave.registro(id), clave.corrida(id), clave.eventos(id)];

  const iso = () => ahora().toISOString();

  async function leerCrudo(id: string): Promise<Leido | null> {
    const crudo = await almacen.get(clave.registro(id));
    if (crudo === null) return null;
    const suscripcion = decodificarSuscripcion(crudo);
    return preparadaVencida(suscripcion, ahora()) ? null : { crudo, suscripcion };
  }

  async function exigirCrudo(id: string): Promise<Leido> {
    const leido = await leerCrudo(id);
    if (!leido) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');
    return leido;
  }

  /** Aplica cambios. `id`, `runId`, `corridas`, `creadoEn` y `venceEn` solo los fija el repositorio. */
  function fusionar(s: Suscripcion, cambios: Partial<Suscripcion>, fijos: Partial<Suscripcion> = {}): Suscripcion {
    const { id: _id, runId: _runId, corridas: _corridas, creadoEn: _creadoEn, venceEn: _venceEn, ...resto } = cambios;
    void _id; void _runId; void _corridas; void _creadoEn; void _venceEn;
    return Suscripcion.parse({ ...s, ...resto, ...fijos, actualizadoEn: iso() });
  }

  /** Evento listo para guardar: validado, con `ts` y `runId`, sin `seq` (es su posición en la lista). */
  function serializarEvento(evento: EventoNuevo, runId: string, ts: string): string {
    const { seq: _seq, ...resto } = EventoCaso.parse({ ...evento, seq: 0, ts, runId });
    void _seq;
    return JSON.stringify(resto);
  }

  /**
   * Lee, calcula y confirma; repite si otro escribió en medio. `calcular` puede lanzar para rechazar,
   * o devolver null para no escribir nada (se devuelve el registro tal como está).
   */
  async function actualizar(
    id: string,
    calcular: (s: Suscripcion) => { suscripcion: Suscripcion; eventos?: string[] } | null,
    corrida?: { runId: string; soltar: boolean },
  ): Promise<Suscripcion> {
    for (let intento = 0; intento < MAX_INTENTOS; intento += 1) {
      const { crudo, suscripcion } = await exigirCrudo(id);
      const nuevo = calcular(suscripcion);
      if (nuevo === null) return suscripcion;
      const resultado = await almacen.ejecutar('confirmar', clavesDe(id), [
        crudo, JSON.stringify(nuevo.suscripcion), corrida?.runId ?? '', corrida?.soltar ? '1' : '0', ...(nuevo.eventos ?? []),
      ]);
      if (resultado === 'ok') return nuevo.suscripcion;
      if (resultado === 'obsoleta') throw new CorridaObsoleta(id, corrida?.runId ?? '');
    }
    throw new Error(`No se pudo escribir la suscripción ${id}: demasiadas escrituras simultáneas`);
  }

  /** Valida la transición y fusiona los cambios; lo comparten `guardar` y `guardarConCandado`. */
  function aplicar(s: Suscripcion, cambios: Partial<Suscripcion>): Suscripcion {
    if (cambios.estado && cambios.estado !== s.estado
      && (s.estado === 'procesando' || !puedeTransicionarSuscripcion(s.estado, cambios.estado))) {
      throw new TransicionInvalida(s.estado, cambios.estado);
    }
    return fusionar(s, cambios);
  }

  /** La corrida `runId` es la vigente según el registro. El candado lo comprueba el guion. */
  function exigirCorridaVigente(s: Suscripcion, runId: string): void {
    if (s.runId !== runId || s.estado !== 'procesando') throw new CorridaObsoleta(s.id, runId);
  }

  const tocaDecidir = (s: Suscripcion) => s.estado === 'vigilando' && s.aviso !== null
    && Date.parse(s.aviso.instante) <= ahora().getTime();

  return {
    async crear(datos, opcionesCrear) {
      const d = NuevaSuscripcion.parse(datos);
      const creado = ahora();
      const suscripcion = Suscripcion.parse({
        id: idNuevo(),
        creadoEn: creado.toISOString(),
        actualizadoEn: creado.toISOString(),
        venceEn: new Date(creado.getTime() + VENCE_SUSCRIPCION_MS).toISOString(),
        estado: 'recibido',
        runId: null,
        corridas: 0,
        persona: d.persona,
        fechaCobroManual: null,
        lectura: null, datos: null, canal: null, solicitud: null, aviso: null, decision: null, error: null,
      } satisfies Suscripcion);
      // Registro y captura nacen juntos, en un solo guion, con el vencimiento absoluto `venceEn`:
      // no puede existir uno sin la otra, ni vencer en instantes distintos por la latencia de la red.
      const captura: ArchivoGuardado = { mime: d.captura.mime, base64: Buffer.from(d.captura.bytes).toString('base64') };
      if (opcionesCrear?.claveIdempotencia !== undefined) {
        const vence = String(Date.parse(suscripcion.venceEn));
        return decodificarSuscripcion(await almacen.ejecutar('crearIdempotente',
          [`${raiz}entrada:${huellaEntrada(opcionesCrear.claveIdempotencia)}`, clave.registro(suscripcion.id), clave.captura(suscripcion.id)],
          [clave.registro(suscripcion.id), vence, JSON.stringify(suscripcion), vence, JSON.stringify(captura), vence]));
      }
      await almacen.ejecutar(
        'crearJuntas',
        [clave.registro(suscripcion.id), clave.captura(suscripcion.id)],
        [String(Date.parse(suscripcion.venceEn)), JSON.stringify(suscripcion), JSON.stringify(captura)],
      );
      return suscripcion;
    },

    async leerSinEfectos(id) {
      return (await leerCrudo(id))?.suscripcion ?? null;
    },

    async leer(id) {
      const leido = await leerCrudo(id);
      if (!leido) return null;
      if (!tocaDecidir(leido.suscripcion)) return leido.suscripcion;
      // Transición perezosa, gobernada solo por `aviso.instante`. Ocurre una sola vez:
      // quien pierde la carrera relee y ya no está en `vigilando`.
      return actualizar(id, s => (tocaDecidir(s) ? { suscripcion: fusionar(s, { estado: 'toca_decidir' }) } : null));
    },

    async iniciarCorrida(id, cambios): Promise<ResultadoIniciarCorrida> {
      for (let intento = 0; intento < MAX_INTENTOS; intento += 1) {
        const { crudo, suscripcion } = await exigirCrudo(id);
        if (ESTADOS_CON_RESULTADO.has(suscripcion.estado)) return { resultado: 'ya_lista' };
        const viva = await almacen.get(clave.corrida(id));
        if (viva !== null) return { resultado: 'en_curso', runId: viva };
        if (suscripcion.corridas >= MAX_CORRIDAS_SUSCRIPCION) return { resultado: 'sin_reintentos' };

        const runId = idCorrida();
        // La fecha manual se guarda en el mismo paso atómico que inicia la corrida.
        const nuevo = Suscripcion.parse({
          ...suscripcion,
          estado: 'procesando',
          runId,
          corridas: suscripcion.corridas + 1,
          fechaCobroManual: cambios?.fechaCobroManual ?? suscripcion.fechaCobroManual,
          error: null,
          actualizadoEn: iso(),
        });
        const resultado = await almacen.ejecutar('iniciar', clavesDe(id), [
          crudo, JSON.stringify(nuevo), runId, String(venceCorrida),
        ]);
        if (resultado === 'ok') return { resultado: 'iniciada', runId };
        // 'ocupado' o 'conflicto': otra petición ganó. Se relee y se responde con lo que haya.
      }
      throw new Error(`No se pudo iniciar la corrida de la suscripción ${id}: demasiadas peticiones simultáneas`);
    },

    async agregarEvento(id, runId, evento) {
      const resultado = await almacen.ejecutar(
        'evento',
        [clave.corrida(id), clave.eventos(id), clave.registro(id)],
        [runId, serializarEvento(evento, runId, iso())],
      );
      if (resultado !== 'ok') throw new CorridaObsoleta(id, runId);
    },

    async cerrarCorrida(id, runId, cierre: CierreCorridaSuscripcion) {
      // Registro nuevo (estado y aviso juntos), evento terminal y liberación del candado: un solo guion.
      return actualizar(id, s => {
        exigirCorridaVigente(s, runId);
        const terminal: EventoNuevo = cierre.estado !== 'error'
          ? { tipo: 'caso.listo' }
          : { tipo: 'caso.error', codigo: cierre.error.codigo, texto: cierre.error.mensaje };
        const nuevo = fusionar(s, cierre.cambios ?? {}, {
          estado: cierre.estado,
          error: cierre.estado === 'error' ? cierre.error : null,
        });
        return { suscripcion: nuevo, eventos: [serializarEvento(terminal, runId, nuevo.actualizadoEn)] };
      }, { runId, soltar: true });
    },

    async guardar(id, cambios) {
      return actualizar(id, s => ({ suscripcion: aplicar(s, cambios) }));
    },

    async guardarConCandado(id, token, cambios) {
      // El guion `confirmar` de reclamos, sin cambios: con el candado de ENVÍO en el lugar del de corrida,
      // escribe solo si ese candado guarda `token` y el registro sigue siendo el que se leyó.
      const claves = [clave.registro(id), clave.envio(id), clave.eventos(id)];
      for (let intento = 0; intento < MAX_INTENTOS; intento += 1) {
        const { crudo, suscripcion } = await exigirCrudo(id);
        const nueva = aplicar(suscripcion, cambios);
        const resultado = await almacen.ejecutar('confirmar', claves, [crudo, JSON.stringify(nueva), token, '0']);
        if (resultado === 'ok') return nueva;
        if (resultado === 'obsoleta') throw new ErrorReclamo('ENVIO_EN_CURSO'); // el candado venció o es de otro
      }
      throw new Error(`No se pudo escribir la suscripción ${id}: demasiadas escrituras simultáneas`);
    },

    async marcarEnvioEnVuelo(id, token) {
      const marca = idCorrida();
      if (!await almacen.set(clave.vuelo(id), marca, { nx: true, px: VENCE_ENVIO_EN_VUELO_MS })) return null;
      // Con la marca ya puesta, una operación cercada comprueba que el candado sigue siendo de `token`:
      // el guion `confirmar` reescribe el registro con el mismo texto, solo si el candado guarda ese token.
      // El orden importa: quien tome el candado después de esta comprobación ya encuentra la marca.
      try {
        const claves = [clave.registro(id), clave.envio(id), clave.eventos(id)];
        for (let intento = 0; intento < MAX_INTENTOS; intento += 1) {
          const { crudo } = await exigirCrudo(id);
          const resultado = await almacen.ejecutar('confirmar', claves, [crudo, crudo, token, '0']);
          if (resultado === 'ok') return marca;
          if (resultado === 'obsoleta') throw new ErrorReclamo('ENVIO_EN_CURSO'); // el candado venció o es de otro
        }
        throw new Error(`No se pudo comprobar el candado de envío de ${id}: demasiadas escrituras simultáneas`);
      } catch (e) {
        await almacen.ejecutar('soltar', [clave.vuelo(id)], [marca]);
        throw e;
      }
    },

    async desmarcarEnvioEnVuelo(id, marca) {
      await almacen.ejecutar('soltar', [clave.vuelo(id)], [marca]);
    },

    async hayEnvioEnVuelo(id) {
      return await almacen.get(clave.vuelo(id)) !== null;
    },

    async tomarCandadoEnvio(id) {
      await exigirCrudo(id);
      // El token identifica esta adquisición: lo lleva quien tomó el candado.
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

    async leerCaptura(id): Promise<Archivo | null> {
      if (!await leerCrudo(id)) return null;
      const crudo = await almacen.get(clave.captura(id));
      if (crudo === null) return null;
      const { mime, base64 } = JSON.parse(crudo) as ArchivoGuardado;
      return { mime, bytes: new Uint8Array(Buffer.from(base64, 'base64')) };
    },

    async registrarAvisoProgramado(id) {
      // `contar` da un número nuevo de forma atómica; el id se guarda bajo ese número.
      // Repetir el registro de un mismo id solo agrega otra entrada: la lista se entrega sin repetidos.
      const n = Number(await almacen.ejecutar('contar', [clave.avisosSeq], [String(VENCE_INDICE_AVISOS_S)]));
      await almacen.set(clave.aviso(n), id, { ex: VENCE_INDICE_AVISOS_S });
    },

    async listarAvisosProgramados() {
      const total = Number(await almacen.get(clave.avisosSeq) ?? 0);
      const ids: string[] = [];
      for (let n = 1; n <= total; n += 1) {
        const id = await almacen.get(clave.aviso(n));
        if (id !== null && !ids.includes(id)) ids.push(id);
      }
      return ids;
    },
  };
}
