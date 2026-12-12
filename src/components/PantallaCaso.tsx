'use client';

import { useEffect, useRef, useState } from 'react';
import { enfocarTitulo } from './foco';
import { ESTADOS_ENVIADOS, type CodigoError } from '@/contracts';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { chipDelCaso, pasoDeVista, vistaDelCaso } from './caso/vistaCaso';
import { Kicker } from './caso/Kicker';
import { EncabezadoCaso } from './EncabezadoCaso';
import { PantallaAprobacion } from './PantallaAprobacion';
import { edicionCartaEnPrueba } from './aprobacion/edicionCarta';
import { useBorradorPersona } from './aprobacion/useBorradorPersona';
import { PantallaEnviado } from './PantallaEnviado';
import { PantallaEquipo } from './PantallaEquipo';
import { PantallaError } from './PantallaError';
import { PantallaEscalado } from './PantallaEscalado';
import { PantallaResuelto } from './PantallaResuelto';
import { PantallaSeguimiento } from './PantallaSeguimiento';
import { contenidoPlazos } from './plazos/contenidoPlazos';
import { VistaPlazosCaso } from './plazos/VistaPlazosCaso';
import { TableroEquipo } from './TableroEquipo';
import { olvidarRelato } from './borrador';
import { useSonidosCaso } from './sonido/useSonidosCaso';
import { useCaso } from './useCaso';
import { cobroPideAlgo } from './cobros/pideAlgo';
import { VistaCobro } from './cobros/VistaCobro';
import mov from './caso/movimiento.module.css';
import { EnviadoCobro } from './cobros/EnviadoCobro';
import { hoyEn } from '@/lib/fechas';
import { pideFechaVuelo, preguntasVuelo } from '@/services/vuelos/datos';
import { AerolineaNoDisponible } from './vuelo/AerolineaNoDisponible';
import { AprobacionVuelo } from './vuelo/AprobacionVuelo';
import { PreguntasVuelo } from './vuelo/PreguntasVuelo';

type Props = {
  id: string;
  /** Bandera PLAZOS (corte C7), leída en el servidor. Apagada, la aprobación queda como siempre. */
  plazos?: boolean;
};

// Contenido a lo ancho del marco: máximo 1120 px y margen de 16, 24 o 32 px (docs/spec/v2/02-ui-responsiva.md §1).
const CONTENEDOR = 'mx-auto flex w-full overflow-x-clip max-w-[1120px] flex-col gap-5 px-4 pt-3 pb-12 md:px-6 lg:gap-8 lg:px-8 lg:pt-4 lg:pb-16';

/** En un vuelo, «no pudimos leer el ticket» no aplica: lo que falta es una foto del pase de abordar. */
function errorDelTipo(caso: { tipo: string }, error: { codigo: CodigoError; mensaje: string }) {
  return caso.tipo === 'vuelo' && error.codigo === 'BOLETA_ILEGIBLE'
    ? { ...error, mensaje: 'No reconocimos un pase de abordar en tu foto. Sube una foto del pase donde se vean la aerolínea y el número de vuelo.' }
    : error;
}

