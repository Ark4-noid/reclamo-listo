'use client';

import { useEffect, useRef } from 'react';
import { Camera, ChevronRight, CircleHelp, MapPin } from 'lucide-react';
import type { Clasificacion, Pais } from '@/contracts';

type PaisOrigen = Clasificacion['paisOrigen'];
import type { TipoElegible } from './motorEntrada';
import { NOMBRE_PAIS, PAIS_NO_HABILITADO, TIPOS } from './textosEntrada';

type Props =
  | { motivo: 'pregunta'; opciones: readonly TipoElegible[]; onElegir: (t: TipoElegible) => void; onNinguno: () => void; onSubirOtra: () => void }
  | { motivo: 'no_reconocido'; onSubirOtra: () => void }
  | { motivo: 'pais'; pais: Pais; origen?: PaisOrigen; onCompreEnMexico: () => void; onSubirOtra: () => void };

const OPCION =
  'grid min-h-16 w-full grid-cols-[44px_minmax(0,1fr)_20px] items-center gap-3 rounded-md border-[1.5px] border-control bg-surface px-3.5 py-3 text-left hover:bg-surface-2';

/**
 * «¿Qué es esta foto?» (boceto, pantalla 3) y sus dos salidas: documento no reconocido y
 * país no habilitado (R18). Solo ofrece caminos con su bandera encendida.
 */
export function PreguntaTipo(props: Props) {
  const titulo = useRef<HTMLHeadingElement>(null);

  // La pantalla cambia sin navegar: el foco va al título para que el lector de pantalla lo anuncie.
  useEffect(() => {
    titulo.current?.focus();
  }, [props.motivo]);

  const subirOtra = (
    <button type="button" className="rl-btn rl-btn--ghost justify-self-start" onClick={props.onSubirOtra}>
      <Camera aria-hidden />
      Subir otra foto
    </button>
  );

  if (props.motivo === 'no_reconocido') {
    return (
      <section className="mx-auto grid w-full max-w-[560px] gap-4" aria-labelledby="titulo-pregunta">
        <span aria-hidden className="grid size-14 place-items-center rounded-full bg-surface-2 text-muted">
          <CircleHelp className="size-7" />
        </span>
        <h1 id="titulo-pregunta" ref={titulo} tabIndex={-1} className="text-3xl font-bold text-balance outline-none lg:text-4xl">
          No reconocemos este documento
        </h1>
        <p className="text-lg text-muted">
          Con esta foto no podemos ayudarte todavía. Prueba con otra, con el documento completo, de frente y con luz.
        </p>
        {subirOtra}
      </section>
    );
  }

  if (props.motivo === 'pais') {
    return (
      <section className="mx-auto grid w-full max-w-[560px] gap-4" aria-labelledby="titulo-pregunta">
        <span aria-hidden className="grid size-14 place-items-center rounded-full bg-turn-bg text-turn-fg">
          <MapPin className="size-7" />
        </span>
        <h1 id="titulo-pregunta" ref={titulo} tabIndex={-1} className="text-3xl font-bold text-balance outline-none lg:text-4xl">
          {PAIS_NO_HABILITADO}
        </h1>
        <p className="text-lg text-muted">
          {props.origen === 'documento'
            ? `Tu foto parece de una compra en ${NOMBRE_PAIS[props.pais]}. Todavía no podemos hacer ese trámite. Si compraste en México, dínoslo y seguimos.`
            // El país salió de la zona horaria del navegador, no de la foto: no se le atribuye a la foto ni a una compra.
            : `Parece que estás en ${NOMBRE_PAIS[props.pais]}. ¿Dónde fue? Por ahora solo podemos ayudarte con lo que pasó en México.`}
        </p>
        <div className="grid gap-2 sm:flex sm:flex-wrap">
          <button type="button" className="rl-btn rl-btn--secondary" onClick={props.onCompreEnMexico}>
            Compré en México
          </button>
          {subirOtra}
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto grid w-full max-w-[560px] gap-4 lg:max-w-[720px]" aria-labelledby="titulo-pregunta">
      <h1 id="titulo-pregunta" ref={titulo} tabIndex={-1} className="text-3xl font-bold text-balance outline-none lg:text-4xl">
        ¿Qué es esta foto?
      </h1>
      <p className="text-lg text-muted">No pudimos reconocerla solos. Dinos qué es y seguimos.</p>
      <ul className="grid gap-2.5 lg:grid-cols-2">
        {props.opciones.map(t => {
          const { opcion, detalle, Icono } = TIPOS[t];
          return (
            <li key={t}>
              <button type="button" className={OPCION} onClick={() => props.onElegir(t)} data-tipo={t}>
                <span aria-hidden className="grid size-11 place-items-center rounded-full bg-primary-soft text-primary">
                  <Icono className="size-[22px]" />
                </span>
                <span>
                  <b className="block">{opcion}</b>
                  <span className="text-sm text-muted">{detalle}</span>
                </span>
                <ChevronRight aria-hidden className="size-5 text-muted" />
              </button>
            </li>
          );
        })}
        <li>
          <button type="button" className={OPCION} onClick={props.onNinguno}>
            <span aria-hidden className="grid size-11 place-items-center rounded-full bg-surface-2 text-muted">
              <CircleHelp className="size-[22px]" />
            </span>
            <span>
              <b className="block">Ninguna de estas</b>
              <span className="text-sm text-muted">Es otra cosa</span>
            </span>
            <ChevronRight aria-hidden className="size-5 text-muted" />
          </button>
        </li>
      </ul>
      {subirOtra}
    </section>
  );
}
