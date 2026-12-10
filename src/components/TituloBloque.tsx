import type { LucideIcon } from 'lucide-react';

type Props = { id: string; icono: LucideIcon; children: string };

/** Título de un bloque de la pantalla de aprobación, con su ícono. */
export function TituloBloque({ id, icono: Icono, children }: Props) {
  return (
    <h2 id={id} className="bloque-titulo flex items-center gap-2">
      <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-lg bg-acento-suave text-acento-fuerte">
        <Icono className="size-4" strokeWidth={2.25} />
      </span>
      {children}
    </h2>
  );
}
