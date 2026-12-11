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

/** Puerto compartido con C5; contratos no dependen del adaptador de memoria. */
export interface AlmacenIndiceCorreo {
  get(clave: string): Promise<string | null>;
  set(clave: string, valor: string, opciones?: { ex?: number; px?: number; nx?: boolean }): Promise<boolean>;
  del(...claves: string[]): Promise<void>;
  lrange(clave: string, inicio: number, fin: number): Promise<string[]>;
  ejecutar(guion: string, claves: string[], args: string[]): Promise<string>;
  miembros(clave: string): { miembro: string; puntaje: number }[];
}
