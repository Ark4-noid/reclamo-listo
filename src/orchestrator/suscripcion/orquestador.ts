import { registrarCorreoSuscripcion } from '@/services/registrarCorreo';
// Orquestador de «Cancela a tiempo»: Lector → cruce → Detective → plantilla → validadores → cierre.
// Fuente: docs/spec/suscripciones/02-agentes-y-contratos.md, secciones 2 y 10.
//
// - Los agentes reciben datos tipados y una señal con su tope. El Detective nunca detiene la corrida.
// - La corrida sale de `procesando` solo por `cerrarCorrida`: estado, resultado y aviso en un paso,
//   protegido por `runId`. Aquí no se emiten `caso.listo` ni `caso.error`.
import type { AgentesSuscripcion, ContextoSuscripcion } from '@/agents/suscripcion/tipos';
import {
  CorridaObsoleta, ERRORES, ErrorAgente, LecturaSuscripcion,
  type AgenteId, type Aviso, type CanalCancelacion, type CierreCorridaSuscripcion, type CodigoError, type DatosSuscripcion,
  type ErrorSuscripcion, type EventoNuevo, type Fecha, type ProcesarSuscripcion, type Suscripcion,
} from '@/contracts';
import { fechaSinAnio, hoyEn, montoConMoneda, sumarDias } from '@/lib/fechas';
import { TOTAL_MS, conSenal, crearPresupuesto } from '../presupuesto';
import { calcularAviso } from './aviso';
import { cruzarSuscripcion } from './cruce';
import { solicitudDePlantilla } from './plantilla';
import { canalDeRespaldo, comprobarCanal } from './respaldo';
import { validarSolicitud } from './validadores';

/** Topes y reservas de cada agente, en ms. Objetivo de la corrida: 40 s; tope duro: 100 s. */
export const TIEMPOS_SUSCRIPCION = {
  lector: { tope: 25_000, reserva: 35_000 },
  detective: { tope: 30_000, reserva: 5_000 },
} as const;

/** Parte del tope duro que se guarda para la escritura final: el trabajo se corta a los 98 s. */
export const RESERVA_CIERRE_MS = 2_000;
/** De lo que quede al cerrar, lo que se guarda para un segundo intento, ya en error. */
export const RESERVA_CIERRE_EN_ERROR_MS = 1_000;

export type OpcionesOrquestadorSuscripcion = {
  /** ¿El correo de la persona puede recibir el aviso? Si no, el cierre guarda `aviso.correo = null`. */
  puedeRecibirAviso: (correo: string) => boolean;
  /** Tope duro de la corrida. Por defecto, 100 s. */
  totalMs?: number;
  /** Dónde se registra la duración de cada etapa. Por defecto, la consola. */
  registrar?: (linea: string) => void;
};

class CierreSinRespuesta extends Error {
  constructor(ms: number) {
    super(`El cierre no respondió en ${ms} ms`);
    this.name = 'CierreSinRespuesta';
  }
}

function conTope<T>(promesa: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const reloj = setTimeout(() => reject(new CierreSinRespuesta(ms)), ms);
    promesa.then(
      (valor) => { clearTimeout(reloj); resolve(valor); },
      (error) => { clearTimeout(reloj); reject(error); },
    );
  });
}

const corto = (texto: string, max: number) => (texto.length <= max ? texto : `${texto.slice(0, max - 1).trimEnd()}…`);
const dato = (etiqueta: string, valor: string) => ({ etiqueta: corto(etiqueta, 40), valor: corto(valor, 160) });
const diaDelMes = (fecha: Fecha) => String(Number(fecha.slice(8, 10)));
const mesCorto = (fecha: Fecha) => fechaSinAnio(fecha).replace(/^(\d+) de (\w{3})\w*$/, '$1 $2');

function fatal(codigo: CodigoError, agente: AgenteId, causa?: unknown): ErrorAgente {
  return new ErrorAgente(codigo, { seRecupera: false, agente, causa });
}

function aErrorSuscripcion(e: unknown): ErrorSuscripcion {
  const codigo: CodigoError = e instanceof ErrorAgente ? e.codigo : 'ERROR_INTERNO';
  return { codigo, mensaje: ERRORES[codigo].texto, agente: e instanceof ErrorAgente ? e.agente : null };
}

