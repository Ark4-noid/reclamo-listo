'use client';

import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import {
  AlarmClock, ArrowLeft, Ban, Banknote, CalendarClock, Clock, Cloud, Hourglass, Info, PlaneTakeoff, Timer, Users, Wrench,
  type LucideIcon,
} from 'lucide-react';
import { RespuestasDatos, type AgenteId, type Caso } from '@/contracts';
import {
  OPCIONES_CAUSA, OPCIONES_DURACION, OPCIONES_ELECCION, preguntasPendientes, situacionParcial, type CampoVuelo,
} from '@/services/vuelos/datos';
import { ErrorApi } from '../clienteApi';
import { BurbujaFlujo } from '../flujos/BurbujaFlujo';
import { Boton } from '../ui/Boton';
import { CampoFechaVuelo } from './CampoFechaVuelo';
import { CampoPrecio } from './CampoPrecio';
import { OpcionVuelo } from './OpcionVuelo';
import { TarjetaPaseRecibido } from './TarjetaPaseRecibido';
import { enviarDatosVuelo } from './clienteVuelo';

type Props = {
  caso: Caso;
  /** Las respuestas ya se guardaron: la pantalla vuelve a seguir la corrida. */
  onRespondido: () => void;
};

const ICONO_DURACION: Record<(typeof OPCIONES_DURACION)[number]['id'], LucideIcon> = {
  hasta_1h: Timer, '1_a_2h': Clock, '2_a_4h': Hourglass, '4h_exactas': AlarmClock, mas_4h: CalendarClock, cancelado: Ban,
};
const ICONO_CAUSA: Record<(typeof OPCIONES_CAUSA)[number]['causa'], LucideIcon> = {
  tecnica: Wrench, operacion: Users, clima: Cloud, no_informada: Info,
};
const ICONO_ELECCION: Record<(typeof OPCIONES_ELECCION)[number]['eleccion'], LucideIcon> = {
  reembolso: Banknote, vuelo_sustituto: PlaneTakeoff, fecha_posterior: CalendarClock,
};

/** Campo de DATOS_INVALIDOS (PR #83) → la pregunta del vuelo que lo pide. */
function campoDeError(campo: string | undefined): CampoVuelo | null {
  if (campo === 'tipoVuelo') return 'minutosRetraso';
  return campo === 'fechaVuelo' || campo === 'precioBoleto' || campo === 'minutosRetraso' || campo === 'causa' || campo === 'eleccion'
    ? campo : null;
}

const MENSAJE_CAMPO: Record<CampoVuelo, string> = {
  fechaVuelo: 'Revisa la fecha: tiene que ser un día que ya pasó, desde el año 2000.',
  precioBoleto: 'Revisa el precio: escribe un monto en pesos entre $1 y $1,000,000.',
  minutosRetraso: 'Vuelve a elegir cuánto se retrasó tu vuelo.',
  causa: 'Vuelve a elegir la causa que te dio la aerolínea.',
  eleccion: 'Vuelve a elegir qué prefieres.',
};

const TITULO: Record<CampoVuelo, string> = {
  fechaVuelo: '¿Qué día era tu vuelo?',
  precioBoleto: '¿Cuánto pagaste por el boleto?',
  minutosRetraso: '¿Cuánto se retrasó tu vuelo?',
  causa: '¿Qué causa te dio la aerolínea?',
  eleccion: '¿Qué prefieres?',
};

/** Palabra en cursiva de cada pregunta (regla de E.7: la que lleva la respuesta). */
const DESTACADA: Record<CampoVuelo, string> = {
  fechaVuelo: 'día',
  precioBoleto: 'Cuánto',
  minutosRetraso: 'retrasó',
  causa: 'causa',
  eleccion: 'prefieres',
};

/**
 * Quién pregunta, según su oficio: el Lector pide lo que no encontró en el pase; el Escucha, lo que pasó;
 * Derechos, lo que la ley necesita para fijar la compensación y lo que deja elegir.
 */
const PREGUNTA_DE: Record<CampoVuelo, AgenteId> = {
  fechaVuelo: 'lector',
  precioBoleto: 'lector',
  minutosRetraso: 'escucha',
  causa: 'derechos',
  eleccion: 'derechos',
};

