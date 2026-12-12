'use client';

import { useState } from 'react';
import { BurbujaAgente } from './marca/BurbujaAgente';
import type { Traspaso } from './reductorEventos';
import { AGENTES } from './textos';

type Props = {
  traspasos: readonly Traspaso[];
  /** Nivel del título: hermano de las etapas (h2), o dentro de «Lo que alcanzamos a hacer» (h3). */
  titulo?: 'h2' | 'h3';
};

/** Cuántos mensajes se ven sin pedir más: con siete agentes el hilo se alarga. */
const VISIBLES = 4;

/**
 * «Lo que hizo tu equipo»: el hilo de lo que se pasan entre ellos, cada mensaje con el personaje de quien lo dice.
 * Muestra los últimos cuatro; «Ver todo» abre el resto. Es un registro: no lleva nada que parezca caja de respuesta.
 */
export function HistorialTraspasos({ traspasos, titulo: Titulo = 'h2' }: Props) {
  const [todo, setTodo] = useState(false);
  if (traspasos.length === 0) return null;

  const ocultos = todo ? 0 : Math.max(0, traspasos.length - VISIBLES);
  const visibles = traspasos.slice(ocultos);

  return (
    <section aria-labelledby="titulo-traspasos" className="rl-card flex flex-col gap-3 p-4 lg:p-5">
      <Titulo id="titulo-traspasos" className="text-[22px] leading-tight">Lo que hizo tu equipo</Titulo>
      {ocultos > 0 && (
        <button type="button" className="rl-btn rl-btn--ghost self-start" onClick={() => setTodo(true)}>
          Ver todo ({traspasos.length})
        </button>
      )}
      <ol className="flex flex-col gap-3">
        {visibles.map(t => (
          <li key={t.seq} className="animate-aparecer">
            <BurbujaAgente agente={t.de} variante="hilo" detalle={`para ${AGENTES[t.para].nombre}`}>
              {t.devuelta && <span className="mr-1.5 inline-block rounded-xs bg-turn-bg px-1.5 text-[14px] font-bold text-turn-fg">Devuelta para corregir</span>}
              {t.texto}
            </BurbujaAgente>
          </li>
        ))}
      </ol>
    </section>
  );
}
