# Video: animaciones y montaje

> **Histórico:** instrucciones de producción del video del 11-12-2026; las tomas, selectores y tiempos corresponden a esa etapa. No certifican la landing ni la interfaz actual. Para usar la app hoy consulta [la arquitectura vigente](../../docs/tecnica/arquitectura.md) y el [kit de prueba](../../demo/kit/LEEME.md). No ejecutes una grabación antigua para regenerar capturas actuales: puede enviar correos reales.

Código del video de `docs/video/guion.md`, según la especificación de `docs/video/produccion.md`. Los renders, los cuadros, la voz y las tomas **no van a git**: viven en la carpeta de salida (`--salida`, la variable `RECLAMO_VIDEO_DIR` o `video-salida/` en la raíz).

## Piezas

| Archivo | Qué hace |
|---|---|
| `animaciones/b-promesa.html`, `d-por-dentro.html`, `g-como-lo-hicimos.html`, `h-cierre.html` | Animaciones de bloque entero (5, 20, 8 y 6 s) en el lenguaje v3 (dirección §7, con la addenda §11 que manda sobre todo): fondo Tinta, superficies sólidas con borde de 1 px y jerarquía por tamaño y peso. La luz Maíz que respira va solo en B y H; sin fichas con ícono, sin rótulos en mayúsculas ni rotaciones decorativas. Cada una es una página determinista: la imagen es una función pura de `t` (`window.__frame(t)`). La entrada de D es la única transición con falla digital; el resto del corte va con cortes secos |
| `animaciones/c1-pedir.html`, `c2-agentes.html`, `c3-aprobar.html`, `c4-resultado.html`, `e-cinco-caminos.html` | Escenas con teléfono (9, 20, 7, 11 y 14 s): la toma real de la app entra cuadro a cuadro dentro de un marco de teléfono recto, sin luz detrás; lo que la acompaña va en la columna derecha (x ≥ 840). El vidrio esmerilado queda solo en el tablero de agentes de C2. En E los caminos son una lista editorial (número, nombre y una frase concreta del caso). Si una toma falta, el marco muestra «Toma pendiente» (en E, el camino queda solo con su objeto) |
| `animaciones/comun.js`, `comun.css`, `telefono.js`, `iconos.js` | Motor común (tiempos, curvas, luz, tecleo, registro de cajas para el QA), tokens v3, el marco de teléfono con su cámara, fuentes del repo e íconos de lucide |
| `animaciones/capa.html`, `tarjeta.html` | Capa transparente del montaje (aviso fijo en mono arriba a la izquierda, rótulos en mono arriba a la derecha y subtítulos de marca: Atkinson 600 blancos con sombra, dos renglones) y tarjeta «Toma pendiente» sobre una superficie sólida |
| `guion.py` | Lee los bloques del guion (tiempos y texto de la voz, sin lo que va entre corchetes) |
| `voz.py` | Narración provisoria con ElevenLabs, un archivo por bloque con alineación por palabra (clave solo desde `ELEVENLABS_API_KEY`) |
| `render.py` | Renderiza las animaciones a MP4 1920 × 1080 a 30 fps con Chromium sin interfaz en N procesos. Ancla los tiempos internos a la voz (`anclas.json`). Al renderizar G recalcula las cifras con `cifras.py` |
| `cifras.py` | Cifras del repositorio en el momento: commits en `origin/main` (`git rev-list --count`), PR fusionados (`gh pr list --state merged`) y pruebas que pasaron en el último job verde de la CI en `main` (`gh run view --log`, paso «Run unit tests»: la misma cifra que reporta la CI, no una corrida local). Las guarda con fecha y hora en `docs/cifras-repositorio.json` y reescribe con ellas la línea de cifras de `docs/metodologia.md` |
| `grabar-recorrido.ts`, `privacidad.ts` | Grabación real de la app con Playwright (ver la sección de abajo); deja las tomas con los nombres de `tomas.json` |
| `tomas.json` | Contrato con la grabación: por bloque, la animación o las piezas (`escena` con sus `tomas` por clave, o una toma a pantalla completa), su velocidad, el audio que suena y las claves de cámara (`{t, escala, fx, fy}`, en C3) |
| `montaje.py` | Arma el corte completo con ffmpeg: bloques con cortes secos, capa, subtítulos quemados, `.srt`, voz a −14 LUFS y música opcional. Las piezas `opcional` sin archivo se omiten |
| `qa.py` | Control de calidad: zona segura de 96 px, franja de subtítulos, solapes (también entre la capa y la animación de debajo), tamaño de letra, duración, formato y sonoridad. Comprueba también que ningún texto de la capa tape el teléfono, con la cámara acercada incluida. Hojas de contacto |

