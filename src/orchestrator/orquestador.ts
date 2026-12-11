// El orquestador: reparte el trabajo entre los agentes, comprueba con código lo que proponen,
// aplica los respaldos y cierra la corrida (docs/spec/03-agentes.md §§4 a 6).
//
// - Los agentes no se llaman entre sí; reciben datos tipados y una señal con su tope de tiempo.
// - Un agente que falla o agota su tope no detiene la corrida si tiene respaldo.
// - La corrida sale de `procesando` solo por `cerrarCorrida` (resultado + estado + eventos
//   terminales en un paso, protegida por `runId`). Aquí no se emiten `caso.listo` ni `caso.error`.
import { z } from 'zod';
import type { Agentes } from '@/agents/tipos';
import {
  Boleta, Carta, CorridaObsoleta, ErrorAgente, Hechos, Relato, RevisionCarta, mensajeError,
  type AgenteId, type AnalisisDerecho, type CanalReclamo, type Caso, type CierreCorrida, type CodigoError,
  type Contexto, type ErrorCaso, type EventoNuevo, type Fecha, type Norma, type NormaVista, type Pais,
  type Peticion, type Problema, type ProblemaCarta, type ProcesarCaso,
} from '@/contracts';
import { analisisPorReglas, buscarTienda, normasPorId } from '@/legal';
import { fechaCorta, fechaLarga, fechaSinAnio, hoyEn, monto, montoConMoneda } from '@/lib/fechas';
import { PAISES, monedaDe } from '@/lib/paises';
import { armarCarta } from './bloques';
import { cruce as cruceEnCodigo } from './cruce';
import { armarEscalamiento } from './escalamiento';
import { cartaDePlantilla } from './plantillas';
import { TOTAL_MS, conSenal, crearPresupuesto } from './presupuesto';
import { NOTA_CITA_BUSQUEDA, canalDeRespaldo, comprobarAnalisis, comprobarCanal, dominioDe, lecturaDeLaFuente, relatoMinimo } from './respaldos';
import { validarCarta } from './validadores';

/** Topes y reservas de cada etapa, en ms (03-agentes.md §5). */
export const TIEMPOS = {
  escucha: { tope: 20_000, reserva: 60_000 },
  lector: { tope: 20_000, reserva: 60_000 },
  cruce: { tope: 8_000, reserva: 55_000 },
  derechos: { tope: 15_000, reserva: 30_000 },
  detective: { tope: 25_000, reserva: 30_000 },
  redactor: { tope: 20_000, reserva: 10_000 },
  revisor: { tope: 10_000, reserva: 0 },
  correccion: { tope: 15_000, reserva: 10_000 },
  /** La corrección (Redactor v2 + Revisor) solo ocurre si queda al menos esto. */
  minimoParaCorregir: 30_000,
} as const;

export type OpcionesOrquestador = {
  /** Tope duro de la corrida. Por defecto, 100 s. */
  totalMs?: number;
  /** Dónde se registra la duración de cada etapa. Por defecto, la consola. */
  registrar?: (linea: string) => void;
};

const PROBLEMA_TEXTO: Readonly<Record<Problema, string>> = {
  no_funciona: 'no funciona',
  falla_intermitente: 'falla a ratos',
  llego_danado: 'llegó dañado',
  distinto_a_lo_ofrecido: 'distinto a lo ofrecido',
  incompleto: 'llegó incompleto',
  otro: 'tiene una falla',
};
const PETICION_CORTA: Readonly<Record<Peticion, string>> = {
  cambio: 'cambio',
  devolucion_dinero: 'devolución del dinero',
  reparacion: 'reparación',
};
const SIGLA_LEY: Readonly<Record<Pais, string>> = { MX: 'LFPC', CL: 'Ley 19.496' };
const TIPO_PROBLEMA: Readonly<Record<ProblemaCarta['tipo'], string>> = {
  tono: 'Tono',
  acusacion: 'Acusación',
  amenaza: 'Amenaza',
  dato_incorrecto: 'Dato incorrecto',
  dato_contradictorio: 'Dato que no coincide',
  cita_no_respaldada: 'Cita sin respaldo',
  peticion_confusa: 'Petición poco clara',
  largo: 'Largo',
  dato_personal_de_mas: 'Dato personal',
};

