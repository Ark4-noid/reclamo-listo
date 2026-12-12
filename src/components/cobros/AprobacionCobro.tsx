'use client';

import { Lock, Send } from 'lucide-react';
import { useState } from 'react';
import { Persona, type Caso, type Fecha, type PasoEnvio } from '@/contracts';
import { ErrorApi } from '@/components/clienteApi';
import { Kicker } from '@/components/caso/Kicker';
import { TituloPantalla } from '@/components/caso/TituloPantalla';
import { camposPersona } from '@/components/aprobacion/camposPersona';
import { PasosEnvio } from '@/components/PasosEnvio';
import { Boton } from '@/components/ui/Boton';
import { Campo } from '@/components/ui/Campo';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { aprobarCobro, completarDatosCobro } from './clienteCobro';
import { CartaCobro } from './CartaCobro';
import { ListaMovimientos } from './ListaMovimientos';
import { PasosBanco } from './PasosBanco';
import { PlazoBanco } from './PlazoBanco';
import { TarjetaVia } from './TarjetaVia';
import { AVISO_DEMO, AVISO_PRIVACIDAD, avisoBuzon, loQueVimos, tituloCobro } from './textosCobro';

type Props = { caso: Caso; hoy: Fecha; alCambiar: () => void };

/** «Cobro: aprobación» del boceto: filas, lo que vimos, vía, plazo, carta y un solo botón primario. */
export function AprobacionCobro({ caso, hoy, alCambiar }: Props) {
  const { cobro, carta, escalamiento } = caso;
  const [nombre, setNombre] = useState(caso.persona?.nombre ?? '');
  const [correo, setCorreo] = useState(caso.persona?.correo ?? '');
  const [ocupado, setOcupado] = useState(false);
  const [pasos, setPasos] = useState<PasoEnvio[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!cobro || !carta) return null;
  const banco = cobro.via === 'banco';
  const titulo = tituloCobro(cobro);
  // E.7: la palabra que lleva el resultado («lista», «repetido», «listo»).
  const destacada = ['repetido', 'lista', 'listo'].find(palabra => titulo.includes(palabra));
  const fuera = (caso.respuestas.senalados ?? []).filter(n => !cobro.senalados.includes(n)).length;

  async function cambiarVia(reconoceComercio: 'si' | 'no') {
    setOcupado(true);
    setError(null);
    try {
      await completarDatosCobro(caso.id, { reconoceComercio }, caso.versionDatos);
      alCambiar();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cambiar la vía. Inténtalo de nuevo.');
      setOcupado(false);
    }
  }
  async function aprobar() {
    if (ocupado) return;
    const persona = caso.persona ?? Persona.safeParse({ nombre: nombre.trim(), correo: correo.trim() }).data ?? null;
    if (!persona) { setError('Escribe tu nombre y un correo válido para firmar la carta.'); return; }
    setOcupado(true);
    setError(null);
    try {
      const r = await aprobarCobro(caso.id, carta!.version, caso.persona ? null : persona);
      setPasos(r.pasos);
      alCambiar();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos enviar. Tu carta está guardada; inténtalo de nuevo.');
      setOcupado(false);
    }
  }
  // B1: el mismo teclado que la aprobación de ticket y vuelo. Enter en el nombre pasa al correo; en el correo, aprueba.
  const campos = camposPersona(() => void aprobar());

  return (
    <div className="flex flex-col gap-5 lg:gap-8">
      <div className="flex flex-col gap-2.5">
        <TituloPantalla destacada={destacada} bajada={loQueVimos(cobro)}>{titulo}</TituloPantalla>
        {fuera > 0 && (
          <p role="note" className="text-[15px]">
            Dejamos fuera {fuera === 1 ? 'un cargo' : `${fuera} cargos`} de otro comercio: cada carta va a un solo comercio. Para reclamarlos, haz otro reclamo.
          </p>
        )}
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-5">
          <Tarjeta relleno={false} className="overflow-hidden" como="section" aria-labelledby="titulo-movimientos">
            <Kicker id="titulo-movimientos" className="px-4 pt-4 pb-2">
              Tu estado de cuenta · comparamos {cobro.movimientos.length} cobros
            </Kicker>
            <ListaMovimientos cobro={cobro} />
          </Tarjeta>
          <CartaCobro carta={carta} nombre={caso.persona?.nombre ?? (nombre.trim() || '[Tu nombre]')} normas={caso.normas} />
        </div>
        <div className="flex flex-col gap-4">
          <TarjetaVia cobro={cobro} ocupado={ocupado} alCambiar={v => void cambiarVia(v)} />
          <PlazoBanco cobro={cobro} hoy={hoy} />
          {banco && escalamiento && <PasosBanco carta={carta} pasos={escalamiento.pasos.slice(0, 1).concat('Si no responde, te dejamos el texto para tu queja ante la Condusef; la presentas tú.')} />}
          <p className="flex items-start gap-2 text-[15px] text-muted"><Lock aria-hidden className="mt-0.5 size-4 shrink-0" />{AVISO_PRIVACIDAD}</p>
          {!caso.persona && (
            <div className="flex flex-col gap-3">
              <Campo {...campos.nombre} etiqueta="Tu nombre" value={nombre} onChange={e => setNombre(e.target.value)} />
              <Campo {...campos.correo} etiqueta="Tu correo" value={correo} onChange={e => setCorreo(e.target.value)}
                ayuda="Te mandamos una copia y el recordatorio." />
            </div>
          )}
          {pasos && <PasosEnvio resultado={pasos} />}
          {error && <p role="alert" className="rl-aviso rl-aviso--error">{error}</p>}
          <Boton bloque disabled={ocupado} onClick={() => void aprobar()}>
            <Send aria-hidden className="size-5" />{banco ? 'Aprobar y guardar mi solicitud' : 'Aprobar y enviar'}
          </Boton>
          <p className="text-center text-[15px] text-muted">{avisoBuzon(banco)} No adjuntamos tu captura.</p>
          <p className="text-[15px] text-muted">{AVISO_DEMO}</p>
        </div>
      </div>
    </div>
  );
}