## Uso

```sh
export RECLAMO_VIDEO_DIR="$CARPETA_TRABAJO/reclamo-listo-video"   # carpeta de trabajo fuera del repo; o --salida en cada paso
python -I scripts/video/voz.py                                  # opcional: narración provisoria
python -I scripts/video/render.py B C1 C2 C3 C4 D E G H --palabras "$RECLAMO_VIDEO_DIR/voz"   # G recalcula las cifras (git y gh: ~20 s)
python -I scripts/video/cifras.py                               # solo las cifras (o render.py G --cifras-guardadas para no recalcular)
python -I scripts/video/montaje.py --nombre reclamo-listo-v3 [--musica pista.mp3]
python -I scripts/video/qa.py
python -I scripts/video/render.py D --cuadros 4,12.5,19    # PNG sueltos para revisar una animación
```

`render.py` busca los activos de diseño (luz, ticket 3D, objetos) en `<salida>/../reclamo-listo-diseno/activos`, o en `--activos` / `RECLAMO_ACTIVOS_DIR`; si falta alguno usa su plan B en CSS. Las tomas las lee de `<salida>/tomas` (o `--tomas`).

Requisitos: Python 3.11 con `playwright` (Chromium), `Pillow` y `numpy`; ffmpeg con libx264. La narración final de Daniel entra con el mismo nombre (`voz/voz_<bloque>.mp3`); con su `.palabras.json` las animaciones y los subtítulos se reajustan solos al volver a correr `render.py` y `montaje.py`.

## Encuadre de las tomas del teléfono (C1 a C4 y E)

Las tomas no se pegan planas: `render.py` las extrae a cuadros JPG (con su `desde` y su velocidad) y la escena las compone dentro de un marco de teléfono recto (borde de 1 px y una sombra corta) a la izquierda (x ≈ 262–684), sin luz detrás ni rotaciones (dirección §11). En C3 la cámara se acerca (×1,3) sobre la carta y vuelve antes de «Aprobar y enviar», sin pasar por debajo del aviso. El contenido de la app no se cambia ni se tapa: cada escena registra la caja de la pantalla (`pantallas` en `<bloque>.tiempos.json`), `montaje.py` la pasa a `corte/montaje.json` y `qa.py` comprueba que ningún texto de la capa la cubra.

## Cifras de G

`render.py G` calcula las cifras, las escribe en `docs/cifras-repositorio.json` y dibuja G con ese mismo objeto. G muestra las cifras completas desde que entran (sin contador), así que cualquier cuadro pausado coincide con el JSON. `G.tiempos.json` guarda las cifras usadas: `montaje.py` se detiene si el JSON cambió después del render y `qa.py` compara, cuadro por cuadro, los números dibujados (`data-qa-valor`) con el JSON. Un render que falla borra antes su MP4 y su registro, para que el montaje no use uno viejo.

## Por qué no HyperFrames

Se intentó primero: su CLI exige Node ≥ 22.19 y la máquina tiene 22.12, así que no instala sin cambiar el Node del sistema. Se usó el render mínimo del motor de los videos de divulgación (mismo método: HTML determinista, Chromium sin interfaz en paralelo, registro de cajas para el QA). Medido en esta máquina: unos 0,3 s por cuadro y proceso; con 12 procesos, 20 s de animación (600 cuadros) se renderizan en unos 14 s.