const RespuestasLocales = RespuestasDatos.pick({
  fechaVuelo: true, precioBoleto: true, tipoVuelo: true, minutosRetraso: true, causa: true, eleccion: true,
});
const ProgresoVuelo = z.strictObject({ locales: RespuestasLocales, historial: z.array(RespuestasLocales).max(5) });

/** Keep only answers that the current case still needs, including conditional questions. */
function respuestasVigentes(caso: Caso, respuestas: RespuestasDatos): RespuestasDatos {
  const vigentes: RespuestasDatos = {};
  for (const campo of ['fechaVuelo', 'precioBoleto', 'minutosRetraso', 'causa', 'eleccion'] as const) {
    if (!preguntasPendientes(caso, vigentes).some(p => p.campo === campo)) continue;
    if (campo === 'minutosRetraso') {
      if (respuestas.tipoVuelo === 'cancelacion') vigentes.tipoVuelo = 'cancelacion';
      else if (respuestas.tipoVuelo === 'retraso' && respuestas.minutosRetraso !== undefined) {
        vigentes.tipoVuelo = 'retraso';
        vigentes.minutosRetraso = respuestas.minutosRetraso;
      }
    } else if (respuestas[campo] !== undefined) Object.assign(vigentes, { [campo]: respuestas[campo] });
  }
  return vigentes;
}

/**
 * Vuelo: los datos que faltan (07 §5, R17). Una pregunta por pantalla; las respuestas se juntan aquí y
 * se envían de una vez, así el equipo trabaja una sola vez con todo.
 */
