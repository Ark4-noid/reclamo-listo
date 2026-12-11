'use client';

import { useEffect, useState } from 'react';
import { ESTADOS_ENVIADOS } from '@/contracts';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { CHIP_DE_VISTA, pasoDeVista, vistaDelCaso } from './caso/vistaCaso';
import { Kicker } from './caso/Kicker';
import { EncabezadoCaso } from './EncabezadoCaso';
import { PantallaAprobacion } from './PantallaAprobacion';
import { PantallaEnviado } from './PantallaEnviado';
import { PantallaEquipo } from './PantallaEquipo';
import { PantallaError } from './PantallaError';
import { PantallaEscalado } from './PantallaEscalado';
import { PantallaResuelto } from './PantallaResuelto';
import { PantallaSeguimiento } from './PantallaSeguimiento';
import { TableroEquipo } from './TableroEquipo';
import { olvidarRelato } from './borrador';
import { useCaso } from './useCaso';
import { cobroPideAlgo } from './cobros/pideAlgo';
import { VistaCobro } from './cobros/VistaCobro';
import { EnviadoCobro } from './cobros/EnviadoCobro';
import { hoyEn } from '@/lib/fechas';

type Props = { id: string };

// Contenido a lo ancho del marco: máximo 1120 px y margen de 16, 24 o 32 px (docs/spec/v2/02-ui-responsiva.md §1).
const CONTENEDOR = 'mx-auto flex w-full max-w-[1120px] flex-col gap-5 px-4 pt-3 pb-12 md:px-6 lg:gap-8 lg:px-8 lg:pt-4 lg:pb-16';

/** `/caso/[id]`: una sola página que cambia según el estado del caso. */
export function PantallaCaso({ id }: Props) {
  const { caso, eventos, estadoConexion, seguimientoPrevisto, error, envio, aprobar, responder, reintentar } = useCaso(id);
  // «¿Ya te respondieron?»: pasa a la pregunta de seguimiento sin esperar la fecha.
  const [quiereResponder, setQuiereResponder] = useState(false);

  // El reclamo ya salió: el relato guardado para volver al inicio deja de hacer falta.
  const yaEnviado = caso !== null && ESTADOS_ENVIADOS.includes(caso.estado);
  useEffect(() => {
    if (yaEnviado) olvidarRelato();
  }, [yaEnviado]);

  const vista = vistaDelCaso({ caso, hayError: error !== null, quiereResponder });

  // Cada pantalla nueva empieza arriba.
  const pantalla = error ? 'error' : caso === null ? 'cargando' : caso.estado === 'recibido' ? 'procesando' : caso.estado;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pantalla, quiereResponder]);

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
  const encabezado = <EncabezadoCaso tienda={tienda} chip={CHIP_DE_VISTA[vista]} paso={actual} completo={completo} />;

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

  // Corte C9 · cobros: las preguntas y la aprobación del tipo `cobro` son propias. Lo demás es común.
  if (cobroPideAlgo(caso) && (caso.estado === 'error' || !error)) {
    return (
      <main className={CONTENEDOR}>
        {encabezado}
        <VistaCobro caso={caso} hoy={hoyEn(caso.pais ?? 'MX', new Date())} alCambiar={() => void reintentar()} />
      </main>
    );
  }
  if (caso.tipo === 'cobro' && vista === 'enviado' && !error) {
    return (
      <main className={CONTENEDOR}>
        {encabezado}
        <EnviadoCobro caso={caso} onYaRespondieron={() => setQuiereResponder(true)} />
      </main>
    );
  }

  let contenido;
  if (error) {
    contenido = (
      <PantallaError error={error} onReintentar={reintentar}>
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
    contenido = <PantallaSeguimiento caso={caso} onResponder={responder} />;
  } else if (vista === 'enviado') {
    contenido = <PantallaEnviado caso={caso} onYaRespondieron={() => setQuiereResponder(true)} />;
  } else if (vista === 'aprobacion') {
    // La aprobación es del corte C3: mientras no rehaga su layout de dos columnas, conserva su columna de 640 px.
    contenido = (
      <div className="mx-auto w-full max-w-[640px]">
        <PantallaAprobacion caso={caso} seguimientoPrevisto={seguimientoPrevisto} envio={envio} onAprobar={() => void aprobar()} />
      </div>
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
      {contenido}
    </main>
  );
}
