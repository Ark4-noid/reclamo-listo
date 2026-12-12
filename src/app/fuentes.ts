import localFont from 'next/font/local';

// Las familias del libro de marca 2.0, servidas desde el propio sitio: en tiempo de ejecución
// no hay ninguna petición a Google Fonts.
//
// Van con next/font/local y no con next/font/google: en el build de Vercel, next/font/google
// falló al descargar fuentes («Cannot read properties of null» en loader.js). Con los archivos
// en el repo el build no depende de la red. Son las versiones del subconjunto latino que publica
// Google Fonts. Licencias OFL en ./fuentes.
//
// - Instrument Serif: títulos (solo tiene 400 y cursiva; la cursiva marca la palabra que importa).
// - Figtree (variable 300-900): interfaz, botones y wordmark.
// - Source Serif 4: la carta en pantalla. Atkinson Hyperlegible Mono: folios.
//
// Solo se precargan la de títulos y la de interfaz; la serif (carta) y la mono (folios) no.

const Instrument_Serif = localFont({
  src: [
    { path: './fuentes/instrument-serif.woff2', weight: '400', style: 'normal' },
    { path: './fuentes/instrument-serif-italic.woff2', weight: '400', style: 'italic' },
  ],
  display: 'swap',
  variable: '--font-instrument-serif',
});

const Figtree = localFont({
  src: './fuentes/figtree.woff2',
  weight: '300 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-figtree',
});

const Source_Serif_4 = localFont({
  src: './fuentes/source-serif-4.woff2',
  weight: '200 900',
  style: 'normal',
  display: 'swap',
  preload: false,
  variable: '--font-source-serif',
});

const Atkinson_Hyperlegible_Mono = localFont({
  src: './fuentes/atkinson-hyperlegible-mono.woff2',
  weight: '200 800',
  style: 'normal',
  display: 'swap',
  preload: false,
  variable: '--font-atkinson-mono',
});

// next/font/local toma el nombre de la familia de la constante: así la familia computada dice
// «Instrument Serif» y «Figtree» (EV-34).
export const instrumentSerif = Instrument_Serif;
export const figtree = Figtree;
export const sourceSerif = Source_Serif_4;
export const atkinsonMono = Atkinson_Hyperlegible_Mono;

/** Clases que ponen las variables --font-* en <html>; tokens.css las lee. */
export const variablesFuentes = [instrumentSerif, figtree, sourceSerif, atkinsonMono].map((f) => f.variable).join(' ');
