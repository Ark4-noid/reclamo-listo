'use client';

import { useState } from 'react';
import { ArrowRight, Receipt } from 'lucide-react';
import type { Plazo } from '@/contracts';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { hoyEn } from '@/lib/fechas';
import { FormularioAvisos } from './FormularioAvisos';
import { PanelPlazos } from './PanelPlazos';
import { ResumenCompra } from './ResumenCompra';
import { urlReclamoNuevo, type VistaPlazos } from './clientePlazos';
import { TEXTO_FOTO_NUEVA } from './textosPlazos';

function disponible(p: Plazo): boolean {
  return p.accionDisponible && (p.estado === 'vigente' || p.estado === 'por_vencer' || p.estado === 'pudo_terminar');
}

/** `/plazos/:id`: los plazos desde el agregado durable (R8), también cuando el caso ya venció (EV-118). */
export function VistaPlazosGuardados({ inicial }: { inicial: VistaPlazos }) {
  const [v, setVista] = useState<VistaPlazos>(inicial);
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
            onGuardado={setVista}
          />
        </>
      )}
    />
  );
}
