# Mapeo de componentes: libro de marca 2.0 y maquetas V3 contra el repo

> **Histórico:** describe el encargo o la decisión de diseño del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Las rutas y los componentes pueden haber cambiado después.

Pasos 1 y 2 de `docs/diseno/encargo-alineacion.md`. Rama `marca-calida`, sin cambios de código. Fecha: 11-12-2026.

Fuentes leídas completas: `docs/marca/libro-de-marca-2.html`, las 10 maquetas de `docs/diseno/v3/`, `landing.html`, `src/app/tokens.css`, `src/app/globals.css`, `src/app/fuentes.ts`, `src/components/marca/*`, `docs/spec/v2/03-marca-en-app.md` y el `git diff main...marca-calida --stat`. Del repo se leyeron enteros los archivos de `marca`, `marco`, `ui`, `landing`, `entrada` (CSS), `TarjetaAgente`, `HojaCarta`, `LineaTiempo`, `TituloPantalla`, `Kicker`; del resto (`caso`, `aprobacion`, `misCasos`, `plazos`, `cobros`, `vuelo`, `suscripcion`, `acciones`, `escalamiento`, páginas de `src/app`) se revisaron todas las líneas con clases, títulos, colores y estilos.

Cuando el libro y una maqueta se contradicen, la columna «Qué cambia» sigue al libro y la contradicción queda en la sección 5.

---

## 1. Resumen

### Totales por categoría (89 filas de la tabla)

| Estado | Cantidad |
|---|---|
| Alineado | 11 |
| Desalineado | 32 |
| Falta | 22 |
| Sobra, se queda con estilo nuevo | 19 |
| Sobra, parece obsoleto | 5 |

Lo que ya hizo la rama (tokens, fuentes, logo, dibujos de los personajes, botones en píldora, campos, colores de chips) está bien y coincide con el libro. Lo que falta es casi todo lo que da el aspecto de las maquetas: composición de las pantallas, personajes fuera de la tarjeta de agente, títulos con cursiva y navegación.

### Las 8 diferencias más visibles

1. **Ningún título lleva la palabra en cursiva coral.** No hay un solo `<em>` ni `.rl-em` en `src/**/*.tsx`. Además, 82 títulos en 53 archivos declaran `font-bold` o `font-extrabold`. Se ven en 400 solo porque `html` tiene `font-synthesis-weight: none`, pero el tracking es −0,02 a −0,045 em (el libro pide −0,01 em).
2. **Los personajes aparecen en 2 lugares de la app** (`TarjetaAgente.tsx` y `TableroDemo.tsx`). En las maquetas están en todas las pantallas: asomados a la tarjeta de entrada, al veredicto y a la carta, en las notas de agente, en la fila de caras, en la órbita y en el cierre de la landing. `suscripcion/TarjetaSuscripcion.tsx` y `TableroSuscripcion.tsx` todavía muestran emojis (`AGENTES[...].icono`), y `como-funciona/page.tsx` muestra íconos de lucide.
3. **La navegación es otra.** Maquetas: barra de pestañas abajo en celular (Inicio, Mis casos, Equipo) y barra lateral de 260 px en escritorio con «+ Nuevo reclamo». Repo: un encabezado superior único (`marco/Encabezado.tsx`) para todo.
4. **La landing es otra página.** La V3 tiene héroe con órbita de personajes, manifiesto, 6 tarjetas del equipo con tinte, hilo de mensajes, carta con selector de tono, rejilla de 6 casos, confianza y cierre oscuro con personajes. El repo tiene las secciones de la dirección v2 (caminos, tablero en vidrio, código, aprobación 3D, seguimiento, límites, Deska, cierre), con radios de 10 a 14 px y títulos en 800.
5. **La entrada no tiene la forma de la maqueta.** Falta el título «¿Qué te *pasó* hoy?», la tarjeta de 28 px de radio con Escucha asomado y los tres botones (foto, hablar, escribir). Hoy es tarjeta de 14 px, rótulo en mono mayúsculas, zona de arrastre gris, textarea y un grabador con clases del MVP.
6. **No existe la tarjeta de veredicto** («Sí, tienes *derecho* a reclamar», fondo verde suave, Derechos asomado, «42 días» en serif con barra de plazo). La ley y los plazos viven en plegables dentro de la aprobación (`BloqueLey`, `FichaNorma`, `TusPlazos`).
7. **El seguimiento no se parece.** Maqueta: línea de tiempo con tramo hecho en verde y punto actual coral (horizontal en escritorio), nota del Detective y tarjeta de tinta «¿Ya te respondió Coppel?». Repo: `LineaTiempo` vertical con íconos, y la pregunta es un enlace de texto o una tarjeta con chip.
8. **Quedan restos de la marca 1.0 en los flujos fuera de maqueta.** `suscripcion/TarjetaSuscripcion.tsx:9` tiene una sombra petróleo fija (`rgb(15 118 110 / .14)`), y `GrabadorVoz`, `FormularioRelato`, `SelectorFoto`, `BloqueCanal`, `FichaNorma`, `PasosEnvio` y casi todo `suscripcion/` usan las clases del MVP (`boton-icono`, `bg-acento-suave`, `border-borde`, `rounded-2xl`).

---

## 2. Tabla por componente

Abreviaturas de pantallas: **Ini** Inicio, **Pre** Pregunta, **Equ** Equipo, **Ver** Veredicto, **Car** Carta, **Seg** Seguimiento, **E-** las de escritorio, **Lan** landing, **Lib** libro de marca.

### 2.1 Fundamentos

| # | Componente | Pantallas (celular / escritorio) | Archivo(s) del repo | Estado | Qué cambia |
|---|---|---|---|---|---|
| 1 | Tokens de color (crema, papel, tinta, coral, coral de texto, ámbar, 5 estados, 7 agentes, claro y oscuro) | Todas | `src/app/tokens.css` | Alineado | Los valores coinciden uno a uno con el libro. |
| 2 | Fuentes: Instrument Serif 400 + cursiva, Figtree 300-900, Source Serif 4, Atkinson Mono | Todas | `src/app/fuentes.ts`, `tokens.css` | Alineado | Nada. Locales, sin Google Fonts. |
| 3 | Logo: ticket tinta con visto coral, «reclamo» Figtree 800 −0,02 em, «listo» Instrument cursiva 1,25 em en `--ui-brand-text` | Ini, E-todas (barra lateral), Lan, Lib | `marca/Logo.tsx`, `marca/Simbolo.tsx` | Alineado | Solo tamaño: maquetas 16-18 px con símbolo de 28; repo 20 px con símbolo de 32. Ajuste menor al rehacer la navegación. |
| 4 | Dibujo de los 7 personajes (retícula 120, parpadeo 4,6 s, flota 3 px) | Todas | `marca/Personaje.tsx`, `globals.css` (`.rl-pj`) | Alineado | El dibujo y el movimiento están. Lo que falta es usarlo (filas 28, 33, 36, 37, 43, 44, 50, 56, 61, 62, 73, 78, 82). |
| 5 | Favicon e ícono de app (ticket tinta, visto crema, cuadro coral) | Lib | `public/icono.svg`, `public/apple-icon.png` | Alineado | Cambiados en la rama; no se comparó píxel a píxel. |
| 6 | Regla global de títulos: `h1,h2,h3` en display 400, −0,01 em, `em` en cursiva `--ui-brand-text` | Todas | `globals.css:193-199` y `:502-511` | Desalineado | La regla base está bien, pero la capa `utilities` (`:503`) fuerza `letter-spacing: var(--ui-tracking-display)` = −0,03 em en todo H1 de la app. El libro pide −0,01 em. Quitar o bajar a −0,01 em. Revisar también `--ui-tracking-hero` (−0,045 em). |

### 2.2 Navegación y marco

