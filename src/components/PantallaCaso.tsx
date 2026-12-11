'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ESTADOS_ENVIADOS } from '@/contracts';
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

type Props = { id: string };

/** `/caso/[id]`: una sola página que cambia según el estado del caso. */
export function PantallaCaso({ id }: Props) {
  const { caso, eventos, estadoConexion, seguimientoPrevisto, error, envio, aprobar, aplicarCaso, responder, reintentar } = useCaso(id);
  // «¿Ya te respondieron?»: pasa a la pregunta de seguimiento sin esperar la fecha.
  const [quiereResponder, setQuiereResponder] = useState(false);

  // El reclamo ya salió: el relato guardado para volver al inicio deja de hacer falta.
  const yaEnviado = caso !== null && ESTADOS_ENVIADOS.includes(caso.estado);
  useEffect(() => {
    if (yaEnviado) olvidarRelato();
  }, [yaEnviado]);

  // Cada pantalla nueva empieza arriba.
  const pantalla = error ? 'error' : caso === null ? 'cargando' : caso.estado === 'recibido' ? 'procesando' : caso.estado;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pantalla, quiereResponder]);

  if (estadoConexion === 'no_existe') {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col justify-center gap-4 px-4 py-8">
        <h1 className="text-2xl font-bold leading-tight">No encontramos este reclamo.</h1>
        <Link href="/" className="boton">Hacer un reclamo</Link>
      </main>
    );
  }

  if (!caso) {
    return (
      <>
        <EncabezadoCaso tienda={null} paso={1} />
        <main className="mx-auto w-full max-w-[640px] px-4 py-6">
          <p role="status" className="text-tinta-suave">
            {estadoConexion === 'reconectando' ? 'Reconectando…' : 'Abriendo tu reclamo…'}
          </p>
        </main>
      </>
    );
  }

  const tienda = caso.hechos?.tienda ?? caso.boleta?.tienda ?? null;
  const enviado = ESTADOS_ENVIADOS.includes(caso.estado);
  const paso = enviado ? 3 : caso.estado === 'listo_para_aprobar' && !error ? 2 : 1;

  let contenido;
  if (error) {
    contenido = (
      <PantallaError error={error} onReintentar={reintentar}>
        {eventos.length > 0 && (
          <section className="flex flex-col gap-3 border-t border-borde pt-4" aria-labelledby="titulo-alcanzado">
            <h2 id="titulo-alcanzado" className="bloque-titulo px-1">Lo que alcanzamos a hacer</h2>
            <TableroEquipo eventos={eventos} runId={caso.runId} pais={(caso.pais ?? 'MX')} />
          </section>
        )}
      </PantallaError>
    );
  } else if (caso.estado === 'resuelto') {
    contenido = <PantallaResuelto caso={caso} />;
  } else if (caso.estado === 'escalado') {
    contenido = <PantallaEscalado caso={caso} />;
  } else if (caso.estado === 'toca_seguimiento' || (caso.estado === 'enviado' && quiereResponder)) {
    contenido = <PantallaSeguimiento caso={caso} onResponder={responder} />;
  } else if (caso.estado === 'enviado') {
    contenido = <PantallaEnviado caso={caso} onYaRespondieron={() => setQuiereResponder(true)} />;
  } else if (caso.estado === 'listo_para_aprobar') {
    contenido = (
      <PantallaAprobacion
        caso={caso}
        seguimientoPrevisto={seguimientoPrevisto}
        envio={envio}
        onAprobar={persona => void aprobar(persona)}
        onCasoActualizado={aplicarCaso}
      />
    );
  } else {
    contenido = (
      <PantallaEquipo eventos={eventos} runId={caso.runId} pais={(caso.pais ?? 'MX')} reconectando={estadoConexion === 'reconectando'} />
    );
  }

  return (
    <>
      <EncabezadoCaso tienda={tienda} paso={paso} completo={enviado} />
      {/* La aprobación usa dos columnas en escritorio (02-ui-responsiva.md §3): ancho de 1120 px. */}
      <main className={pantalla === 'listo_para_aprobar'
        ? 'mx-auto w-full max-w-[1120px] px-4 pb-12 pt-5 md:px-6 lg:px-8 lg:pt-8'
        : 'mx-auto w-full max-w-[640px] px-4 pb-12 pt-5'}
      >
        {contenido}
      </main>
    </>
  );
}
