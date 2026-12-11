'use client';

import { useEffect, useState } from 'react';
import { ResumenCaso, ResumenSuscripcion, type CasoGuardado } from '@/contracts';
import { guardarCaso } from './casosGuardados';
import {
  enParalelo, filaDeResumenCaso, filaDeResumenSuscripcion, llaveCaso, urlResumen, type EstadoFila,
} from './estadoCaso';

export const LECTURAS_A_LA_VEZ = 10;

async function leerEstado(c: CasoGuardado, senal: AbortSignal): Promise<EstadoFila> {
  try {
    const r = await fetch(urlResumen(c), { cache: 'no-store', signal: senal });
    if (r.status === 404) return { tipo: 'vencido' };
    if (!r.ok) return { tipo: 'sin-datos' };
    const datos: unknown = await r.json();
    if (c.tipo === 'suscripcion') {
      const s = ResumenSuscripcion.safeParse(datos);
      return s.success ? filaDeResumenSuscripcion(s.data) : { tipo: 'sin-datos' };
    }
    const k = ResumenCaso.safeParse(datos);
    return k.success ? filaDeResumenCaso(k.data) : { tipo: 'sin-datos' };
  } catch {
    return { tipo: 'sin-datos' };
  }
}

/**
 * Pide el resumen público de cada caso al abrir «Mis casos», con 10 lecturas a la vez como máximo.
 * Si el resumen trae un título (tienda o servicio) más reciente, lo actualiza en la lista local.
 */
export function useEstadosCasos(casos: readonly CasoGuardado[] | null): ReadonlyMap<string, EstadoFila> {
  const [estados, setEstados] = useState<ReadonlyMap<string, EstadoFila>>(new Map());
  // Solo se vuelve a pedir si cambia el conjunto de casos, no su título.
  const llaves = casos?.map(llaveCaso).sort().join('|') ?? null;

  useEffect(() => {
    if (!casos || casos.length === 0) return;
    const control = new AbortController();
    const pendientes = casos.filter(c => !estados.has(llaveCaso(c)));
    if (pendientes.length === 0) return;
    void enParalelo(pendientes, LECTURAS_A_LA_VEZ, async (c) => {
      const e = await leerEstado(c, control.signal);
      if (control.signal.aborted) return;
      setEstados(previo => new Map(previo).set(llaveCaso(c), e));
      if (e.tipo === 'listo' && e.titulo && e.titulo !== c.titulo) {
        guardarCaso({ tipo: c.tipo, id: c.id, titulo: e.titulo, subtipo: c.subtipo });
      }
    });
    return () => control.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `llaves` resume `casos`; `estados` no debe relanzar
  }, [llaves]);

  return estados;
}
