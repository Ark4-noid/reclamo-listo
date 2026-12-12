'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Send } from 'lucide-react';
import type { AgenteId } from '@/contracts';
import { IconoAgente } from '../caso/IconoAgente';
import { AGENTES, ETAPA_NOMBRE } from '../textos';
import { MENSAJERO } from './textosLanding';
import css from './landing.module.css';

type Estado = 'espera' | 'trabajando' | 'listo';
type Tarjeta = { agente: AgenteId; herramienta: string; resultado: string; ahora: string };

// Caso de demostración de Mariana (src/fakes/casoEjemplo.ts): una pantalla de Coppel.
const ETAPAS: readonly { id: 'entender' | 'investigar' | 'escribir'; tarjetas: readonly [Tarjeta, Tarjeta] }[] = [
  {
    id: 'entender',
    tarjetas: [
      { agente: 'lector', herramienta: 'ver_imagen · ticket', resultado: 'Coppel · $8,999.00 · 21 nov', ahora: 'Lector está leyendo el ticket de Mariana' },
      { agente: 'escucha', herramienta: 'transcribir · nota de voz', resultado: 'La pantalla dejó de encender', ahora: 'Escucha está entendiendo lo que contó' },
    ],
  },
  {
    id: 'investigar',
    tarjetas: [
      { agente: 'derechos', herramienta: 'calcular_plazo · LFPC art. 93', resultado: 'Puede reclamar hasta el 23 ene', ahora: 'Derechos está calculando sus plazos con la ley' },
      { agente: 'detective', herramienta: 'directorio · atención a clientes', resultado: 'Atención a clientes Coppel', ahora: 'Detective está buscando dónde reclamar' },
    ],
  },
  {
    id: 'escribir',
    tarjetas: [
      { agente: 'redactor', herramienta: 'escribir · carta', resultado: 'Carta con los artículos 92 y 93', ahora: 'Redactor está escribiendo la carta' },
      { agente: 'revisor', herramienta: 'validar · montos y fechas', resultado: 'Revisada dato por dato', ahora: 'Revisor está comparando cada cifra' },
    ],
  },
];

// 8 pasos de 1,5 s = 12 s por vuelta. Paso 0: reparte el Coordinador; 1-2, 3-4 y 5-6: cada etapa; 7: te toca a ti.
const PASOS = 8;
const PASO_MS = 1500;
/** Con movimiento reducido, el tablero queda quieto en este paso (Derechos trabajando). */
const PASO_QUIETO = 3;

function estadoEtapa(etapa: number, paso: number): Estado {
  const inicio = 1 + etapa * 2;
  if (paso < inicio) return 'espera';
  return paso === inicio ? 'trabajando' : 'listo';
}

/** S3 · Repetición del tablero de agentes (§4.4). Decorativa: la versión accesible es la lista de la sección. */
export function TableroDemo() {
  const raiz = useRef<HTMLDivElement>(null);
  const [paso, setPaso] = useState(PASO_QUIETO);

  useEffect(() => {
    const el = raiz.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let reloj: ReturnType<typeof setInterval> | undefined;
    const io = new IntersectionObserver(([e]) => {
      clearInterval(reloj);
      reloj = undefined;
      if (e?.isIntersecting) reloj = setInterval(() => setPaso(p => (p + 1) % PASOS), PASO_MS);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      clearInterval(reloj);
    };
  }, []);

  const coordinador: Estado = paso === 0 ? 'trabajando' : 'listo';
  const listos = (coordinador === 'listo' ? 1 : 0) + ETAPAS.reduce((n, _, i) => n + (estadoEtapa(i, paso) === 'listo' ? 2 : 0), 0);
  const activa = ETAPAS.findIndex((_, i) => estadoEtapa(i, paso) === 'trabajando');
  const ahora = paso === 0
    ? 'Coordinador está repartiendo el trabajo'
    : activa >= 0
      ? ETAPAS[activa]!.tarjetas[0].ahora
      : 'Mensajero espera tu aprobación para enviar';

  return (
    <div ref={raiz} aria-hidden className={`rl-glass ${css.tablero}`}>
      <p className={css.demo}>Demostración · datos ficticios</p>
      <div className={css.marcador}>
        <p className={css.cuenta}>
          <b>{listos} de 8</b> listos
        </p>
        <span className={css.segmentos}>
          {Array.from({ length: 8 }, (_, i) => (
            <i key={i} data-estado={i < listos ? 'listo' : i === listos && paso < PASOS - 1 ? 'activo' : 'espera'} />
          ))}
        </span>
        <p className={css.ahora}>{ahora}</p>
      </div>

      <div className={css.riel}>
        {ETAPAS.map(({ id, tarjetas }, i) => {
          const estado = estadoEtapa(i, paso);
          return (
            <div key={id} className={css.etapa} data-estado={estado}>
              <p className={css.etapaNombre}>
                {ETAPA_NOMBRE[id]}
                <span> · los dos a la vez</span>
              </p>
              <div className={css.pareja}>
                {tarjetas.map(t => (
                  <TarjetaDemo key={t.agente} tarjeta={t} estado={estado} />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <p className={css.mensajero} data-estado={paso === PASOS - 1 ? 'turno' : 'espera'}>
        <Send />
        <span>
          <b>{MENSAJERO.nombre}</b> · {paso === PASOS - 1 ? 'Esperando tu aprobación' : 'En espera'}
        </span>
      </p>
    </div>
  );
}

function TarjetaDemo({ tarjeta, estado }: { tarjeta: Tarjeta; estado: Estado }) {
  const { nombre, oficio } = AGENTES[tarjeta.agente];
  return (
    <div className={css.agente} data-estado={estado}>
      <span className={css.avatar}>
        {estado === 'listo' ? <Check strokeWidth={3} /> : <IconoAgente agente={tarjeta.agente} className="size-5" />}
      </span>
      <span className={css.agenteTexto}>
        <b>{nombre}</b>
        <span>{estado === 'listo' ? tarjeta.resultado : oficio}</span>
        {estado === 'trabajando' && <code>▸ {tarjeta.herramienta}</code>}
      </span>
      <span className={`rl-chip ${estado === 'listo' ? 'rl-chip--done' : estado === 'trabajando' ? 'rl-chip--prep' : 'rl-chip--idle'}`}>
        {estado === 'listo' ? 'Listo' : estado === 'trabajando' ? 'Trabajando…' : 'En espera'}
      </span>
    </div>
  );
}
