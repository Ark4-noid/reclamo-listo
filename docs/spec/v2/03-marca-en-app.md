# 03 · La marca en la app

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Fuente: el libro de marca 2.0 (`docs/marca/libro-de-marca-2.html`); la v1.0 quedó fuera del repositorio. Aquí queda lo que la app necesita. Los tokens usan el prefijo neutro `--ui-`: si cambia el nombre de la marca, no cambian.

## 1. Archivos

| Archivo | Contenido |
|---|---|
| `src/app/tokens.css` | Variables `--ui-*`: color (claro y oscuro), tipografía, espaciado, radios, sombras y movimiento. Copia literal del bloque `tokens.css` del libro |
| `src/app/globals.css` | `@import "tailwindcss"`, `@import "./tokens.css"`, el bloque `@theme inline` del libro y los componentes `.rl-*` |
| `src/app/fuentes.ts` | Las cuatro familias con `next/font` |
| `src/components/marca/Simbolo.tsx` | El ticket en SVG, con la variante `glifo: 'visto' \| 'campana'` |
| `src/components/marca/Logo.tsx` | Símbolo + wordmark compuesto en texto |
| `public/icono.svg`, `src/app/icon.svg`, `src/app/apple-icon.png` | Favicon e ícono de app |

## 2. Color

Marca 2.0 (diciembre 2026): **cálida, con el equipo como personajes**. Fuente: `docs/marca/libro-de-marca-2.html`. Reemplaza al petróleo y el maíz de la v1.0 sin cambiar el nombre de ningún token.

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--ui-bg` | `#F6F1E7` | `#16130F` | Fondo (crema) |
| `--ui-surface` | `#FFFCF6` | `#201C16` | Tarjetas y campos |
| `--ui-surface-2` | `#EFE8DA` | `#2A251D` | Fondo secundario |
| `--ui-line` | `#E2D9C8` | `#3B342A` | Divisores |
| `--ui-control` | `#857D6E` | `#7A7264` | Bordes de campos (3:1 o más) |
| `--ui-text` | `#1B1A17` | `#F4EEE3` | Texto (tinta) |
| `--ui-muted` | `#5F594E` | `#B8AE9D` | Texto secundario |
| `--ui-primary` | `#1B1A17` | `#F4EEE3` | Botón principal (píldora de tinta), enlaces subrayados |
| `--ui-primary-hover` | `#3A372F` | `#FFFFFF` | |
| `--ui-on-primary` | `#FFFCF6` | `#16130F` | Texto sobre el botón principal |
| `--ui-primary-soft` | `#FBEBCB` | `#3A2E18` | Resaltado ámbar: la ley, la selección, el dato que importa |
| `--ui-brand-text` | `#A83C24` | `#FF9C80` | Coral para texto: «listo» del logo y la cursiva de los títulos |
| `--ui-accent` | `#FF7A59` | `#FF8A6B` | Coral: lo que te toca a ti. **Nunca como texto** |
| `--ui-on-accent` | `#1B1A17` | `#16130F` | Texto sobre coral |
| `--ui-focus` | `#1B1A17` | `#FF8A6B` | Anillo de foco |
| `--ui-paper` | `#FFFFFF` | `#FFFFFF` | La hoja de la carta, siempre blanca |
| `--ui-rec` | `#C2262E` | `#E5484D` | Micrófono grabando |

Estados del trámite (texto / fondo), siempre con **ícono y palabra**, nunca solo color:

| Estado | Claro | Oscuro |
|---|---|---|
| En preparación | `#6A4BD1` / `#E9E1FC` | `#B9A6FF` / `#261D47` |
| Te toca a ti | `#A23A1C` / `#FFE4DA` | `#FFB39E` / `#3D1E14` |
| Enviado | `#2E5BC9` / `#DEE8FD` | `#8FB4FF` / `#142A52` |
| Resuelto | `#1B7247` / `#DDF1E5` | `#7FD9A6` / `#12331F` |
| Con un problema | `#B4232A` / `#FDE4E3` | `#FF9A94` / `#43161A` |

**El equipo** (`--ui-ag-*` y `--ui-ag-*-bg`): cada personaje tiene su color y su tinte. Nunca como texto.