## Grabación real del recorrido (`grabar-recorrido.ts`)

Script independiente de las suites: navegador Chromium **visible**, viewport de
390 × 844, `deviceScaleFactor: 2` y video de 780 × 1688. Requiere las dependencias
del proyecto, Chromium de Playwright, `ffmpeg` y `ffprobe` en `PATH`.

```powershell
npm ci
npx playwright install chromium
npx tsx scripts/video/grabar-recorrido.ts --probe
$env:VIDEO_OUTPUT_DIR = "$env:CARPETA_TRABAJO\reclamo-listo-video\tomas"   # obligatoria para grabar
npx tsx scripts/video/grabar-recorrido.ts
```

`BASE_URL` usa por defecto `https://reclamo-listo-omega.vercel.app`. No cambia
variables de Vercel ni inicia un servidor local. `--probe` solo visita el inicio,
sin crear casos ni gastar una corrida de agentes.

Sin `DEMO_RECIPIENT`, el ensayo usa la identidad ficticia ya definida en
`docs/spec/01-guion-demo.md` y `playwright.config.ts`, y **se detiene antes de
aprobar**. No envía correos. C4 queda anotado como «no disponible».

Para la corrida con envío, el operador debe inyectar `DEMO_RECIPIENT` y
`ALLOWED_RECIPIENTS` desde su configuración privada. El segundo debe incluir la
dirección que el operador verificó en la lista de producción; puede contener solo
esa dirección. Sin esa coincidencia el script falla antes de escribir en la app.
La lista privada del servidor no es pública: el navegador no puede comprobarla.
Ninguna dirección se incorpora al código, registro de tiempos o consola.

### Nota de voz

```powershell
npx tsx scripts/video/grabar-recorrido.ts --wav 'D:\grabaciones\nota-mariana.wav'
```

También acepta el WAV como argumento posicional o desde la variable `RECLAMO_NOTA_VOZ`
(`--wav` y el argumento posicional tienen prioridad). Debe durar entre 1 y 60 segundos.

La nota de Mariana es **sintética** (decisión de Daniel, 11-12): ElevenLabs con la voz «Liza - Natural
Mexican Creator» de su biblioteca (`kl7d390GatBPfqhRTyAl`, femenina, español de México, tono de nota de
WhatsApp), modelo `eleven_v4`, con el texto exacto de `demo/mx/relato.txt`. Queda fuera de Git, en la carpeta
de la voz: `voz/mariana-nota.wav` (mono, 48 kHz, para el micrófono simulado) y `voz/mariana-nota.mp3`.

```powershell
$env:RECLAMO_NOTA_VOZ = "$env:CARPETA_TRABAJO\reclamo-listo-video\voz\mariana-nota.wav"
npx tsx scripts/video/grabar-recorrido.ts
```
Se convierte a PCM mono de 48 kHz y Chromium lo entrega al micrófono simulado. La
app graba con su `MediaRecorder` habitual y llama a su transcripción real. Sin WAV
se usa `demo/mx/relato.txt`; el ensayo no requiere TTS ni claves de modelos locales.

El video de Playwright no incluye la pista del micrófono. `marcas.json` guarda
el comienzo y duración de la nota para el montaje; el WAV normalizado se conserva
en `raw/microphone.wav`. El operador aporta la grabación de Daniel.

### Salida y continuidad

La carpeta de salida la da la variable `VIDEO_OUTPUT_DIR`, fuera del repo (por ejemplo
`$CARPETA_TRABAJO/reclamo-listo-video/tomas`). Es obligatoria para grabar: ahí queda también el
registro de corridas de producción. Sin ella, el script se detiene con «Missing VIDEO_OUTPUT_DIR» antes
de tocar la app; solo `--probe` corre sin ella. Se puede elegir otra carpeta vacía para una corrida
con `--output`. Nunca sobrescribe una corrida con `marcas.json`.

