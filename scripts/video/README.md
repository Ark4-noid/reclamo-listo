# Grabación real del recorrido

Script independiente de las suites: navegador Chromium **visible**, viewport de
390 × 844, `deviceScaleFactor: 2` y video de 780 × 1688. Requiere las dependencias
del proyecto, Chromium de Playwright, `ffmpeg` y `ffprobe` en `PATH`.

```powershell
npm ci
npx playwright install chromium
npx tsx scripts/video/grabar-recorrido.ts --probe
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

## Nota de voz

```powershell
npx tsx scripts/video/grabar-recorrido.ts --wav 'D:\grabaciones\nota-mariana.wav'
```

También acepta el WAV como argumento posicional. Debe durar entre 1 y 60 segundos.
Se convierte a PCM mono de 48 kHz y Chromium lo entrega al micrófono simulado. La
app graba con su `MediaRecorder` habitual y llama a su transcripción real. Sin WAV
se usa `demo/mx/relato.txt`; el ensayo no requiere TTS ni claves de modelos locales.

El video de Playwright no incluye la pista del micrófono. `marcas.json` guarda
el comienzo y duración de la nota para el montaje; el WAV normalizado se conserva
en `raw/microphone.wav`. El operador aporta la grabación de Daniel.

## Salida y continuidad

Salida predeterminada:
`D:\work\New folder (2)\trabajo\reclamo-listo-video\tomas\`.
Se puede elegir otra carpeta vacía con `--output`; `VIDEO_OUTPUT_DIR` cambia la
carpeta predeterminada. Nunca sobrescribe una corrida con `marcas.json`.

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

Los correos y los enlaces privados se cubren con máscaras visuales desde el
navegador, antes de grabarlos. El campo de correo muestra puntos. El texto original,
el estado de la app y todas las respuestas permanecen intactos: no hay rutas
interceptadas, servicios falsos, respuestas fabricadas ni cambios a código de la
app. La captura original también lleva esas máscaras. No se guardan cuerpos de
respuesta, trazas de red ni volcados de HTML.

En Windows se añade `--force-device-scale-factor=2`: comprobar solo el tamaño del
MP4 no basta, porque Chromium puede entregar una imagen de 390 × 844 dentro de
un archivo de 780 × 1688 con márgenes grises. Se verificó la imagen capturada,
además del tamaño declarado del archivo.

## Seguimiento C4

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

## Caminos E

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
