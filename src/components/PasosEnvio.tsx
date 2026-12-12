'use client';

import { useEffect, useState } from 'react';
import { Check, LoaderCircle, TriangleAlert } from 'lucide-react';
import type { PasoEnvio } from '@/contracts';
import mov from './caso/movimiento.module.css';

const PASOS: readonly { paso: PasoEnvio['paso']; texto: string }[] = [
  { paso: 'pdf', texto: 'Generando el PDF' },
  { paso: 'correo', texto: 'Enviando el correo' },
  { paso: 'seguimiento', texto: 'Programando el recordatorio' },
];

const ENTRE_MARCAS_MS = 350;

type Props = {
  /** null mientras no llega la respuesta. */
  resultado: readonly PasoEnvio[] | null;
};

/** La lista que aparece al aprobar y se marca con la respuesta. */
export function PasosEnvio({ resultado }: Props) {
  const [marcados, setMarcados] = useState(0);

  useEffect(() => {
    if (!resultado || marcados >= PASOS.length) return;
    const t = setTimeout(() => setMarcados(m => m + 1), marcados === 0 ? 0 : ENTRE_MARCAS_MS);
    return () => clearTimeout(t);
  }, [resultado, marcados]);

  return (
    <ol className="flex flex-col gap-2.5 rounded-2xl border border-line bg-surface p-4" aria-live="polite">
      {PASOS.map(({ paso, texto }, i) => {
        const hecho = resultado !== null && i < marcados;
        const fallo = hecho && resultado.find(r => r.paso === paso)?.ok === false;
        const enCurso = !hecho && i === marcados;
        return (
          <li key={paso} className={`flex items-center gap-3 ${hecho || enCurso ? '' : 'text-muted'}`}>
            <span className={`grid size-7 shrink-0 place-items-center rounded-full ${hecho ? mov.marca : ''} ${fallo ? 'bg-turn-bg text-turn-fg' : hecho ? 'bg-primary text-on-primary' : 'bg-bg text-primary'}`}>
              {fallo && <TriangleAlert aria-hidden className="size-4" />}
              {hecho && !fallo && <Check aria-hidden className="size-4" strokeWidth={3} />}
              {enCurso && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
            </span>
            <span className="font-semibold">
              {i + 1}. {texto}
              {hecho && <span className="sr-only">{fallo ? ' (no se pudo)' : ' (hecho)'}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
