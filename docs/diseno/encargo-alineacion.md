# Encargo: alinear toda la app Reclamo Listo al libro de marca 2.0 (estilo cálido con personajes)

> **Histórico:** describe el encargo o la decisión de diseño del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Las rutas y los componentes pueden haber cambiado después.

## Contexto
- En una sesión de diseño aparte cambiamos la marca de Reclamo Listo al estilo "cálido con personajes". Ese estilo es la referencia oficial desde ahora.
- Rama de trabajo: `marca-calida`, en ark4-noid/reclamo-listo. Haz `git fetch` y trabaja sobre ella, no sobre main. El PR a main todavía no está abierto y no hay que abrirlo hasta que Dani lo pida.
- Lo que ya está hecho en esa rama:
  - Tokens cálidos en `src/app/tokens.css`: crema, tinta, coral, maíz, un color por agente y `--ui-brand-text`.
  - Fuentes Instrument Serif (títulos) y Figtree (texto), en `src/app/fuentes.ts`.
  - Logo con «listo» en cursiva coral.
  - Los 7 personajes en `src/components/marca/Personaje.tsx`, ya usados en TarjetaAgente y TableroDemo.
  - Botones en forma de píldora, colores de correo, favicon y apple-icon.
  - Spec en `docs/spec/v2/03-marca-en-app.md` (escenarios EV-30 a EV-36) y sus pruebas.
- Referencias:
  - Libro de marca 2.0: `docs/marca/libro-de-marca-2.html` (publicado en https://claude.ai/artifact/AqMkR1PX1cyCms2G2w9QyQ).
  - Maquetas V3 en `docs/diseno/v3/`:
    - Celular: V3-Inicio, V3-Pregunta, V3-Equipo, V3-Veredicto, V3-Carta, V3-Seguimiento.
    - Escritorio: V3-Esc-Inicio, V3-Esc-Caso, V3-Esc-Carta, V3-Esc-Seguimiento.
    - Landing: `landing.html`.
    - Lienzo completo: https://claude.ai/artifact/L1QmByUPnnfc8VHeR6KqBV
  - Landing publicada: https://claude.ai/artifact/Cam3qWTbeE7FhGEGKZdKo2
- Siguen con la marca antigua, fuera de este encargo salvo que Dani lo diga:
  - `deska-panel/` (usa #0e6b63 y cambiarlo requiere republicar en Deska).
  - Las animaciones de video en `scripts/`.

## Paso 1: mapear componentes de diseño
Recorre el libro de marca y cada maqueta V3, celular y escritorio, más la landing. Lista todos los componentes que aparecen, por ejemplo: barra de navegación, logo, entrada única con foto y voz, tarjeta de agente con personaje, burbuja de pregunta, opciones/chips, veredicto con barra, hoja de carta, línea de tiempo de seguimiento, estados (preparando, tu turno, enviado, resuelto, error), botones, insignias y pie. Por cada uno, indica en qué pantallas aparece y su variante en celular y en escritorio.

## Paso 2: contrastar con el repo
Cruza esa lista con los componentes reales en `src/components` (incluidas las carpetas entrada, caso, aprobacion, acciones, landing, marca, ui, etc.) y `src/app`. Clasifica cada uno en:
- Existe y está alineado.
- Existe pero está desalineado con el libro de marca. Di qué cambia: color, letra, radio, espaciado, personaje, texto.
- Falta.
- Existe en la app pero no está en las maquetas.

Guarda el mapeo en `docs/diseno/mapeo-componentes.md` y muéstraselo a Dani antes de pasar al paso 3.

## Paso 3: alinear
Con el mapeo aprobado, ajusta la landing y toda la app, celular y escritorio, para que reproduzcan las maquetas V3 con las reglas del libro de marca. Reglas:
- Usa solo los tokens `--ui-*`. No pongas colores fijos.
- El coral nunca va como color de texto. Para texto de marca usa `--ui-brand-text`.
- Los títulos van en Instrument Serif peso 400, con la palabra destacada en cursiva.
- Usa los personajes de `Personaje.tsx` para cada agente.
- Todo par de colores debe pasar contraste AA.
- Respeta `prefers-reduced-motion`.
- No cambies la lógica del caso ni los textos legales, solo la presentación.

Haz commits pequeños por componente o pantalla en `marca-calida`. Corre tsc, vitest, eslint, next build y las pruebas e2e de marca (`tests/e2e/marca.spec.ts`) antes de darlo por listo. No abras el PR. Al final, da un resumen de qué cambió y qué quedó pendiente.