/** Dirección sin dominio, para una etiqueta: «…/demo/cine-demo/cancelar». */
function rutaCorta(url: string): string {
  try {
    return `…${new URL(url).pathname.replace(/\/$/, '')}`;
  } catch {
    return url;
  }
}

function calculoDelCobro(d: DatosSuscripcion): string {
  if (d.fechaCobroOrigen === 'persona') return `Fecha que indicaste: te cobran el ${fechaSinAnio(d.fechaCobro)}.`;
  // La cuenta se muestra cuando da la fecha que se usa (aunque la captura también la traiga escrita).
  if (d.fechaInicio !== null && d.diasPrueba !== null && sumarDias(d.fechaInicio, d.diasPrueba) === d.fechaCobro) {
    return `${fechaSinAnio(d.fechaInicio)} + ${d.diasPrueba} días: te cobran el ${diaDelMes(d.fechaCobro)}.`;
  }
  return `La captura dice que te cobran el ${fechaSinAnio(d.fechaCobro)}.`;
}

function resultadoDelDetective(canal: CanalCancelacion): { texto: string; datos: { etiqueta: string; valor: string }[] } {
  const datos: { etiqueta: string; valor: string }[] = [];
  if (canal.urlCancelacion !== null) datos.push(dato('Página', rutaCorta(canal.urlCancelacion)));
  datos.push(dato('Pasos', canal.pasosVerificados ? `${canal.pasos.length}, confirmados` : 'generales'));
  if (canal.descartados[0]) datos.push(dato('Descarté', canal.descartados[0].motivo));
  if (canal.demostracion) datos.push(dato('Rótulo', 'Servicio de demostración'));
  const texto = canal.origen === 'pagina' ? 'Encontré dónde se cancela'
    : canal.origen === 'directorio' ? 'No pude confirmar la página; usé la de nuestro directorio'
      : 'No encontré la página para cancelar';
  return { texto, datos };
}

function mensajeAlRedactor(datos: DatosSuscripcion, canal: CanalCancelacion, aviso: Aviso, hoy: Fecha): string {
  const diaAviso = hoyEn('MX', new Date(aviso.instante));
  const cuando = diaAviso === hoy ? 'Aviso hoy mismo.' : `Aviso el ${diaDelMes(diaAviso)}.`;
  const donde = canal.origen === 'pagina' ? 'Se cancela en la página de ayuda.'
    : canal.origen === 'directorio' ? 'La página para cancelar sale de nuestro directorio.'
      : 'No encontramos la página para cancelar.';
  return `Cobro el ${fechaSinAnio(datos.fechaCobro)}. ${cuando} ${donde}`;
}

/**
 * `agentes` se pide dentro de la corrida, no al armar el contenedor: crear los modelos puede fallar
 * (falta una clave) y eso debe cerrar la corrida en error, no tumbar el arranque.
 */
