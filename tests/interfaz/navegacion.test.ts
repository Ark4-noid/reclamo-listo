// Bloque C · navegación: los tres destinos y a dónde vuelve cada subpantalla en celular.
import { describe, expect, it } from 'vitest';
import { DESTINOS, paginaActual, volverDe } from '@/components/marco/destinos';

describe('navegación del marco', () => {
  it('tres destinos: Inicio, Mis casos y Equipo (que lleva a «Cómo funciona»)', () => {
    expect(DESTINOS.map(d => [d.etiqueta, d.href])).toEqual([
      ['Inicio', '/'], ['Mis casos', '/mis-casos'], ['Equipo', '/como-funciona'],
    ]);
  });

  it('los tres destinos no llevan «volver»', () => {
    for (const d of DESTINOS) expect(volverDe(d.href)).toBeNull();
  });

  it('la app y la guía tampoco: llevan el logo y los accesos', () => {
    for (const ruta of ['/app', '/guia']) expect(volverDe(ruta)).toBeNull();
  });

  it('un caso, una suscripción o unos plazos abiertos vuelven a «Mis casos»', () => {
    for (const ruta of ['/caso/abc', '/suscripcion/abc', '/plazos/abc']) {
      expect(volverDe(ruta)).toEqual({ href: '/mis-casos', etiqueta: 'Mis casos' });
    }
  });

  it('lo demás vuelve al inicio', () => {
    for (const ruta of ['/privacidad', '/suscripcion']) {
      expect(volverDe(ruta)).toEqual({ href: '/', etiqueta: 'Inicio' });
    }
  });

  it('aria-current solo en la página exacta', () => {
    expect(paginaActual('/mis-casos', '/mis-casos')).toBe('page');
    expect(paginaActual('/caso/abc', '/mis-casos')).toBeUndefined();
  });
});
