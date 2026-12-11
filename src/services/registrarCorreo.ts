import type { Caso, Servicios, ServiciosSuscripcion, Suscripcion } from '@/contracts';
import { VENCE_CASO_S } from './repositorioRedis';

/** Índice auxiliar: su caída nunca revierte un contacto o un envío ya durable. */
export async function registrarCorreoCaso(caso: Caso, deps: Pick<Servicios, 'indiceCorreo'>): Promise<void> {
  if (!caso.persona || !caso.envio) return;
  await deps.indiceCorreo?.registrar({ tipo: 'caso', id: caso.id, correo: caso.persona.correo,
    venceEn: new Date(Date.parse(caso.creadoEn) + VENCE_CASO_S * 1000).toISOString(),
  }).catch(() => console.error('[caso] no se pudo actualizar el índice de correo'));
}

export async function registrarCorreoSuscripcion(s: Suscripcion, deps: Pick<ServiciosSuscripcion, 'indiceCorreo'>): Promise<void> {
  if (!s.persona) return;
  await deps.indiceCorreo?.registrar({ tipo: 'suscripcion', id: s.id, correo: s.persona.correo, venceEn: s.venceEn })
    .catch(() => console.error('[suscripción] no se pudo actualizar el índice de correo'));
}
