import { z } from 'zod';

export const AltaIndiceCorreo = z.object({
  tipo: z.enum(['caso', 'suscripcion', 'plazos']),
  id: z.string().regex(/^[A-Za-z0-9_-]{21,128}$/),
  correo: z.email(),
  venceEn: z.iso.datetime(),
});
export type AltaIndiceCorreo = z.infer<typeof AltaIndiceCorreo>;

export interface RepositorioIndiceCorreo {
  registrar(alta: AltaIndiceCorreo): Promise<void>;
}
