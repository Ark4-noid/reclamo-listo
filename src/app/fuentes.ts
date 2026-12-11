import localFont from 'next/font/local';

// Las cuatro familias del libro de marca, servidas desde el propio sitio: en tiempo de ejecución
// no hay ninguna petición a Google Fonts.
//
// Van con next/font/local y no con next/font/google: en el build de Vercel, next/font/google
// falló al descargar Atkinson Hyperlegible Next y Mono («Cannot read properties of null» en
// loader.js, la URL del archivo llegó sin extensión). Con los archivos en el repo el build no
// depende de la red. Son las versiones variables del subconjunto latino que publica Google Fonts,
// así que cubren todos los pesos (también el 600 de font-semibold). Licencias OFL en ./fuentes.
//
// Solo se precargan la de títulos y la de interfaz; la serif (carta) y la mono (folios) no.

const Bricolage_Grotesque = localFont({
  src: './fuentes/bricolage-grotesque.woff2',
  weight: '200 800',
  style: 'normal',
  display: 'swap',
  variable: '--font-bricolage',
});

const Atkinson_Hyperlegible_Next = localFont({
  src: './fuentes/atkinson-hyperlegible-next.woff2',
  weight: '200 800',
  style: 'normal',
  display: 'swap',
  variable: '--font-atkinson',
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

// next/font/local toma el nombre de la familia de la constante: así la familia computada sigue
// diciendo «Bricolage Grotesque» y «Atkinson Hyperlegible Next» (EV-34).
export const bricolage = Bricolage_Grotesque;
export const atkinson = Atkinson_Hyperlegible_Next;
export const sourceSerif = Source_Serif_4;
export const atkinsonMono = Atkinson_Hyperlegible_Mono;

/** Clases que ponen las variables --font-* en <html>; tokens.css las lee. */
export const variablesFuentes = [bricolage, atkinson, sourceSerif, atkinsonMono].map((f) => f.variable).join(' ');
