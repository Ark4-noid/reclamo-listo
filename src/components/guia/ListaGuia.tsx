import type { ReactNode } from 'react';

type Props = { items: readonly ReactNode[]; ordenada?: boolean };

/** Lista de la guía, con viñetas o numerada. */
export function ListaGuia({ items, ordenada = false }: Props) {
  const Lista = ordenada ? 'ol' : 'ul';
  return (
    <Lista className={`grid gap-2 pl-5 marker:text-muted ${ordenada ? 'list-decimal marker:font-bold' : 'list-disc'}`}>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </Lista>
  );
}