export function crearOrquestadorSuscripcion(agentes: () => AgentesSuscripcion, opciones: OpcionesOrquestadorSuscripcion): ProcesarSuscripcion {
  const totalMs = opciones.totalMs ?? TOTAL_MS;
  const reservaCierreMs = Math.min(RESERVA_CIERRE_MS, totalMs / 2);
  const registrar = opciones.registrar ?? ((linea: string) => console.info(linea));

  return async (id, runId, deps, { segundosAviso }) => {
    const presupuesto = crearPresupuesto({ totalMs, reservaCierreMs });
    let terminada = false;
    /** Corta el flujo si la corrida ya terminó o se agotó su tiempo: un flujo vencido no lee, no llama y no escribe más. */
    const seguir = (): void => {
      if (terminada || presupuesto.signal.aborted) {
        throw presupuesto.signal.reason instanceof Error ? presupuesto.signal.reason : new Error('La corrida terminó');
      }
    };
    // Lo que ya se sabe. Si la corrida termina en error, se guarda lo que haya.
    const parcial: Partial<Pick<Suscripcion, 'lectura' | 'datos'>> = {};

    // Los eventos de la corrida se escriben de uno en uno, en el orden en que se pidieron: un evento
    // nunca adelanta a otro anterior cuya escritura sigue en curso. `vigente` se vuelve a comprobar
    // cuando al evento le toca escribirse, no solo cuando se pidió.
    let cola: Promise<void> = Promise.resolve();
    const escribir = (evento: EventoNuevo, vigente: () => boolean): Promise<void> => {
      const turno = cola.then(async () => {
        if (terminada || !vigente()) return;
        try {
          await deps.suscripciones.agregarEvento(id, runId, evento);
        } catch (e) {
          if (!(e instanceof CorridaObsoleta)) registrar(`[suscripción ${runId}] evento ${evento.tipo} no guardado: ${e instanceof Error ? e.message : String(e)}`);
        }
      });
      cola = turno; // `turno` no rechaza nunca
      return turno;
    };
    /** Evento del orquestador. Espera a que se escriban los anteriores, también los de un agente ya vencido. */
    const emitir = (evento: EventoNuevo): Promise<void> => escribir(evento, () => true);
    const inicio = (agente: AgenteId, texto: string) => emitir({ tipo: 'agente.inicio', agente, texto: corto(texto, 120) });
    const paso = (agente: AgenteId, texto: string, herramienta: 'escribir' | 'validar') =>
      emitir({ tipo: 'agente.paso', agente, texto: corto(texto, 160), herramienta, enlace: null });
    const resultado = (agente: AgenteId, texto: string, datos: { etiqueta: string; valor: string }[] = []) =>
      emitir({ tipo: 'agente.resultado', agente, texto: corto(texto, 200), datos: datos.slice(0, 6) });
    const mensaje = (de: AgenteId, para: AgenteId, texto: string) => emitir({ tipo: 'agente.mensaje', de, para, texto: corto(texto, 240) });
    const falla = (agente: AgenteId, texto: string, seRecupera: boolean) =>
      emitir({ tipo: 'agente.error', agente, texto: corto(texto, 200), seRecupera });

    async function flujo(): Promise<Partial<Suscripcion>> {
      const registro = await deps.suscripciones.leer(id);
      seguir();
      if (!registro || registro.runId !== runId || registro.estado !== 'procesando') throw new CorridaObsoleta(id, runId);
      const hoy: Fecha = hoyEn('MX', deps.ahora());
      await emitir({ tipo: 'caso.estado', estado: 'procesando' });
      const { lector, detective } = agentes();

      /** Llama a un agente con su tope. Si la señal vence, sigue sin esperarlo y descarta sus eventos tardíos. */
      let vencio = false;
      async function llamar<T>(etapa: string, tiempos: { tope: number; reserva: number }, f: (c: ContextoSuscripcion) => Promise<T>): Promise<T> {
        seguir();
        const signal = presupuesto.paraAgente(tiempos.tope, tiempos.reserva);
        if (signal.aborted) throw signal.reason;
        // El emisor del agente se cierra al terminar su etapa, acabe como acabe: lo que pida después,
        // o lo que tuviera en cola sin empezar a escribirse, se descarta.
        let abierto = true;
        const vigente = () => abierto && !signal.aborted;
        const contexto: ContextoSuscripcion = { hoy, signal, emitir: async (e) => { if (vigente()) await escribir(e, vigente); } };
        const desde = presupuesto.transcurrido();
        let fin = 'ok';
        vencio = false;
        try {
          return await conSenal(Promise.resolve().then(() => f(contexto)), signal);
        } catch (e) {
          vencio = signal.aborted;
          fin = signal.aborted ? 'tope agotado' : `falló: ${e instanceof Error ? e.message : String(e)}`;
          throw e;
        } finally {
          abierto = false;
          registrar(`[suscripción ${runId}] ${etapa.padEnd(10)} ${String(presupuesto.transcurrido() - desde).padStart(6)} ms  ${fin}`);
        }
      }

      // --- 1. Lector -------------------------------------------------------------------------
      const captura = await deps.suscripciones.leerCaptura(id);
      seguir();
      if (!captura) throw fatal('CAPTURA_ILEGIBLE', 'lector');
      await inicio('lector', 'Leyendo tu correo de bienvenida');
      let lectura: LecturaSuscripcion;
      try {
        lectura = LecturaSuscripcion.parse(await llamar('lector', TIEMPOS_SUSCRIPCION.lector, c => lector({ captura }, c)));
      } catch (e) {
        seguir();
        if (e instanceof ErrorAgente && !e.seRecupera) throw e;
        // Sin lectura no hay nada que registrar: no tiene respaldo.
        await falla('lector', vencio ? 'La lectura tardó demasiado' : 'No pude leer la captura', false);
        throw fatal(vencio ? 'TIEMPO_AGOTADO' : 'ERROR_INTERNO', 'lector', e);
      }
      parcial.lectura = lectura;

      // --- 2. Cruce (código) -----------------------------------------------------------------
      let datos: DatosSuscripcion;
      try {
        datos = cruzarSuscripcion(lectura, registro.fechaCobroManual, hoy);
      } catch (e) {
        if (e instanceof ErrorAgente && e.codigo === 'CAPTURA_ILEGIBLE') await falla('lector', 'No se ve el nombre del servicio', false);
        else if (e instanceof ErrorAgente) {
          await resultado('lector', 'Correo leído', [dato('Servicio', lectura.servicio ?? 'sin nombre')]);
        }
        throw e;
      }
      parcial.datos = datos;
      await resultado('lector', 'Correo leído', [
        dato('Servicio', datos.servicio),
        dato('Plan', datos.plan ?? 'sin plan'),
        dato('Cobro', datos.monto !== null ? montoConMoneda(datos.monto, 'MXN') : 'sin monto'),
        ...(datos.diasPrueba !== null && datos.fechaInicio !== null ? [dato('Prueba', `${datos.diasPrueba} días desde el ${mesCorto(datos.fechaInicio)}`)] : []),
        ...(datos.discrepancias[0] ? [dato('Ojo', datos.discrepancias[0])] : []),
      ]);

      // --- 3. Detective: nunca es fatal ------------------------------------------------------
      await mensaje('coordinador', 'detective', `${calculoDelCobro(datos)} Necesito la página para cancelar ${datos.servicio}.`);
      await inicio('detective', 'Buscando dónde se cancela');
      let canal: CanalCancelacion;
      try {
        canal = comprobarCanal(await llamar('detective', TIEMPOS_SUSCRIPCION.detective, c => detective({ servicio: datos.servicio }, c)), datos.servicio);
      } catch (e) {
        seguir();
        canal = canalDeRespaldo(datos.servicio);
        await falla('detective', 'No pude revisar la página de ayuda', true);
        registrar(`[suscripción ${runId}] detective sin resultado: ${e instanceof Error ? e.message : String(e)}`);
      }
      const encontrado = resultadoDelDetective(canal);
      await resultado('detective', encontrado.texto, encontrado.datos);

      // --- 4. «Redactor»: plantilla ----------------------------------------------------------
      seguir();
      const previsto = registro.persona ? calcularAviso({ id, datos, persona: registro.persona, cierre: deps.ahora(), segundosAviso, correoPermitido: true }) : null;
      await mensaje('coordinador', 'redactor', previsto ? mensajeAlRedactor(datos, canal, previsto, hoy) : 'Prepara la solicitud. Falta que la persona indique su contacto.');
      await inicio('redactor', 'Armando tu solicitud');
      await paso('redactor', 'Usando la solicitud estándar con tus datos', 'escribir');
      const solicitud = solicitudDePlantilla(datos, registro.persona, hoy);
      await resultado('redactor', 'Solicitud lista', [dato('Rótulo', 'Solicitud estándar')]);

      // --- 5. «Revisor»: validadores ---------------------------------------------------------
      await inicio('revisor', 'Comprobando los datos');
      await paso('revisor', 'Comparando servicio, monto y fecha con tu captura', 'validar');
      const problemas = validarSolicitud(solicitud, datos, hoy);
      if (problemas.length > 0) {
        await falla('revisor', problemas[0]!.detalle, false);
        throw fatal('SOLICITUD_NO_VALIDA', 'revisor');
      }
      await resultado('revisor', 'Solicitud aprobada', [
        dato('Datos', 'coinciden con tu captura'), dato('Pago', 'Sin datos de pago'), dato('Rótulo', 'Por reglas'),
      ]);
      seguir();

      // --- 6. El aviso, con el instante del cierre -------------------------------------------
      const aviso = registro.persona ? calcularAviso({
        id, datos, persona: registro.persona, cierre: deps.ahora(), segundosAviso,
        correoPermitido: opciones.puedeRecibirAviso(registro.persona.correo),
      }) : null;
      return { lectura, datos, canal, solicitud, aviso, error: null };
    }

    const corriendo = flujo();
    corriendo.catch(() => {}); // si gana el reloj, el flujo sigue vivo y su rechazo no debe quedar sin manejar

    let cierre: CierreCorridaSuscripcion;
    let obsoleta = false;
    try {
      const cambios = await Promise.race([corriendo, presupuesto.agotado]);
      cierre = { estado: cambios.aviso ? 'vigilando' : 'preparada', cambios };
    } catch (e) {
      obsoleta = e instanceof CorridaObsoleta;
      if (!obsoleta && !(e instanceof ErrorAgente)) registrar(`[suscripción ${runId}] error: ${e instanceof Error ? e.stack ?? e.message : String(e)}`);
      cierre = { estado: 'error', error: aErrorSuscripcion(e), cambios: { ...parcial } };
    }
    // Desde aquí la corrida no emite nada más: un agente que termine tarde no puede cambiar nada.
    terminada = true;
    presupuesto.cerrar();
    if (obsoleta) return;

    // El cierre es la única escritura que queda y va dentro del presupuesto: se espera lo que reste del
    // tope duro, nunca más. Si no se confirma, la corrida NO termina como si hubiera cerrado: se intenta
    // dejar un error terminal y, si tampoco se confirma, se lanza para que la ruta lo sepa.
    const cerrar = async (c: CierreCorridaSuscripcion, espera: number): Promise<'cerrada' | 'obsoleta'> => {
      if (espera <= 0) throw new CierreSinRespuesta(0);
      const escritura = deps.suscripciones.cerrarCorrida(id, runId, c);
      escritura.catch(() => {}); // si vence la espera, su resultado tardío no queda sin manejar
      try {
        const guardada = await conTope(escritura, espera);
        const restanteIndice = Math.min(1000, presupuesto.restante());
        if (guardada.persona && restanteIndice > 0) await conTope(registrarCorreoSuscripcion(guardada, deps), restanteIndice).catch(() => {});
        return 'cerrada';
      } catch (e) {
        if (e instanceof CorridaObsoleta) return 'obsoleta';
        throw e;
      }
    };
    const describir = (c: CierreCorridaSuscripcion) => (c.estado === 'error' ? c.error.codigo : c.estado);
    const total = (final: string) => registrar(`[suscripción ${runId}] total      ${String(presupuesto.transcurrido()).padStart(6)} ms  ${final}`);
    const enError = (codigo: CodigoError): CierreCorridaSuscripcion => ({ estado: 'error', error: { codigo, mensaje: ERRORES[codigo].texto, agente: null } });

    let final: string = describir(cierre);
    let pendiente: unknown = null;
    try {
      // Un cierre bueno deja margen para un segundo intento; uno en error usa todo lo que queda.
      const reserva = cierre.estado === 'error' ? 0 : Math.min(RESERVA_CIERRE_EN_ERROR_MS, presupuesto.restante() / 2);
      if (await cerrar(cierre, presupuesto.restante() - reserva) === 'obsoleta') final = 'corrida obsoleta';
    } catch (e) {
      registrar(`[suscripción ${runId}] no se pudo cerrar en ${cierre.estado}: ${e instanceof Error ? e.message : String(e)}`);
      pendiente = e;
      if (cierre.estado !== 'error' || !(e instanceof CierreSinRespuesta)) {
        // Sin respuesta: un error terminal saca el registro de `procesando`, y con eso el repositorio
        // rechaza el primer cierre si llega después. Invariantes incumplidos: se cierra en error, sin datos.
        const codigo: CodigoError = cierre.estado === 'error' ? cierre.error.codigo : e instanceof CierreSinRespuesta ? 'TIEMPO_AGOTADO' : 'ERROR_INTERNO';
        try {
          // Obsoleta aquí = otro cierre de esta corrida (el primero) ya entró: el registro tiene estado terminal.
          final = await cerrar(enError(codigo), presupuesto.restante()) === 'obsoleta' ? 'corrida obsoleta' : codigo;
          pendiente = null;
        } catch (e2) {
          registrar(`[suscripción ${runId}] no se pudo cerrar en error: ${e2 instanceof Error ? e2.message : String(e2)}`);
          pendiente = e2;
        }
      }
    }
    if (pendiente !== null) {
      total(`sin cerrar (${describir(cierre)})`);
      throw new ErrorAgente('TIEMPO_AGOTADO', { seRecupera: false, agente: 'coordinador', mensaje: 'La corrida no pudo confirmar su cierre', causa: pendiente });
    }
    total(final);
  };
}