| # | Componente | Pantallas (celular / escritorio) | Archivo(s) del repo | Estado | Qué cambia |
|---|---|---|---|---|---|
| 7 | Encabezado de la app. Celular: logo + avatar de iniciales (Ini), o «volver» 44 px + título Figtree 700 16 px + pasos (Pre, Equ, Ver, Car), o título + «+ Nuevo» píldora tinta 36 px (Seg). Escritorio: no hay, lo reemplaza la barra lateral | Ini, Pre, Equ, Ver, Car, Seg / no | `marco/Encabezado.tsx`, `marco/MarcoSitio.tsx` | Desalineado | Hoy es una barra con borde inferior, logo y enlaces «Nuevo · Mis casos · Cómo funciona». «Mis casos» lleva borde `border-control` y fondo papel; la maqueta no usa bordes en navegación. Falta la variante de subpantalla con «volver». |
| 8 | Barra de pestañas inferior: Inicio, Mis casos, Equipo. Ícono 22 px + texto 12 px (800 activo, 600 inactivo), fondo papel al 60 %, filete superior 1 px | Ini, Seg / no | No existe | Falta | Componente nuevo en `marco/`. El inactivo va en `--ui-muted` (la maqueta usa #8C8577, que no pasa AA). |
| 9 | Barra lateral de escritorio: 260 px, logo, «+ Nuevo reclamo» píldora tinta 46 px, 3 enlaces de 44 px con radio 14 (activo: papel + 800 + sombra 1 px), tarjeta de usuario abajo | no / E-Ini, E-Caso, E-Carta, E-Seg | No existe | Falta | Componente nuevo. Cambia el ancho útil de todas las pantallas (hoy `max-w-[1120px]` centrado). Es el cambio estructural más grande. |
| 10 | Nav de la landing: fija, transparente, vidrio crema al hacer scroll; enlaces 15 px 600 `--ui-muted`; CTA «Probar el piloto» tinta 42 px | Lan (enlaces ocultos bajo 720 px) | `marco/Encabezado.tsx` (compartido) | Falta | La landing usa el mismo encabezado de la app. Decidir si la landing lleva su propia nav (sección 5). |
| 11 | Avatar de usuario con iniciales (36 px, tinte coral) y saludo «Hola, Mariana» | Ini / barra lateral | No existe | Falta | La app no tiene cuentas ni conoce el nombre antes de aprobar. Ver sección 5. |
| 12 | Insignia contador de «Mis casos» («3»): 12 px 800, tinte `--ui-turn-bg`, texto `--ui-turn-fg` | no / barra lateral | `marco/Encabezado.tsx:46` | Desalineado | Hoy `bg-accent text-on-accent` (coral sólido). Pasar a tinte + texto de estado. |
| 13 | Indicador de pasos: 4 segmentos de 18×5 px, radio 4, hechos y actual en tinta, resto tinta al 15 % | Pre / no | `BarraPasos.tsx` | Desalineado | El paso actual va en `bg-accent`; en la maqueta va en tinta. En escritorio muestra nombres bajo cada barra (la maqueta no). Cambio chico. |
| 14 | Pie: una línea, 14 px, texto secundario, «Reclamo Listo · Piloto en México» y «No reemplaza asesoría legal.» | Lan | `marco/Pie.tsx`, `acciones/MarcoAccion.tsx` (copia) | Desalineado | Enlaces en `text-primary font-bold` con filete superior. Simplificar a una línea; los textos legales no se tocan. Las pantallas de la app en maqueta no muestran pie. |
| 15 | Enlace «volver» (chevron en botón de 44 px; en escritorio «← Pantalla 55" · Coppel» 14 px 700) | Pre, Equ, Ver, Car / E-Carta | No existe | Falta | Parte de la fila 7. |

### 2.3 Botones, insignias y campos

| # | Componente | Pantallas (celular / escritorio) | Archivo(s) del repo | Estado | Qué cambia |
|---|---|---|---|---|---|
| 16 | Botón principal: píldora tinta, Figtree 700 17 px, 52 px mínimo (56 px en las maquetas de celular, 54 en escritorio) | Todas | `globals.css` `.rl-btn--primary`, `ui/Boton.tsx`, `ui/clasesBoton.ts` | Alineado | Coincide con el libro. |
| 17 | Botón secundario: papel, borde `--ui-control` 2 px (libro). Las maquetas lo dibujan sin borde, con sombra de 1 px o fondo crema | Ini, Car / E-Ini, E-Carta | `.rl-btn--secondary` | Alineado | Coincide con el libro. La versión sin borde de las maquetas baja el contraste del control; ver sección 5. |
| 18 | Botón fantasma: transparente, tinta, subrayado con desplazamiento 4 px | Lib («Cambiar algo») | `.rl-btn--ghost` | Desalineado | Hoy va sin subrayado y con hover `--ui-primary-soft`. Agregar subrayado. |
| 19 | «Aprobar y enviar»: tinta con anillo coral de 4 px al 30 % | Car / E-Carta, Lib | `globals.css` `.rl-btn--aprobar` (`:247-265`), `aprobacion/AccionAprobar.tsx` | Desalineado | La forma está bien. El anillo usa `rgb(255 122 89 / …)` fijo en 5 líneas (`:146-148`, `:251`, `:255`); en oscuro el coral es #FF8A6B. Pasar a `color-mix(in srgb, var(--ui-accent) 30%, transparent)`. |
| 20 | Chip de estado: 32 px, relleno 0 14 0 10, 14 px 700, ícono 16. Palabras: Preparando, Te toca a ti, Enviado, Resuelto, Con un problema | Lib, Lan, E-Caso | `.rl-chip`, `ui/ChipEstado.tsx` | Desalineado | Colores iguales. Alto 30 px y relleno 0 12 0 9 (libro: 32 y 0 14 0 10). «En preparación» en vez de «Preparando». |
| 21 | Píldoras de respuesta rápida: 40 px, 14 px 700; elegida en tinta, resto papel con sombra 1 px | Pre / no | No existe | Falta | Componente nuevo (`ui/`). Ver fila 38. |
| 22 | Control segmentado «Tono amable / Tono firme»: contenedor píldora papel con relleno 4 px; activo tinta 40 px | Car / E-Carta, Lan | No existe | Falta | No hay selector de tono en el repo (no hay ninguna coincidencia de «firme» en `src`). Es lógica nueva: ver sección 5. |
| 23 | Opción tipo radio en tarjeta: radio 20 px (16 en panel de escritorio), elegida con anillo de 2 px tinta, punto de 20 px con borde 6 px | Ver / E-Caso, E-Carta | `acciones/OpcionConfirmar.tsx`, `vuelo/OpcionVuelo.tsx`, `entrada/PreguntaTipo.tsx:17` | Desalineado | `OpcionConfirmar`: `rounded-[14px] border-2`, radio nativo con `accent-color`, título `font-display font-bold`. `PreguntaTipo`: `rounded-md border-[1.5px] border-control`. Unificar en un componente de 20 px de radio y título en Figtree 700. |
| 24 | Rótulo en mayúsculas (eyebrow): 13 px 700, espaciado .12 a .14 em, texto secundario | E-Ini, Lan | `caso/Kicker.tsx` | Alineado | Espaciado .06 em; subir a .12 em es opcional. |
| 25 | Píldora «en vivo»: punto de 7-8 px con halo + texto 13 px («El equipo está trabajando», «Piloto en México · …») | no / E-Caso, Lan | `caso/ALaVez.tsx` (parecido) | Falta | `ALaVez` usa `prep-bg`; la maqueta usa el verde de `done`. Se puede derivar de `.rl-chip--done`. |
| 26 | Campo de texto: papel, borde 1,5 px `--ui-control`, radio 10, 52 px, etiqueta 700 | Lib | `.rl-input`, `.rl-textarea`, `ui/Campo.tsx` | Alineado | Nada. |
| 27 | Resaltado ámbar (`mark`): degradado desde el 55 % en `--ui-primary-soft` | Car, E-Caso, E-Carta, Lan, Lib | No existe como utilidad (`.rl-gain` es parecido, solo para cifras) | Falta | Agregar regla `mark`/`.rl-mark` en `globals.css`. Dentro de la carta (forzada a claro) usar el ámbar claro. |
| 28 | Nota de agente: franja con tinte del agente (radio 18-22), personaje 40-58 px sin círculo y «**Nombre:** frase» 14 px | Ver, Car, Seg / E-Seg (dos) | No existe | Falta | Componente nuevo `marca/NotaAgente.tsx`. Es el patrón que más repite las maquetas. |
| 29 | Fila clave-valor punteada: etiqueta secundaria a la izquierda, valor 700 a la derecha, separador `1px dashed` | Pre / E-Caso («Datos del caso»), E-Seg («Plazos») | `ResumenHechos.tsx`, `caso/TusPlazos.tsx`, `plazos/ResumenCompra.tsx` | Desalineado | Hoy son `dl` en rejilla de 2 columnas sin separadores, o una tarjeta por plazo. Unificar en una lista con separador `border-dashed border-line`. |
| 30 | Clases del MVP: `.boton`, `.boton-secundario`, `.boton-icono`, `.enlace`, `.bloque`, `.bloque-titulo`, `.aviso-ambar`, `.aviso-rojo` y alias `--color-acento/tinta/papel/borde/ambar/rojo` | — | `globals.css:426-468` y `:57-70` | Sobra, parece obsoleto | Ya toman los tokens nuevos, pero duplican `.rl-btn`. Migrar sus usos y borrarlas al final. |
| 31 | `.rl-mic` (botón de micrófono de 72 px) y `.rl-steps` | — | `globals.css:327-329`, `:323-325` | Sobra, parece obsoleto | `.rl-mic` no tiene ningún uso en `src`; `.rl-steps` solo en `ui/TarjetaEquipo.tsx`, que tampoco se usa. |

### 2.4 Entrada (Inicio)

| # | Componente | Pantallas (celular / escritorio) | Archivo(s) del repo | Estado | Qué cambia |
|---|---|---|---|---|---|
| 32 | Título de inicio «¿Qué te *pasó* hoy?»: serif 46 px / 86 px, interlineado 1 / .95, con saludo arriba y bajada de 18 px en escritorio | Ini / E-Ini | `entrada/EntradaUnica.tsx:196`, `EntradaUnica.module.css:68-80` | Desalineado | Texto actual: «Sube una foto. Nosotros hacemos el trámite.», sin cursiva. `.tituloHeroe` declara `font-weight: 800`, tracking −0,045 em y tope de 60 px en escritorio. El rótulo de arriba (`.rotulo`) va en mono mayúsculas `--ui-primary`; la maqueta no lo tiene. |
| 33 | Tarjeta de entrada única. Celular: papel, radio 28, sombra larga, Escucha de 92 px asomado arriba a la derecha, etiqueta «Escucha», frase de 17 px, botón tinta «Tomar foto de la boleta» 56 px y dos píldoras crema de 48 px («Hablarlo», «Escribirlo»). Escritorio: caja de texto con ejemplo, píldoras «Subir boleta» y «Hablar» de 44 px y «Empezar →» tinta 48 px | Ini / E-Ini | `entrada/EntradaUnica.tsx:222-292`, `EntradaUnica.module.css:109-117`, `entrada/ZonaFoto.tsx`, `ZonaFoto.module.css` | Desalineado | Radio `--ui-radius-md` (14) → 28. Sin personaje. Lleva `rl-glow` detrás (la maqueta de celular no tiene luz). La zona de arrastre es una caja `--ui-surface-2` con borde `--ui-control` y radio 10; en la maqueta es un botón. Divisor «o escríbelo» y textarea siempre visibles; en la maqueta de celular son opciones. |
| 34 | Hablar (voz): píldora «Hablarlo» / «Hablar», o botón redondo de 40 px con tinte coral | Ini, Pre / E-Ini | `GrabadorVoz.tsx` | Desalineado | Usa clases del MVP: `boton-icono` (borde 2 px `border-primary`), `rounded-2xl`, `border-rojo-borde bg-rojo-suave`, `border-acento bg-acento-suave`. Pasar a píldora y a los tokens de estado (`--ui-rec`, `done`). |
| 35 | Lectura de la foto (miniatura, línea de escaneo, chip «leyendo»/«leída», señales) | no aparece | `entrada/ZonaFoto.tsx:120-170`, `ZonaFoto.module.css:38-86` | Sobra, se queda con estilo nuevo | La maqueta salta de la foto a «Ya leí tu boleta». Mantener; la línea de escaneo usa `var(--ui-maiz, #E9A93A)` (color de respaldo fijo). Podría ir con el Lector al lado. |
| 36 | Fila de caras: 5 círculos de 34 px superpuestos (−9 px), cada uno con el tinte de su agente y borde crema de 2 px, + «Tu equipo de 6 agentes está listo para tu caso.» | Ini / Lan (3 caras, «Seis agentes, un solo caso») | No existe | Falta | Componente nuevo `marca/FilaEquipo.tsx`. |
| 37 | Órbita del equipo: anillo punteado, resplandor coral, tarjeta «Tu caso» al centro (radio 24) y 6 personajes en discos de papel de 86-94 px; el activo con anillo de 4 px de su color | no / E-Ini, Lan (animada, con mensaje del agente y 6 puntos de avance) | No existe (lo más cercano: `landing/TableroDemo.tsx`) | Falta | Componente nuevo. En la landing gira y sigue el puntero; necesita versión quieta con `prefers-reduced-motion`. |
| 38 | «Tus casos» en inicio: título serif 26 px + «Ver todos», tarjeta con tinte del estado (radio 22), ícono en cuadro de 46 px radio 14, insignia «42 días». Escritorio: «Casos recientes», 2 tarjetas con tinte | Ini / E-Ini | No existe en inicio (`misCasos/FilaCaso.tsx` vive en `/mis-casos`) | Falta | Reusar los datos de `useCasosGuardados` en el inicio. |
| 39 | Cuenta regresiva para deshacer | no aparece | `entrada/BarraDeshacer.tsx` | Sobra, se queda con estilo nuevo | Título `font-display font-bold` → 400. El botón pisa `.rl-btn` con clases sueltas. |
| 40 | «¿Qué es esta foto?» y avisos de país | no aparece | `entrada/PreguntaTipo.tsx` | Sobra, se queda con estilo nuevo | H1 `font-bold` sin cursiva; opciones según fila 23; el círculo con ícono gris puede ser el Lector. |
| 41 | «Qué puedes traer» (lista con íconos) | Lan («Para qué sirve», fila 80) | `entrada/EntradaUnica.tsx:316-345` | Sobra, se queda con estilo nuevo | Ítems `rounded-md border`; pasar al estilo de la rejilla de casos de la landing. |
| 42 | Formulario clásico (bandera `ENTRADA_UNICA` apagada) | no aparece | `FormularioRelato.tsx`, `SelectorFoto.tsx`, `(sitio)/page.tsx:299-322` | Sobra, parece obsoleto | Todo con clases del MVP (`rounded-xl border-borde bg-papel`, `boton`). Confirmar si la bandera sigue viva antes de invertir en él. |

### 2.5 Pregunta

| # | Componente | Pantallas (celular / escritorio) | Archivo(s) del repo | Estado | Qué cambia |
|---|---|---|---|---|---|
| 43 | Tarjeta «Ya leí tu boleta»: papel, radio 26, Lector de 58 px en círculo ámbar, etiqueta «Lector» 12 px 800, título serif 24 px, 4 filas punteadas con visto verde de 16 px | Pre / (E-Caso lo muestra como «Datos del caso») | `entrada/ZonaFoto.tsx` (estado leída), `caso/LoQueNosDiste.tsx`, `ResumenHechos.tsx` | Desalineado | No hay tarjeta con personaje: hoy es un chip «leída», un resumen en negrita y píldoras grises. `LoQueNosDiste` dibuja un ticket falso con 7 radios sueltos (`rounded-[2px]`, `rounded-[8px]`). |
| 44 | Burbuja de pregunta: avatar de 48 px con tinte + burbuja de papel con radio 20/20/20/6, etiqueta del agente y pregunta de 16 px | Pre / (E-Caso y Lan usan la variante de hilo, fila 50) | No existe (`vuelo/PreguntasVuelo.tsx`, `cobros/PreguntasCobro.tsx`, `cobros/PreguntaReconoce.tsx` preguntan en formato formulario) | Falta | Componente nuevo `marca/BurbujaAgente.tsx`. Sirve para dar estilo nuevo a las preguntas de vuelo y cobros sin tocar su lógica. |
| 45 | Campo «O escríbelo con tus palabras…»: píldora de papel de 50 px con botón de micrófono de 40 px | Pre / no | No existe (`.rl-textarea`) | Falta | Variante del campo. |

### 2.6 Equipo y caso

| # | Componente | Pantallas (celular / escritorio) | Archivo(s) del repo | Estado | Qué cambia |
|---|---|---|---|---|---|
| 46 | Título de pantalla: serif 400, 40 px en celular, 40-48 px en escritorio, interlineado 1, una palabra en cursiva; bajada de 15 px | Equ, Ver, Seg / E-Caso, E-Carta, E-Seg | `caso/TituloPantalla.tsx`, más 30 H1 sueltos en pantallas | Desalineado | `text-3xl font-bold tracking-[-0.02em] lg:text-4xl` (28/34 px; 44 px desde 1024 por la regla global). Subir a 40 px en celular, quitar `font-bold` y tracking, y aceptar un `destacado` para el `<em>`. Los H1 que no usan `TituloPantalla` repiten las mismas clases a mano. |
| 47 | Tarjeta de agente. Libro: papel, borde 1 px, radio 20, avatar de 44 px con tinte y personaje de 40, nombre serif 21 px, oficio 14 px, chip a la derecha; activa con borde coral de 4 px a la izquierda. Maqueta de celular: fila de 20 px de radio sin borde, avatar 46, nombre Figtree 700 15 px; lista con visto verde de 22 px; activa con tinte del agente y anillo de 2 px; en espera al 55 % | Equ / Lib, Lan | `TarjetaAgente.tsx`, `globals.css` `.rl-agent*` | Desalineado | Base correcta (personaje, tinte, serif 21). Cambios: (a) `.is-done .rl-av` (`globals.css:320`) pisa el tinte del agente con `--ui-done-bg`; (b) la activa usa vidrio (`--ui-glass` + `backdrop-filter`) y órbita, que ni el libro ni la maqueta tienen: el libro pide borde coral; (c) los pasos usan `text-primary uppercase` y cuadros `rounded-sm`; (d) avisos con `.aviso-ambar/.aviso-rojo` del MVP. |
| 48 | Indicador «escribiendo» (3 puntos de 5 px que saltan) | Equ / E-Caso, Lan | No existe (`caso/ALaVez.tsx` tiene 2 puntos que laten) | Falta | Detalle chico dentro de la tarjeta o burbuja activa. |
| 49 | Encabezado del caso: H1 serif 40 px con «producto · tienda» + píldora en vivo | (barra superior en celular) / E-Caso | `EncabezadoCaso.tsx`, `suscripcion/EncabezadoSuscripcion.tsx` | Desalineado | `font-display text-lg font-bold` (18 px). En escritorio debe ser el H1 de la pantalla. |
| 50 | Hilo «Lo que hizo tu equipo»: tarjeta de papel (radio 28), cada mensaje con personaje de 40 px en círculo con tinte y burbuja crema de radio 4/18/18/18, nombre 12,5 px 800, datos en `mark` | no / E-Caso, Lan (con burbuja de la persona en tinta y «Ver de nuevo») | `HistorialTraspasos.tsx`, `caso/LineaResumen.tsx`, `caso/IndiceEtapas.tsx` | Desalineado | Hoy es una lista de texto con `IconoAgente` (lucide de 16 px) y flechas. Pasar a burbujas con `Personaje`. El ícono de herramienta solo se justifica bajo 24 px (regla del libro). |
| 51 | Marcador «N de 7 listos» + segmentos + frase «Ahora…» | Lan (6 puntos bajo la tarjeta del héroe) | `caso/MarcadorEquipo.tsx` | Sobra, se queda con estilo nuevo | En celular es una barra pegajosa de vidrio. En la landing los puntos toman el color de cada agente; aquí van en tinta y `--ui-live`. |
| 52 | Etapas del equipo (riel, número de etapa, «los dos a la vez», tablero ancho con índice) | no aparece | `EtapaEquipo.tsx`, `TableroEquipo.tsx`, `caso/TableroEquipoAncho.tsx`, `caso/IndiceEtapas.tsx`, `caso/NumeroEtapa.tsx`, `caso/ALaVez.tsx` | Sobra, se queda con estilo nuevo | La maqueta muestra una lista plana de 6. La agrupación por etapas es parte de cómo corre el caso: se conserva, con las tarjetas de la fila 47. |
| 53 | Botón de sonido | no aparece | `sonido/BotonSonido.tsx` | Sobra, se queda con estilo nuevo | `rounded-md`; pasar a círculo de 44 px. |
| 54 | Tarjeta de equipo genérica con ícono | — | `ui/TarjetaEquipo.tsx` | Sobra, parece obsoleto | No la importa nadie. Usa un ícono de lucide en vez de `Personaje`. Borrar. |
| 55 | Emojis de agente (`AGENTES[x].icono`: 🧭 🧾 🎧 ⚖️ 🔎 ✍️ ✅) | — | `textos.ts:16-24`; usados en `suscripcion/TarjetaSuscripcion.tsx:39` y `suscripcion/TableroSuscripcion.tsx:77` | Sobra, parece obsoleto | La spec (§5) ya pide reemplazarlos. Cambiar por `Personaje` y quitar el campo. |

### 2.7 Veredicto

| # | Componente | Pantallas (celular / escritorio) | Archivo(s) del repo | Estado | Qué cambia |
|---|---|---|---|---|---|
| 56 | Tarjeta de veredicto: fondo `--ui-done-bg`, radio 30, Derechos de 104 px asomado (86 en escritorio), etiqueta «Derechos revisó la ley», título serif 40/48 px «Sí, tienes *derecho* a reclamar.», explicación de 15,5 px | Ver / E-Caso | No existe (`BloqueLey.tsx`, `FichaNorma.tsx` dentro de `aprobacion/Plegable.tsx`) | Falta | Componente nuevo. No requiere una pantalla nueva: puede ir arriba en la aprobación con los datos que ya trae `derecho`. Ver sección 5 sobre el orden del flujo. |
| 57 | Contador de plazo con barra: «42 días» serif 38/46 px, «vence el 23 ene 2027» 13 px, barra de 8 px (fondo `--ui-surface-2`, relleno verde del agente Derechos) | Ver / E-Caso; E-Seg («7 días» serif 40 sin barra) | No existe (`caso/TusPlazos.tsx`, `plazos/TarjetaPlazo.tsx`, `plazos/ItemPlazo.tsx` muestran texto y chip) | Falta | Componente nuevo `ui/ContadorPlazo.tsx`. La barra es decorativa (`aria-hidden`): la cifra va en texto. |
| 58 | Selector «¿Qué quieres pedir?» (cambio o devolución) | Ver / E-Caso, E-Carta | No existe | Falta | Hoy la persona no elige: lo decide el relato. Es cambio de lógica (sección 5). |
| 59 | Nota «Nada se envía sin tu aprobación.» centrada, 13 px | Ver / E-Caso | `entrada/textosEntrada.ts` (`FRASE_APROBACION`), `aprobacion/AccionAprobar.tsx:43` | Alineado | El texto ya existe con otra redacción; no se cambia. |
| 60 | Bloques de ley, canal y hechos en plegables | no aparece | `BloqueLey.tsx`, `FichaNorma.tsx`, `BloqueCanal.tsx`, `TituloBloque.tsx`, `aprobacion/Plegable.tsx` | Sobra, se queda con estilo nuevo | Texto legal intacto. `FichaNorma`: `rounded-xl border-l-4 border-l-acento bg-fondo`; `BloqueCanal`: `rounded-xl border-borde`, `text-acento-fuerte`; `TituloBloque`: `.bloque-titulo` en mayúsculas. Migrar a `--ui-*` y radio 20. |

### 2.8 Carta y aprobación

| # | Componente | Pantallas (celular / escritorio) | Archivo(s) del repo | Estado | Qué cambia |
|---|---|---|---|---|---|
| 61 | Hoja de carta: blanca en los dos modos, radio 8, sombra larga, texto serif 16-18 px (23 px en escritorio), línea «Para: … / fecha» de 12-13 px, datos en `mark` ámbar, leve giro (−0,4° a −0,8°), Revisor (o Redactor) de 66-96 px asomado arriba a la derecha | Car / E-Carta, Lan, Lib | `ui/HojaPapel.tsx`, `HojaCarta.tsx`, `.rl-paper`, `.rl-carta-3d` | Desalineado | Blanca y con Source Serif: bien según el libro. Cambia: radio 6 → 8; sin personaje; sin resaltado de datos; la fecha lleva un filete `border-primary` de 1,5 px que no está en la maqueta; entrada en 3D (`rl-carta-entra`) en vez del giro leve. |
| 62 | Sello de revisión: nota del Revisor con tinte azul («comparé lo marcado en amarillo con tu boleta»). Escritorio: tarjeta con tinte, personaje de 46 px y 3 líneas con visto | Car / E-Carta, Lan («checks») | `HojaCarta.tsx:40-51` | Desalineado | Hoy es una línea `text-done-fg` con ícono `ShieldCheck`. Pasar a `NotaAgente` (fila 28) con el Revisor; el texto se conserva. |
| 63 | «Al aprobar, voy a:» lista numerada en tarjeta de papel | no / E-Carta | No existe (`PasosEnvio.tsx` muestra el avance durante el envío) | Falta | Tarjeta informativa. `PasosEnvio` usa `rounded-2xl border-borde bg-papel` y `bg-acento`: migrar. |
| 64 | Barra de acción: «Cambiar algo» (secundario) + «Aprobar y enviar» (principal) en una fila; en escritorio apilados en el panel derecho | Car / E-Carta | `PantallaAprobacion.tsx:269-300`, `aprobacion/AccionAprobar.tsx` | Desalineado | «Editar la carta» y «Ver PDF» van como fantasmas bajo la hoja, y la barra fija solo tiene el principal. Mover «Editar la carta» a la barra como secundario. El título de la pantalla («Tu reclamo está listo. Revísalo.») lleva `font-bold` y no tiene cursiva. |
| 65 | Tarjeta «Te toca a ti» con nombre y correo | Lib (tarjeta con borde coral) | `aprobacion/TarjetaTuTurno.tsx`, `ui/Tarjeta.tsx` (`turno`) | Sobra, se queda con estilo nuevo | Las maquetas no muestran dónde se piden nombre y correo. El borde izquierdo de 4 px en `--ui-live` coincide con el libro. Lleva `rl-glow` detrás: decidir si se queda (sección 5). |
| 66 | Editor de carta, aviso de país, enlace del caso, copiar | no aparece | `aprobacion/EditorCarta.tsx`, `aprobacion/PaisSinCerteza.tsx`, `caso/EnlaceCaso.tsx`, `BotonCopiar.tsx` | Sobra, se queda con estilo nuevo | `EditorCarta` h2 `font-bold`; `BotonCopiar` usa `.boton-secundario` por defecto. |

### 2.9 Seguimiento, enviado y Mis casos

| # | Componente | Pantallas (celular / escritorio) | Archivo(s) del repo | Estado | Qué cambia |
|---|---|---|---|---|---|
| 67 | Línea de tiempo. Celular: vertical en tarjeta de papel (radio 26); punto hecho de 22 px verde sólido con visto blanco y tramo verde; punto actual coral con aro de tinte de 5 px; futuros con borde de 2 px; título 15 px 700 y detalle 13 px. Escritorio: horizontal, 4 columnas, puntos de 26 px | Seg / E-Seg | `LineaTiempo.tsx`, `suscripcion/LineaTiempoSuscripcion.tsx` (copia) | Desalineado | Puntos de 28 px con ícono (campana, documento); hecho en `done-bg/done-fg` (suave, no sólido); el tramo siempre `bg-line`; sin variante horizontal. Dos copias del mismo componente. |
| 68 | Tarjeta «¿Ya te respondió Coppel?»: fondo tinta, texto papel, radio 26, título serif 26-30 px, dos píldoras de 46 px (papel sólido y papel al 12 %) | Seg / E-Seg | `PantallaSeguimiento.tsx`, `PantallaEnviado.tsx:91` | Desalineado | Hoy es una `Tarjeta turno` con chip y dos `Boton`, y en «enviado» un enlace de texto. Pasar a tarjeta invertida (`bg-primary text-on-primary`); en oscuro queda crema con texto tinta. |
| 69 | Pantalla «enviado»: título «Tu carta va *en camino*.» con rótulo del caso arriba | Seg / E-Seg | `PantallaEnviado.tsx` | Desalineado | Título «Listo. Tu reclamo fue enviado.» sin cursiva. Disposición 7/5 con cifra «en juego» y tarjeta «El correo que salió»; la maqueta pone línea de tiempo, plazos y pregunta. |
| 70 | Cifra «en juego» | no aparece (lo más cercano: «7 días» serif 40) | `PantallaEnviado.tsx:46`, `.rl-gain` | Sobra, se queda con estilo nuevo | `font-display font-extrabold tracking-display` → 400 y −0,01 em. |
| 71 | Lista de casos. Escritorio: columna de 380 px, fila con radio 22, cuadro de iniciales de 46 px (radio 14) con tinte del estado, título 16 px 700, estado 13,5 px, insignia 12 px 800 con tinte; la elegida con papel y anillo de 2 px tinta; detalle a la derecha | (tarjeta de inicio) / E-Seg | `misCasos/PantallaMisCasos.tsx`, `misCasos/FilaCaso.tsx` | Desalineado | Tabla de tarjetas con cabecera de columnas en mayúsculas y botón «Abrir»; sin cuadro de iniciales; sin vista maestro-detalle. H1 «Mis casos» `font-bold` 28/34 (maqueta: serif 48). |
| 72 | Insignias de estado de la lista («En curso», «Resuelto», «Borrador», «42 días») | Ini / E-Seg | `ui/ChipEstado.tsx` | Alineado | Se resuelven con el chip actual; la maqueta los dibuja sin ícono, pero el libro exige ícono y palabra. |
| 73 | Pantallas de estado sin maqueta: resuelto, error, escalado a Profeco | Seg las nombra en la línea de tiempo | `PantallaResuelto.tsx`, `PantallaError.tsx`, `PantallaEscalado.tsx`, `TextoEscalamiento.tsx`, `escalamiento/*` | Sobra, se queda con estilo nuevo | Son tarjetas con chip y `TituloPantalla`. Propuesta: sumar un personaje (Revisor en resuelto, Detective en escalado, Coordinador en error) y título con cursiva. |
| 74 | Recuperar casos por correo y quitar del dispositivo | no aparece | `misCasos/FormularioMisEnlaces.tsx`, `misCasos/QuitarDeEsteDispositivo.tsx` | Sobra, se queda con estilo nuevo | H2 `font-display font-bold` → 400. |

### 2.10 Landing

| # | Componente | Pantallas (celular / escritorio) | Archivo(s) del repo | Estado | Qué cambia |
|---|---|---|---|---|---|
| 75 | Héroe: píldora «Piloto en México», H1 «Un equipo que *pelea* tu reclamo por ti.» (54 a 112 px), bajada de 19 px, CTA tinta + CTA claro, fila de caras; a la derecha la órbita (fila 37) | Lan: 1 columna / 2 columnas desde 980 px | `entrada/EntradaUnica.tsx` (modo `heroe`) | Desalineado | En el repo el héroe es la entrada misma. Ver filas 32, 33 y 37, y la decisión de la sección 5. |
| 76 | Manifiesto: párrafo serif de 34 a 64 px que se «enciende» palabra a palabra al hacer scroll, con una palabra en cursiva | Lan | No existe | Falta | Con movimiento reducido queda todo encendido. |
| 77 | Encabezado de sección: eyebrow + H2 serif `clamp(40px, 5.6vw, 72px)` con cursiva + bajada de 19 px | Lan | `landing/EncabezadoSeccion.tsx`, `landing.module.css:25-36` | Desalineado | `.h2 { font-weight: 800; letter-spacing: -0.03em }`, 34/56 px, sin eyebrow ni `<em>`. `.h3` y `.numero` en `800 … var(--ui-font-display)`. |
| 78 | Tarjetas del equipo: 6 tarjetas con tinte del agente, radio 28, personaje de 118 px, número «01» serif, nombre serif 40 px, rol 14 px 700, descripción y burbuja con su frase; al pasar el cursor se inclinan | Lan: 1 / 2 / 3 columnas | `landing/SeccionEquipo.tsx`, `landing/TableroDemo.tsx`, `landing.module.css:72-167` | Desalineado | Hoy es un tablero de demostración en vidrio (`rl-glass`, radio 14) con tarjetas de radio 10, nombres `700 … font-display`, código en mono y «Mensajero». Al quedar listo, el avatar cambia el personaje por un visto. |
| 79 | Carta con selector de tono y lista de verificación | Lan | `landing/SeccionAprobar.tsx`, `landing.module.css:201-269` | Desalineado | `.botonAprobar` es un rectángulo (`border-radius: var(--ui-radius-sm)`) con `font: 700 18px var(--ui-font-display)` y anillo `rgb(255 122 89 / .28)` fijo. `.turno` radio 10. Sin personaje ni selector de tono. |
| 80 | Rejilla «Para qué sirve»: 6 tarjetas de papel (radio 22) con ícono en cuadro de 42 px con tinte; al pasar el cursor toman el tinte | Lan: 2 / 3 / 6 columnas | `landing/SeccionCaminos.tsx`, `landing.module.css:39-69` | Desalineado | Lista editorial con número de 40-56 px en `800` y fotos `camino-*.avif`. Los textos de cada camino se conservan. |
| 81 | Confianza: 3 columnas con filete superior de 1,5 px en tinta, H3 serif 34 px | Lan | `landing/SeccionLimites.tsx` | Desalineado | Lista «Lo que nunca hacemos» con filetes `--ui-line`. El texto es de alcance legal: no se cambia, solo la forma. |
| 82 | Cierre: bloque tinta de radio 36, los 6 personajes asomados arriba, H2 «Tu reclamo, *listo* hoy.» de 46 a 96 px, botón papel | Lan | `landing/SeccionCierre.tsx`, `landing/BotonSubirFoto.tsx`, `landing.module.css:316-330` | Desalineado | Sin fondo, sin personajes, `.h2Cierre { font-weight: 800; letter-spacing: -0.045em }`. |
| 83 | Textura de papel (grano fijo sobre toda la página, opacidad .35) | Lan | No existe | Falta | Opcional; ver sección 5. |
| 84 | Secciones de la dirección v2 que la landing V3 no trae: código, Deska, seguimiento | no aparecen | `landing/SeccionCodigo.tsx`, `landing/SeccionDeska.tsx`, `landing/SeccionSeguimiento.tsx` | Sobra, se queda con estilo nuevo | Decidir si siguen (sección 5). `SeccionCodigo` (`landing.module.css:189-190`) fija `#1B1A17` y `#F4EEE3`. |
| 85 | Luz y vidrio de la dirección v2 (`rl-glow`, `rl-glass`, `rl-stage`, tokens `--ui-glow-*`, `--ui-glass*`, `--ui-maiz`, `--ui-brasa`) | Solo un resplandor coral detrás de la órbita | `globals.css:336-366`, `tokens.css:144-216`; usados en `EntradaUnica.tsx:223`, `TarjetaTuTurno.tsx:52`, `SeccionAprobar.tsx:36`, `TableroDemo.tsx:82`, `MarcadorEquipo.tsx:49` | Sobra, se queda con estilo nuevo | El libro no menciona vidrio ni luz. Propuesta: quitar el vidrio y dejar un solo resplandor (el de la órbita). |

### 2.11 Flujos fuera de maqueta

| # | Componente | Pantallas (celular / escritorio) | Archivo(s) del repo | Estado | Qué cambia |
|---|---|---|---|---|---|
| 86 | Suscripciones («Cancela a tiempo») | no aparece | `suscripcion/*` (25 archivos), `(sitio)/suscripcion/*` | Sobra, se queda con estilo nuevo | El flujo más atrasado. `TarjetaSuscripcion.tsx`: emoji de agente, `rounded-2xl border-2 bg-papel`, sombra petróleo fija (`:9`), `animate-latir`. `TableroSuscripcion.tsx`: `rounded-2xl border-borde bg-papel`. 13 H1 con `text-[28px] font-bold tracking-[-0.02em]`. Reemplazar `TarjetaSuscripcion` por `TarjetaAgente` con oficio propio. |
| 87 | Vuelos y cobros | no aparece (la landing los nombra en «Para qué sirve») | `vuelo/*` (11), `cobros/*` (13) | Sobra, se queda con estilo nuevo | `vuelo/TarjetaCompensacion.tsx:20`: cifra `font-display font-extrabold text-primary` → 400. `cobros/CartaCobro.tsx:11`: hoja propia (`rounded-sm border-t-4 border-primary bg-paper font-carta`) en vez de `HojaPapel`. `cobros/PasosBanco`, `PlazoBanco`: `rounded-xl`. Preguntas → burbuja de agente (fila 44). |
| 88 | Plazos del consumidor | E-Seg («Plazos», fila 29) | `plazos/*` (10) | Sobra, se queda con estilo nuevo | `TarjetaPlazo`: H3 y fecha en `font-display font-bold`; ícono en círculo `primary-soft` (puede ser Derechos). `PanelPlazos`: H1 `text-[28px] font-bold`. Sumar el contador con barra (fila 57). |
| 89 | Acciones desde el correo, «Cómo funciona», «Privacidad» y páginas `(demo)` | no aparecen | `acciones/*`, `src/app/a/[token]/page.tsx`, `(sitio)/como-funciona/page.tsx`, `(sitio)/privacidad/page.tsx`, `(demo)/**` | Sobra, se queda con estilo nuevo | `acciones/AvisoAccion.tsx:18` y `ConfirmarAccion.tsx:23`: H1 `font-display font-extrabold`. `MarcoAccion` copia encabezado y pie. `como-funciona/page.tsx:101-112`: el equipo con íconos de lucide en círculo gris → `Personaje` con tinte. Las páginas `(demo)` imitan servicios ajenos: no se tocan. |

---

## 3. Por pantalla de la app

Cada lista dice qué componentes de la sección 2 forman la pantalla y en qué estado están.

### 3.1 Landing (`/`, bajo el héroe) · `landing/Landing.tsx`
- Nav propia (10, falta), héroe (75, desalineado), órbita (37, falta), fila de caras (36, falta).
- Manifiesto (76, falta).
- Encabezado de sección (77), tarjetas del equipo (78), carta con tono (79), rejilla de casos (80), confianza (81), cierre (82): todos desalineados.
- Hilo de mensajes (50, desalineado), selector de tono (22, falta), textura (83, falta).
- Secciones sin maqueta: código, Deska, seguimiento (84); luz y vidrio (85).
- Pie (14, desalineado).

### 3.2 Entrada (`/`, héroe) · `entrada/EntradaUnica.tsx`
- Encabezado (7), barra de pestañas (8, falta), barra lateral (9, falta), saludo y avatar (11, falta).
- Título (32), tarjeta de entrada (33), voz (34): desalineados.
- Fila de caras (36), órbita en escritorio (37), «Tus casos» (38): faltan.
- Lectura de la foto (35), cuenta regresiva (39), «Qué puedes traer» (41): se quedan.
- Botón principal (16) y campos (26): alineados.
- Formulario clásico (42): parece obsoleto.

### 3.3 Pregunta · `entrada/PreguntaTipo.tsx`, `vuelo/PreguntasVuelo.tsx`, `cobros/PreguntasCobro.tsx`
- Encabezado con «volver» y pasos (7, 13, 15).
- Tarjeta «Ya leí tu boleta» (43, desalineada), filas punteadas (29, desalineadas).
- Burbuja de pregunta (44), píldoras de respuesta (21), campo con micrófono (45): faltan.
- Opciones en tarjeta (23, desalineadas), «¿Qué es esta foto?» (40, se queda).

### 3.4 Equipo y caso (`/caso/[id]`) · `PantallaCaso.tsx`, `PantallaEquipo.tsx`
- Título de pantalla (46), encabezado del caso (49), tarjeta de agente (47), hilo (50): desalineados.
- Indicador «escribiendo» (48), píldora en vivo (25): faltan.
- Marcador (51), etapas (52), sonido (53): se quedan.
- En escritorio la maqueta suma veredicto (56), contador (57), «Datos del caso» (29) y «Qué vas a pedir» (58) en la misma vista.
- Pasos (13, desalineado), chip de estado (20, desalineado).

### 3.5 Veredicto y aprobación · `PantallaAprobacion.tsx`
- Tarjeta de veredicto (56), contador con barra (57), nota de agente (28), selector de petición (58): faltan.
- Plegables de ley, canal y hechos (60), «Te toca a ti» (65), editor y país (66): se quedan con estilo nuevo.
- Nota de aprobación (59): alineada.

### 3.6 Carta · `HojaCarta.tsx`, `ui/HojaPapel.tsx`, `aprobacion/AccionAprobar.tsx`
- Hoja (61), sello del Revisor (62), barra de acción (64), botón «Aprobar y enviar» (19), fantasma (18): desalineados.
- Selector de tono (22), resaltado `mark` (27), «Al aprobar, voy a:» (63): faltan.

### 3.7 Seguimiento y enviado · `PantallaEnviado.tsx`, `PantallaSeguimiento.tsx`
- Título (69), línea de tiempo (67), tarjeta de pregunta (68), plazos en filas (29): desalineados.
- Nota del Detective y de Derechos (28), contador «7 días» (57): faltan.
- Cifra «en juego» (70), resuelto, error y escalado (73): se quedan.

### 3.8 Mis casos (`/mis-casos`) · `misCasos/PantallaMisCasos.tsx`
- Lista de casos (71, desalineada), insignias (72, alineadas), contador (12, desalineado).
- Vista maestro-detalle de escritorio y nota del Detective: faltan (71, 28).
- Recuperar por correo y quitar del dispositivo (74): se quedan.

### 3.9 Flujos fuera de maqueta
- Suscripciones (86), vuelos y cobros (87), plazos (88), acciones del correo, «Cómo funciona» y «Privacidad» (89).
- Comparten con el resto: título de pantalla (46), tarjeta de agente (47), hoja (61), línea de tiempo (67), opciones (23), filas punteadas (29).

### 3.10 Violaciones de las reglas del encargo

**Colores fijos en vez de `--ui-*`**
- `suscripcion/TarjetaSuscripcion.tsx:9`: `shadow-[0_6px_20px_rgb(15_118_110/0.14)]` (petróleo de la marca 1.0).
- `landing/landing.module.css:189-190`: `background: #1B1A17; color: #F4EEE3`.
- `globals.css:146-148`, `:251`, `:255` y `landing.module.css:267`: `rgb(255 122 89 / …)` en el anillo de aprobar.
- Respaldos fijos dentro de `var()`: `var(--ui-live, #D9542F)` (9 veces en `landing.module.css`) y `var(--ui-maiz, #E9A93A)` (`ZonaFoto.module.css:60`). No se llegan a pintar, pero conviene quitarlos.
- Aceptables: `layout.tsx:21-22` (`themeColor` no admite variables) y `reducirFoto.ts:108` (fondo del lienzo al reducir la foto).
- `rg "text-white|bg-white" src`: sin resultados.

**Coral como color de texto**
- En el código no hay ningún caso (`text-accent`, `color: var(--ui-accent)` ni colores de agente como texto: sin resultados).
- Sí aparece en las maquetas (sección 5, duda 1).

**Títulos que no son Instrument Serif 400 con cursiva**
- Cero títulos con `<em>` o `.rl-em`.
- 82 coincidencias de H1-H3 o `font-display` con `font-bold`, `font-extrabold` o `font-semibold` en 53 archivos. Los que más: `como-funciona/page.tsx` (6), `privacidad/page.tsx` (5), `FormularioRelato.tsx` (3), `entrada/PreguntaTipo.tsx` (3).
- En CSS: `landing.module.css:26`, `:36`, `:51`, `:88`, `:150`, `:253`, `:264`, `:282`, `:320` y `EntradaUnica.module.css:70` declaran 600-800 sobre la familia display.
- Tracking: `globals.css:503-505` (−0,03 em en todo H1), `TituloPantalla.tsx:14` (−0,02 em), `.tituloHeroe` y `.h2Cierre` (−0,045 em).
- No es título pero usa display en negrita: `BarraDeshacer.tsx:63`, `EncabezadoCaso.tsx:22`, `OpcionConfirmar.tsx:42`, `TarjetaCompensacion.tsx:20`, `TarjetaPlazo.tsx:36-40`.

**Agentes sin `Personaje`**
- `suscripcion/TarjetaSuscripcion.tsx:39` y `suscripcion/TableroSuscripcion.tsx:77`: emoji.
- `(sitio)/como-funciona/page.tsx:101-112`: íconos de lucide.
- `ui/TarjetaEquipo.tsx`: ícono de lucide (sin uso).
- `landing/TableroDemo.tsx:130`: al quedar «listo» cambia el personaje por un visto.
- `HistorialTraspasos.tsx:20`: `IconoAgente` de 16 px. Permitido por el libro (bajo 24 px), pero la maqueta del hilo usa personajes de 40 px.
- `landing/SeccionAprobar.tsx`, `HojaCarta.tsx`, `PantallaEnviado.tsx`, `PantallaSeguimiento.tsx`, `PreguntaTipo.tsx`: nombran o representan a un agente sin dibujarlo.

**`prefers-reduced-motion`**
- Cubierto de forma global: `globals.css:482-492` anula animaciones y transiciones, y `tokens.css:140-142` y `:213-216` ponen las duraciones en cero. `TableroDemo`, `Revelar`, `BotonSubirFoto` y `EtapaEquipo` consultan `matchMedia`.
- 34 usos de `animate-spin/pulse/latir/aparecer` no llevan `motion-reduce:` propio; dependen de esa regla global. Funciona, pero un spinner queda congelado en vez de oculto.
- Lo nuevo que venga de las maquetas (órbita con `requestAnimationFrame`, manifiesto, hilo con temporizadores, flotar de personajes) necesita su versión quieta escrita a mano: la regla global no detiene JavaScript.

**Contraste**
- Las maquetas usan #8C8577 para texto secundario chico: da cerca de 3,3:1 sobre crema y no pasa AA. En el repo va `--ui-muted` (#5F594E).

---

## 4. Propuesta de orden para el paso 3

De mayor a menor impacto visual. Un commit por línea. Antes de cada commit: `tsc`, `vitest`, `eslint`; `next build` y `tests/e2e/marca.spec.ts` al cerrar cada bloque.

### Bloque A: base que arrastra a todas las pantallas

| # | Commit | Archivos | Riesgo |
|---|---|---|---|
| A1 | Títulos: quitar tracking −0,03 em global, `TituloPantalla` a 40 px sin `font-bold` y con prop para la palabra en cursiva | `globals.css`, `caso/TituloPantalla.tsx` | Bajo. Puede mover saltos de línea en títulos largos; revisar EV-34 y capturas. |
| A2 | Pasar los H1 sueltos a `TituloPantalla` y marcar la palabra en cursiva en cada uno | ~30 archivos (aprobación, entrada, suscripción, cobros, vuelo, plazos, páginas) | Medio. Son muchos archivos; las pruebas que buscan títulos por texto pueden fallar si el `<em>` parte el nodo. Elegir la palabra es decisión de contenido (duda 6). |
| A3 | Utilidades nuevas: `mark`/`.rl-mark`, anillo de aprobar con `color-mix`, fantasma subrayado, chip a 32 px, quitar respaldos fijos | `globals.css`, `landing.module.css`, `ZonaFoto.module.css` | Bajo. |
| A4 | Componentes de marca nuevos, sin usarlos todavía: `NotaAgente`, `BurbujaAgente`, `FilaEquipo`, `ContadorPlazo`, opción en tarjeta, fila punteada | `marca/*`, `ui/*` | Bajo. Con pruebas propias de contraste en claro y oscuro. |

### Bloque B: flujo principal del caso

| # | Commit | Archivos | Riesgo |
|---|---|---|---|
| B1 | Entrada: título, tarjeta de 28 px con Escucha, botones de foto, voz y texto, fila de caras | `entrada/EntradaUnica.tsx` y su CSS, `ZonaFoto.*`, `GrabadorVoz.tsx` | Alto. Es la pantalla con más pruebas e2e y con lógica de foto, voz y arrastre. No tocar `motorEntrada.ts`. Si cambia el título, cambian `textosEntrada.ts` y las pruebas que lo leen. |
| B2 | Tarjeta de agente: conservar tinte al quedar lista, borde coral en la activa sin vidrio, pasos y avisos con tokens | `TarjetaAgente.tsx`, `globals.css` (`.rl-agent*`) | Medio. `aria-live` del tablero y EV-33 (axe) dependen de esta tarjeta. |
| B3 | Veredicto y contador de plazo dentro de la aprobación; nota del Detective | `PantallaAprobacion.tsx`, `BloqueLey.tsx`, `FichaNorma.tsx`, `caso/TusPlazos.tsx` | Medio. Solo presentación: los textos de la ley no cambian. El orden en celular afecta a EV-21 (botón visible). |
| B4 | Carta: radio 8, Revisor asomado, datos resaltados, nota del Revisor, barra con «Editar la carta» + «Aprobar y enviar» | `ui/HojaPapel.tsx`, `HojaCarta.tsx`, `aprobacion/AccionAprobar.tsx`, `PantallaAprobacion.tsx` | Medio. Resaltar datos exige saber qué tramos son datos sin alterar el texto de la carta; si no se puede sin lógica nueva, se deja fuera. EV-32 debe seguir pasando. |
| B5 | Seguimiento: línea de tiempo nueva (vertical y horizontal), tarjeta de tinta, plazos en filas, título | `LineaTiempo.tsx`, `suscripcion/LineaTiempoSuscripcion.tsx`, `PantallaEnviado.tsx`, `PantallaSeguimiento.tsx` | Medio. Unificar las dos líneas de tiempo toca el flujo de suscripciones. |
| B6 | Mis casos: filas con cuadro de iniciales e insignia; inicio con «Tus casos» | `misCasos/FilaCaso.tsx`, `misCasos/PantallaMisCasos.tsx`, `entrada/EntradaUnica.tsx` | Medio. La vista maestro-detalle de escritorio queda para después de decidir la navegación. |
| B7 | Hilo «Lo que hizo tu equipo» con burbujas y personajes; encabezado del caso | `HistorialTraspasos.tsx`, `EncabezadoCaso.tsx` | Bajo. |

### Bloque C: navegación

| # | Commit | Archivos | Riesgo |
|---|---|---|---|
| C1 | Barra de pestañas en celular y encabezado de subpantalla con «volver» | `marco/*` | Alto. Cambia el marco de todas las páginas y choca con las barras fijas que ya existen abajo (aprobar, deshacer). Requiere decidir el destino de «Equipo» (duda 3). |
| C2 | Barra lateral en escritorio | `marco/*`, contenedores `max-w-[1120px]` de cada página | Alto. Cambia el ancho útil de todas las pantallas de escritorio; revisar una por una. |

### Bloque D: landing

| # | Commit | Archivos | Riesgo |
|---|---|---|---|
| D1 | Encabezados de sección con eyebrow y cursiva; pesos y tracking del CSS | `landing/EncabezadoSeccion.tsx`, `landing.module.css` | Bajo. |
| D2 | Tarjetas del equipo (6 o 7 con tinte) en lugar del tablero en vidrio | `landing/SeccionEquipo.tsx`, `TableroDemo.tsx` | Medio. Las pruebas de marca ya miran `TableroDemo`. |
| D3 | Cierre oscuro con personajes; rejilla de casos; confianza en 3 columnas | `SeccionCierre.tsx`, `SeccionCaminos.tsx`, `SeccionLimites.tsx` | Bajo a medio. Los textos de límites no cambian. |
| D4 | Carta de la landing: botón en píldora, personaje, nota del Revisor | `SeccionAprobar.tsx` | Bajo. |
| D5 | Órbita del héroe y manifiesto | componentes nuevos | Alto. Animación con JavaScript; exige versión quieta y cuidar el rendimiento en celular. Depende de la duda 2. |

### Bloque E: flujos fuera de maqueta y limpieza

| # | Commit | Archivos | Riesgo |
|---|---|---|---|
| E1 | Suscripciones: `TarjetaAgente` en lugar de `TarjetaSuscripcion`, tablero y pantallas con tokens | `suscripcion/*` | Medio. Es el flujo con más clases del MVP; tiene sus propias pruebas e2e. |
| E2 | Cobros y vuelos: `HojaPapel` en `CartaCobro`, cifras en 400, preguntas como burbuja | `cobros/*`, `vuelo/*` | Medio. |
| E3 | Plazos, acciones del correo, «Cómo funciona» (equipo con personajes), «Privacidad» | `plazos/*`, `acciones/*`, páginas | Bajo. |
| E4 | Estados sin maqueta: resuelto, error, escalado, con personaje | `PantallaResuelto.tsx`, `PantallaError.tsx`, `PantallaEscalado.tsx` | Bajo. |
| E5 | Limpieza: borrar clases del MVP y alias, `.rl-mic`, `.rl-steps`, `ui/TarjetaEquipo.tsx`, emojis de `textos.ts`; decidir luz y vidrio | `globals.css`, `tokens.css`, `textos.ts` | Medio. Solo después de que `rg` no encuentre usos. `FormularioRelato` y `SelectorFoto` dependen de la duda 9. |

---

## 5. Dudas abiertas

1. **Coral y colores de agente como texto en las maquetas.** Todas las maquetas pintan la cursiva del título con #FF7A59 (en Equipo, con #8B6CEB) y las etiquetas de agente con su color («Escucha» #FF7A59, «Lector» #C98A1E, «Derechos» #2E8A5E, «Detective» #A96D24, «Redactor» #6B4FD0). El libro lo prohíbe dos veces («el coral nunca es texto», «el color del personaje no es texto»). Supuesto: manda el libro; la cursiva va en `--ui-brand-text` y la etiqueta del agente en `--ui-text` con 800. ¿O se agregan tokens `--ui-ag-*-text` con contraste AA para las etiquetas?
2. **¿El héroe sigue siendo la entrada?** En el repo la página de inicio es entrada y landing a la vez. En V3 son dos cosas: una landing con CTA («Probar con mi boleta») y una pantalla de inicio de la app («¿Qué te pasó hoy?»). ¿Se separan en dos rutas o se mantiene una sola con el héroe de la app y las secciones de la landing debajo?
3. **Navegación.** ¿Se adoptan la barra de pestañas y la barra lateral? Si es sí: ¿a dónde lleva «Equipo» / «Tu equipo» (hoy no hay página; lo más cercano es «Cómo funciona»)? ¿Dónde quedan «Cómo funciona» y «Privacidad»?
4. **Saludo, avatar y nombre.** Las maquetas muestran «Hola, Mariana», iniciales «MT» y «Mariana Torres · Piloto en México». La app no tiene cuentas y pide el nombre recién al aprobar. ¿Se omite, o se usa el nombre guardado en el navegador cuando existe?
5. **Carta: letra, fondo y giro.** El libro dice hoja blanca (#FFFFFF) y Source Serif 4. Las maquetas la dibujan en papel #FFFCF6, con Instrument Serif y girada. Supuesto: manda el libro (blanca, Source Serif), y el giro se aplica solo si no molesta la lectura ni la edición. ¿De acuerdo?
6. **Textos de títulos.** Las maquetas cambian títulos («¿Qué te pasó hoy?», «Tu carta va en camino.», «Tu equipo está en tu caso.»). El encargo dice no cambiar textos legales, pero no dice nada de los títulos. ¿Se adoptan los de las maquetas o se conservan los actuales y solo se elige la palabra en cursiva? En ambos casos falta la lista de qué palabra destacar en cada título.
7. **Seis o siete agentes, y el Mensajero.** Las maquetas y la landing hablan de «seis agentes» y no muestran al Coordinador ni al Mensajero; el libro tiene siete personajes y la app corre siete más el Mensajero (sin personaje). Además, las maquetas le dan al Detective los plazos y las pruebas, y en la app los plazos son de Derechos y el Detective busca el canal. Supuesto: la app sigue con sus siete y sus oficios reales. ¿El Mensajero necesita personaje?
8. **Piezas que piden lógica nueva.** Selector de tono (amable o firme), selector «¿Qué quieres pedir?», respuestas rápidas de fecha y la pantalla de veredicto antes del equipo no existen en el motor del caso. El encargo dice no cambiar la lógica. ¿Quedan fuera del paso 3, o se abre una spec aparte?
9. **Qué se elimina.** ¿Sigue viva la bandera `ENTRADA_UNICA` apagada (formulario clásico)? ¿Se quitan las secciones de la landing que V3 no trae (código, Deska, seguimiento) y las fotos `public/marca/camino-*`? ¿Se retira la luz y el vidrio de la dirección v2?
10. **Botón secundario y bordes.** El libro lo define con borde `--ui-control` de 2 px (3:1); las maquetas lo dibujan sin borde, con sombra de 1 px al 8-12 %. Lo mismo pasa con tarjetas (borde `--ui-line` en el libro, sombra de 1 px en maquetas). Supuesto: controles con borde del libro; tarjetas con `--ui-line`.
11. **Tamaños del libro contra maquetas.** Botón principal 52 px (libro) o 56/54 (maquetas); nombre del agente en serif 21 px (libro) o Figtree 700 15 px (maqueta de celular); radios de tarjeta 20 (libro) o 22-30 (maquetas). ¿Se agregan tokens de radio 24/28 para las tarjetas protagonistas o todo queda en 20?
12. **Tarjeta activa del agente.** Libro: borde coral. Maqueta de celular: tinte y anillo del color del agente. Maqueta de landing: anillo del color del agente. ¿Cuál queda?
13. **Modo oscuro.** Las maquetas y la landing son solo claras (`color-scheme: light`). Las piezas nuevas (tarjeta de tinta, tintes de agente, veredicto verde) se resolverán con los pares oscuros del libro; conviene que diseño las revise antes de darlas por buenas.
14. **Textura de papel y grano.** La landing lleva un grano fijo con `mix-blend-mode: multiply`. ¿Se adopta también en la app o solo en la landing?

---

## Evaluación por contenido

Fecha: 11-12-2026. Evalúa si cada componente del mapeo (sección 2) es la mejor forma de mostrar su contenido. Solo presentación: ninguna propuesta agrega lógica ni datos que la app no tenga.

**Qué versión se evalúa.** La de destino: maquetas V3 más libro de marca 2.0, con las 14 respuestas de `docs/diseno/decisiones-alineacion.md` ya aplicadas (manda el libro, siete agentes, sin avatar, carta sin giro, sin tono ni «¿Qué quieres pedir?», sin luz ni vidrio). Si el componente no está en las maquetas, se evalúa el del repo con el estilo nuevo.

**Límite del método.** Los puntajes son juicio experto sobre el HTML de las maquetas y el código, no una medición con personas ni con capturas. El puntaje «tras ajuste» es el esperado: se confirma con capturas en claro y oscuro, axe y una prueba con dos o tres personas en la entrada y la aprobación.

### E.1 Rúbrica

Siete criterios, los mismos para todos. Cada uno se puntúa de 1 a 10 y el total es el promedio ponderado, redondeado al medio punto más cercano.

| | Criterio | Peso | Qué se mira |
|---|---|---|---|
| C1 | Claridad del mensaje | 20 % | En tres segundos se entiende qué es y qué dice. La respuesta va antes que el trámite. Palabras de la persona, no del sistema. |
| C2 | Jerarquía y escaneo | 15 % | Lo más importante es lo más grande o lo primero. Resumen antes del detalle. Se puede leer en diagonal. |
| C3 | Claridad de la acción | 15 % | Un solo botón principal. El texto del botón dice lo que pasa. Si el componente no tiene acción, que no parezca tocable ni compita con la acción de la pantalla. |
| C4 | Carga cognitiva | 15 % | Pocas decisiones, pocos niveles de texto, nada que la persona deba recordar o interpretar. |
| C5 | Confianza y transparencia | 15 % | Dice de dónde sale el dato, qué pasa después y qué no pasa. No promete, no inventa datos, distingue lo seguro de lo estimado. |
| C6 | Accesibilidad AA y celular | 10 % | Contraste 4,5:1 en texto y 3:1 en controles, zonas de toque de 44 px, texto de 16 px (14 px en metadatos), estado nunca solo por color, lector de pantalla, movimiento reducido. |
| C7 | Coherencia con la marca | 10 % | Tokens `--ui-*`, coral nunca como texto, serif 400 con cursiva, personajes con nombre, sin adornos de plantilla (tarjetas inclinadas, íconos decorativos, vidrio). |

Escala: **10** no se le ve mejora; **9** es la mejor forma conocida para ese contenido, con detalles; **8** cumple, con mejoras menores; **7** funciona pero tiene un problema claro en un criterio de peso; **6 o menos** no responde a la necesidad del momento o rompe una restricción del encargo.

En las tablas, «C1-C7» son las siete notas en orden. «Opcional» marca mejoras menores en componentes que ya están en 8 o más; «opcional (recomendado)» son las que conviene hacer aunque el componente apruebe.

### E.2 Resultado

- Componentes con puntaje: 82 (no se puntúan los 5 obsoletos ni los 2 que retira la decisión 9).
- Bajo 8: **22**. En 8 o más: 60.
- Promedio actual: **8,15**. Promedio tras los ajustes: **8,96**.
- Mínimo tras los ajustes: 8,5.

| # | Componente | Actual | C1-C7 actual | Tras ajuste | C1-C7 tras ajuste |
|---|---|---|---|---|---|
| 8 | Barra de pestañas inferior | 7,5 | 8·8·7·7·7·7·8 | 9 | 9·9·9·9·9·9·9 |
| 9 | Barra lateral de escritorio | 7,5 | 8·8·6·8·8·8·8 | 9 | 9·9·9·9·9·9·9 |
| 11 | Avatar con iniciales y saludo | 6 | 6·7·5·7·4·8·7 | 9 | 9·9·9·10·9·9·9 |
| 12 | Insignia contador de «Mis casos» | 7,5 | 7·8·8·8·7·7·9 | 9 | 9·9·9·9·9·9·9 |
| 13 | Indicador de pasos | 7 | 6·8·8·8·7·5·8 | 9 | 9·9·9·9·9·10·9 |
| 22 | Control segmentado de tono | 7 | 8·8·7·7·5·8·8 | 9 | 9·9·9·9·9·9·9 |
| 25 | Píldora «en vivo» | 7,5 | 7·8·8·8·7·7·7 | 9 | 9·9·9·9·9·9·9 |
| 33 | Tarjeta de entrada única | 7,5 | 7·8·7·8·7·8·9 | 9,5 | 10·9·10·9·9·9·10 |
| 34 | Hablar (voz) | 7,5 | 8·8·7·8·7·6·8 | 9 | 9·9·9·9·9·9·9 |
| 37 | Órbita del equipo | 7 | 7·7·6·6·7·6·9 | 9 | 9·9·9·8·9·9·9 |
| 38 | «Tus casos» en inicio | 7,5 | 7·8·8·7·7·7·8 | 9 | 9·9·10·9·9·9·9 |
| 45 | Campo «O escríbelo…» con micrófono | 7,5 | 7·8·7·8·7·6·8 | 9 | 9·9·9·9·9·10·9 |
| 52 | Etapas del equipo | 7,5 | 7·7·8·6·8·8·7 | 9 | 9·9·9·9·9·9·9 |
| 57 | Contador de plazo con barra | 7,5 | 7·9·8·8·6·7·9 | 9,5 | 10·10·9·9·10·9·9 |
| 58 | Selector «¿Qué quieres pedir?» | 7,5 | 8·9·7·7·5·9·9 | 9 | 9·9·9·10·9·9·9 |
| 68 | Tarjeta «¿Ya te respondió…?» | 7,5 | 8·9·6·8·7·7·9 | 9 | 9·9·9·9·9·9·10 |
| 71 | Lista de casos | 7,5 | 8·8·8·7·8·7·7 | 9 | 9·9·9·9·9·9·9 |
| 76 | Manifiesto | 7 | 7·7·8·6·7·5·8 | 9 | 9·9·9·9·9·9·9 |
| 78 | Tarjetas del equipo | 7,5 | 8·8·8·6·8·7·7 | 9 | 9·9·9·9·9·9·9 |
| 80 | Rejilla «Para qué sirve» | 7,5 | 8·8·6·8·8·8·7 | 9 | 9·9·9·9·9·9·9 |
| 83 | Textura de papel | 7 | 6·7·8·7·7·6·7 | 9 | 9·9·9·9·9·9·9 |
| 88 | Plazos del consumidor | 7,5 | 8·7·8·6·9·8·8 | 9 | 9·9·9·9·10·9·9 |

De los 22 bajo 8, tres ya salieron por decisión de Daniel (11, 22 y 58): su ficha define qué va en su lugar. Los otros 19 son rediseños de presentación.

### E.3 Tabla por componente

#### Fundamentos

| # | Componente | Contenido y momento | C1-C7 actual | Puntaje actual | Por qué | Puntaje tras ajuste | Ajuste propuesto |
|---|---|---|---|---|---|---|---|
| 1 | Tokens de color | Base de todas las pantallas: fondo, texto y estados. Entender. | 9·9·9·9·9·9·10 | **9** | Pares AA en claro y oscuro; los estados llevan ícono y palabra, no solo color. | **9** | Opcional: ninguno. |
| 2 | Fuentes | Voz visual: serif para la respuesta, Figtree para leer. Entender. | 9·9·9·9·9·8·10 | **9** | Dos familias con papeles claros. Las maquetas bajan datos a 12-13 px, bajo el mínimo del libro (16 px). | **9** | Opcional: fijar piso de 16 px en texto y 14 px en metadatos; nada bajo 14 px. |
| 3 | Logo | Saber en qué app estoy. Confiar. | 9·9·9·9·9·9·10 | **9** | Se lee como texto, «listo» en coral de texto, tamaño mínimo definido. | **9** | Opcional: ninguno. |
| 4 | Dibujo de los 7 personajes | Quién está trabajando en mi caso. Confiar y esperar. | 9·9·9·8·9·9·10 | **9** | Dan cara al trabajo invisible; siempre con nombre en texto; movimiento mínimo. | **9** | Opcional: un solo personaje grande por pantalla; los demás a 40 px o menos. |
| 5 | Favicon e ícono de app | Reconocer la pestaña o el ícono. Actuar. | 9·9·9·9·9·9·10 | **9** | Forma simple que se lee a 16 px. | **9** | Opcional: ninguno. |
| 6 | Regla global de títulos | La frase que responde la pregunta de la pantalla. Entender. | 9·9·9·9·8·9·10 | **9** | Serif 400 con una palabra en cursiva: guía el ojo a la respuesta. | **9** | Opcional: la cursiva va en la palabra que lleva la respuesta («derecho», «en camino»), nunca en un adorno. |

#### Navegación y marco

| # | Componente | Contenido y momento | C1-C7 actual | Puntaje actual | Por qué | Puntaje tras ajuste | Ajuste propuesto |
|---|---|---|---|---|---|---|---|
| 7 | Encabezado de la app (celular) | Dónde estoy y cómo vuelvo. Actuar. | 8·8·7·8·8·8·8 | **8** | Sin avatar por la decisión 4. Queda «+ Nuevo» en tinta compitiendo con el botón de la tarea y un «volver» que no dice a dónde. | **9** | Opcional (recomendado): «Nuevo reclamo» como secundario con borde; «volver» con destino en su nombre accesible; en subpantallas, nombre del caso y pasos con texto (ficha 13). |
| 8 | Barra de pestañas inferior | Moverme entre inicio y mis casos. Actuar. | 8·8·7·7·7·7·8 | **7,5** | Los destinos ya están resueltos (decisión 3). Falta: choca con las barras fijas de aprobar y deshacer, no avisa si un caso me espera y la pestaña activa se distingue solo por el peso de la letra. | **9** | Insignia de pendientes, se oculta en el flujo y cuando hay barra de acción, activa con pastilla. Ficha 8. |
| 9 | Barra lateral de escritorio | Moverme y empezar un caso. Actuar. | 8·8·6·8·8·8·8 | **7,5** | «+ Nuevo reclamo» en tinta crea un segundo botón principal en cada pantalla; 260 px fijos aprietan la carta y su panel entre 1024 y 1279 px. | **9** | «Nuevo reclamo» secundario, riel de 76 px bajo 1280 y bloque «guardado en este navegador» donde iba el usuario. Ficha 9. |
| 10 | Nav de la landing | Saltar a una sección o probar. Actuar. | 8·8·8·8·8·8·8 | **8** | Simple y con un CTA. Con la decisión 2 conviviría en `/` con la navegación de la app: dos barras para una página. | **9** | Opcional (recomendado): las anclas van como fila de enlaces al empezar la landing, no como segunda barra fija; sin vidrio (decisión 9); el CTA sube a la entrada. |
| 11 | Avatar con iniciales y saludo | Sentir que la app me conoce. Confiar. | 6·7·5·7·4·8·7 | **6** | Muestra nombre e iniciales que la app no tiene; el avatar parece un perfil que no existe. La decisión 4 ya lo retira. | **9** | Fuera por decisión 4. En su lugar, y solo si un caso espera a la persona, una línea con ese caso. Ficha 11. |
| 12 | Insignia contador de «Mis casos» | Saber si algo me espera. Actuar. | 7·8·8·8·7·7·9 | **7,5** | El «3» con color de «te toca» cuenta todos los casos: sugiere tres pendientes cuando puede no haber ninguno. | **9** | Cuenta solo los casos que esperan a la persona; en cero no se muestra. Ficha 12. |
| 13 | Indicador de pasos | Cuánto falta y en qué paso voy. Esperar. | 6·8·8·8·7·5·8 | **7** | Hecho y actual se ven iguales, sin texto, en segmentos de 5 px. El repo ya dice «Paso 3 de 4 · Tú apruebas» y la maqueta lo pierde. | **9** | Conservar el texto del paso; el actual se distingue por ancho, no por color. Ficha 13. |
| 14 | Pie | Alcance legal y enlaces de respaldo. Confiar. | 8·8·8·9·8·8·8 | **8** | Una línea clara. Riesgo: al simplificar se pierden los enlaces a privacidad. | **8,5** | Opcional: mantener «Privacidad» y «Cómo funciona» como enlaces subrayados en la misma línea. |
| 15 | Enlace «volver» | Salir de un paso sin perder nada. Actuar. | 8·8·8·9·8·8·9 | **8,5** | Zona de 44 px y, en escritorio, dice a dónde vuelve. | **8,5** | Opcional: en celular, nombre accesible «Volver a {destino}». |

#### Botones, insignias y campos

| # | Componente | Contenido y momento | C1-C7 actual | Puntaje actual | Por qué | Puntaje tras ajuste | Ajuste propuesto |
|---|---|---|---|---|---|---|---|
| 16 | Botón principal | La acción de la pantalla. Actuar. | 10·9·10·9·9·9·10 | **9,5** | Píldora tinta, uno por pantalla, texto que dice lo que pasa. | **9,5** | Opcional: ninguno. |
| 17 | Botón secundario (con borde del libro) | La alternativa a la acción principal. Actuar. | 9·9·9·9·9·9·9 | **9** | Con el borde de 2 px se reconoce como control (3:1). | **9** | Opcional: ninguno. No adoptar la versión sin borde de las maquetas. |
| 18 | Botón fantasma | Acción menor («Cambiar algo»). Actuar. | 8·8·8·9·9·9·9 | **8,5** | El subrayado lo hace reconocible como enlace. | **8,5** | Opcional: ninguno. |
| 19 | «Aprobar y enviar» | El único momento en que la persona decide. Decidir. | 9·9·9·9·9·9·10 | **9** | El anillo coral lo separa de todo lo demás; el texto dice lo que pasa. | **9** | Opcional: acompañarlo siempre de a quién se envía (fila 63). |
| 20 | Chip de estado | En qué va mi trámite. Entender. | 9·9·9·9·9·9·9 | **9** | Ícono y palabra, cinco estados con nombre de persona, no de sistema. | **9** | Opcional: ninguno. |
| 21 | Píldoras de respuesta rápida | Responder con un toque. Actuar. | 8·8·8·9·8·6·9 | **8** | Rápidas y claras, pero miden 40 px (bajo 44). Las de fecha quedan fuera por la decisión 8. | **9** | Opcional: 44 px de alto; usarlas solo donde el motor ya tiene opciones cerradas (sí/no, tipo de foto). |
| 22 | Control segmentado de tono | Elegir cómo suena la carta. Decidir. | 8·8·7·7·5·8·8 | **7** | Ofrece una elección que la app no puede cumplir: no existe lógica de tono. La decisión 8 ya lo retira. | **9** | Fuera por decisión 8. La elección real es «Cambiar algo», que abre el editor. Ficha 22. |
| 23 | Opción tipo radio en tarjeta | Elegir una entre pocas. Decidir. | 9·9·9·8·8·9·9 | **8,5** | Toda la tarjeta se toca; la elegida se marca con anillo y punto, no solo color. | **8,5** | Opcional: cada opción dice en una línea qué pasa si la eliges. |
| 24 | Rótulo en mayúsculas | Nombre de la sección. Entender. | 8·9·9·9·8·8·9 | **8,5** | Ordena sin competir con el título. | **8,5** | Opcional: 13 px como mínimo y solo una vez por bloque. |
| 25 | Píldora «en vivo» | Saber que alguien trabaja ahora. Esperar. | 7·8·8·8·7·7·7 | **7,5** | Usa el verde de «resuelto» para algo en curso y no dice cuánto va. | **9** | Estado «Preparando» con el avance real («4 de 7 listos»). Ficha 25. |
| 26 | Campo de texto | Escribir un dato. Actuar. | 9·9·9·9·9·9·9 | **9** | Etiqueta visible, 52 px, borde con contraste. | **9** | Opcional: ninguno. |
| 27 | Resaltado ámbar | Ver qué datos se verificaron. Confiar. | 9·9·8·8·9·8·10 | **8,5** | Señala el dato que importa sin agregar ruido. | **9** | Opcional: solo sobre valores que calzan literal con los hechos del caso; decir «lo resaltado», no «lo amarillo». |
| 28 | Nota de agente | Un consejo o contexto con autor. Confiar. | 8·8·7·8·9·7·10 | **8** | Buena atribución. Texto de 14 px, y la maqueta esconde ahí algo que la persona debe hacer («guarda la caja y la boleta»). | **9** | Opcional: 16 px, una por pantalla, y nunca como único lugar de una tarea de la persona. |
| 29 | Fila clave-valor punteada | Revisar datos del caso. Entender. | 9·9·9·9·8·8·9 | **9** | Se escanea en columna; el valor en negrita. | **9** | Opcional: valor que no se leyó va como «No lo encontré», no vacío. |
| 30 | Clases del MVP | Se elimina. | — | — | Obsoleto: sin puntaje. | — | Migrar usos y borrar. |
| 31 | `.rl-mic` y `.rl-steps` | Se elimina. | — | — | Obsoleto: sin puntaje. | — | Borrar. |

#### Entrada (Inicio)

| # | Componente | Contenido y momento | C1-C7 actual | Puntaje actual | Por qué | Puntaje tras ajuste | Ajuste propuesto |
|---|---|---|---|---|---|---|---|
| 32 | Título de inicio | La pregunta que abre todo. Actuar. | 9·9·9·9·8·9·10 | **9** | Pregunta en palabras de la persona; la cursiva cae en el verbo. | **9** | Opcional: en la primera visita, mantener bajo el título la frase «Sin cuenta, sin banco, sin contraseñas.». |
| 33 | Tarjeta de entrada única | Empezar: foto, voz o texto. Actuar. | 7·8·7·8·7·8·9 | **7,5** | Dice «boleta» y la app recibe cuatro documentos; en escritorio invierte el orden (texto primero, foto después); no avisa que la foto se sube al elegirla ni repite que nada se envía sin aprobación. | **9,5** | Foto primero en los dos anchos, documentos aceptados a la vista, aviso de subida y de aprobación. Ficha 33. |
| 34 | Hablar (voz) | Contar el problema sin escribir. Actuar. | 8·8·7·8·7·6·8 | **7,5** | El botón redondo mide 40 px y no hay diseño del estado «grabando» ni de lo que se entendió. | **9** | Tres estados visibles: reposo, grabando con tiempo y «Detener», y texto entendido editable. Ficha 34. |
| 35 | Lectura de la foto | Esperar mientras se lee. Esperar. | 8·8·8·8·8·8·8 | **8** | Hay señal de avance y resultado. | **9** | Opcional: Lector al lado con «Leyendo tu foto…»; sin línea de escaneo si se pide menos movimiento. |
| 36 | Fila de caras | Saber que hay un equipo listo. Confiar. | 8·8·8·8·7·8·7 | **8** | Con la decisión 7 son siete. Encimadas, cada cara tapa a la siguiente y el conjunto se lee como adorno de plantilla. | **9** | Opcional (recomendado): las siete caras sin encimar, en orden de trabajo; el número sale de la lista de agentes; el texto enlaza a «Equipo». |
| 37 | Órbita del equipo | Entender cómo trabaja el equipo. Entender. | 7·7·6·6·7·6·9 | **7** | En el inicio de la app ocupa media pantalla sin función; «Tu caso / Empieza aquí» parece botón; el giro y el seguimiento del puntero son puro efecto. | **9** | En la app se reemplaza por «Tus casos»; en la landing queda como relevo con orden, pausa y versión quieta. Ficha 37. |
| 38 | «Tus casos» en inicio | Retomar un caso. Actuar. | 7·8·8·7·7·7·8 | **7,5** | «42 días» sin decir de qué; dos plazos en la misma tarjeta; el estado va solo por color de fondo. | **9** | Primero lo que le toca a la persona; chip con ícono; una línea con el siguiente paso real. Ficha 38. |
| 39 | Cuenta regresiva para deshacer | Arrepentirse a tiempo. Decidir. | 8·8·8·8·9·8·8 | **8** | Patrón probado: avisa, da tiempo y enfoca «Deshacer». | **8,5** | Opcional: número en Figtree con cifras tabulares; no anunciar cada segundo al lector de pantalla. |
| 40 | «¿Qué es esta foto?» | Aclarar el tipo de documento. Decidir. | 8·8·8·8·8·8·8 | **8** | Cuatro opciones con detalle en palabras simples. | **9** | Opcional: pregunta como burbuja del Lector (fila 44) y opciones de la fila 23. |
| 41 | «Qué puedes traer» | Saber si mi caso sirve. Entender. | 8·8·7·8·8·8·8 | **8** | Lista corta y concreta. No queda claro si los ítems se tocan. | **8,5** | Opcional: sin efecto al pasar el cursor si no llevan a nada. |
| 42 | Formulario clásico | Se elimina si la bandera murió. | — | — | Obsoleto: sin puntaje. | — | Confirmar la bandera antes de invertir. |

#### Pregunta

| # | Componente | Contenido y momento | C1-C7 actual | Puntaje actual | Por qué | Puntaje tras ajuste | Ajuste propuesto |
|---|---|---|---|---|---|---|---|
| 43 | Tarjeta «Ya leí tu boleta» | Comprobar que se leyó bien. Confiar. | 9·9·6·9·7·8·9 | **8** | Resumen antes del detalle. El visto verde en cada fila promete certeza y no hay salida si algo está mal. | **9** | Opcional: visto solo en lo leído; «No lo encontré» en lo que falta; enlace «Cambiar la foto» (ya existe la lógica). El título usa el nombre real del documento. |
| 44 | Burbuja de pregunta | Responder lo único que falta. Actuar. | 9·9·8·9·8·9·9 | **8,5** | Una pregunta a la vez, con autor y en 16 px. | **9** | Opcional: media línea de por qué se pregunta («para calcular tu plazo»), si el texto ya existe. |
| 45 | Campo «O escríbelo…» con micrófono | Responder con mis palabras. Actuar. | 7·8·7·8·7·6·8 | **7,5** | El texto de ejemplo hace de etiqueta, el micrófono mide 40 px y una píldora de una línea no sirve para relato largo. | **9** | Campo del libro (radio 10) con etiqueta, que crece, y micrófono de 44 px. Ficha 45. |

#### Equipo y caso

| # | Componente | Contenido y momento | C1-C7 actual | Puntaje actual | Por qué | Puntaje tras ajuste | Ajuste propuesto |
|---|---|---|---|---|---|---|---|
| 46 | Título de pantalla | La respuesta de la pantalla. Entender. | 9·9·9·9·8·8·10 | **9** | Grande, corto y con una palabra destacada. | **9** | Opcional: bajada de 16 px (la maqueta la pone en 15). |
| 47 | Tarjeta de agente | Quién hizo qué y qué encontró. Esperar y confiar. | 9·8·8·8·9·6·9 | **8,5** | Cada tarjeta trae el hallazgo («folio 0045127») y la activa lleva el anillo de su agente (decisión 12). La espera al 55 % de opacidad no pasa AA. | **9** | Opcional (recomendado): espera con texto `--ui-muted` sin opacidad; visto o chip, no los dos. |
| 48 | Indicador «escribiendo» | Ver que el agente sigue trabajando. Esperar. | 8·8·8·9·8·8·9 | **8,5** | Señal mínima y conocida; va junto al texto de lo que hace. | **8,5** | Opcional: quieto con movimiento reducido (queda el texto). |
| 49 | Encabezado del caso | De qué caso se trata. Entender. | 9·9·8·9·8·9·9 | **8,5** | Producto y tienda como título: lo que la persona recuerda. | **9** | Opcional: usar la píldora de la ficha 25. |
| 50 | Hilo «Lo que hizo tu equipo» | Revisar el trabajo hecho. Confiar. | 8·8·8·7·9·8·9 | **8** | Transparente y en palabras simples. Con siete agentes se alarga y la forma de chat sugiere que se puede responder. | **9** | Opcional: mostrar los 4 últimos y «Ver todo»; sin nada que parezca caja de respuesta. |
| 51 | Marcador «N de 7 listos» | Cuánto falta. Esperar. | 9·9·8·9·8·8·8 | **8,5** | Avance con número y la frase «Ahora…». | **9** | Opcional: fondo crema sólido en la barra pegajosa (el vidrio se retira, decisión 9). |
| 52 | Etapas del equipo | Entender el orden del trabajo. Esperar. | 7·7·8·6·8·8·7 | **7,5** | Riel, número de etapa, índice y tarjetas a la vez: cuatro capas para decir «van en orden». | **9** | Lista plana de siete tarjetas; solo una etiqueta «Trabajan a la vez» donde aplica. Ficha 52. |
| 53 | Botón de sonido | Silenciar o activar avisos. Actuar. | 8·8·8·9·8·8·8 | **8** | Control chico y estándar. | **8,5** | Opcional: círculo de 44 px con estado pulsado y nombre accesible. |
| 54 | Tarjeta de equipo genérica | Se elimina. | — | — | Obsoleto: sin puntaje. | — | Borrar. |
| 55 | Emojis de agente | Se elimina. | — | — | Obsoleto: sin puntaje. | — | Reemplazar por `Personaje`. |

#### Veredicto

| # | Componente | Contenido y momento | C1-C7 actual | Puntaje actual | Por qué | Puntaje tras ajuste | Ajuste propuesto |
|---|---|---|---|---|---|---|---|
| 56 | Tarjeta de veredicto | Saber si tengo derecho. Entender. | 10·10·8·9·8·8·10 | **9** | La respuesta llega primero y grande: es la mejor pieza del sistema. Solo está dibujado el «sí». | **9,5** | Opcional (recomendado): variantes «no alcanza» y «fuera de plazo» con la misma forma y tokens de estado, solo con datos que ya trae el caso (decisión 8); enlace «Ver la ley»; texto de 16 px. |
| 57 | Contador de plazo con barra | Cuánto tiempo me queda. Entender y actuar. | 7·9·8·8·6·7·9 | **7,5** | «42 días» sin decir para qué; no se sabe si la barra muestra lo usado o lo que queda; se pierde la certeza («al menos hasta», «estimación») que hoy sí se dice. | **9,5** | Frase completa, barra con fechas en los extremos y texto de certeza intacto. Ficha 57. |
| 58 | Selector «¿Qué quieres pedir?» | Elegir cambio o devolución. Decidir. | 8·9·7·7·5·9·9 | **7,5** | Suma una segunda decisión que el motor no procesa: la promesa es aprobar una sola cosa. La decisión 8 ya lo retira. | **9** | Fuera por decisión 8. En su lugar, fila de solo lectura «Qué vas a pedir». Ficha 58. |
| 59 | Nota «Nada se envía sin tu aprobación» | Estar tranquilo antes de avanzar. Confiar. | 9·7·9·9·10·7·8 | **8,5** | El mensaje de confianza más importante va en 13 px gris. | **9** | Opcional: 15-16 px en `--ui-text`, pegada al botón. |
| 60 | Bloques de ley, canal y hechos | Ver el respaldo si quiero. Confiar. | 8·8·8·8·9·8·8 | **8** | Resumen antes del detalle; el texto legal queda completo. | **9** | Opcional: el plegable cerrado muestra el dato clave («Artículos 82, 92 y 93»). |

#### Carta y aprobación

| # | Componente | Contenido y momento | C1-C7 actual | Puntaje actual | Por qué | Puntaje tras ajuste | Ajuste propuesto |
|---|---|---|---|---|---|---|---|
| 61 | Hoja de carta | Leer lo que voy a firmar. Decidir. | 9·8·8·8·9·7·9 | **8,5** | Se lee como carta real, con datos resaltados y sin giro (decisión 5). «Para:» y la fecha van en 12-13 px y el personaje asomado puede tapar la fecha. | **9,5** | Opcional (recomendado): «Para:» y fecha en 15 px; personaje fuera del área de texto; en celular la hoja usa todo el ancho. |
| 62 | Sello de revisión | Saber que alguien revisó. Confiar. | 9·8·8·9·9·8·9 | **8,5** | Tres comprobaciones concretas con autor. | **9** | Opcional: conservar el texto actual del sello tal cual. |
| 63 | «Al aprobar, voy a:» | Saber qué pasa si apruebo. Decidir. | 9·8·8·9·8·6·9 | **8,5** | Dice las consecuencias antes del botón, pero solo en escritorio. | **9,5** | Opcional (recomendado): en celular, una línea sobre el botón («Se envía a… con copia a tu correo»); incluir el aviso de modo demostración. |
| 64 | Barra de acción | Aprobar o cambiar. Decidir. | 9·9·9·8·8·8·9 | **8,5** | Un principal y un secundario, siempre a la vista. | **9** | Opcional: si faltan nombre o correo, el botón lleva al campo que falta en vez de quedar apagado sin explicación. |
| 65 | Tarjeta «Te toca a ti» | Dar nombre y correo. Actuar. | 8·8·8·8·8·8·8 | **8** | Pide dos datos justo cuando se necesitan. | **9** | Opcional: una línea de para qué sirve cada dato; sin luz detrás. |
| 66 | Editor, país, enlace y copiar | Corregir y guardar. Actuar. | 8·8·8·8·8·8·7 | **8** | Herramientas menores que cumplen. | **8,5** | Opcional: botones y títulos del sistema nuevo. |

#### Seguimiento, enviado y Mis casos

| # | Componente | Contenido y momento | C1-C7 actual | Puntaje actual | Por qué | Puntaje tras ajuste | Ajuste propuesto |
|---|---|---|---|---|---|---|---|
| 67 | Línea de tiempo | Qué pasó y qué sigue. Esperar. | 8·9·8·8·8·7·8 | **8** | Patrón probado, con fechas. El paso condicional (Profeco) se ve igual que uno seguro y el punto actual usa coral cuando le toca a la tienda. | **9** | Opcional (recomendado): paso condicional con borde punteado y «Solo si no responden»; coral solo cuando le toca a la persona; fechas de 14 px. |
| 68 | Tarjeta «¿Ya te respondió…?» | Contar si hubo respuesta. Actuar. | 8·9·6·8·7·7·9 | **7,5** | «Sí, respondió» reemplaza a «Sí, se resolvió»: cambia el significado y borra la tercera salida («no me sirve»). Además grita desde el primer día. | **9** | Las tres respuestas reales, con su consecuencia, y versión compacta antes de la fecha del recordatorio. Ficha 68. |
| 69 | Pantalla «enviado» | Confirmar que salió. Confiar. | 9·9·8·8·6·8·9 | **8** | Título claro. La maqueta omite «El correo que salió» y el aviso de modo demostración. | **9** | Opcional (recomendado): mantener el correo y el aviso de demostración en un plegable abierto; PDF como secundario. |
| 70 | Cifra «en juego» | Recordar cuánto reclamo. Entender. | 8·8·8·8·8·8·8 | **8** | Dato real y sin promesa («en juego», nunca «recuperado»). | **8,5** | Opcional: más chica que el título; puede ir como fila punteada. |
| 71 | Lista de casos | Encontrar y abrir un caso. Actuar. | 8·8·8·7·8·7·7 | **7,5** | El cuadro de iniciales no significa nada; el estado va por color de fondo; insignias sin ícono. | **9** | Grupos por estado, fila completa tocable, chip con ícono, sin cuadro de iniciales. Ficha 71. |
| 72 | Insignias de estado de la lista | Estado de cada caso. Entender. | 9·9·9·9·9·9·9 | **9** | Se resuelven con el chip del libro. | **9** | Opcional: ninguno. |
| 73 | Resuelto, error y escalado | Saber cómo terminó o qué falló. Entender. | 8·8·8·8·8·8·8 | **8** | Tarjeta con chip y título. | **9** | Opcional: personaje del responsable y, en error, tres líneas: qué pasó, qué se guardó y qué hacer. |
| 74 | Recuperar por correo y quitar | Recuperar mis casos. Actuar. | 8·8·8·8·8·8·8 | **8** | Formularios cortos. | **8,5** | Opcional: decir que los casos viven en este navegador. |

#### Landing

| # | Componente | Contenido y momento | C1-C7 actual | Puntaje actual | Por qué | Puntaje tras ajuste | Ajuste propuesto |
|---|---|---|---|---|---|---|---|
| 75 | Héroe | Entender qué es y probar. Decidir. | 9·9·8·8·8·8·9 | **8,5** | Promesa en una frase. Con la decisión 2 la entrada va arriba y este héroe abre la landing: su CTA repetiría una acción que ya está en pantalla. | **9** | Opcional (recomendado): el CTA sube a la entrada en vez de abrir otra; el CTA secundario lleva borde. |
| 76 | Manifiesto | Entender la diferencia con un chat. Entender. | 7·7·8·6·7·5·8 | **7** | El texto apagado hasta hacer scroll no pasa contraste y obliga a un ritmo; es un efecto de plantilla. | **9** | Texto fijo y legible, con una sola entrada suave. Ficha 76. |
| 77 | Encabezado de sección | Saber de qué trata cada bloque. Entender. | 9·9·9·9·9·9·10 | **9** | Rótulo, título y bajada: tres niveles claros. | **9** | Opcional: ninguno. |
| 78 | Tarjetas del equipo | Conocer al equipo. Confiar. | 8·8·8·6·8·7·7 | **7,5** | Cinco niveles de texto por tarjeta, una inclinación al pasar el cursor que es adorno y, en celular, siete tarjetas de pantalla completa. | **9** | Tres niveles de texto, sin inclinación; fila compacta en celular. Ficha 78. |
| 79 | Carta de ejemplo con lista de verificación | Ver lo que voy a recibir. Confiar. | 8·8·8·8·8·8·8 | **8** | Sin el selector de tono (decisión 8) queda la carta de ejemplo con su lista: cumple. | **9** | Opcional: cada ítem de la lista apunta a lo resaltado en la carta; el botón dibujado en el ejemplo no es un botón real (el CTA real va debajo). |
| 80 | Rejilla «Para qué sirve» | Saber si mi problema cabe. Decidir. | 8·8·6·8·8·8·7 | **7,5** | Con seis columnas el texto queda mínimo; el efecto al pasar el cursor sugiere un enlace que no existe; los cuadros con ícono son adorno. | **9** | Los caminos reales con sus textos actuales; ícono sin cuadro; nunca seis columnas. Ficha 80. |
| 81 | Confianza | Confiar antes de subir una foto. Confiar. | 9·8·8·9·9·8·9 | **8,5** | Tres promesas concretas con el texto de alcance intacto. | **9** | Opcional: enlace a «Privacidad» bajo «Tus datos, tuyos». |
| 82 | Cierre | Último empujón para empezar. Actuar. | 9·9·9·9·7·8·9 | **8,5** | Un título y un botón. «Listo hoy» roza la regla de voz de no prometer. | **9** | Opcional: los siete personajes (decisión 7); revisar «hoy» contra la regla de voz. |
| 83 | Textura de papel | Dar calidez. Ninguna necesidad directa. | 6·7·8·7·7·6·7 | **7** | Solo en la landing (decisión 14). Aun ahí es un adorno fijo sobre todo el texto: baja el contraste y pesa en celular. | **9** | Solo en fondos sin texto, quieta y tenue. Ficha 83. |
| 84 | Secciones v2: código, Deska, seguimiento | Se retira. | — | — | Se retira por decisión 9: sin puntaje. | — | El seguimiento se cuenta en el paso 3 de «Cómo trabaja». |
| 85 | Luz y vidrio | Se retira. | — | — | Se retira por decisión 9: sin puntaje. | — | Donde había vidrio (nav, marcador) va crema sólido. |

#### Flujos fuera de maqueta

| # | Componente | Contenido y momento | C1-C7 actual | Puntaje actual | Por qué | Puntaje tras ajuste | Ajuste propuesto |
|---|---|---|---|---|---|---|---|
| 86 | Suscripciones | Decidir si cancelo o mantengo. Decidir. | 8·8·8·8·9·8·8 | **8** | «Cancelar» y «Mantener» pesan lo mismo: decisión honesta, sin empujar. | **9** | Opcional: tarjeta de agente y títulos nuevos; no tocar el peso igual de los dos botones. |
| 87 | Vuelos y cobros | Saber cuánto podría corresponderme. Entender. | 8·8·8·7·9·8·8 | **8** | Cifra con «podrías tener derecho a al menos» y fuente. La fórmula en mono a la vista es detalle técnico. | **9** | Opcional: fórmula dentro de «Cómo lo calculamos»; preguntas como burbuja (fila 44). |
| 88 | Plazos del consumidor | Saber hasta cuándo puedo actuar. Entender y actuar. | 8·7·8·6·9·8·8 | **7,5** | Muy honesta, pero cada tarjeta apila siete niveles: ícono, título, fecha, base, chip, explicación, ley y supuestos. | **9** | Resumen arriba (fecha, chip, acción) y «Cómo lo calculamos» plegado. Ficha 88. |
| 89 | Acciones del correo, «Cómo funciona», «Privacidad» | Confirmar una acción que elegí en el correo. Decidir. | 8·8·9·8·9·8·8 | **8,5** | La opción viene marcada, dice qué va a pasar y se puede cambiar. | **9** | Opcional: equipo con personajes en «Cómo funciona»; títulos nuevos. |


### E.4 Fichas de rediseño (componentes bajo 8)

Cada ficha trae el patrón, la jerarquía, qué se muestra y qué se oculta, el texto, las variantes de celular y escritorio, los tokens y personajes, y el puntaje esperado.

#### Ficha 8 · Barra de pestañas inferior (7,5 → 9)

- **Momento:** la persona quiere volver a un caso o empezar otro. Necesita actuar.
- **Problema:** dos barras fijas abajo cuando hay «Aprobar y enviar» o «Deshacer»; no avisa si un caso la espera; la pestaña activa se nota solo por el peso de la letra.
- **Patrón:** navegación inferior de tres destinos con insignia de pendientes (patrón estándar de apps móviles).
- **Jerarquía:** Inicio · Mis casos (con insignia de la ficha 12) · Equipo (lleva a «Cómo funciona», decisión 3).
- **Se muestra:** en Inicio, Mis casos, Equipo y en el caso cuando solo se espera (equipo trabajando, enviado). **Se oculta:** en Pregunta y Carta, y siempre que exista una barra fija de acción. Nunca hay dos barras fijas.
- **Celular:** 56 px de alto más `env(safe-area-inset-bottom)`. Cada pestaña ocupa un tercio del ancho y 48 px de alto. Ícono de 22 px y etiqueta de 13 px. Activa: texto `--ui-text` 800 y pastilla `--ui-surface-2` detrás del ícono, más `aria-current="page"`. Inactiva: `--ui-muted` 600. Fondo `--ui-surface` sólido con filete superior `--ui-line`.
- **Escritorio:** no existe; la reemplaza la barra lateral (ficha 9).
- **Tokens y personajes:** `--ui-surface`, `--ui-surface-2`, `--ui-line`, `--ui-text`, `--ui-muted`, `--ui-turn-bg`, `--ui-turn-fg`. Sin personajes.
- **Puntaje esperado:** 9·9·9·9·9·9·9 = 9. Sube C3 (un solo lugar fijo para actuar), C5 (la insignia dice la verdad) y C6 (activa por forma, no solo peso).

#### Ficha 9 · Barra lateral de escritorio (7,5 → 9)

- **Momento:** igual que la ficha 8, en pantalla ancha.
- **Problema:** «+ Nuevo reclamo» en tinta es un segundo botón principal en todas las pantallas, incluida la de «Aprobar y enviar». El libro pide un solo principal por pantalla. Con 260 px fijos, la carta y su panel quedan apretados entre 1024 y 1279 px.
- **Patrón:** barra lateral de navegación con una acción secundaria y pie informativo.
- **Jerarquía:** logo · Inicio, Mis casos (insignia de la ficha 12), Equipo · «Nuevo reclamo» · pie.
- **Se muestra:** «Nuevo reclamo» como botón secundario (papel, borde `--ui-control` de 2 px, 46 px de alto). En Inicio no aparece: la entrada ya está en pantalla. **En el pie, donde la maqueta pone al usuario:** «Tus casos se guardan en este navegador.» y el enlace «Recuperar por correo» (función que ya existe en Mis casos), más «Privacidad».
- **Escritorio ancho (1280 px o más):** 260 px, enlaces de 44 px con radio 14; activo con fondo `--ui-surface`, peso 800 y `aria-current`.
- **Escritorio angosto (1024 a 1279 px):** riel de 76 px con ícono y etiqueta de 13 px debajo; «Nuevo reclamo» queda como botón redondo de 44 px con su nombre accesible.
- **Celular:** no existe; va la barra de pestañas.
- **Tokens y personajes:** `--ui-bg`, `--ui-surface`, `--ui-control`, `--ui-line`, `--ui-text`, `--ui-muted`. Sin personajes (el logo no se cambia por un personaje, regla del libro).
- **Puntaje esperado:** 9·9·9·9·9·9·9 = 9. Sube C3 (el único botón en tinta es el de la tarea) y C5 (dice dónde viven los casos en vez de simular una cuenta).

#### Ficha 11 · Saludo y avatar (6 → 9; fuera por decisión 4)

- **Momento:** llegar al inicio. Necesita saber por dónde empezar o qué la espera.
- **Problema:** la maqueta muestra «Hola, Mariana» y «MT». La app no tiene cuentas.
- **Qué va en su lugar:** nada, salvo en un caso. Si alguno de los casos guardados está en «Te toca a ti» (dato real de `useCasosGuardados`), sobre el título va una línea de aviso: chip «Te toca a ti» y «Tu carta de {título del caso} espera tu visto», que lleva al caso. Si no hay pendientes, el título sube y ocupa ese espacio.
- **Celular y escritorio:** la misma línea, 16 px, sobre el título; toda la línea es enlace con 44 px de alto.
- **Tokens y personajes:** `--ui-turn-bg`, `--ui-turn-fg`, `--ui-text`. Sin personaje.
- **Puntaje esperado:** 9·9·9·10·9·9·9 = 9. Lo que se muestra es real y, cuando aparece, es accionable.

#### Ficha 12 · Insignia contador de «Mis casos» (7,5 → 9)

- **Momento:** mirar la navegación de reojo. Necesita saber si hay algo que hacer.
- **Problema:** el «3» usa el color de «te toca» pero cuenta todos los casos.
- **Patrón:** insignia de pendientes (solo lo que requiere a la persona).
- **Se muestra:** el número de casos en «Te toca a ti» (la función `teToca` ya existe). **Se oculta:** cuando es cero. El total de casos va en la página Mis casos, como texto.
- **Texto accesible:** «Mis casos, 1 espera tu visto».
- **Celular:** sobre la pestaña «Mis casos», 20 px de alto, 13 px 800. **Escritorio:** a la derecha del enlace; en el riel de 76 px, sobre el ícono.
- **Tokens:** `--ui-turn-bg` y `--ui-turn-fg`. Nunca coral sólido con texto.
- **Puntaje esperado:** 9·9·9·9·9·9·9 = 9.

#### Ficha 13 · Indicador de pasos (7 → 9)

- **Momento:** dentro del flujo. Necesita saber cuánto falta para no abandonar.
- **Problema:** hecho y actual son iguales, no hay texto y los segmentos miden 5 px. El repo ya muestra «Paso 3 de 4 · Tú apruebas» y la maqueta lo pierde.
- **Patrón:** progreso por pasos con etiqueta («Paso N de M · nombre»).
- **Jerarquía:** segmentos arriba, texto debajo.
- **Se muestra:** cuatro segmentos de 6 px de alto. Hechos: `--ui-primary`. Actual: `--ui-primary` y el doble de ancho que los demás (se distingue por forma). Futuros: `--ui-line`. Debajo, «Paso 3 de 4 · **Tú apruebas**» en 14 px. Los nombres salen de `PASOS_BARRA`, sin cambios.
- **Celular:** segmentos y la línea de texto. **Escritorio:** los cuatro nombres bajo cada segmento, el actual en 700.
- **Accesibilidad:** se conserva la lista con `aria-current="step"` que ya tiene `BarraPasos`.
- **Tokens:** `--ui-primary`, `--ui-line`, `--ui-text`, `--ui-muted`. Sin coral: el coral queda para lo que le toca a la persona.
- **Puntaje esperado:** 9·9·9·9·9·10·9 = 9.

#### Ficha 22 · Control segmentado de tono (7 → 9; fuera por decisión 8)

- **Problema:** promete «Tono amable / Tono firme» y la app no lo hace.
- **Qué va en su lugar:** nada nuevo. La única forma real de cambiar la carta es el editor: «Cambiar algo» (botón secundario de la barra de acción, fila 64) abre `EditorCarta`.
- **Landing:** la carta de ejemplo va sin selector (fila 79).
- **Regla para el sistema:** un control segmentado solo se usa para alternar dos vistas del mismo contenido que ya existen; hoy no hay ninguna.
- **Puntaje esperado:** 9·9·9·9·9·9·9 = 9, como parte de la barra de acción.

#### Ficha 25 · Píldora «en vivo» (7,5 → 9)

- **Momento:** el equipo trabaja. Necesita esperar tranquila.
- **Problema:** punto verde (color de «resuelto») para algo en curso, y un texto que no dice cuánto va.
- **Patrón:** estado con avance («N de M»).
- **Se muestra:** chip «Preparando» del libro (ícono y palabra) seguido de «4 de 7 listos» en `--ui-text`. El número sale del marcador que ya existe. **Se oculta:** el halo pulsante si se pide menos movimiento.
- **Texto:** «Preparando · 4 de 7 listos». Al terminar: chip «Te toca a ti».
- **Celular:** bajo el título del caso, en una línea. **Escritorio:** a la derecha del H1 del caso.
- **Landing:** «Piloto en México» no es un estado: va como rótulo en mayúsculas (fila 24), sin punto.
- **Tokens:** `--ui-prep-bg`, `--ui-prep-fg`, `--ui-text`.
- **Puntaje esperado:** 9·9·9·9·9·9·9 = 9.

#### Ficha 33 · Tarjeta de entrada única (7,5 → 9,5)

- **Momento:** la persona llega molesta y quiere empezar. Necesita actuar sin pensar.
- **Problema:** el botón dice «Tomar foto de la boleta» y la app recibe ticket o boleta, pase de abordar, estado de cuenta y correo de suscripción. En escritorio la maqueta pone primero una caja de texto y deja la foto como píldora. No avisa que la foto se sube al elegirla (texto que hoy existe).
- **Patrón:** una acción principal y dos alternativas (foto primero, que es lo que el producto promete), con los requisitos a la vista antes de actuar.
- **Jerarquía (de arriba abajo):**
  1. Escucha asomado y su frase en serif cursiva: «Cuéntamelo como a una amiga. Yo armo el reclamo con el equipo.»
  2. Botón principal en tinta, 56 px: «Tomar o subir una foto».
  3. Línea de ayuda de 14 px: «Ticket o boleta, pase de abordar, estado de cuenta o correo de una prueba gratis. Al elegirla, subimos tu foto para leerla.» (la segunda frase es el texto actual, intacto).
  4. Dos botones secundarios con borde, 48 px: «Hablarlo» y «Escribirlo».
  5. Pie de la tarjeta, 15 px en `--ui-text`: «No enviamos ningún reclamo sin que tú lo apruebes.» y «Sin cuenta, sin banco, sin contraseñas.» (textos actuales).
- **Se oculta:** el campo de texto y el grabador hasta que se eligen; se abren dentro de la misma tarjeta, sin cambiar de pantalla. La luz de fondo se retira (decisión 9).
- **Celular:** tarjeta a todo el ancho, radio 28 (token nuevo de la decisión 11), Escucha de 92 px arriba a la derecha sin tapar texto. El botón principal abre cámara o galería.
- **Escritorio:** la misma tarjeta y el mismo orden, 560 px de ancho máximo. Toda la tarjeta acepta arrastrar: al arrastrar un archivo, borde punteado `--ui-control` y el texto «Suéltala aquí». El botón dice «Subir una foto». «Escribirlo» abre el campo con el ejemplo actual y recién entonces aparece «Empezar».
- **Tokens y personajes:** `--ui-surface`, `--ui-primary`, `--ui-on-primary`, `--ui-control`, `--ui-text`, `--ui-muted`. Escucha (su color `--ui-ag-escucha` solo en el dibujo y `--ui-ag-escucha-bg` como tinte; su etiqueta en `--ui-text` 800).
- **Puntaje esperado:** 10·9·10·9·9·9·10 = 9,5. Sube C1 (sirve para los cuatro documentos), C3 (misma acción principal en los dos anchos) y C5 (dice qué pasa con la foto y que nada se envía solo).

#### Ficha 34 · Hablar (7,5 → 9)

- **Momento:** contar el problema sin escribir. Necesita saber que la están escuchando y que se entendió.
- **Problema:** botón redondo de 40 px y ningún estado dibujado para «grabando» ni para el resultado.
- **Patrón:** grabar, detener, revisar (tres estados visibles con texto).
- **Estados:**
  1. Reposo: botón secundario «Hablarlo» de 48 px con ícono de micrófono.
  2. Grabando: la fila pasa a fondo `--ui-surface-2` con un punto `--ui-rec`, «Grabando 0:12» en cifras tabulares y botón «Detener» de 48 px. El estado se lee en texto, no solo en color. Escucha de 40 px al lado.
  3. Entendido: el texto queda en un campo editable con la etiqueta «Esto entendí» y el enlace «Volver a grabar».
- **Errores:** si el micrófono se niega, mensaje en la misma fila con la salida «Escribirlo» (la detección ya existe).
- **Celular y escritorio:** igual; en escritorio la fila mide el ancho de la tarjeta de entrada.
- **Tokens y personajes:** `--ui-rec` (solo el punto), `--ui-surface-2`, `--ui-control`, `--ui-text`. Escucha.
- **Puntaje esperado:** 9·9·9·9·9·9·9 = 9.

#### Ficha 37 · Órbita del equipo (7 → 9)

- **Momento:** en la landing, entender cómo trabaja el equipo. En el inicio de la app no hay necesidad que la órbita resuelva.
- **Problema:** en el inicio de escritorio ocupa media pantalla y su tarjeta central («Tu caso · Empieza aquí») parece un botón. En la landing gira y sigue al puntero: movimiento sin información.
- **Patrón:** relevo en pasos (quién trabaja y qué dice, en orden), con control de pausa.
- **En la app (inicio de escritorio):** no va. La columna derecha muestra «Tus casos» (ficha 38) si hay casos guardados; si no, «Qué puedes traer» (fila 41).
- **En la landing, escritorio:** se conserva el círculo, quieto. Los siete personajes van en el orden real de trabajo, en el sentido del reloj. La tarjeta central muestra el nombre del agente activo y su frase del libro («Ya leí tu boleta: Coppel, 23 de noviembre.»). Avanza sola cada 4 s; siete puntos debajo son botones de 44 px para saltar, y hay un botón «Pausar». Sin giro y sin seguir el puntero.
- **En la landing, celular:** lista vertical de siete filas (personaje de 48 px, nombre, frase). Sin animación automática.
- **Movimiento reducido:** todo quieto, las siete frases a la vista.
- **Tokens y personajes:** tintes `--ui-ag-*-bg` solo en los discos, anillo del agente activo (decisión 12), `--ui-surface`, `--ui-line`. Los siete personajes.
- **Puntaje esperado:** 9·9·9·8·9·9·9 = 9. C4 queda en 8: siete agentes siguen siendo mucha información para un héroe.

#### Ficha 38 · «Tus casos» en inicio (7,5 → 9)

- **Momento:** volver a la app. Necesita retomar lo que le toca.
- **Problema:** «42 días» sin decir de qué, junto a «Coppel responde hasta el 19 dic»: dos plazos en una tarjeta. El estado va por color de fondo. El resumen del caso que hoy llega a la lista no trae días.
- **Patrón:** lista corta ordenada por urgencia, con estado y siguiente paso (lo pendiente primero).
- **Jerarquía por fila:** título del caso (16 px 700) · chip de estado con ícono y palabra · una línea con el siguiente paso (el texto de estado que ya trae el resumen).
- **Se muestra:** hasta tres casos, primero los de «Te toca a ti» (orden que ya existe). El que espera a la persona lleva borde izquierdo coral de 4 px, como pide el libro. **Se oculta:** la sección completa si no hay casos; la insignia de días; el cuadro con ícono.
- **Acción:** toda la fila es enlace al caso. «Ver todos» a la derecha del título de sección.
- **Celular:** una columna bajo la tarjeta de entrada. **Escritorio:** columna derecha del inicio, tarjetas de radio 20 con borde `--ui-line`.
- **Tokens:** `--ui-surface`, `--ui-line`, `--ui-accent` (solo el borde), chips de estado. Sin personajes.
- **Puntaje esperado:** 9·9·10·9·9·9·9 = 9.

#### Ficha 45 · Campo de respuesta con micrófono (7,5 → 9)

- **Momento:** responder la pregunta que falta. Necesita actuar rápido.
- **Problema:** el ejemplo hace de etiqueta, el micrófono mide 40 px y la píldora de una línea corta los relatos largos.
- **Patrón:** campo del libro con etiqueta visible y acción secundaria dentro.
- **Se muestra:** campo de radio 10, 52 px de alto mínimo, que crece hasta cuatro líneas. La etiqueta es la pregunta de la burbuja (asociada con `aria-labelledby`); el ejemplo queda como ayuda bajo el campo, no dentro. Micrófono de 44 px a la derecha, con nombre accesible «Responder hablando».
- **Para fechas:** el control de fecha que ya usa el flujo de vuelos, con el mismo estilo de campo.
- **Celular:** a todo el ancho, sobre el botón principal. **Escritorio:** 480 px de ancho máximo, alineado con la burbuja.
- **Tokens y personajes:** `--ui-surface`, `--ui-control`, `--ui-text`, `--ui-muted`. Escucha en la burbuja de arriba, no en el campo.
- **Puntaje esperado:** 9·9·9·9·9·10·9 = 9.

#### Ficha 52 · Etapas del equipo (7,5 → 9)

- **Momento:** esperar un minuto mientras el equipo trabaja. Necesita ver avance, no entender la arquitectura.
- **Problema:** riel, número de etapa, índice lateral y tarjetas: cuatro capas para decir «van en orden».
- **Patrón:** lista de tareas con estado (hecho, en curso, en espera) y avance arriba.
- **Jerarquía:** marcador «N de 7 listos» (fila 51) · lista plana de siete tarjetas de agente (fila 47) en orden de trabajo.
- **Se muestra:** donde dos agentes trabajan a la vez, una etiqueta de 14 px «Trabajan a la vez» sobre el par. **Se oculta:** el número de etapa, el riel y el índice de etapas. El orden y la agrupación del motor no cambian; solo dejan de dibujarse.
- **Celular:** una columna; el marcador queda pegado arriba con fondo crema sólido. **Escritorio:** dos columnas: lista a la izquierda (480 px) y el hilo «Lo que hizo tu equipo» a la derecha.
- **Accesibilidad:** se conserva el `aria-live` del tablero.
- **Tokens y personajes:** los de la tarjeta de agente; los siete personajes.
- **Puntaje esperado:** 9·9·9·9·9·9·9 = 9.

#### Ficha 57 · Contador de plazo con barra (7,5 → 9,5)

- **Momento:** recién supo que tiene derecho. Necesita saber cuánto tiempo le queda y si es urgente.
- **Problema:** «42 días» no dice para qué. No se sabe si la barra muestra lo usado o lo que queda. La maqueta pierde lo que hoy sí se dice: «Al menos hasta el…» y «Estimación: no contamos feriados».
- **Patrón:** cuenta regresiva con fecha límite y barra con los dos extremos rotulados.
- **Jerarquía:**
  1. Frase completa: «Te quedan **42 días** para reclamar». La cifra en serif 38/46 px; el resto en Figtree de 16 px.
  2. Fecha con su certeza, usando los textos actuales sin tocar: «Hasta el 23 de enero de 2027», «Al menos hasta el…» o «Hasta el…, según nuestra estimación».
  3. Barra de 8 px con las dos fechas en los extremos (inicio y vencimiento) en 14 px. El relleno muestra lo que queda.
  4. Enlace a la ley que respalda el plazo (ya existe en «Tus plazos»).
- **Estados (sin lógica nueva, con los estados de plazo que ya existen):** normal, relleno `--ui-ag-derechos`; por vencer, chip «Te toca a ti» y relleno `--ui-turn-fg`; vencido, chip «Con un problema», sin barra.
- **Dato de la barra:** necesita la fecha de inicio del plazo. El cálculo ya la produce (`desde` en `legal/plazo.ts`), pero la vista de plazos no la recibe. Si no se quiere pasar ese dato, el contador va sin barra: frase, fecha y certeza bastan.
- **Accesibilidad:** la barra es `aria-hidden`; todo lo que dice está en el texto.
- **Celular:** dentro de la tarjeta de veredicto, a todo el ancho. **Escritorio:** a la derecha del veredicto o debajo, 360 px. En seguimiento, la misma pieza con «Te quedan 7 días para que {tienda} responda» solo si ese plazo existe en el caso.
- **Tokens y personajes:** `--ui-surface-2` (fondo de la barra), `--ui-ag-derechos`, tokens de estado, `--ui-text`, `--ui-muted`. Derechos (el plazo es suyo, decisión 7).
- **Puntaje esperado:** 10·10·9·9·10·9·9 = 9,5.

#### Ficha 58 · «¿Qué quieres pedir?» (7,5 → 9; fuera por decisión 8)

- **Problema:** agrega una decisión que el motor no procesa.
- **Qué va en su lugar:** una fila punteada de solo lectura en «Datos del caso»: «Qué vas a pedir · Cambio por una pantalla nueva». El valor es la petición que ya trae el caso (lo que la carta pide). Si el caso no la trae, la fila no se muestra.
- **Acción:** ninguna en la fila. Para cambiarla, «Cambiar algo» abre el editor de la carta.
- **Celular y escritorio:** la misma fila (fila 29 del mapeo).
- **Tokens:** `--ui-line` punteado, `--ui-muted`, `--ui-text`.
- **Puntaje esperado:** 9·9·9·10·9·9·9 = 9. Se mantiene la promesa de aprobar una sola cosa.

#### Ficha 68 · Tarjeta «¿Ya te respondió…?» (7,5 → 9)

- **Momento:** días después del envío. Necesita contar qué pasó con un toque.
- **Problema:** la maqueta ofrece «Sí, respondió» y «Todavía no». La app registra otra cosa: «Sí, se resolvió», «No me han respondido» y «Me respondieron, pero no me sirve». Cambiar los textos cambia el significado. Además, la tarjeta en tinta aparece desde el primer día y compite con la línea de tiempo.
- **Patrón:** pregunta única con respuestas que dicen su consecuencia, en dos tamaños según el momento.
- **Versión completa (cuando el caso está en seguimiento):**
  1. Chip «Te toca a ti».
  2. Título serif 26-30 px: «¿Ya te respondió *Coppel*?»
  3. Bajada de 16 px: «Enviamos tu reclamo el 12 de diciembre. Revisa tu correo y cuéntanos.» (texto actual).
  4. Botón claro (papel sólido, 48 px): «Sí, se resolvió».
  5. Botón con borde de 2 px en papel (48 px): «No me han respondido».
  6. Enlace subrayado: «Me respondieron, pero no me sirve».
- **Versión compacta (caso enviado, antes del recordatorio):** una fila bajo la línea de tiempo con el botón secundario «¿Ya te respondieron?», que hoy es un enlace de texto.
- **Celular:** tarjeta de radio 20 a todo el ancho, botones apilados. **Escritorio:** botones lado a lado, 560 px de ancho máximo.
- **Tokens y personajes:** fondo `--ui-primary`, texto `--ui-on-primary` (en oscuro se invierte solo). Sin personaje dentro: es la voz de la persona.
- **Puntaje esperado:** 9·9·9·9·9·9·10 = 9.

#### Ficha 71 · Lista de casos (7,5 → 9)

- **Momento:** tiene varios casos. Necesita encontrar el que le toca.
- **Problema:** el cuadro de iniciales no informa; el estado va por tinte; las insignias no llevan ícono.
- **Patrón:** lista agrupada por lo que requiere a la persona; maestro-detalle solo en pantalla ancha.
- **Jerarquía:** grupos con rótulo: «Te toca a ti (1)», «En curso», «Cerrados». Por fila: título y tipo en texto («Pantalla 55" · Reclamo») · chip de estado · siguiente paso.
- **Se oculta:** el cuadro de iniciales, la cabecera de columnas y el botón «Abrir» (toda la fila es enlace). «Quitar» sigue en los casos vencidos, como hoy.
- **Celular:** tarjetas apiladas de radio 20; tocar abre el caso.
- **Escritorio:** desde 1280 px, lista de 380 px y detalle a la derecha; la fila elegida con anillo de 2 px en tinta y `aria-current`. Entre 1024 y 1279 px, lista a todo el ancho y el caso en su página.
- **Tokens:** `--ui-surface`, `--ui-line`, `--ui-primary` (anillo), `--ui-accent` (borde izquierdo de «Te toca a ti»), chips. Sin personajes en la lista.
- **Puntaje esperado:** 9·9·9·9·9·9·9 = 9.

#### Ficha 76 · Manifiesto (7 → 9)

- **Momento:** primera visita. Necesita entender en qué se diferencia de un chat.
- **Problema:** las palabras apagadas no pasan contraste y la lectura depende del scroll.
- **Patrón:** declaración fija (una frase grande que se lee de una vez).
- **Se muestra:** el mismo texto, completo y en `--ui-text` desde el inicio: «No es un chat donde tú haces todo el trabajo. Es un *equipo* que conoce tus derechos, revisa cada dato y escribe por ti. Tú decides, ellos se encargan.» Una sola palabra en cursiva.
- **Movimiento:** la entrada estándar del libro (sube 8 px, 320 ms), una vez. Con movimiento reducido, nada.
- **Celular:** serif de 32 px, líneas de 22 caracteres como máximo. **Escritorio:** 56 px, 880 px de ancho máximo.
- **Tokens:** `--ui-text`, `--ui-brand-text` en la cursiva. Sin personaje.
- **Puntaje esperado:** 9·9·9·9·9·9·9 = 9.

#### Ficha 78 · Tarjetas del equipo (7,5 → 9)

- **Momento:** decidir si confía en la app. Necesita ver quién hace qué, rápido.
- **Problema:** cada tarjeta tiene número, nombre, rol, descripción y frase. La inclinación al pasar el cursor es adorno. En celular son siete pantallas de scroll.
- **Patrón:** fichas de equipo de tres niveles (quién, qué hace, cómo habla).
- **Jerarquía por tarjeta:** personaje · nombre en serif · oficio en una línea de 16 px · su frase en serif cursiva. Se va la descripción larga; el número queda como orden de trabajo en el rótulo («1 de 7»).
- **Al pasar el cursor:** el borde pasa a `--ui-control`. Sin inclinación ni cambio de tinte.
- **Celular:** filas compactas: personaje de 56 px a la izquierda y el texto a la derecha, unos 110 px por fila.
- **Escritorio:** rejilla de 4 y 3; tarjeta de radio 20 con el tinte del agente, personaje de 96 px, nombre de 32 px.
- **Tokens y personajes:** tintes `--ui-ag-*-bg` como fondo, todo el texto en `--ui-text`. Los siete personajes con sus oficios reales (decisión 7).
- **Puntaje esperado:** 9·9·9·9·9·9·9 = 9.

#### Ficha 80 · Rejilla «Para qué sirve» (7,5 → 9)

- **Momento:** duda si su problema cabe. Necesita reconocerse en un caso.
- **Problema:** a seis columnas no cabe texto; el efecto al pasar el cursor sugiere un enlace; el cuadro con ícono y tinte es decoración.
- **Patrón:** casos de uso en tres líneas (situación, qué traes, qué recibes).
- **Contenido:** los cuatro caminos reales, con los textos que ya existen en la entrada: «Ticket o boleta · Reclamo, garantía y retracto», «Correo de una prueba gratis · Te avisamos antes del cobro», «Pase de abordar · Vuelo retrasado o cancelado», «Estado de cuenta · Cobro repetido o que no reconoces». Si la maqueta suma dos casos más, solo entran los que la app atiende.
- **Ícono:** el del documento, 24 px, sin cuadro. Aquí informa qué foto traer.
- **Acción:** si no hay enlace directo por tipo, las tarjetas no reaccionan al cursor; el CTA de la sección lleva a la entrada.
- **Celular:** una columna (dos si el texto cabe en 160 px). **Escritorio:** dos por dos o cuatro en fila; nunca seis.
- **Tokens:** `--ui-surface`, `--ui-line`, `--ui-text`, `--ui-muted`. Sin personajes.
- **Puntaje esperado:** 9·9·9·9·9·9·9 = 9.

#### Ficha 83 · Textura de papel (7 → 9)

- **Momento:** ninguno; es ambiente.
- **Problema:** capa fija con mezcla sobre toda la página: baja el contraste del texto y cuesta rendimiento en celular.
- **Propuesta:** solo en la landing (decisión 14) y solo como fondo de bloques sin texto encima: detrás del relevo del héroe y en el bloque de cierre. Imagen repetida, quieta (sin `position: fixed`), sin modo de mezcla, opacidad de 8 % como máximo. Tras aplicarla, se vuelve a medir el contraste de lo que quede cerca.
- **Celular:** se puede omitir bajo 640 px. **Escritorio:** como arriba.
- **Tokens:** ninguno nuevo; la calidez ya la dan `--ui-bg` y `--ui-surface`.
- **Puntaje esperado:** 9·9·9·9·9·9·9 = 9.

#### Ficha 88 · Plazos del consumidor (7,5 → 9)

- **Momento:** quiere saber hasta cuándo puede actuar. Necesita la fecha y qué hacer.
- **Problema:** cada tarjeta apila ícono, título, fecha, base, chip, explicación, ley y supuestos. Todo es correcto y todo pesa igual.
- **Patrón:** resumen antes del detalle (divulgación progresiva).
- **Arriba, siempre visible:** título del plazo · texto de la fecha en serif 26 px (con su certeza, intacto) · chip del plazo · botón de la tarjeta si lo hay («Hacer el reclamo»).
- **Plegado, bajo «Cómo lo calculamos»:** la base usada, la explicación, la cita con «Ver la ley» y los supuestos. Ningún texto cambia ni se borra; solo baja un nivel.
- **Con barra:** el contador de la ficha 57 cuando el plazo tiene fecha de inicio.
- **Celular:** una tarjeta por plazo, plegable cerrado. **Escritorio:** plegable abierto desde 1024 px, como ya hace la aprobación con sus plegables.
- **Tokens y personajes:** tarjeta de radio 20 con `--ui-line`; por vencer, borde coral. Derechos de 40 px en lugar del ícono en círculo.
- **Puntaje esperado:** 9·9·9·9·10·9·9 = 9.

### E.5 Los 10 ajustes con más impacto para la persona

Ordenados por cuánto cambian el resultado de quien usa la app, no por esfuerzo.

1. **Entrada (ficha 33).** Foto primero en celular y escritorio, con los cuatro documentos aceptados a la vista y el aviso de que la foto se sube al elegirla. Es la puerta de todos los casos; hoy la maqueta habla solo de boletas.
2. **Pregunta de seguimiento (ficha 68).** Conservar las tres respuestas reales. «Sí, respondió» no es «Sí, se resolvió»: con el texto de la maqueta, una persona a la que le contestaron «no» cerraría su caso.
3. **Contador de plazo (ficha 57).** «Te quedan 42 días para reclamar», con la certeza del plazo y los extremos de la barra rotulados. Es el dato que mueve a actuar.
4. **Hoja de carta y «Al aprobar, voy a:» (filas 61 y 63).** A quién se envía en 15 px y la consecuencia del botón también en celular, con el aviso de modo demostración. Es la única decisión de la persona.
5. **Indicador de pasos (ficha 13).** Mantener «Paso 3 de 4 · Tú apruebas». Sin texto, la barra de la maqueta no dice dónde está ni cuánto falta.
6. **Navegación (fichas 8, 9 y 12).** Un solo botón en tinta por pantalla, nunca dos barras fijas abajo y la insignia cuenta solo lo que espera a la persona.
7. **Casos (fichas 38 y 71).** Lo que le toca va primero, con chip de ícono y palabra y el siguiente paso en una línea. Fuera «42 días» sin contexto y el cuadro de iniciales.
8. **Línea de tiempo y pantalla de enviado (filas 67 y 69).** El paso «Queja en Profeco» se dibuja como condicional y se mantiene «El correo que salió» con el aviso de demostración.
9. **Voz y campo de respuesta (fichas 34 y 45).** Estado «Grabando» con tiempo y «Detener», texto entendido editable, etiquetas visibles y zonas de toque de 44 px.
10. **Equipo en espera (ficha 52 y fila 47).** Lista plana de siete tarjetas con su hallazgo, espera legible sin opacidad y avance «N de 7 listos» en el estado (ficha 25).

En la landing, los tres que más ayudan son el manifiesto fijo (ficha 76), las tarjetas del equipo de tres niveles (ficha 78) y la rejilla de casos reales (ficha 80).

### E.6 Ajustes que contradicen las maquetas V3 (decide Daniel)

No se listan los que ya resolvió `decisiones-alineacion.md`. Cada punto dice qué muestra la maqueta y qué se propone.

**Cambian contenido o comportamiento visible**

| # | Componente | La maqueta V3 | La propuesta | Por qué |
|---|---|---|---|---|
| 1 | Entrada en escritorio (33) | Caja de texto primero; «Subir boleta» y «Hablar» como píldoras; «Empezar →» | Foto primero, igual que en celular; el texto se abre con «Escribirlo» | El producto parte de una foto; dos órdenes distintos confunden |
| 2 | Texto del botón de entrada (33) | «Tomar foto de la boleta» | «Tomar o subir una foto» más la línea de documentos | La app recibe cuatro tipos de documento |
| 3 | Pregunta de seguimiento (68) | Dos botones: «Sí, respondió» y «Todavía no»; siempre en grande | Las tres respuestas actuales; versión compacta antes del recordatorio | Los textos de la maqueta cambian lo que se registra |
| 4 | Contador de plazo (57) | «42 días», «vence el 23 ene 2027» y barra sin rótulos | Frase completa, certeza del plazo y fechas en los extremos | Hoy se dice si el plazo es estimado; la maqueta lo pierde |
| 5 | Indicador de pasos (13) | Segmentos sin texto; hecho y actual iguales | Segmentos con «Paso N de 4 · nombre»; el actual más ancho | No se sabe en qué paso se está |
| 6 | «+ Nuevo reclamo» (9 y 7) | Píldora en tinta en la barra lateral y en el encabezado de seguimiento | Botón secundario con borde | El libro pide un solo principal por pantalla |
| 7 | Insignia de «Mis casos» (12) | «3» (todos los casos) | Solo los que esperan a la persona; en cero no se muestra | El color de «te toca» promete pendientes |
| 8 | Órbita en el inicio de escritorio (37) | Órbita con «Tu caso · Empieza aquí» a la derecha | «Tus casos» o «Qué puedes traer» en esa columna | La órbita no ayuda a empezar y su centro parece botón |
| 9 | Órbita en la landing (37) | Gira y sigue al puntero | Quieta, avanza por pasos, con pausa y puntos tocables | Movimiento sin información |
| 10 | Pantalla de enviado (69) | Línea de tiempo, plazos y pregunta | Lo mismo más «El correo que salió» y el aviso de demostración | Quitar el aviso de demostración haría creer que la carta llegó a la tienda |
| 11 | «Tus casos» y lista (38 y 71) | Insignia «42 días», cuadro de iniciales, tinte por estado, insignias sin ícono | Chip con ícono y palabra, siguiente paso, grupos; sin días ni iniciales | El resumen del caso no trae días; el libro exige ícono y palabra |
| 12 | Manifiesto (76) | Se enciende palabra a palabra con el scroll | Texto fijo y legible | Las palabras apagadas no pasan contraste |
| 13 | Tarjetas del equipo (78) | Cinco niveles de texto e inclinación al pasar el cursor | Tres niveles, sin inclinación | Restricción del encargo: sin tarjetas inclinadas decorativas |
| 14 | Rejilla «Para qué sirve» (80) | Seis tarjetas, hasta seis columnas, cuadros con ícono y tinte | Los caminos reales, máximo cuatro en fila, ícono sin cuadro | A seis columnas no cabe texto; solo se listan casos que la app atiende |

**Cambian forma o tamaño**

| # | Componente | La maqueta V3 | La propuesta |
|---|---|---|---|
| 15 | Píldora «en vivo» (25) | Punto verde y «El equipo está trabajando» | Chip «Preparando» y «4 de 7 listos» |
| 16 | Línea de tiempo (67) | Paso de Profeco igual a los demás; punto actual coral | Paso condicional punteado; coral solo si le toca a la persona |
| 17 | Campo de respuesta (45) | Píldora de 50 px con el ejemplo como etiqueta | Campo del libro (radio 10) con etiqueta y micrófono de 44 px |
| 18 | Nota de agente (28) | 14 px; dos notas en seguimiento de escritorio; el Detective habla de plazos | 16 px; una por pantalla; el autor según el oficio real (los plazos son de Derechos) |
| 19 | Fila de caras (36) | Cinco caras encimadas | Las siete, sin encimar |
| 20 | Tarjeta «Ya leí tu boleta» (43) | Visto verde en las cuatro filas | Visto solo en lo leído; «No lo encontré» en lo que falta |
| 21 | Tarjeta de agente en espera (47) | 55 % de opacidad | Texto `--ui-muted`, sin opacidad |
| 22 | «Al aprobar, voy a:» (63) | Solo en escritorio | También en celular, en una línea sobre el botón |
| 23 | Barra de pestañas (8) | Visible en inicio y seguimiento | Se oculta cuando hay barra fija de acción |
| 24 | Nav de la landing (10) | Barra fija propia con vidrio | Fila de anclas al empezar la landing (ya hay navegación de la app en `/`) |
| 25 | Textura (83) | Grano fijo sobre toda la landing, opacidad .35 | Solo en fondos sin texto, 8 % como máximo |
| 26 | Tamaños de texto | Datos y notas en 12-13 px | Mínimo 14 px en metadatos y 16 px en texto (regla del libro) |
| 27 | Barra lateral angosta (9) | 260 px fijos | Riel de 76 px entre 1024 y 1279 px |

### E.7 Palabra en cursiva por título (decisión 6)

Regla: la cursiva va en la palabra que lleva la respuesta o el resultado. En títulos de error o de «no disponible» no hay cursiva: la cursiva de marca se reserva para lo que avanza.

| Pantalla | Título | En cursiva | Nota |
|---|---|---|---|
| Inicio | ¿Qué te pasó hoy? | pasó | Como la maqueta |
| Pregunta | Ya leí tu boleta | boleta | La palabra cambia con el documento (ticket, pase, estado de cuenta) |
| Equipo | Tu equipo está en tu caso. | en tu caso | La maqueta marca «tu caso» |
| Veredicto | Sí, tienes derecho a reclamar. | derecho | Como la maqueta |
| Carta | Tu carta está lista. | lista | Como la maqueta |
| Enviado | Tu carta va en camino. | en camino | Como la maqueta |
| Seguimiento | ¿Ya te respondió Coppel? | el nombre de la tienda | La maqueta no marca ninguna |
| Mis casos | Mis casos | casos | |
| Resuelto | ¡Qué bueno! Reclamo resuelto. | resuelto | Título actual |
| Cobros, enviado | Tu carta va en camino. | en camino | El mismo de «Enviado» |
| Cobros, guardado | Listo. Tu solicitud de aclaración está guardada. | guardada | Título actual |
| Error | No pudimos terminar tu reclamo | ninguna | Regla de errores |
| Vuelo | Esta aerolínea todavía no está disponible | ninguna | Regla de errores |
| Landing, héroe | Un equipo que pelea tu reclamo por ti. | pelea | Como la maqueta |
| Landing, equipo | Conoce a quienes llevan tu caso. | tu caso | Como la maqueta |
| Landing, cómo trabaja | Tú sigues con tu día. Ellos avanzan. | Ellos | Como la maqueta |
| Landing, carta | Una carta que suena a ti. | a ti | La maqueta marca «suena»; la respuesta es «a ti» |
| Landing, casos | Si te fallaron, hay reclamo. | hay reclamo | Como la maqueta |
| Landing, confianza | Tú tienes la última palabra. | última palabra | La maqueta marca solo «última» |
| Landing, cierre | Tu reclamo, listo hoy. | listo | Como la maqueta y el logo |

### E.8 Preguntas abiertas de esta evaluación

Ninguna bloquea. Cada una lleva el supuesto con el que se escribió la evaluación.

1. **Fecha de inicio del plazo en la vista (ficha 57).** La barra necesita `desde`, que el cálculo ya produce pero la vista no recibe. Supuesto: si pasar ese dato se considera tocar lógica, el contador va sin barra.
2. **Resaltado de datos en la carta (fila 27).** Supuesto: solo se resalta lo que calza literal con los hechos del caso; si no se puede sin lógica nueva, la carta va sin resaltado y el sello del Revisor no menciona «lo resaltado».
3. **Nav de la landing dentro de `/` (fila 10).** Con la decisión 2 hay navegación de la app y anclas de landing en la misma página. Supuesto: las anclas van como fila de enlaces, no como barra fija.
4. **«Listo hoy» en el cierre (fila 82).** Supuesto: se mantiene porque habla de la carta, no del resultado; conviene que Daniel lo confirme contra la regla de voz.
5. **Rejilla «Para qué sirve» (ficha 80).** La maqueta trae seis casos y la app atiende cuatro caminos. Supuesto: solo se muestran los que la app atiende.
6. **Variantes del veredicto (fila 56).** Supuesto: «no alcanza» y «fuera de plazo» se dibujan solo si el caso ya trae ese resultado; no se inventa un estado nuevo.
