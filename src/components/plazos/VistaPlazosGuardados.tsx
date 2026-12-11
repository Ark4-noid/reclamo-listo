'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Receipt } from 'lucide-react';
import type { Plazo } from '@/contracts';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { hoyEn } from '@/lib/fechas';
import { ErrorApi } from '../clienteApi';
import { FormularioAvisos } from './FormularioAvisos';
import { PanelPlazos } from './PanelPlazos';
import { ResumenCompra } from './ResumenCompra';
import { leerPlazosGuardados, urlReclamoNuevo, type VistaPlazos } from './clientePlazos';
import { TEXTO_FOTO_NUEVA } from './textosPlazos';

type Estado = { tipo: 'cargando' } | { tipo: 'listo'; vista: VistaPlazos } | { tipo: 'no_existe' } | { tipo: 'error' };

function disponible(p: Plazo): boolean {
  return p.accionDisponible && (p.estado === 'vigente' || p.estado === 'por_vencer' || p.estado === 'pudo_terminar');
}

/** `/plazos/:id`: los plazos desde el agregado durable (R8), también cuando el caso ya venció (EV-118). */
export function VistaPlazosGuardados({ id }: { id: string }) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });

  useEffect(() => {
    const control = new AbortController();
    leerPlazosGuardados(id, control.signal).then(
      vista => setEstado({ tipo: 'listo', vista }),
      e => {
        if (control.signal.aborted) return;
        setEstado(e instanceof ErrorApi && e.http === 404 ? { tipo: 'no_existe' } : { tipo: 'error' });
      },
    );
    return () => control.abort();
  }, [id]);

  if (estado.tipo === 'cargando') {
    return <p role="status" className="py-10 text-center text-muted">Abriendo tus plazos…</p>;
  }
  if (estado.tipo !== 'listo') {
    return (
      <Tarjeta className="flex flex-col gap-3">
        <h1 className="font-display text-2xl font-bold">
          {estado.tipo === 'no_existe' ? 'Estos plazos ya vencieron' : 'No pudimos abrir tus plazos'}
        </h1>
        <p>{estado.tipo === 'no_existe'
          ? 'Ya no guardamos estos plazos. Si quieres, empieza uno nuevo con la foto de tu ticket.'
          : 'Revisa tu conexión e inténtalo de nuevo.'}</p>
        <EnlaceBoton href="/">Empezar uno nuevo</EnlaceBoton>
      </Tarjeta>
    );
  }

  const v = estado.vista;
  const hoy = hoyEn(v.pais, new Date());
  const accionDe = (p: Plazo) => {
    if (!disponible(p)) return null;
    if (v.casoVigente) {
      return (
        <EnlaceBoton variante={p.id === 'retracto' ? 'primario' : 'secundario'} href={`/caso/${v.id}`}>
          {p.id === 'retracto' ? 'Arrepentirme' : 'Abrir mi caso'}
          <ArrowRight aria-hidden className="size-5" />
        </EnlaceBoton>
      );
    }
    // R8 / EV-119: lo borrado no se resucita. Reclamar pide otra foto, con tienda y producto escritos.
    return (
      <div className="flex flex-col gap-2">
        <p className="rl-help">{TEXTO_FOTO_NUEVA}</p>
        <EnlaceBoton variante={p.id === 'retracto' ? 'primario' : 'secundario'} href={urlReclamoNuevo(v.tienda, v.producto)}>
          <Receipt aria-hidden className="size-5" />
          {p.id === 'retracto' ? 'Arrepentirme con una foto nueva' : 'Hacer el reclamo'}
        </EnlaceBoton>
      </div>
    );
  };

  return (
    <PanelPlazos
      producto={v.producto}
      plazos={v.plazos}
      soloPlazos={!v.casoVigente}
      accionDe={accionDe}
      lateral={(
        <>
          <ResumenCompra
            tienda={v.tienda} producto={v.producto} monto={v.monto} moneda={v.moneda}
            fechaCompra={v.fechaCompra} fechaEntrega={v.fechaEntrega} hoy={hoy}
          />
          <FormularioAvisos
            casoId={v.id}
            pais={v.pais}
            conCorreo={v.conCorreo}
            avisosActivos={v.avisosActivos}
            onGuardado={vista => setEstado({ tipo: 'listo', vista })}
          />
        </>
      )}
    />
  );
}
