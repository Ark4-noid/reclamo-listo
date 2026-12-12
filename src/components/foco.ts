// Foco del teclado cuando el control tocado desaparece (QA del 12-12, N5).
// Si nadie lo mueve, el foco cae en <body> y quien usa teclado o lector de pantalla pierde su lugar.

/** Enfoca un elemento que no es un control (un título, un grupo): le pone tabindex="-1" si no lo tiene. */
export function enfocar(elemento: HTMLElement | null | undefined): void {
  if (!elemento) return;
  if (!elemento.hasAttribute('tabindex')) elemento.setAttribute('tabindex', '-1');
  elemento.focus();
}

/** Enfoca el título de la pantalla: el `h1` dentro de `<main>`. El lector lo anuncia y Tab sigue desde ahí. */
export function enfocarTitulo(): void {
  enfocar(document.querySelector<HTMLElement>('main h1'));
}
