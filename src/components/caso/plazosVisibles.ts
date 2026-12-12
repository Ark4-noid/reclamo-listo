// «Tus plazos» en la pantalla de enviado. `Caso.plazos` llega con la función de plazos (docs/spec/v2/06).
// Se lee de forma tolerante: un campo ausente (caso anterior a la v2) o con otra forma no muestra nada.
import { z } from 'zod';

const PlazoLeido = z.object({
  id: z.string().optional(),
  titulo: z.string().min(1).max(60),
  vence: z.iso.date().nullable(),
  desde: z.iso.date().nullable().optional(),
  estado: z.string().optional(),
  diasRestantes: z.number().int().nullable().optional(),
  norma: z.string().optional(),
  certeza: z.enum(['confirmada', 'estimada', 'minimo_legal']).optional(),
});

export type PlazoVisible = {
  clave: string;
  titulo: string;
  /** AAAA-MM-DD. */
  vence: string;
  /** Inicio del plazo (AAAA-MM-DD), para la barra del contador. Null si el caso no lo trae. */
  desde: string | null;
  /** Cómo se pinta el contador: sale del estado del plazo, sin cálculo nuevo. */
  estado: 'normal' | 'por_vencer' | 'vencido';
  diasRestantes: number | null;
  norma: string | null;
  certeza: 'confirmada' | 'estimada' | 'minimo_legal';
};

/** Los plazos con fecha que se pueden mostrar. Lo que no se entiende se descarta sin fallar. */
export function plazosVisibles(caso: unknown): PlazoVisible[] {
  if (typeof caso !== 'object' || caso === null || !('plazos' in caso)) return [];
  const crudos = (caso as { plazos: unknown }).plazos;
  if (!Array.isArray(crudos)) return [];
  const visibles: PlazoVisible[] = [];
  crudos.slice(0, 4).forEach((crudo, i) => {
    const r = PlazoLeido.safeParse(crudo);
    if (!r.success || r.data.vence === null) return;
    if (r.data.estado === 'no_aplica' || r.data.estado === 'falta_dato') return;
    visibles.push({
      clave: r.data.id ?? `plazo-${i}`,
      titulo: r.data.titulo,
      vence: r.data.vence,
      desde: r.data.desde ?? null,
      estado: r.data.estado === 'por_vencer' || r.data.estado === 'vencido' ? r.data.estado : 'normal',
      diasRestantes: r.data.diasRestantes ?? null,
      norma: r.data.norma ?? null,
      certeza: r.data.certeza ?? 'confirmada',
    });
  });
  return visibles;
}
