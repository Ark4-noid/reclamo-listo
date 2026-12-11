'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BellRing } from 'lucide-react';
import { EncabezadoSuscripcion } from './EncabezadoSuscripcion';
import { PantallaDecision } from './PantallaDecision';
import { PantallaErrorSuscripcion } from './PantallaErrorSuscripcion';
import { PantallaFecha } from './PantallaFecha';
import { PantallaMantenida } from './PantallaMantenida';
import { PantallaSolicitudEnviada } from './PantallaSolicitudEnviada';
import { PantallaVigilando } from './PantallaVigilando';
import { TableroSuscripcion } from './TableroSuscripcion';
import { esCodigoDeFecha, hoyEnMexico, pasoDeLaBarra } from './textosSuscripcion';
import { useSuscripcion } from './useSuscripcion';

type Props = { id: string };

/** `/suscripcion/[id]`: una sola página que cambia según el estado del registro. */
export function PantallaSuscripcion({ id }: Props) {
  const { suscripcion, eventos, conexion, ahora, error, decision, decidir, procesar } = useSuscripcion(id);
  // «Decidir ahora»: pasa a la decisión sin esperar el aviso.
  const [quiereDecidir, setQuiereDecidir] = useState(false);

  // Cada pantalla nueva empieza arriba.
  const pantalla = error ? `error:${error.codigo}` : suscripcion === null ? 'cargando' : suscripcion.estado === 'recibido' ? 'procesando' : suscripcion.estado;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pantalla, quiereDecidir]);

  if (conexion === 'no_existe') {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col justify-center gap-4 px-4 py-8">
        <h1 className="text-2xl font-bold leading-tight">No encontramos esta suscripción.</h1>
        <Link href="/suscripcion" className="boton"><BellRing aria-hidden className="size-5" /> Registrar una</Link>
      </main>
    );
  }

  if (!suscripcion) {
    return (
      <>
        <EncabezadoSuscripcion servicio={null} actual={1} />
        <main className="mx-auto w-full max-w-[640px] px-4 py-6">
          <p role="status" className="text-tinta-suave">{conexion === 'reconectando' ? 'Reconectando…' : 'Abriendo tu registro…'}</p>
        </main>
      </>
    );
  }

  const servicio = suscripcion.datos?.servicio ?? suscripcion.lectura?.servicio ?? null;
  const { estado } = suscripcion;
  const decidiendo = estado === 'toca_decidir' || (estado === 'vigilando' && quiereDecidir);
  const barra = pasoDeLaBarra(estado, quiereDecidir);
  const hoy = hoyEnMexico(ahora ?? new Date());

  let contenido;
  if (error && esCodigoDeFecha(error.codigo)) {
    contenido = <PantallaFecha suscripcion={suscripcion} codigo={error.codigo} ahora={ahora ?? new Date().toISOString()} onContinuar={procesar} />;
  } else if (error) {
    contenido = <PantallaErrorSuscripcion error={error} onReintentar={() => procesar()} />;
  } else if (estado === 'mantenida') {
    contenido = <PantallaMantenida suscripcion={suscripcion} />;
  } else if (estado === 'solicitud_enviada') {
    contenido = <PantallaSolicitudEnviada suscripcion={suscripcion} />;
  } else if (decidiendo) {
    contenido = <PantallaDecision suscripcion={suscripcion} hoy={hoy} decision={decision} onDecidir={opcion => void decidir(opcion)} />;
  } else if (estado === 'vigilando') {
    contenido = <PantallaVigilando suscripcion={suscripcion} onDecidirAhora={() => setQuiereDecidir(true)} />;
  } else {
    contenido = (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold leading-tight">Tu equipo está trabajando</h1>
          <p className="text-tinta-suave">Toma menos de un minuto.</p>
        </div>
        {conexion === 'reconectando' && <p role="status" className="self-start rounded-full bg-ambar-suave px-3 py-1 text-ambar">Reconectando…</p>}
        <TableroSuscripcion eventos={eventos} runId={suscripcion.runId} />
      </div>
    );
  }

  return (
    <>
      <EncabezadoSuscripcion servicio={servicio} actual={error ? 1 : barra.actual} completo={!error && barra.completo} />
      <main className="mx-auto w-full max-w-[640px] px-4 pb-12 pt-5">{contenido}</main>
    </>
  );
}
