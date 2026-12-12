'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { EventoCaso } from '@/contracts';
import { momentosNuevos, notarGesto, sonidos, suscribirSonido, type Observacion } from './sonidos';

type Entrada = {
  vista: string;
  eventos: readonly EventoCaso[];
  runId: string | null;
  enviado: boolean;
};

/** Agentes que entregaron su resultado en la corrida actual. */
export function resultadosDe(eventos: readonly EventoCaso[], runId: string | null): number {
  return eventos.filter(e => e.tipo === 'agente.resultado' && (runId === null || e.runId === runId)).length;
}

/** Hace sonar los tres momentos del caso cuando cambian, nunca al abrir la página. */
export function useSonidosCaso({ vista, eventos, runId, enviado }: Entrada): void {
  const anterior = useRef<Observacion | null>(null);
  const resultados = resultadosDe(eventos, runId);

  useEffect(() => {
    const ahora: Observacion = { vista, resultados, enviado };
    for (const m of momentosNuevos(anterior.current, ahora)) sonidos.tocar(m);
    anterior.current = ahora;
  }, [vista, resultados, enviado]);

  // El primer gesto deja el audio listo, para que el primer sonido no llegue tarde.
  useEffect(() => {
    const alGesto = () => {
      notarGesto();
      sonidos.preparar();
    };
    window.addEventListener('pointerdown', alGesto, { once: true, passive: true });
    window.addEventListener('keydown', alGesto, { once: true });
    return () => {
      window.removeEventListener('pointerdown', alGesto);
      window.removeEventListener('keydown', alGesto);
    };
  }, []);
}

const enServidor = () => false;

/** ¿La persona silenció los sonidos? `false` en el servidor. */
export function useSilenciado(): boolean {
  return useSyncExternalStore(suscribirSonido, sonidos.silenciado, enServidor);
}