| Agente | Personaje | Color | Tinte claro | Tinte oscuro |
|---|---|---|---|---|
| Coordinador | búho con brújula | `#E0608A` | `#FBE0EA` | `#3A1E29` |
| Escucha | conejo con ondas | `#FF7A59` | `#FFE4DA` | `#3D1E14` |
| Lector | mapache con lentes | `#E9A93A` | `#FBEBCB` | `#3A2E18` |
| Derechos | tortuga con § | `#3FA676` | `#DDF1E5` | `#12331F` |
| Detective | perro con gorro y lupa | `#C98A3E` | `#F6E3C8` | `#36281A` |
| Redactor | pulpo con lápiz | `#8B6CEB` | `#E9E1FC` | `#261D47` |
| Revisor | gato con visto | `#4C7DF0` | `#DEE8FD` | `#142A52` |

**El coral** marca lo que le toca a la persona: el borde de la tarjeta donde debe decidir (`--ui-live`, `#D9542F` en claro, 3,6:1 frente al papel) y el anillo de «Aprobar y enviar». No se usa en botones principales (son de tinta) ni como color de texto: para texto existe `--ui-brand-text`.

### Migración sin tocar cada componente

Los componentes actuales usan `acento`, `tinta`, `papel`, `borde`, `ambar` y `rojo`. En el primer corte esos nombres se redefinen como alias de los tokens nuevos en `@theme`:

```css
--color-fondo: var(--ui-bg);            --color-papel: var(--ui-surface);
--color-tinta: var(--ui-text);          --color-tinta-suave: var(--ui-muted);
--color-borde: var(--ui-line);          --color-acento: var(--ui-primary);
--color-acento-fuerte: var(--ui-primary); --color-acento-suave: var(--ui-primary-soft);
--color-ambar: var(--ui-turn-fg);       --color-ambar-suave: var(--ui-turn-bg);
--color-rojo: var(--ui-error-fg);       --color-rojo-suave: var(--ui-error-bg);
```

Así toda la app cambia de marca y gana modo oscuro con un solo archivo. Los componentes pasan a las clases nuevas a medida que se rehacen sus layouts. Hay que revisar a mano los `text-white` y los colores escritos directo (`rg "text-white|#[0-9a-fA-F]{6}" src`).

## 3. Tipografía

| Familia | Uso | Archivo (`next/font/local`) | Variable |
|---|---|---|---|
| Instrument Serif (400 y cursiva) | Títulos. La palabra que importa va en cursiva coral (`<em>`) | `instrument-serif.woff2`, `instrument-serif-italic.woff2` | `--font-instrument-serif` |
| Figtree (300-900) | Interfaz, botones, correos y el «reclamo» del logo (800) | `figtree.woff2` | `--font-figtree` |
| Source Serif 4 (400, 600) | La carta en pantalla | `source-serif-4.woff2` | `--font-source-serif` |
| Atkinson Hyperlegible Mono (400, 600) | Folios | `atkinson-hyperlegible-mono.woff2` | `--font-atkinson-mono` |

- Instrument Serif solo trae el peso 400: `html` lleva `font-synthesis-weight: none`, así un título con `font-extrabold` se ve en su peso real y no en una negrita falsa.
- `display: 'swap'`, subconjunto `latin`. Las variables se ponen en `<html>` y `tokens.css` las referencia: `--ui-font-display: var(--font-bricolage), system-ui, sans-serif`.
- Solo se precarga la de interfaz y la de títulos. La serif y la mono van con `preload: false`.
- Si `next/font/google` no trae alguna familia en la versión instalada, se usa `next/font/local` con los archivos OFL en `src/app/fuentes/`. No se enlaza a Google Fonts desde el HTML.
- Escala: la del libro (`text-xs` 14 px a `text-5xl` 44 px). 16 px es el mínimo en la app.
- **PDF**: hoy usa las fuentes estándar de `pdf-lib`. Incrustar Source Serif 4 exige `@pdf-lib/fontkit` y los TTF. Queda **bajo la línea de corte** (`09-plan.md`): el PDF sigue con Times y el encabezado con el logo.

## 4. Modo oscuro