- `raw/recorrido-completo.webm`: original continuo C1–C4, sin cortes ni aceleración.
- `recorrido-completo.mp4`: conversión H.264 del original completo.
- `c1.mp4` a `c4.mp4`: cortes contiguos según los tiempos, sin alterar resultados.
- `marcas.json`: tiempos en segundos desde el primer cuadro real del navegador,
  estado de cada clip, origen, banderas observadas y limitaciones. El reloj de las
  acciones se ancla al timestamp de `page.screencast`; los cortes se redondean a
  los cuadros de 25 fps.

Los nombres de las tomas se leen del `tomas.json` publicado por el worker de
animaciones, conservando su esquema de montaje. El registro compartido
`.video-production-runs.json` limita a
**tres intentos**, incluyendo ensayos interrumpidos. Cambiar `--output` no reinicia
ese contador; no borrarlo para repetir una corrida. No hay reintentos automáticos.

Los correos de personas y los enlaces privados se cubren con máscaras visuales desde el
navegador, antes de grabarlos (`privacidad.ts`). Se tapan siempre la dirección de la persona de
demostración y la del destinatario (`DEMO_RECIPIENT`, `ALLOWED_RECIPIENTS`), y cualquier otra que no sea
de un dominio del directorio de tiendas (`src/legal/directorio.ts`). El canal público de atención de la
tienda que encuentra el Detective (por ejemplo, la dirección de atención de Coppel publicada en su centro de
ayuda) queda visible: es la prueba de que el agente lo encontró. Como la máscara se pinta en la página, la
captura original de `raw/` ya la trae: para que se vea el canal en una toma vieja hay que grabarla de nuevo. El campo de correo muestra puntos. El texto original,
el estado de la app y todas las respuestas permanecen intactos: no hay rutas
interceptadas, servicios falsos, respuestas fabricadas ni cambios a código de la
app. La captura original también lleva esas máscaras. No se guardan cuerpos de
respuesta, trazas de red ni volcados de HTML.

En Windows se añade `--force-device-scale-factor=2`: comprobar solo el tamaño del
MP4 no basta, porque Chromium puede entregar una imagen de 390 × 844 dentro de
un archivo de 780 × 1688 con márgenes grises. Se verificó la imagen capturada,
además del tamaño declarado del archivo.

### Seguimiento C4

En aprobación se lee el texto visible y `seguimientoPrevisto` de la API real,
comparándolo con la hora del servidor. Si el recordatorio sale en un minuto,
después del envío se espera la transición automática con un máximo de 90 segundos.
Si no está adelantado se usa el enlace existente «¿Ya te respondieron?» y se anota
`manual existing app link; no accelerated reminder`. **Ese tramo no debe rotularse
como un recordatorio recibido a los 60 segundos.** La queja se obtiene con el botón
real «No me han respondido».

La pantalla «enviado» prueba el resultado que informa la app. Abrir el buzón real
para mostrar correo recibido y adjuntos es una toma adicional del operador; el
script no accede al buzón ni fabrica esa evidencia.

### Caminos E

La entrada y sus opciones públicas determinan qué puede grabarse. `enabled: null`
significa que el inicio no publica esa bandera; no afirma un valor privado.

- Plazos usa el ticket existente y «Solo guardar mis plazos».
- Vuelos y cobros requieren documentos propios de demo y relatos, sin datos
  personales: `--flight-image` / `--flight-story` y
  `--charge-image` / `--charge-story`. No se reemplazan por resultados simulados.
- Suscripción usa `demo/suscripcion/bienvenida-cine-demo.png`. Con la entrada
  anterior y sin destinatario autorizado se graba solo el formulario, marcado
  como `parcial`, sin registrar ni programar un aviso.

Cada camino inactivo o que falla queda como «no disponible», sin fallar la corrida
principal. Los originales fallidos se conservan para diagnóstico; no se exportan
como si fueran resultados funcionales. Los MP4, WebM y WAV están excluidos de Git.
