'use client';

import { useEffect, useState } from 'react';
import { Receipt, Undo2 } from 'lucide-react';
import type { Caso, Plazo, RespuestasDatos } from '@/contracts';
import { Boton } from '@/components/ui/Boton';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { hoyEn } from '@/lib/fechas';
import { FormularioAvisos } from './FormularioAvisos';
import { PanelPlazos } from './PanelPlazos';
import { ResumenCompra } from './ResumenCompra';
import { rotuloCartaArrepentimiento } from './textosPlazos';
import { completarDatosPlazos, leerPlazosGuardados, urlReclamoNuevo, type VistaPlazos } from './clientePlazos';

const PREGUNTA_ENTREGA = '¿Qué día lo recibiste?';

/** Acción que sigue disponible: un plazo confirmado y vencido es el único que la oculta (R10). */
function disponible(p: Plazo): boolean {
  return p.accionDisponible && (p.estado === 'vigente' || p.estado === 'por_vencer' || p.estado === 'pudo_terminar');
}

/** `/caso/:id` en `plazos_guardados`: los plazos del caso, con «Preparar mi carta de revocación» (o de retracto), «Hacer el reclamo» y avisos. */
export function VistaPlazosCaso({ caso }: { caso: Caso }) {
  const [vista, setVista] = useState<VistaPlazos | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const control = new AbortController();
    leerPlazosGuardados(caso.id, control.signal).then(setVista, () => undefined);
    return () => control.abort();
  }, [caso.id]);

  const pais = caso.pais ?? 'MX';
  const hoy = hoyEn(pais, new Date());
  const plazos = vista?.plazos ?? caso.plazos;
  const boleta = caso.boleta;
  const tienda = vista?.tienda ?? boleta?.tienda ?? null;
  const producto = vista?.producto ?? boleta?.items[0]?.descripcion ?? null;
  const fechaCompra = vista?.fechaCompra ?? boleta?.fechaCompra ?? null;
  const fechaEntrega = vista?.fechaEntrega ?? caso.respuestas.fechaEntrega ?? boleta?.fechaEntrega ?? null;

  async function completar(respuestas: RespuestasDatos) {
    setOcupado(true);
    setError(null);
    try {
      await completarDatosPlazos(caso.id, respuestas, caso.versionDatos);
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos continuar. Inténtalo de nuevo.');
      setOcupado(false);
      throw e;
    }
  }

  const pideEntrega = plazos.some(p => p.pregunta === PREGUNTA_ENTREGA && p.estado !== 'vencido');
  const pideCanal = plazos.some(p => p.id === 'retracto' && p.estado === 'falta_dato');

  const accionDe = (p: Plazo) => {
    if (!disponible(p)) return null;
    if (p.id === 'retracto') {
      return (
        <div className="flex flex-col gap-2">
          <Boton onClick={() => { void completar({ intencion: 'arrepentirse' }).catch(() => undefined); }} disabled={ocupado}>
            <Undo2 aria-hidden className="size-5" />
            {/* Segundo paso tras «Arrepentirme» del aviso: otro rótulo, que dice qué pasa al tocarlo. */}
            {ocupado ? 'Preparando tu carta…' : rotuloCartaArrepentimiento(pais)}
          </Boton>
          {error && <p role="alert" className="font-bold text-error-fg">{error}</p>}
        </div>
      );
    }
    return (
      <EnlaceBoton variante="secundario" href={urlReclamoNuevo(tienda, producto)}>
        <Receipt aria-hidden className="size-5" />
        Hacer el reclamo
      </EnlaceBoton>
    );
  };

  return (
    <PanelPlazos
      producto={producto}
      plazos={plazos}
      accionDe={accionDe}
      sinFechas={<p className="rl-card p-4">No pudimos leer la fecha de compra de tu ticket. Sube otra foto donde se vea la fecha.</p>}
      lateral={(
        <>
          {fechaCompra && (
            <ResumenCompra
              tienda={tienda}
              producto={producto}
              monto={vista?.monto ?? boleta?.total ?? null}
              moneda={vista?.moneda ?? boleta?.moneda ?? null}
              fechaCompra={fechaCompra}
              fechaEntrega={fechaEntrega}
              hoy={hoy}
              onConfirmarEntrega={pideEntrega ? f => completar({ fechaEntrega: f }) : undefined}
              onCanalCompra={pideCanal ? aDistancia => completar({ canalCompra: aDistancia ? 'a_distancia' : 'tienda' }) : undefined}
            />
          )}
          {plazos.some(p => p.vence !== null) && (
            <FormularioAvisos
              casoId={caso.id}
              pais={pais}
              conCorreo={vista?.conCorreo ?? false}
              avisosActivos={vista?.avisosActivos ?? true}
              onGuardado={setVista}
            />
          )}
        </>
      )}
    />
  );
}