- Sigue al sistema: `tokens.css` define los valores oscuros dentro de `@media (prefers-color-scheme: dark)`. **No hay interruptor** ni se guarda una preferencia.
- `<meta name="color-scheme" content="light dark">` y dos `theme-color` (`#F7F5F0` y `#0D1716`) con `media`.
- Como los tokens cambian solos, casi ningún componente necesita la variante `dark:`.
- El atributo `data-theme="light"` se conserva para **forzar claro** en un contenedor: la hoja de la carta y la vista previa del PDF son siempre claras.
- Los correos son siempre claros y llevan los colores escritos directo (muchos clientes no leen variables).
- Las sombras casi no se ven en oscuro: las tarjetas llevan borde (`--ui-line`).
- Fotos y capturas de la persona: sin filtro. Llevan borde para no fundirse con el fondo.

## 5. Logo, favicon e íconos

- **Símbolo**: ticket de cuatro dientes con visto, en una retícula de 48 unidades. Ticket en `--ui-logo-ticket` (tinta; crema en oscuro), visto en `--ui-logo-glyph` (coral).
- **Wordmark**: «reclamo» en tinta, Figtree 800, interletra −0,02 em, y «listo» en Instrument Serif cursiva, coral de texto. Es texto: se lee con lector de pantalla y se puede seleccionar.
- **Tamaño mínimo**: símbolo 20 px; logo horizontal 96 px de ancho.
- **Favicon** (`public/icono.svg`): ticket de tinta con visto crema sobre un cuadro coral de esquinas redondeadas. **Ícono de app** (`apple-icon.png`, 180 px): el mismo con cuatro dientes.
- **Personajes** (`src/components/marca/Personaje.tsx`): el avatar de cada agente en las tarjetas del equipo y en la demo de la landing es su personaje (tabla de §2). Parpadean y, mientras trabajan, flotan apenas; con movimiento reducido quedan quietos. Son decorativos (`aria-hidden`): el nombre siempre va en texto.
- **Íconos de interfaz**: `lucide-react`, trazo 2, tamaño 20 o 24. Donde el agente aparece dentro de una línea de texto (historial de traspasos) sigue el ícono de su herramienta: Escucha `AudioLines`, Lector `ReceiptText`, Coordinador `Workflow`, Derechos `BookOpenCheck`, Detective `Search`, Redactor `PenLine`, Revisor `ShieldCheck`, Mensajero `Send`.
- Los emojis de la interfaz actual (📷, 🧪, ⏩, ✓) se reemplazan por íconos.
- El panel de Deska «Mis reclamos» recibe el ícono nuevo (`deska-panel/mis-reclamos/icon.svg`) sin cambiar su `id`.

## 6. Componentes base

Se copian del libro como clases `.rl-*` dentro de `@layer components`: `rl-btn` (primario, secundario, fantasma, peligro), `rl-field`, `rl-input`, `rl-chip` (cinco estados), `rl-card`, `rl-agent`, `rl-mic`, `rl-paper`. Radios: campos 10 px, botones en píldora (999 px), tarjetas 20 px. Movimiento: 120, 200 y 320 ms, con `prefers-reduced-motion` en cero.

## 7. Accesibilidad (AA)

- Contraste: los 42 pares del libro (21 en claro, 21 en oscuro) pasan AA. Cualquier par nuevo se comprueba antes de usarlo: 4,5:1 para texto, 3:1 para bordes de controles e íconos con significado.
- Foco visible: 3 px, `--ui-focus`, separado 3 px.
- Los estados nunca dependen solo del color.
- `lang="es"`. Los botones de solo ícono llevan nombre accesible.
- Texto ampliado al 200 %: sin pérdida de contenido a 375 px.
- La cuenta regresiva de 3 s se puede cancelar con teclado y se anuncia (`role="status"`).

## 8. Escenarios verificables

- **EV-30** Con el sistema en oscuro, el fondo de la página es `#16130F` y el botón principal `#F4EEE3`. Con el sistema en claro, `#F6F1E7` y `#1B1A17`.
- **EV-31** No existe ningún interruptor de tema ni se escribe una preferencia de tema en el navegador.
- **EV-32** La hoja de la carta tiene fondo blanco en los dos modos.
- **EV-33** `axe` sin infracciones de contraste en inicio, equipo, aprobación, enviado y Mis casos, en claro y en oscuro.
- **EV-34** Los títulos usan Instrument Serif y el texto Figtree (familia computada), sin ninguna petición a `fonts.googleapis.com` en tiempo de ejecución.
- **EV-35** `rg -n "text-white|bg-white" src` no encuentra usos fuera de la hoja de la carta.
- **EV-36** El favicon se ve en la pestaña y `metadata.icons` apunta al archivo nuevo.
