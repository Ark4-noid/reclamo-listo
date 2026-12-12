import type { ReactNode } from 'react';
import { Kicker } from '@/components/caso/Kicker';
import { TituloPantalla } from '@/components/caso/TituloPantalla';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';

type Props = {
  /** Encima del título: «Tu reclamo a…». Sin él, la página no revela de qué caso se trata. */
  kicker?: string;
  titulo: string;
  /** Palabra del título en cursiva. Solo cuando el título cuenta algo que avanzó; los de error no la llevan. */
  destacada?: string;
  children?: ReactNode;
  /** La salida clara hacia el caso (o al inicio). */
  salida: { href: string; texto: string };
};

/** Estados sin confirmación: inválido, vencido, ya decidido, en curso, inexistente y no disponible. */
export function AvisoAccion({ kicker, titulo, destacada, children, salida }: Props) {
  return (
    <section aria-labelledby="titulo-accion" className="rl-card grid w-full max-w-[480px] gap-4 p-5 lg:p-6">
      {kicker && <Kicker como="p">{kicker}</Kicker>}
      <div id="titulo-accion"><TituloPantalla destacada={destacada}>{titulo}</TituloPantalla></div>
      {children}
      <EnlaceBoton href={salida.href} variante="secundario" bloque prefetch={false}>
        {salida.texto}
      </EnlaceBoton>
    </section>
  );
}
