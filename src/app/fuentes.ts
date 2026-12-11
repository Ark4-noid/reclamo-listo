import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next, Bricolage_Grotesque, Source_Serif_4 } from 'next/font/google';

// Las cuatro familias del libro de marca. next/font las descarga al compilar y las sirve
// desde el propio sitio: en tiempo de ejecución no hay ninguna petición a Google Fonts.
// Solo se precargan la de títulos y la de interfaz; la serif (carta) y la mono (folios) no.

export const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['400', '700', '800'],
  display: 'swap',
  variable: '--font-bricolage',
});

export const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ['latin'],
  weight: ['400', '700', '800'],
  display: 'swap',
  variable: '--font-atkinson',
});

export const sourceSerif = Source_Serif_4({
  subsets: ['latin'],
  weight: ['400', '600'],
  display: 'swap',
  preload: false,
  variable: '--font-source-serif',
});

export const atkinsonMono = Atkinson_Hyperlegible_Mono({
  subsets: ['latin'],
  weight: ['400', '600'],
  display: 'swap',
  preload: false,
  variable: '--font-atkinson-mono',
});

/** Clases que ponen las variables --font-* en <html>; tokens.css las lee. */
export const variablesFuentes = [bricolage, atkinson, sourceSerif, atkinsonMono].map((f) => f.variable).join(' ');