// Lo único que el orquestador toma de la carta del Redactor: el resto lo arma el código.
const ParrafosRedactor = z.object({
  asunto: z.string().trim().min(1).max(120),
  parrafoFalla: z.string().trim().min(1).max(500),
  parrafoPeticion: z.string().trim().min(1).max(400),
});

const corto = (texto: string, max: number) => (texto.length <= max ? texto : `${texto.slice(0, max - 1).trimEnd()}…`);
const dato = (etiqueta: string, valor: string) => ({ etiqueta: corto(etiqueta, 40), valor: corto(valor, 160) });

function numerosDeArticulo(normas: readonly Norma[]): string[] {
  return normas.map(n => n.articulo.replace(/^art[íi]culo\s+/i, ''));
}

function enLista(partes: string[], conjuncion: string): string {
  if (partes.length <= 1) return partes[0] ?? '';
  return `${partes.slice(0, -1).join(', ')} ${conjuncion} ${partes[partes.length - 1]}`;
}

function fatal(codigo: CodigoError, agente: AgenteId, causa?: unknown): ErrorAgente {
  return new ErrorAgente(codigo, { seRecupera: false, agente, causa });
}

const esFatal = (e: unknown): e is ErrorAgente => e instanceof ErrorAgente && !e.seRecupera;

/** Parte del tope duro que se guarda para la escritura final: el trabajo se corta a los 98 s. */
export const RESERVA_CIERRE_MS = 2_000;
/** Lo más que se espera a cada escritura de cierre. */
export const TOPE_CIERRE_MS = 5_000;

class CierreSinRespuesta extends Error {
  constructor(ms: number) {
    super(`El cierre no respondió en ${ms} ms`);
    this.name = 'CierreSinRespuesta';
  }
}

/** Espera una promesa como mucho `ms`. Si no responde, rechaza; la promesa sigue por su cuenta. */
function conTope<T>(promesa: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const reloj = setTimeout(() => reject(new CierreSinRespuesta(ms)), ms);
    promesa.then(
      (valor) => { clearTimeout(reloj); resolve(valor); },
      (error) => { clearTimeout(reloj); reject(error); },
    );
  });
}

