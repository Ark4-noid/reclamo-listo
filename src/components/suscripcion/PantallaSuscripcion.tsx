'use client';

import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { TituloPantalla } from '../caso/TituloPantalla';
import { CabezaEstado } from '../flujos/CabezaEstado';
import { ChipEstado } from '../ui/ChipEstado';
import { EnlaceBoton } from '../ui/EnlaceBoton';
import { Tarjeta } from '../ui/Tarjeta';
import { EncabezadoSuscripcion } from './EncabezadoSuscripcion';
import { PantallaDecision } from './PantallaDecision';
import { PantallaErrorSuscripcion } from './PantallaErrorSuscripcion';
import { PantallaFecha } from './PantallaFecha';
import { PantallaMantenida } from './PantallaMantenida';
import { PantallaPreparada } from './PantallaPreparada';
import { PantallaSolicitudEnviada } from './PantallaSolicitudEnviada';
import { PantallaVigilando } from './PantallaVigilando';
import { TableroSuscripcion } from './TableroSuscripcion';
import { esCodigoDeFecha, hoyEnMexico, pasoDeLaBarra } from './textosSuscripcion';
import { useSuscripcion } from './useSuscripcion';

type Props = { id: string };

/** Contenedor de cada pantalla: hasta 1120 px, con el margen lateral de la marca. */
const PRINCIPAL = 'mx-auto w-full max-w-[1120px] px-4 pt-5 pb-12 md:px-6 lg:px-8 lg:pt-8 lg:pb-16';

/** `/suscripcion/[id]`: una sola página que cambia según el estado del registro. */
export function PantallaSuscripcion({ id }: Props) {
  const { suscripcion, eventos, conexion, ahora, error, decision, decidir, procesar, darContacto } = useSuscripcion(id);
  // «Decidir ahora»: pasa a la decisión sin esperar el aviso.
  const [quiereDecidir, setQuiereDecidir] = useState(false);

  // Cada pantalla nueva empieza arriba.
  const pantalla = error ? `error:${error.codigo}` : suscripcion === null ? 'cargando' : suscripcion.estado === 'recibido' ? 'procesando' : suscripcion.estado;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pantalla, quiereDecidir]);

  if (conexion === 'no_existe') {
    return (
      <main className={PRINCIPAL}>
        <Tarjeta como="section" className="mx-auto grid w-full max-w-[560px] gap-4">
          {/* No es un problema de la persona ni un error del equipo: el registro no está. Chip neutro, no el rojo. */}
          <CabezaEstado agente="coordinador"><ChipEstado estado="inactivo" texto="No encontrada" /></CabezaEstado>
          <TituloPantalla>No encontramos esta suscripción.</TituloPantalla>
          <EnlaceBoton href="/suscripcion" bloque><BellRing aria-hidden /> Registrar una</EnlaceBoton>
        </Tarjeta>
      </main>
    );
  }

  if (!suscripcion) {
    return (
      <>
        <EncabezadoSuscripcion servicio={null} actual={1} estado={null} />
        <main className={PRINCIPAL}>
          <p role="status" className="text-muted">{conexion === 'reconectando' ? 'Reconectando…' : 'Abriendo tu registro…'}</p>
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
  } else if (estado === 'preparada') {
    contenido = <PantallaPreparada suscripcion={suscripcion} onContacto={darContacto} />;
  } else if (decidiendo) {
    contenido = <PantallaDecision suscripcion={suscripcion} hoy={hoy} decision={decision} onDecidir={opcion => void decidir(opcion)} />;
  } else if (estado === 'vigilando') {
    contenido = <PantallaVigilando suscripcion={suscripcion} onDecidirAhora={() => setQuiereDecidir(true)} />;
  } else {
    contenido = (
      <div className="grid items-start gap-5 lg:grid-cols-[4fr_8fr] lg:gap-8">
        <div className="grid gap-2 lg:sticky lg:top-6">
          <TituloPantalla destacada="trabajando" bajada="Toma menos de un minuto.">Tu equipo está trabajando</TituloPantalla>
          {conexion === 'reconectando' && <p role="status" className="rl-aviso rl-aviso--turn justify-self-start">Reconectando…</p>}
        </div>
        <TableroSuscripcion eventos={eventos} runId={suscripcion.runId} />
      </div>
    );
  }

  return (
    <>
      <EncabezadoSuscripcion
        servicio={servicio}
        actual={error ? 1 : barra.actual}
        completo={!error && barra.completo}
        estado={estado}
        conError={error !== null}
        decidiendo={decidiendo}
      />
      <main className={PRINCIPAL}>{contenido}</main>
    </>
  );
}
