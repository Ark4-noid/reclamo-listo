'use client';

import { useEffect } from 'react';
import { TipoCaso, type CasoGuardado } from '@/contracts';
import { guardarCaso } from './casosGuardados';

type Props = { tipo: CasoGuardado['tipo']; id: string };

/** Lo mínimo para el título y el ícono, leído de la API del propio caso. Nunca se guarda nada más. */
type Visibles = Pick<CasoGuardado, 'titulo' | 'subtipo'>;
const SIN_DATOS: Visibles = { titulo: '', subtipo: null };

/** `null`: el caso no existe (enlace mal copiado o vencido) y no se guarda. Ante cualquier otra falla se guarda igual. */
async function datosVisibles(tipo: CasoGuardado['tipo'], id: string): Promise<Visibles | null> {
  try {
    const url = tipo === 'suscripcion' ? `/api/publico/suscripciones/${encodeURIComponent(id)}` : `/api/casos/${encodeURIComponent(id)}`;
    const r = await fetch(url, { cache: 'no-store' });
    if (r.status === 404) return null;
    if (!r.ok) return SIN_DATOS;
    const datos = await r.json() as { servicio?: unknown; caso?: { tipo?: unknown; hechos?: { tienda?: unknown } | null } };
    if (tipo === 'suscripcion') return { titulo: typeof datos.servicio === 'string' ? datos.servicio : '', subtipo: null };
    const subtipo = TipoCaso.safeParse(datos.caso?.tipo);
    const tienda = datos.caso?.hechos?.tienda;
    return { titulo: typeof tienda === 'string' ? tienda : '', subtipo: subtipo.success ? subtipo.data : null };
  } catch {
    return SIN_DATOS;
  }
}

/**
 * Guarda el caso en «Mis casos» al abrir su página (04 §1): así el enlace que llega por correo queda en la
 * lista de este navegador. No dibuja nada.
 */
export function RegistrarCaso({ tipo, id }: Props) {
  useEffect(() => {
    let vigente = true;
    void datosVisibles(tipo, id).then(d => {
      if (vigente && d) guardarCaso({ tipo, id, ...d });
    });
    return () => { vigente = false; };
  }, [tipo, id]);
  return null;
}
