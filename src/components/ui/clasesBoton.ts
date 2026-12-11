// Clases del botón de marca (.rl-btn). Las comparten <Boton> y <EnlaceBoton>.

export type VarianteBoton = 'primario' | 'secundario' | 'fantasma' | 'peligro';

const VARIANTES: Record<VarianteBoton, string> = {
  primario: 'rl-btn--primary',
  secundario: 'rl-btn--secondary',
  fantasma: 'rl-btn--ghost',
  peligro: 'rl-btn--danger',
};

export type OpcionesBoton = {
  variante?: VarianteBoton;
  /** Ocupa todo el ancho. */
  bloque?: boolean;
  /** 44 px de alto en vez de 52. */
  pequeno?: boolean;
  className?: string;
};

export function clasesBoton({ variante = 'primario', bloque, pequeno, className }: OpcionesBoton = {}): string {
  return ['rl-btn', VARIANTES[variante], bloque && 'rl-btn--block', pequeno && 'rl-btn--sm', className]
    .filter(Boolean)
    .join(' ');
}