/** `/caso/[id]`: una sola página que cambia según el estado del caso. */
export function PantallaCaso({ id, plazos = false }: Props) {
  const { caso, eventos, estadoConexion, seguimientoPrevisto, error, envio, aprobar, aplicarCaso, responder, reintentar } = useCaso(id);
  // «¿Ya te respondieron?»: pasa a la pregunta de seguimiento sin esperar la fecha.
  const [quiereResponder, setQuiereResponder] = useState(false);
  const focoAlTitulo = useRef(false);
  // «Tus datos» sobrevive si la aprobación se desmonta (el caso pasa por procesando y vuelve, R17).
  const [borradorPersona, setBorradorPersona] = useBorradorPersona();

  // El reclamo ya salió: el relato guardado para volver al inicio deja de hacer falta.
  const yaEnviado = caso !== null && ESTADOS_ENVIADOS.includes(caso.estado);
  useEffect(() => {
    if (yaEnviado) olvidarRelato();
  }, [yaEnviado]);

  // C8 · Vuelos: mientras faltan datos, el FALTAN_DATOS del motor no es un problema para la persona.
  // También cuando la corrida terminó en FALTA_FECHA: el pase no traía fecha y se le pregunta a la persona.
  const faltanDatosVuelo = caso?.tipo === 'vuelo' && (caso.estado === 'recibido' || pideFechaVuelo(caso)) && preguntasVuelo(caso).length > 0;
  const vista = vistaDelCaso({ caso, hayError: error !== null && !faltanDatosVuelo, quiereResponder });
  // Tres momentos con sonido: un agente termina, la carta está lista y el reclamo salió.
  useSonidosCaso({ vista, eventos, runId: caso?.runId ?? null, enviado: envio.fase === 'hecho' });

  // Cada pantalla nueva empieza arriba.
  const pantalla = error && !faltanDatosVuelo ? 'error' : caso === null ? 'cargando' : caso.estado === 'recibido' ? 'procesando' : caso.estado;
  useEffect(() => {
    window.scrollTo({ top: 0 });
    // N5: si el cambio de pantalla lo provocó un botón que ya no está, el foco pasa al título nuevo.
    if (focoAlTitulo.current) {
      focoAlTitulo.current = false;
      enfocarTitulo();
    }
  }, [pantalla, quiereResponder]);

  const abrirSeguimiento = () => {
    focoAlTitulo.current = true;
    setQuiereResponder(true);
  };
  const responderConFoco: typeof responder = async respuesta => {
    focoAlTitulo.current = true;
    const fallo = await responder(respuesta);
    if (fallo !== null) focoAlTitulo.current = false; // la pantalla no cambió: el foco se queda en el botón
    return fallo;
  };

  if (estadoConexion === 'no_existe') {
    return (
      <main className={CONTENEDOR}>
        <div className="mx-auto flex w-full max-w-[560px] flex-col gap-4 py-8">
          <h1 className="text-3xl font-bold lg:text-4xl">No encontramos este reclamo.</h1>
          <EnlaceBoton href="/" bloque>Hacer un reclamo</EnlaceBoton>
        </div>
      </main>
    );
  }

  const tienda = caso ? (caso.hechos?.tienda ?? caso.boleta?.tienda ?? null) : null;
  const { actual, completo } = pasoDeVista(vista);
  // B3: cuando el equipo espera una respuesta (elegir el cobro, los datos del vuelo), el chip dice «Te toca a ti».
  const esperaPersona = (cobroPideAlgo(caso) && caso?.estado === 'error') || faltanDatosVuelo;
  const encabezado = <EncabezadoCaso tienda={tienda} chip={chipDelCaso(vista, esperaPersona)} paso={actual} completo={completo} />;

  if (!caso) {
    return (
      <main className={CONTENEDOR}>
        {encabezado}
        <p role="status" className="text-muted">
          {estadoConexion === 'reconectando' ? 'Reconectando…' : 'Abriendo tu reclamo…'}
        </p>
      </main>
    );
  }

  // Corte C7: «Solo guardar mis plazos» termina aquí, sin carta ni pasos de reclamo.
  if (caso.estado === 'plazos_guardados') {
    return <main className={CONTENEDOR}><VistaPlazosCaso caso={caso} /></main>;
  }

  // Corte C9 · cobros: las preguntas y la aprobación del tipo `cobro` son propias. Lo demás es común.
  if (cobroPideAlgo(caso) && (caso.estado === 'error' || !error)) {
    return (
      <main className={CONTENEDOR}>
        {encabezado}
        <div className={mov.entra}><VistaCobro caso={caso} hoy={hoyEn(caso.pais ?? 'MX', new Date())} alCambiar={() => void reintentar()} /></div>
      </main>
    );
  }
  if (caso.tipo === 'cobro' && vista === 'enviado' && !error) {
    return (
      <main className={CONTENEDOR}>
        {encabezado}
        <EnviadoCobro caso={caso} onYaRespondieron={abrirSeguimiento} />
      </main>
    );
  }

  let contenido;
  // C8 · Vuelos: datos que faltan antes de la corrida (el motor ve FALTAN_DATOS mientras tanto).
  if (faltanDatosVuelo) {
    // Una ronda por versión de datos: tras FALTA_FECHA la pregunta de la fecha empieza limpia (sin el candado del envío anterior).
    contenido = <PreguntasVuelo key={caso.versionDatos} caso={caso} onRespondido={() => void reintentar()} />;
  } else if (error && caso.tipo === 'vuelo' && error.codigo === 'CAMINO_NO_DISPONIBLE') {
    // C8: pase leído de una aerolínea que no está en la lista de canales; no es una foto ilegible.
    contenido = <AerolineaNoDisponible />;
  } else if (error) {
    contenido = (
      <PantallaError error={errorDelTipo(caso, error)} onReintentar={reintentar}>
        {eventos.length > 0 && (
          <section className="flex flex-col gap-3 border-t border-line pt-4" aria-labelledby="titulo-alcanzado">
            <Kicker id="titulo-alcanzado">Lo que alcanzamos a hacer</Kicker>
            <TableroEquipo eventos={eventos} runId={caso.runId} pais={caso.pais ?? 'MX'} nivel={3} />
          </section>
        )}
      </PantallaError>
    );
  } else if (vista === 'resuelto') {
    contenido = <PantallaResuelto caso={caso} />;
  } else if (vista === 'escalado') {
    contenido = <PantallaEscalado caso={caso} />;
  } else if (vista === 'seguimiento') {
    contenido = <PantallaSeguimiento caso={caso} onResponder={responderConFoco} />;
  } else if (vista === 'enviado') {
    contenido = <PantallaEnviado caso={caso} onYaRespondieron={abrirSeguimiento} />;
  } else if (vista === 'aprobacion') {
    // C8 · Vuelos: la misma aprobación, con la cifra y los datos del vuelo en los huecos de C3.
    const Aprobacion = caso.tipo === 'vuelo' ? AprobacionVuelo : PantallaAprobacion;
    contenido = (
      <Aprobacion
        caso={caso}
        seguimientoPrevisto={seguimientoPrevisto}
        envio={envio}
        onAprobar={persona => void aprobar(persona)}
        onCasoActualizado={aplicarCaso}
        // Cada tipo con su hueco: plazos (C7) aquí; el vuelo (C8) arma el suyo dentro de AprobacionVuelo.
        contenidoTipo={caso.tipo === 'vuelo' ? undefined : contenidoPlazos(caso, plazos)}
        // Apagada en producción hasta que PUT /carta esté en main; solo las pruebas e2e de edición la encienden.
        edicionCarta={edicionCartaEnPrueba()}
        borrador={borradorPersona}
        onBorrador={setBorradorPersona}
      />
    );
  } else {
    contenido = (
      <PantallaEquipo
        eventos={eventos}
        runId={caso.runId}
        pais={caso.pais ?? 'MX'}
        reconectando={estadoConexion === 'reconectando'}
        relato={caso.relatoEscrito ?? caso.relato?.transcripcion ?? null}
      />
    );
  }

  return (
    <main className={CONTENEDOR}>
      {encabezado}
      {/* Cada estado del caso entra con un fundido y un desplazamiento corto. */}
      <div key={faltanDatosVuelo ? 'preguntas' : error ? 'error' : vista} className={mov.entra}>{contenido}</div>
    </main>
  );
}
