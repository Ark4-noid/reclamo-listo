'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlarmClock, ArrowLeft, Ban, Banknote, CalendarClock, Clock, Cloud, Hourglass, Info, PlaneTakeoff, Timer, Users, Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { Caso, RespuestasDatos } from '@/contracts';
import {
  OPCIONES_CAUSA, OPCIONES_DURACION, OPCIONES_ELECCION, preguntasPendientes, situacionParcial, type CampoVuelo,
} from '@/services/vuelos/datos';
import { ErrorApi } from '../clienteApi';
import { Boton } from '../ui/Boton';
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

const TITULO: Record<CampoVuelo, string> = {
  precioBoleto: '¿Cuánto pagaste por el boleto?',
  minutosRetraso: '¿Cuánto se retrasó tu vuelo?',
  causa: '¿Qué causa te dio la aerolínea?',
  eleccion: '¿Qué prefieres?',
};

/**
 * Vuelo: los datos que faltan (07 §5, R17). Una pregunta por pantalla; las respuestas se juntan aquí y
 * se envían de una vez, así el equipo trabaja una sola vez con todo.
 */
export function PreguntasVuelo({ caso, onRespondido }: Props) {
  const [locales, setLocales] = useState<RespuestasDatos>({});
  const [historial, setHistorial] = useState<RespuestasDatos[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const enviado = useRef(false);

  const pendientes = preguntasPendientes(caso, locales);
  const actual = pendientes[0]?.campo ?? null;
  const total = historial.length + pendientes.length;
  const s = situacionParcial({ ...caso, respuestas: { ...caso.respuestas, ...locales } });

  useEffect(() => { titulo.current?.focus(); }, [actual]);

  async function enviar(respuestas: RespuestasDatos) {
    if (enviado.current) return;
    enviado.current = true;
    setEnviando(true);
    setError(null);
    try {
      await enviarDatosVuelo(caso.id, respuestas, caso.versionDatos);
      onRespondido();
    } catch (e) {
      enviado.current = false;
      // El texto común de DATOS_INVALIDOS habla de nombre, correo y foto: aquí se dice qué revisar del vuelo.
      setError(e instanceof ErrorApi && e.codigo === 'DATOS_INVALIDOS'
        ? 'Revisa el precio y tus respuestas sobre el vuelo, y vuelve a intentarlo.'
        : e instanceof ErrorApi ? e.message : 'No pudimos guardar tus respuestas. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  function responder(cambio: RespuestasDatos) {
    const siguiente = { ...locales, ...cambio };
    if (cambio.tipoVuelo === 'cancelacion') delete siguiente.minutosRetraso;
    setHistorial(h => [...h, locales]);
    setLocales(siguiente);
    if (preguntasPendientes(caso, siguiente).length === 0) void enviar(siguiente);
  }

  function atras() {
    setLocales(historial[historial.length - 1] ?? {});
    setHistorial(h => h.slice(0, -1));
    setError(null);
  }

  const lead: Record<CampoVuelo, string> = {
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
          <h1 id="titulo-vuelo-pregunta" ref={titulo} tabIndex={-1} className="text-3xl font-bold text-balance outline-none lg:text-4xl">
            {enviando ? 'Guardando tus respuestas…' : 'Listo, ya tenemos tus respuestas'}
          </h1>
          {error && (
            <>
              <p role="alert" className="aviso-rojo">{error}</p>
              <Boton onClick={() => void enviar(locales)} disabled={enviando}>Intentar de nuevo</Boton>
            </>
          )}
        </div>
      ) : (
        <div className="grid gap-4">
          <p className="text-[15px] font-bold text-muted">Pregunta {historial.length + 1} de {total}</p>
          <h1 id="titulo-vuelo-pregunta" ref={titulo} tabIndex={-1} className="text-3xl font-bold text-balance outline-none lg:text-4xl">
            {TITULO[actual]}
          </h1>
          <p className="text-lg text-muted">{lead[actual]}</p>
          {actual === 'precioBoleto' && (
            <CampoPrecio key="precio" inicial={locales.precioBoleto ?? null} onResponder={precioBoleto => responder({ precioBoleto })} />
          )}
          {actual === 'minutosRetraso' && (
            <ul className="grid gap-2.5 lg:grid-cols-2">
              {OPCIONES_DURACION.map(o => (
                <li key={o.id}>
                  <OpcionVuelo valor={o.id} titulo={o.titulo} detalle={o.detalle} Icono={ICONO_DURACION[o.id]}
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
                    elegida={locales.causa === o.causa} onElegir={() => responder({ causa: o.causa })} />
                </li>
              ))}
            </ul>
          )}
          {actual === 'eleccion' && (
            <ul className="grid gap-2.5">
              {OPCIONES_ELECCION.map(o => (
                <li key={o.eleccion}>
                  <OpcionVuelo valor={o.eleccion} titulo={o.titulo} detalle={o.detalle} Icono={ICONO_ELECCION[o.eleccion]}
                    elegida={locales.eleccion === o.eleccion} onElegir={() => responder({ eleccion: o.eleccion })} />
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
