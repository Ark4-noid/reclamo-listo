'use client';

import { useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { Check, LoaderCircle } from 'lucide-react';
import type { OpcionAccion } from '@/contracts';
import { Boton } from '@/components/ui/Boton';
import { OpcionConfirmar } from './OpcionConfirmar';

export type OpcionFormulario = { opcion: OpcionAccion; etiqueta: string; detalle: string };

type Props = {
  token: string;
  opciones: [OpcionFormulario, OpcionFormulario];
  marcada: OpcionAccion;
  /** La decisión quedó a medias: solo «Terminar» con la misma opción. */
  fija: boolean;
  leyenda: string;
  textos: { enCurso: string; noPudimos: string; sinJavaScript: string };
  /** La confirmación anterior falló (vuelta del formulario sin JavaScript). */
  errorInicial: boolean;
};

/** 10 R1: el cliente reintenta un 202 cada 2 s, hasta 5 veces. */
const REINTENTOS = 5;
const PAUSA_MS = 2_000;
const esperar = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** true en el navegador ya hidratado; false en el servidor y sin JavaScript. */
const sinSuscripcion = () => () => undefined;
const useHidratado = () => useSyncExternalStore(sinSuscripcion, () => true, () => false);

/**
 * La confirmación. Se envía solo como JSON desde esta página (la ruta rechaza formularios y otros orígenes:
 * nadie puede confirmar por la persona desde otro sitio). Sin JavaScript, «Confirmar» queda deshabilitado y la
 * página ofrece abrir el caso; abrir el enlace nunca cambia nada.
 */
export function FormularioConfirmar({ token, opciones, marcada, fija, leyenda, textos, errorInicial }: Props) {
  const [estado, setEstado] = useState<'listo' | 'enviando' | 'en_curso' | 'error'>(errorInicial ? 'error' : 'listo');
  const enviando = useRef(false);
  const hidratado = useHidratado();

  async function confirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando.current) return; // doble toque: una sola petición
    enviando.current = true;
    setEstado('enviando');
    const opcion = new FormData(evento.currentTarget).get('opcion');
    try {
      for (let intento = 0; intento <= REINTENTOS; intento += 1) {
        const r = await fetch('/api/acciones', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ token, ...(typeof opcion === 'string' ? { opcion } : {}) }),
          credentials: 'same-origin',
          referrerPolicy: 'no-referrer',
        });
        if (r.status === 200) {
          const { destino } = (await r.json()) as { destino: string };
          window.location.assign(destino);
          return;
        }
        if (r.status === 202) {
          setEstado('en_curso');
          await esperar(PAUSA_MS);
          continue;
        }
        // Ya decidido, vencido, inválido o inexistente: la página lo explica al recargar (sin efectos).
        if ([400, 404, 409, 410].includes(r.status)) {
          window.location.reload();
          return;
        }
        break;
      }
      setEstado('error');
    } catch {
      setEstado('error');
    } finally {
      enviando.current = false;
    }
  }

  const ocupado = estado === 'enviando' || estado === 'en_curso';
  return (
    <form onSubmit={confirmar} className="grid gap-4" aria-busy={ocupado}>
      {fija && <input type="hidden" name="opcion" value={marcada} />}
      <fieldset className="grid gap-3">
        <legend className="sr-only">{leyenda}</legend>
        {opciones.map(o => (
          <OpcionConfirmar
            key={o.opcion}
            opcion={o.opcion}
            etiqueta={o.etiqueta}
            detalle={o.detalle}
            marcada={o.opcion === marcada}
            deshabilitada={fija}
          />
        ))}
      </fieldset>
      {estado === 'error' && (
        <p role="alert" className="rounded-[10px] bg-error-bg px-4 py-3 text-[15px] font-bold text-error-fg">
          {textos.noPudimos}
        </p>
      )}
      <p role="status" aria-live="polite" className={estado === 'en_curso' ? 'text-[15px] text-muted' : 'sr-only'}>
        {estado === 'en_curso' ? textos.enCurso : ''}
      </p>
      {!hidratado && (
        // Solo sin JavaScript (o antes de hidratar): «Confirmar» está deshabilitado y la salida es el caso.
        <p className="rounded-[10px] bg-surface-2 px-4 py-3 text-[15px] text-muted">{textos.sinJavaScript}</p>
      )}
      <Boton type="submit" variante="primario" bloque disabled={ocupado || !hidratado}>
        {ocupado ? <LoaderCircle aria-hidden className="animate-spin" /> : <Check aria-hidden />}
        {fija ? 'Terminar' : 'Confirmar'}
      </Boton>
    </form>
  );
}
