'use client';

import { useState } from 'react';
import type { Caso, RespuestasDatos } from '@/contracts';
import { datosFaltantesCobro } from '@/services/tipos/cobro';
import { comercioPrincipal } from '@/services/tipos/cobro/borde';
import { ErrorApi } from '@/components/clienteApi';
import { Boton } from '@/components/ui/Boton';
import { completarDatosCobro } from './clienteCobro';
import { PreguntaReconoce } from './PreguntaReconoce';
import { SeleccionCobros } from './SeleccionCobros';

type Props = { caso: Caso; alEnviar: () => void };

/** R17: una pregunta por pantalla; las respuestas salen juntas en un solo envío de datos. */
export function PreguntasCobro({ caso, alEnviar }: Props) {
  const faltan = datosFaltantesCobro(caso).map(d => d.campo);
  const [respuestas, setRespuestas] = useState<RespuestasDatos>({});
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [desactualizado, setDesactualizado] = useState(false);
  const cobro = caso.cobro;
  if (!cobro) return null;

  const pendiente = faltan.find(c => respuestas[c] === undefined);
  async function enviar(todas: RespuestasDatos) {
    setOcupado(true);
    setError(null);
    try {
      await completarDatosCobro(caso.id, todas, caso.versionDatos);
      alEnviar();
    } catch (e) {
      // Las respuestas se conservan: se puede reintentar el envío o cambiarlas (revisión #80, hallazgo 4).
      const version = e instanceof ErrorApi && e.codigo === 'VERSION_DESACTUALIZADA';
      setDesactualizado(version);
      setError(version ? 'Tu reclamo cambió en otra pestaña. Carga la versión actual y vuelve a responder.'
        : e instanceof ErrorApi ? e.message : 'No pudimos guardar tu respuesta. Inténtalo de nuevo.');
      setOcupado(false);
    }
  }
  function responder(parte: RespuestasDatos) {
    const todas = { ...respuestas, ...parte };
    setRespuestas(todas);
    if (!faltan.some(c => todas[c] === undefined)) void enviar(todas);
  }

  const seleccionados = respuestas.senalados ?? (caso.respuestas.senalados ?? cobro.senalados);
  const comercio = respuestas.senalados
    ? cobro.movimientos.find(m => seleccionados.includes(m.n))?.comercio ?? comercioPrincipal(cobro)
    : comercioPrincipal(cobro);
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
      {pendiente === 'senalados' && <SeleccionCobros cobro={cobro} ocupado={ocupado} alConfirmar={senalados => responder({ senalados })} />}
      {pendiente === 'reconoceComercio' && <PreguntaReconoce comercio={comercio} ocupado={ocupado} alElegir={v => responder({ reconoceComercio: v })} />}
      {!pendiente && ocupado && <p role="status">Guardando tu respuesta…</p>}
      {error && <p role="alert" className="rl-aviso rl-aviso--error">{error}</p>}
      {!pendiente && !ocupado && error && (
        <div className="flex flex-col gap-3">
          {desactualizado
            ? <Boton bloque onClick={alEnviar}>Cargar la versión actual</Boton>
            : <Boton bloque onClick={() => void enviar(respuestas)}>Enviar mis respuestas de nuevo</Boton>}
          <Boton bloque variante="secundario" onClick={() => { setError(null); setRespuestas({}); }}>Cambiar mis respuestas</Boton>
        </div>
      )}
    </div>
  );
}