export function PreguntasVuelo({ caso, onRespondido }: Props) {
  const [locales, setLocales] = useState<RespuestasDatos>({});
  const [historial, setHistorial] = useState<RespuestasDatos[]>([]);
  const [revision, setRevision] = useState<RespuestasDatos>({});
  const [claveRestaurada, setClaveRestaurada] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** DATOS_INVALIDOS con `campo`: se vuelve a esa pregunta, se marca y se enfoca. */
  const [errorCampo, setErrorCampo] = useState<{ campo: CampoVuelo; mensaje: string; valor?: RespuestasDatos[CampoVuelo] } | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const enviado = useRef(false);
  const completado = useRef<string | null>(null);
  const clave = `rl:vuelo:preguntas:${caso.id}:${caso.versionDatos}`;

  const pendientes = preguntasPendientes(caso, locales);
  const actual = pendientes[0]?.campo ?? null;
  const total = historial.length + pendientes.length;
  const s = situacionParcial({ ...caso, respuestas: { ...caso.respuestas, ...locales } });

  useEffect(() => {
    if (claveRestaurada === clave) return;
    let respuestas: RespuestasDatos = {};
    let pasos: RespuestasDatos[] = [];
    try {
      const texto = window.localStorage.getItem(clave);
      const progreso = ProgresoVuelo.safeParse(texto === null ? null : JSON.parse(texto));
      if (progreso.success) {
        respuestas = respuestasVigentes(caso, progreso.data.locales);
        const filtrados = progreso.data.historial.map(paso => respuestasVigentes(caso, paso));
        pasos = filtrados.filter((paso, i) => JSON.stringify(paso) !== JSON.stringify(filtrados[i + 1] ?? respuestas));
      }
    } catch { /* Storage can be unavailable or contain invalid JSON. */ }
    setLocales(respuestas);
    setHistorial(pasos);
    setRevision({});
    setErrorCampo(null);
    setError(Object.keys(respuestas).length > 0 && preguntasPendientes(caso, respuestas).length === 0
      ? 'Tus respuestas están guardadas. Intenta enviarlas de nuevo.' : null);
    enviado.current = false;
    completado.current = null;
    setClaveRestaurada(clave);
  }, [caso, clave, claveRestaurada]);

  useEffect(() => {
    // Wait for restoration before writing; never recreate a successfully submitted draft.
    if (claveRestaurada !== clave || completado.current === clave) return;
    try {
      if (Object.keys(locales).length === 0 && historial.length === 0) window.localStorage.removeItem(clave);
      else window.localStorage.setItem(clave, JSON.stringify({ locales, historial }));
    } catch { /* Answers still work in memory when storage is unavailable. */ }
  }, [clave, claveRestaurada, locales, historial]);

  useEffect(() => { titulo.current?.focus(); }, [actual]);
  // Después del título: el campo que falló se lleva el foco.
  useEffect(() => {
    if (errorCampo && errorCampo.campo === actual) document.getElementById(`campo-${errorCampo.campo}`)?.focus();
  }, [errorCampo, actual]);

  async function enviar(respuestas: RespuestasDatos) {
    if (enviado.current) return;
    enviado.current = true;
    setEnviando(true);
    setError(null);
    try {
      await enviarDatosVuelo(caso.id, respuestas, caso.versionDatos);
      completado.current = clave;
      try { window.localStorage.removeItem(clave); } catch { /* Submission must not depend on storage. */ }
      onRespondido();
    } catch (e) {
      enviado.current = false;
      const campo = e instanceof ErrorApi && e.codigo === 'DATOS_INVALIDOS' ? campoDeError(e.campo) : null;
      if (campo) {
        // Vuelve a la pregunta del dato que el servidor rechazó, con el resto de las respuestas intactas.
        const sin = { ...respuestas };
        delete sin[campo];
        if (campo === 'minutosRetraso') delete sin.tipoVuelo;
        setLocales(sin);
        // El historial vuelve hasta esa pregunta: «Atrás» y el contador no repiten la misma pantalla.
        setHistorial(h => h.filter(paso => !(campo in paso)).slice(0, -1));
        setErrorCampo({ campo, mensaje: MENSAJE_CAMPO[campo], valor: respuestas[campo] });
        return;
      }
      // El texto común de DATOS_INVALIDOS habla de nombre, correo y foto: aquí se dice qué revisar del vuelo.
      setError(e instanceof ErrorApi && e.codigo === 'DATOS_INVALIDOS'
        ? 'Revisa el precio y tus respuestas sobre el vuelo, y vuelve a intentarlo.'
        : e instanceof ErrorApi ? e.message : 'No pudimos guardar tus respuestas. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  function responder(cambio: RespuestasDatos) {
    setErrorCampo(null);
    setRevision({});
    const siguiente = { ...locales, ...cambio };
    if (cambio.tipoVuelo === 'cancelacion') delete siguiente.minutosRetraso;
    setHistorial(h => [...h, locales]);
    setLocales(siguiente);
    if (preguntasPendientes(caso, siguiente).length === 0) void enviar(siguiente);
  }

  function atras() {
    setRevision(locales);
    setLocales(historial[historial.length - 1] ?? {});
    setHistorial(h => h.slice(0, -1));
    setError(null);
  }

  const errorDe = (campo: CampoVuelo) => (errorCampo?.campo === campo ? errorCampo.mensaje : undefined);
  const errorFuera = actual && actual !== 'fechaVuelo' && actual !== 'precioBoleto' ? errorDe(actual) : undefined;

  const lead: Record<CampoVuelo, string> = {
    fechaVuelo: 'La necesitamos para tu carta. No la adivinamos: la eliges tú.',
    precioBoleto: 'Con el precio calculamos el mínimo que fija la ley.',
    minutosRetraso: 'Cuenta desde la hora en que debía salir.',
    causa: `${s.tipo === 'cancelacion' ? 'Nos contaste que cancelaron tu vuelo.' : s.tipo === 'retraso' ? 'Nos contaste que tu vuelo se retrasó.' : ''} La ley fija compensaciones cuando la causa es de la aerolínea.`.trim(),
    eleccion: 'La ley te deja elegir. Cada opción cambia lo que pide tu carta.',
  };

  return (
    <section className="mx-auto grid w-full max-w-[560px] gap-5 lg:max-w-[720px]" aria-labelledby="titulo-vuelo-pregunta">
      <TarjetaPaseRecibido resumen={caso.clasificacion?.tipo === 'pase_abordar' ? caso.clasificacion.resumen : null} />
      {actual === null ? (
        <div className="grid gap-3">
          <BurbujaFlujo
            agente="coordinador"
            idTitulo="titulo-vuelo-pregunta"
            refTitulo={titulo}
            pregunta={enviando ? 'Guardando tus respuestas…' : 'Listo, ya tenemos tus respuestas'}
            destacada={enviando ? undefined : 'respuestas'}
          />
          {error && (
            <>
              <p role="alert" className="rl-aviso rl-aviso--error">{error}</p>
              <Boton onClick={() => void enviar(locales)} disabled={enviando}>Intentar de nuevo</Boton>
            </>
          )}
        </div>
      ) : (
        <div className="grid gap-4">
          <div>
            <p className="text-[15px] font-bold text-muted">Pregunta {historial.length + 1} de {total}</p>
            <p className="text-sm text-muted">Tus respuestas se guardan en este dispositivo.</p>
          </div>
          <BurbujaFlujo
            agente={PREGUNTA_DE[actual]}
            idTitulo="titulo-vuelo-pregunta"
            refTitulo={titulo}
            pregunta={TITULO[actual]}
            destacada={DESTACADA[actual]}
            bajada={lead[actual]}
          />
          {/* En las preguntas de opciones, el aviso del servidor se marca y recibe el foco. */}
          {errorFuera && (
            <p id={`campo-${actual}`} tabIndex={-1} role="alert" className="rl-aviso rl-aviso--error outline-none" data-error-campo={actual}>{errorFuera}</p>
          )}
          {actual === 'fechaVuelo' && (
            <CampoFechaVuelo key="fecha" inicial={locales.fechaVuelo ?? revision.fechaVuelo ?? (errorCampo?.campo === 'fechaVuelo' && typeof errorCampo.valor === 'string' ? errorCampo.valor : null)} errorExterno={errorDe('fechaVuelo')}
              onResponder={fechaVuelo => responder({ fechaVuelo })} />
          )}
          {actual === 'precioBoleto' && (
            <CampoPrecio key="precio" inicial={locales.precioBoleto ?? revision.precioBoleto ?? (errorCampo?.campo === 'precioBoleto' && typeof errorCampo.valor === 'number' ? errorCampo.valor : null)} errorExterno={errorDe('precioBoleto')}
              onResponder={precioBoleto => responder({ precioBoleto })} />
          )}
          {actual === 'minutosRetraso' && (
            <ul className="grid gap-2.5 lg:grid-cols-2">
              {OPCIONES_DURACION.map(o => (
                <li key={o.id}>
                  <OpcionVuelo valor={o.id} titulo={o.titulo} detalle={o.detalle} Icono={ICONO_DURACION[o.id]}
                    elegida={revision.tipoVuelo === o.tipo && (o.tipo === 'cancelacion' || revision.minutosRetraso === o.minutos)}
                    onElegir={() => responder(o.tipo === 'cancelacion' ? { tipoVuelo: 'cancelacion' } : { tipoVuelo: 'retraso', minutosRetraso: o.minutos! })} />
                </li>
              ))}
            </ul>
          )}
          {actual === 'causa' && (
            <ul className="grid gap-2.5 lg:grid-cols-2">
              {OPCIONES_CAUSA.map(o => (
                <li key={o.causa}>
                  <OpcionVuelo valor={o.causa} titulo={o.titulo} detalle={o.detalle} Icono={ICONO_CAUSA[o.causa]}
                    elegida={(locales.causa ?? revision.causa) === o.causa} onElegir={() => responder({ causa: o.causa })} />
                </li>
              ))}
            </ul>
          )}
          {actual === 'eleccion' && (
            <ul className="grid gap-2.5">
              {OPCIONES_ELECCION.map(o => (
                <li key={o.eleccion}>
                  <OpcionVuelo valor={o.eleccion} titulo={o.titulo} detalle={o.detalle} Icono={ICONO_ELECCION[o.eleccion]}
                    elegida={(locales.eleccion ?? revision.eleccion) === o.eleccion} onElegir={() => responder({ eleccion: o.eleccion })} />
                </li>
              ))}
            </ul>
          )}
          {historial.length > 0 && (
            <Boton variante="fantasma" className="justify-self-start" onClick={atras}>
              <ArrowLeft aria-hidden />
              Atrás
            </Boton>
          )}
        </div>
      )}
    </section>
  );
}
