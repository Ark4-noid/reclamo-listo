import type { ReactNode } from 'react';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';

type Props = {
  /** Encima del título: «Tu reclamo a…». Sin él, la página no revela de qué caso se trata. */
  kicker?: string;
  titulo: string;
  children?: ReactNode;
  /** La salida clara hacia el caso (o al inicio). */
  salida: { href: string; texto: string };
};

/** Estados sin confirmación: inválido, vencido, ya decidido, en curso, inexistente y no disponible. */
export function AvisoAccion({ kicker, titulo, children, salida }: Props) {
  return (
    <section aria-labelledby="titulo-accion" className="rl-card grid w-full max-w-[480px] gap-4 p-5 lg:p-6">
      {kicker && <p className="text-[13px] font-bold tracking-[0.08em] text-muted uppercase">{kicker}</p>}
      <h1 id="titulo-accion" className="font-display text-[1.75rem] leading-[2.125rem] font-extrabold">{titulo}</h1>
      {children}
      <EnlaceBoton href={salida.href} variante="secundario" bloque prefetch={false}>
        {salida.texto}
      </EnlaceBoton>
    </section>
  );
}