export function crearOrquestador(agentes: Agentes, opciones: OpcionesOrquestador = {}): ProcesarCaso {
  const totalMs = opciones.totalMs ?? TOTAL_MS;
  const reservaCierreMs = Math.min(RESERVA_CIERRE_MS, totalMs / 2);
  const registrar = opciones.registrar ?? ((linea: string) => console.info(linea));

  return async (casoId, runId, deps) => {
    const presupuesto = crearPresupuesto({ totalMs, reservaCierreMs });
    let terminada = false;
    /**
     * Corta el flujo si la corrida ya terminó o se agotó su tiempo. Se llama después de cada espera
     * de E/S y antes de invocar a un agente: un flujo vencido no lee, no llama y no escribe más.
     */
    const seguir = (): void => {
      if (terminada || presupuesto.signal.aborted) {
        throw presupuesto.signal.reason instanceof Error ? presupuesto.signal.reason : new Error('La corrida terminó');
      }
    };
    let pais: Pais = 'MX';
    // Lo que ya se sabe del caso. Si la corrida termina en error, se guarda lo que haya.
    const parcial: Partial<Pick<Caso, 'pais' | 'relato' | 'boleta' | 'hechos'>> = {};

    const emitir = async (evento: EventoNuevo): Promise<void> => {
      if (terminada) return;
      try {
        await deps.casos.agregarEvento(casoId, runId, evento);
      } catch (e) {
        // No lanza: si la corrida es obsoleta, el evento se ignora.
        if (!(e instanceof CorridaObsoleta)) registrar(`[corrida ${runId}] evento ${evento.tipo} no guardado: ${e instanceof Error ? e.message : String(e)}`);
      }
    };
    const inicio = (agente: AgenteId, texto: string) => emitir({ tipo: 'agente.inicio', agente, texto: corto(texto, 120) });
    const paso = (agente: AgenteId, texto: string, herramienta: 'escribir' | 'validar') =>
      emitir({ tipo: 'agente.paso', agente, texto: corto(texto, 160), herramienta, enlace: null });
    const resultado = (agente: AgenteId, texto: string, datos: { etiqueta: string; valor: string }[] = []) =>
      emitir({ tipo: 'agente.resultado', agente, texto: corto(texto, 200), datos: datos.slice(0, 6) });
    const mensaje = (de: AgenteId, para: AgenteId, texto: string) =>
      emitir({ tipo: 'agente.mensaje', de, para, texto: corto(texto, 240) });
    const aviso = (agente: AgenteId, texto: string, seRecupera: boolean) =>
      emitir({ tipo: 'agente.error', agente, texto: corto(texto, 200), seRecupera });

    async function flujo(): Promise<Partial<Caso>> {
      const caso = await deps.casos.leer(casoId);
      seguir();
      if (!caso || caso.runId !== runId || caso.estado !== 'procesando') throw new CorridaObsoleta(casoId, runId);
      const paisInicial = caso.pais ?? caso.boleta?.paisDetectado ?? 'MX';
      pais = paisInicial;
      const hoy: Fecha = hoyEn(paisInicial, deps.ahora());
      const comprobante = PAISES[paisInicial].comprobante;
      await emitir({ tipo: 'caso.estado', estado: 'procesando' });

      /** Llama a un agente con su tope. Si la señal vence, sigue sin esperarlo y descarta sus eventos tardíos. */
      async function llamar<T>(etapa: string, tiempos: { tope: number; reserva: number }, f: (c: Contexto) => Promise<T>): Promise<T> {
        seguir();
        const signal = presupuesto.paraAgente(tiempos.tope, tiempos.reserva);
        // Sin tiempo para este agente: no se le invoca.
        if (signal.aborted) throw signal.reason;
        const contexto: Contexto = {
          deps, hoy, signal,
          emitir: async (e) => { if (!signal.aborted) await emitir(e); },
        };
        const desde = presupuesto.transcurrido();
        let fin = 'ok';
        try {
          return await conSenal(Promise.resolve().then(() => f(contexto)), signal);
        } catch (e) {
          fin = signal.aborted ? 'tope agotado' : `falló: ${e instanceof Error ? e.message : String(e)}`;
          throw e;
        } finally {
          registrar(`[corrida ${runId}] ${etapa.padEnd(12)} ${String(presupuesto.transcurrido() - desde).padStart(6)} ms  ${fin}`);
        }
      }

      // --- 1. Escucha ∥ Lector -------------------------------------------------------------
      const imagen = await deps.casos.leerBoleta(casoId);
      seguir();
      if (!imagen) throw fatal('BOLETA_ILEGIBLE', 'lector');
      const audio = caso.tieneAudio ? await deps.casos.leerAudio(casoId) : null;
      seguir();
      const relatoEscrito = caso.relatoEscrito?.trim() || null;
      if (!audio && (relatoEscrito === null || relatoEscrito.length < 15)) throw fatal('RELATO_VACIO', 'escucha');

      await inicio('lector', comprobante === 'boleta' ? 'Leyendo tu boleta' : 'Leyendo tu ticket');
      await inicio('escucha', 'Entendiendo lo que contaste');

      const leyendo = llamar('lector', TIEMPOS.lector, c => agentes.lector({ imagen, pais: paisInicial }, c)).then(async (salida) => {
        const b = Boleta.parse(salida);
        if (!b.legible || !b.tienda?.trim()) throw fatal('BOLETA_ILEGIBLE', 'lector');
        await resultado('lector', comprobante === 'boleta' ? 'Boleta leída' : 'Ticket leído', [
          dato('Tienda', b.tienda),
          ...(b.fechaCompra ? [dato('Fecha', fechaCorta(b.fechaCompra))] : []),
          ...(b.total !== null ? [dato('Total', montoConMoneda(b.total, b.moneda ?? monedaDe(paisInicial)))] : []),
        ]);
        return b;
      });
      // Lo que devuelve la transcripción se guarda aquí en cuanto llega: si después el modelo falla o
      // vence el tope, el relato mínimo conserva lo que la persona dijo (el audio ya no estará).
      let transcrito: string | null = null;
      const conTranscripcion = (c: Contexto): Contexto => ({
        ...c,
        deps: {
          ...c.deps,
          transcripcion: {
            transcribir: async (archivo, signal) => {
              const texto = await c.deps.transcripcion.transcribir(archivo, signal);
              if (!c.signal.aborted) transcrito = texto;
              return texto;
            },
          },
        },
      });
      const escuchando = llamar('escucha', TIEMPOS.escucha, c => agentes.escucha({ audio, relatoEscrito, pais: paisInicial }, conTranscripcion(c))).then(async (salida) => {
        const r = Relato.parse(salida);
        await resultado('escucha', 'Entendí tu problema', [
          dato('Problema', PROBLEMA_TEXTO[r.problema]),
          dato('Pides', r.peticion ? PETICION_CORTA[r.peticion] : 'no lo dijiste'),
        ]);
        return r;
      });
      const [rLector, rEscucha] = await Promise.allSettled([leyendo, escuchando]);
      seguir();
      // El audio se transcribe y se descarta, haya salido bien o mal. `borrarAudio` no lleva runId:
      // justo antes se comprueba que esta corrida siga siendo la vigente, para no borrar el audio de otra.
      if (caso.tieneAudio) {
        const actual = await deps.casos.leer(casoId);
        seguir();
        if (!actual || actual.runId !== runId || actual.estado !== 'procesando') throw new CorridaObsoleta(casoId, runId);
        await deps.casos.borrarAudio(casoId).catch(() => {});
        seguir();
      }

      if (rLector.status === 'rejected') {
        const error = esFatal(rLector.reason) ? rLector.reason : fatal('BOLETA_ILEGIBLE', 'lector', rLector.reason);
        await aviso('lector', mensajeError(error.codigo, paisInicial), false);
        throw error;
      }
      const boleta = rLector.value;
      parcial.boleta = boleta;

      let relato: Relato;
      if (rEscucha.status === 'fulfilled') {
        relato = rEscucha.value;
      } else if (esFatal(rEscucha.reason)) {
        await aviso('escucha', mensajeError(rEscucha.reason.codigo, paisInicial), false);
        throw rEscucha.reason;
      } else {
        relato = relatoMinimo(relatoEscrito ?? transcrito);
        await aviso('escucha', `No pude ordenar tu relato. Sigo con los datos de tu ${comprobante}.`, true);
      }
      parcial.relato = relato;

      // --- 2. Cruce → Hechos ---------------------------------------------------------------
      let hechos: Hechos;
      try {
        hechos = Hechos.parse(await llamar('cruce', TIEMPOS.cruce, c => (agentes.cruce ?? cruceEnCodigo)({ relato, boleta, pais: paisInicial }, c)));
      } catch (e) {
        const error = esFatal(e) ? e : fatal('ERROR_INTERNO', 'coordinador', e);
        await aviso(error.agente ?? 'coordinador', mensajeError(error.codigo, paisInicial), false);
        throw error;
      }
      parcial.hechos = hechos;
      parcial.pais = hechos.pais;
      pais = hechos.pais;

      await mensaje('coordinador', 'derechos', [
        `Producto: ${corto(hechos.producto, 70)}.`,
        ...(hechos.precio !== null ? [`Precio: ${monto(hechos.precio, hechos.moneda)}.`] : []),
        `Compra: ${fechaSinAnio(hechos.fechaCompra)} en ${corto(hechos.tienda, 40)}.`,
        hechos.fechaRecepcionSupuesta ? 'Recepción: no se sabe; cuenta desde la compra.' : `Recepción: ${fechaSinAnio(hechos.fechaRecepcion)}.`,
      ].join(' '));
      await mensaje('coordinador', 'detective', `Necesito el canal oficial de reclamos de ${corto(hechos.tienda, 80)}.`);

      // --- 3. Derechos ∥ Detective ---------------------------------------------------------
      await inicio('derechos', 'Revisando qué dice la ley');
      await inicio('detective', 'Buscando dónde reclamar');

      const analizando = (async (): Promise<AnalisisDerecho> => {
        let derecho: AnalisisDerecho;
        try {
          const propuesto = await llamar('derechos', TIEMPOS.derechos, c => agentes.derechos({ hechos }, c));
          const comprobado = comprobarAnalisis(propuesto, hechos, hoy);
          if (!comprobado) throw new Error('El análisis no pasó las comprobaciones de código');
          derecho = comprobado;
        } catch {
          await aviso('derechos', 'No pude terminar el análisis. Uso las reglas fijas.', true);
          derecho = analisisPorReglas(hechos, hoy);
        }
        const normasDelAnalisis = normasPorId([derecho.normaPrincipal, ...derecho.normasApoyo].filter(id => id !== null));
        const numeros = numerosDeArticulo(normasDelAnalisis);
        const datos = [
          ...(numeros.length > 0 ? [dato('Norma', `${numeros.length === 1 ? 'art.' : 'arts.'} ${enLista(numeros, 'y')} ${SIGLA_LEY[hechos.pais]}`)] : []),
          ...(derecho.fechaLimite ? [dato('Límite', fechaCorta(derecho.fechaLimite))] : []),
          ...(derecho.diasRestantes !== null ? [dato('Quedan', `${derecho.diasRestantes} días`)] : []),
          ...(derecho.origen === 'reglas' ? [dato('Análisis', 'con reglas fijas')] : []),
        ];
        const texto = derecho.escenario === 'dentro_de_plazo' ? 'Estás dentro del plazo'
          : derecho.escenario === 'revisar_garantia' ? 'Hay que revisar tu garantía'
            : 'Tu caso es distinto a los que conocemos';
        await resultado('derechos', texto, datos);
        return derecho;
      })();

      const buscando = (async (): Promise<CanalReclamo> => {
        let canal: CanalReclamo;
        try {
          canal = comprobarCanal(await llamar('detective', TIEMPOS.detective, c => agentes.detective({ tienda: hechos.tienda, razonSocial: boleta.razonSocial, pais: hechos.pais }, c)), hechos.tienda, hechos.pais);
        } catch {
          canal = canalDeRespaldo(hechos.tienda, hechos.pais);
          await aviso('detective', canal.origen === 'directorio' ? 'La búsqueda no terminó. Uso nuestro directorio.' : 'La búsqueda no terminó.', true);
        }
        if (canal.tipo === 'no_encontrado') {
          await resultado('detective', 'No encontré un canal oficial', [dato('Qué sigue', 'Te dejamos la carta lista para llevarla')]);
        } else {
          const verificadoEl = buscarTienda(hechos.tienda, hechos.pais)?.respaldo?.verificadoEl;
          // El resultado cuenta la decisión completa: qué pasó con el sitio oficial y qué canal se usa.
          const verificamos = verificadoEl ? `que verificamos el ${fechaSinAnio(verificadoEl)}` : 'de nuestro directorio';
          const lectura = lecturaDeLaFuente(canal, hechos.tienda, hechos.pais);
          // Tres finales: confirmado al leer la página, confirmado en un resultado de la búsqueda, o directorio.
          const decision = canal.origen !== 'directorio'
            ? (canal.tipo === 'formulario' ? 'Encontré el formulario en una página oficial'
              : canal.notas === NOTA_CITA_BUSQUEDA ? 'Confirmé el correo en un resultado de la búsqueda en el sitio oficial'
                : 'Confirmé el correo al leer la página oficial')
            : lectura === 'no_abrio' ? `La página oficial no se dejó leer; usé el canal ${verificamos}`
              : lectura === 'sin_dato' ? `La página oficial no muestra el correo en su texto; usé el canal ${verificamos}`
                : canal.descartados.length > 0 ? `No pude confirmar el canal en el sitio oficial; usé el ${verificamos}`
                  : 'Usé el canal de nuestro directorio';
          await resultado('detective', decision, [
            canal.tipo === 'correo' ? dato('Correo', canal.correo ?? '') : dato('Formulario', dominioDe(canal.urlFormulario) ?? ''),
            canal.origen === 'directorio'
              ? dato('Fuente', `nuestro directorio${verificadoEl ? `, verificado el ${fechaLarga(verificadoEl)}` : ''}`)
              : dato('Fuente', dominioDe(canal.fuenteUrl) ?? ''),
          ]);
        }
        return canal;
      })();

      const [derecho, canal] = await Promise.all([analizando, buscando]);
      const normas = normasPorId([derecho.normaPrincipal, ...derecho.normasApoyo].filter(id => id !== null));
      const numeros = numerosDeArticulo(normas);
      const cita = numeros.length === 0 ? 'No cites ninguna norma.' : `Cita ${numeros.length === 1 ? 'el artículo' : 'los artículos'} ${enLista(numeros, 'y')}.`;
      await mensaje('derechos', 'redactor',
        derecho.escenario === 'dentro_de_plazo' ? `Puede pedir ${enLista(derecho.opciones.map(o => PETICION_CORTA[o]), 'o')}. ${cita}`
          : derecho.escenario === 'revisar_garantia' ? `Pide que hagan efectiva la garantía. ${cita}`
            : `Pide una solución. ${cita}`);

      // --- 4. Redactor y Revisor -----------------------------------------------------------
      const nombre = (caso.persona?.nombre ?? '[Tu nombre]');
      const destinatario = canal.nombreCanal;
      let revisoElModelo = false;

      async function redactar(version: number, correccion: RevisionCarta | null, tiempos: { tope: number; reserva: number }): Promise<Carta | null> {
        try {
          const salida = await llamar(`redactor v${version}`, tiempos, c => agentes.redactor({ hechos, derecho, normas, nombre, version, correccion }, c));
          const libre = ParrafosRedactor.parse(salida);
          // Los datos de la compra y lo que dispone la ley los arma el código, no el agente.
          return Carta.parse(armarCarta({ hechos, normas, ...libre, version, fecha: hoy, origen: 'redactor', destinatario }));
        } catch {
          return null;
        }
      }

      /** Primero los validadores de código; solo si pasan, la revisión de tono del agente. */
      async function revisar(carta: Carta, conModelo: boolean): Promise<RevisionCarta> {
        await paso('revisor', `Comparando monto, fecha y citas con tu ${comprobante} y la ley`, 'validar');
        const problemas: ProblemaCarta[] = validarCarta(carta, hechos, normas, hoy);
        let indicaciones: string | null = null;
        revisoElModelo = false;
        if (problemas.length === 0 && conModelo) {
          try {
            const r = RevisionCarta.parse(await llamar('revisor', TIEMPOS.revisor, c => agentes.revisor({ carta, hechos, normas }, c)));
            revisoElModelo = true;
            problemas.push(...r.problemas.map(p => ({ ...p, origen: 'revisor' as const })));
            indicaciones = r.indicaciones;
            if (!r.aprobada && problemas.length === 0) {
              problemas.push({ tipo: 'tono', detalle: corto(r.indicaciones ?? 'El revisor pidió cambios en la carta.', 240), fragmento: null, origen: 'revisor' });
            }
          } catch {
            await aviso('revisor', 'No pude revisar el tono. Los datos y las citas sí quedaron comprobados.', true);
          }
        }
        const lista = problemas.slice(0, 8);
        if (lista.length === 0) return { aprobada: true, problemas: [], indicaciones: null };
        return { aprobada: false, problemas: lista, indicaciones: corto(indicaciones ?? lista.map(p => p.detalle).join(' '), 500) };
      }

      const devuelta = (revision: RevisionCarta) =>
        resultado('revisor', 'Carta devuelta para corregir', revision.problemas.slice(0, 4).map(p => dato(TIPO_PROBLEMA[p.tipo], p.detalle)));

      await inicio('redactor', 'Escribiendo tu carta');
      let carta = await redactar(1, null, TIEMPOS.redactor);
      let revision: RevisionCarta | null = null;
      let revisorIniciado = false;
      let correccionFallida = false;

      if (carta) {
        await resultado('redactor', 'Carta lista');
        await inicio('revisor', 'Revisando el tono y los datos');
        revisorIniciado = true;
        revision = await revisar(carta, true);
        // Máximo una devolución, y solo si cabe en el presupuesto.
        if (!revision.aprobada && presupuesto.restante() >= TIEMPOS.minimoParaCorregir) {
          await devuelta(revision);
          await mensaje('revisor', 'redactor', revision.indicaciones ?? 'Corrige la carta.');
          await paso('redactor', 'Corrigiendo la carta', 'escribir');
          const corregida = await redactar(2, revision, TIEMPOS.correccion);
          if (corregida) {
            carta = corregida;
            await resultado('redactor', 'Carta corregida');
            revision = await revisar(carta, true);
          } else {
            correccionFallida = true;
            await aviso('redactor', 'No pude corregir la carta. Uso la carta estándar.', true);
          }
        }
      } else {
        await aviso('redactor', 'No pude escribir la carta. Uso la carta estándar.', true);
      }

      if (!carta || !revision?.aprobada) {
        // Carta estándar: pasa por los mismos validadores. Si no pasa, no se envía nada.
        if (carta && revision && !revision.aprobada && !correccionFallida) {
          await devuelta(revision);
          await mensaje('revisor', 'redactor', 'La carta no quedó en condiciones de enviarse. Usa la carta estándar.');
        }
        await paso('redactor', 'Usando la carta estándar', 'escribir');
        const version = (carta?.version ?? 0) + 1;
        let estandar: Carta;
        try {
          const base = cartaDePlantilla({ hechos, derecho, normas, nombre, version, hoy });
          // El destinatario no forma parte del texto validado: se usa el canal que encontró el Detective.
          estandar = Carta.parse({ ...base, destinatario: destinatario ?? base.destinatario });
        } catch (e) {
          await aviso('redactor', mensajeError('CARTA_NO_VALIDA', pais), false);
          throw fatal('CARTA_NO_VALIDA', 'redactor', e);
        }
        carta = estandar;
        await resultado('redactor', 'Carta estándar lista', [dato('Carta', 'estándar')]);
        if (!revisorIniciado) await inicio('revisor', 'Revisando el tono y los datos');
        revision = await revisar(carta, false);
        if (!revision.aprobada) {
          await aviso('revisor', mensajeError('CARTA_NO_VALIDA', pais), false);
          throw fatal('CARTA_NO_VALIDA', 'revisor');
        }
      }

      await resultado('revisor', 'Carta aprobada', [
        dato('Tono', revisoElModelo ? 'respetuoso' : 'revisado con reglas fijas'),
        dato('Datos', `coinciden con ${comprobante === 'boleta' ? 'la boleta' : 'el ticket'}`),
        dato('Citas', normas.length > 0 ? 'verificadas' : 'sin citas'),
        ...(carta.origen === 'plantilla' ? [dato('Carta', 'estándar')] : []),
      ]);

      // --- 5. Escalamiento y resultado -----------------------------------------------------
      const escalamiento = armarEscalamiento({ hechos, derecho, normas, nombre, hoy });
      const normasVista: NormaVista[] = normas.map(n => ({ id: n.id, cita: n.cita, resumen: n.resumen, fuenteUrl: n.fuenteUrl }));
      return { pais: hechos.pais, relato, boleta, hechos, derecho, normas: normasVista, canal, carta, revision, escalamiento };
    }

    function aErrorCaso(e: unknown): ErrorCaso {
      const codigo: CodigoError = e instanceof ErrorAgente ? e.codigo : 'ERROR_INTERNO';
      return { codigo, mensaje: mensajeError(codigo, pais), agente: e instanceof ErrorAgente ? e.agente : null };
    }

    const corriendo = flujo();
    corriendo.catch(() => {}); // si gana el reloj, el flujo sigue vivo y su rechazo no debe quedar sin manejar

    let cierre: CierreCorrida;
    let obsoleta = false;
    try {
      cierre = { estado: 'listo_para_aprobar', cambios: await Promise.race([corriendo, presupuesto.agotado]) };
    } catch (e) {
      obsoleta = e instanceof CorridaObsoleta;
      if (!obsoleta && !(e instanceof ErrorAgente)) registrar(`[corrida ${runId}] error: ${e instanceof Error ? e.stack ?? e.message : String(e)}`);
      cierre = { estado: 'error', error: aErrorCaso(e), cambios: { ...parcial } };
    }
    // Desde aquí la corrida no emite nada más: un agente que termine tarde no puede cambiar nada,
    // y el flujo, si sigue vivo, se corta en su próxima comprobación.
    terminada = true;
    presupuesto.cerrar();
    if (obsoleta) return;

    // El cierre es la única escritura que queda. Su espera está acotada por `TOPE_CIERRE_MS` y por lo
    // que reste del tope duro: una escritura lenta o colgada no puede retener la función más allá de él.
    const cerrar = async (c: CierreCorrida): Promise<'cerrada' | 'obsoleta'> => {
      const espera = Math.min(TOPE_CIERRE_MS, presupuesto.restante());
      if (espera <= 0) throw new CierreSinRespuesta(0);
      const escritura = deps.casos.cerrarCorrida(casoId, runId, c);
      escritura.catch(() => {}); // si vence la espera, su resultado tardío no queda sin manejar
      try {
        await conTope(escritura, espera);
        return 'cerrada';
      } catch (e) {
        if (e instanceof CorridaObsoleta) return 'obsoleta';
        throw e;
      }
    };
    const describir = (c: CierreCorrida) => (c.estado === 'error' ? c.error.codigo : c.estado);
    let final: string = describir(cierre);
    try {
      if (await cerrar(cierre) === 'obsoleta') final = 'corrida obsoleta';
    } catch (e) {
      registrar(`[corrida ${runId}] no se pudo cerrar en ${cierre.estado}: ${e instanceof Error ? e.message : String(e)}`);
      if (e instanceof CierreSinRespuesta) {
        // La escritura sigue en curso y puede llegar a completarse: no se intenta otra encima.
        final = `sin cerrar (${describir(cierre)})`;
      } else {
        // El resultado no cumplió los invariantes del caso: se cierra en error, sin datos parciales.
        const codigo: CodigoError = cierre.estado === 'error' ? cierre.error.codigo : 'ERROR_INTERNO';
        try {
          final = await cerrar({ estado: 'error', error: { codigo, mensaje: mensajeError(codigo, pais), agente: null } }) === 'obsoleta' ? 'corrida obsoleta' : codigo;
        } catch (e2) {
          registrar(`[corrida ${runId}] no se pudo cerrar en error: ${e2 instanceof Error ? e2.message : String(e2)}`);
          final = `sin cerrar (${codigo})`;
        }
      }
    }
    // El total incluye la escritura terminal: es lo que tardó la corrida de verdad.
    registrar(`[corrida ${runId}] total        ${String(presupuesto.transcurrido()).padStart(6)} ms  ${final}`);
  };
}
