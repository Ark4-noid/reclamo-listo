# 03 · La marca en la app

Fuente: el libro de marca v1.0 (fuera del repositorio). Aquí queda lo que la app necesita. Los tokens usan el prefijo neutro `--ui-`: si cambia el nombre de la marca, no cambian.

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

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--ui-bg` | `#F7F5F0` | `#0D1716` | Fondo (papel) |
| `--ui-surface` | `#FFFFFF` | `#142221` | Tarjetas y campos |
| `--ui-surface-2` | `#EFECE4` | `#1C2E2C` | Fondo secundario |
| `--ui-line` | `#DAD5C9` | `#2B403D` | Divisores |
| `--ui-control` | `#7C8A87` | `#5E7470` | Bordes de campos |
| `--ui-text` | `#13201F` | `#ECF2F0` | Texto (tinta) |
| `--ui-muted` | `#4C5A58` | `#A6B6B3` | Texto secundario |
| `--ui-primary` | `#0E6B63` | `#4FC7B8` | Petróleo: marca, botón principal, enlaces |
| `--ui-primary-hover` | `#0A5550` | `#7ED8CC` | |
| `--ui-on-primary` | `#FFFFFF` | `#04201D` | Texto sobre petróleo |
| `--ui-primary-soft` | `#DDF0EC` | `#12332F` | Fondo de la ley y de la selección |
| `--ui-accent` | `#F4C04E` | `#F4C04E` | Maíz: lo que te toca a ti. **Nunca como texto** |
| `--ui-on-accent` | `#13201F` | `#13201F` | Texto sobre maíz |
| `--ui-focus` | `#0E6B63` | `#F4C04E` | Anillo de foco |
| `--ui-paper` | `#FFFFFF` | `#FFFFFF` | La hoja de la carta, siempre blanca |
| `--ui-rec` | `#C2262E` | `#E5484D` | Micrófono grabando |

Estados del trámite (texto / fondo), siempre con **ícono y palabra**, nunca solo color:

| Estado | Claro | Oscuro |
|---|---|---|
| En preparación | `#5B34C9` / `#EEE8FD` | `#B9A6FF` / `#261D47` |
| Te toca a ti | `#8A5300` / `#FFF0C7` | `#FFCF6B` / `#3A2A06` |
| Enviado | `#1F55C4` / `#E3ECFD` | `#8FB4FF` / `#142A52` |
| Resuelto | `#18733D` / `#DDF3E4` | `#6FDC98` / `#10351F` |
| Con un problema | `#B4232A` / `#FDE4E3` | `#FF9A94` / `#43161A` |

**El maíz** marca lo que le toca a la persona: el borde de la tarjeta donde debe decidir, el punto del paso actual, el anillo de foco en oscuro. No se usa en botones principales (son petróleo) ni como color de texto.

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

| Familia | Uso | `next/font/google` | Variable |
|---|---|---|---|
| Bricolage Grotesque (400-800) | Títulos y wordmark (800) | `Bricolage_Grotesque` | `--font-bricolage` |
| Atkinson Hyperlegible Next (400-800) | Interfaz y correos | `Atkinson_Hyperlegible_Next` | `--font-atkinson` |
| Source Serif 4 (400, 600) | La carta en pantalla | `Source_Serif_4` | `--font-source-serif` |
| Atkinson Hyperlegible Mono (400, 600) | Folios | `Atkinson_Hyperlegible_Mono` | `--font-atkinson-mono` |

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

- **Símbolo**: ticket de cuatro dientes con visto, en una retícula de 48 unidades. Ticket en `--ui-logo-ticket`, glifo en `--ui-logo-glyph` (maíz en claro; en oscuro el ticket es petróleo luz y el glifo toma el color del fondo).
- **Wordmark**: «reclamo» en tinta y «listo» en petróleo, Bricolage Grotesque 800, interletra −0,02 em. Es texto: se lee con lector de pantalla y se puede seleccionar.
- **Tamaño mínimo**: símbolo 20 px; logo horizontal 96 px de ancho.
- **Favicon** (`icon.svg`): ticket simplificado de dos dientes en papel sobre un cuadro petróleo de esquinas redondeadas. **Ícono de app** (`apple-icon.png`, 180 px): el mismo con cuatro dientes.
- **Íconos de interfaz**: `lucide-react`, trazo 2, tamaño 20 o 24. Cada agente tiene su herramienta: Escucha `AudioLines`, Lector `ReceiptText`, Coordinador `Workflow`, Derechos `BookOpenCheck`, Detective `Search`, Redactor `PenLine`, Revisor `ShieldCheck`, Mensajero `Send`.
- Los emojis de la interfaz actual (📷, 🧪, ⏩, ✓) se reemplazan por íconos.
- El panel de Deska «Mis reclamos» recibe el ícono nuevo (`deska-panel/mis-reclamos/icon.svg`) sin cambiar su `id`.

## 6. Componentes base

Se copian del libro como clases `.rl-*` dentro de `@layer components`: `rl-btn` (primario, secundario, fantasma, peligro), `rl-field`, `rl-input`, `rl-chip` (cinco estados), `rl-card`, `rl-agent`, `rl-mic`, `rl-paper`. Radios: campos 10 px, botones 14 px, tarjetas 20 px. Movimiento: 120, 200 y 320 ms, con `prefers-reduced-motion` en cero.

## 7. Accesibilidad (AA)

- Contraste: los 42 pares del libro (21 en claro, 21 en oscuro) pasan AA. Cualquier par nuevo se comprueba antes de usarlo: 4,5:1 para texto, 3:1 para bordes de controles e íconos con significado.
- Foco visible: 3 px, `--ui-focus`, separado 3 px.
- Los estados nunca dependen solo del color.
- `lang="es"`. Los botones de solo ícono llevan nombre accesible.
- Texto ampliado al 200 %: sin pérdida de contenido a 375 px.
- La cuenta regresiva de 3 s se puede cancelar con teclado y se anuncia (`role="status"`).

## 8. Escenarios verificables

- **EV-30** Con el sistema en oscuro, el fondo de la página es `#0D1716` y el botón principal `#4FC7B8`. Con el sistema en claro, `#F7F5F0` y `#0E6B63`.
- **EV-31** No existe ningún interruptor de tema ni se escribe una preferencia de tema en el navegador.
- **EV-32** La hoja de la carta tiene fondo blanco en los dos modos.
- **EV-33** `axe` sin infracciones de contraste en inicio, equipo, aprobación, enviado y Mis casos, en claro y en oscuro.
- **EV-34** Los títulos usan Bricolage Grotesque y el texto Atkinson Hyperlegible Next (familia computada), sin ninguna petición a `fonts.googleapis.com` en tiempo de ejecución.
- **EV-35** `rg -n "text-white|bg-white" src` no encuentra usos fuera de la hoja de la carta.
- **EV-36** El favicon se ve en la pestaña y `metadata.icons` apunta al archivo nuevo.
