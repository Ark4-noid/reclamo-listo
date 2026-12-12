# Ensayo del grabador · 11 de diciembre de 2026

> **Histórico:** describe el plan o ensayo de video del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). El video de entrega está enlazado en el README; este archivo no certifica el montaje final.

El script está en [`scripts/video/grabar-recorrido.ts`](../../scripts/video/grabar-recorrido.ts).
Uso, límites y preparación del envío: [`scripts/video/README.md`](../../scripts/video/README.md).

## Material entregado

Carpeta local, fuera de Git: `$CARPETA_TRABAJO/reclamo-listo-video/tomas/` (la que indica `VIDEO_OUTPUT_DIR`).

La toma seleccionada empezó a las **13:33 de Santiago** (`16:33 UTC`). Todo procede
de `https://reclamo-listo-omega.vercel.app`; no se usó `next dev` ni se cambió
configuración de producción desde este worker.

| Archivo | Contenido | Inicio en el máster |
|---|---|---:|
| `c1.mp4` | Ticket de `demo/mx`, relato escrito e identidad ficticia existente | 0,006 s |
| `c2.mp4` | Corrida real y continua de los agentes | 6,159 s |
| `c3.mp4` | Revisión de hechos, ley, canal y carta, sin aprobar | 29,721 s |
| `e-suscripcion.mp4` | Formulario real con la captura existente, **parcial**: sin registrar ni programar aviso | Toma aparte, 5,56 s |
| `recorrido-completo.mp4` | Máster continuo, sin acelerar ni cambiar resultados | 43,84 s en total |
| `raw/recorrido-completo.webm` | Original de Playwright | 43,84 s en total |
| `marcas.json` | Tiempos, origen, disponibilidad y limitaciones | Anclado al primer cuadro |

Los clips son H.264 a **780 × 1688, 25 fps**, con imagen real a doble resolución,
sin márgenes grises. Se inspeccionaron cuadros del tablero y de la carta: correos
ocultos mediante máscaras visuales; los datos originales de la app no se cambian.

Se gastaron **dos de los tres intentos** permitidos. El primero se conserva en
`ensayo-01-diagnostico/`: permitió detectar y corregir el padding de la captura y
la inyección de las máscaras. **Usar los clips de la raíz, no los de diagnóstico.**
No hubo ningún envío en las dos corridas.

## Banderas y seguimiento

| Función | Evidencia observada |
|---|---|
| Entrada única | Apagada: se mostró el formulario anterior |
| Suscripciones | Enlace y formulario disponibles; el clip solo prueba ese formulario |
| Plazos, vuelos y cobros | No expuestos por el inicio actual; no hay clips de sus resultados. El valor privado no se infiere desde su ausencia |
| Seguimiento | Primera toma: API devuelve 604 800 s. Toma seleccionada: **60 s** en `seguimientoPrevisto`, con la hora del servidor |

El coordinador informó que Daniel autorizó `FOLLOWUP_SECONDS=60` y que el nuevo
despliegue lo activaría. La segunda toma confirmó el valor de 60 s por la API real.
El texto visible de aprobación todavía muestra una fecha, no «en un minuto»; por
eso el grabador también comprueba el instante que devuelve el servidor.

**C4 no está grabado**: falta `DEMO_RECIPIENT`, y la instrucción del coordinador
fue detener el ensayo antes de «Aprobar y enviar». El operador hará la última
corrida con esa variable y `ALLOWED_RECIPIENTS` inyectadas en tiempo de ejecución,
con un destinatario que haya verificado en la lista real. Ningún correo real
aparece en este documento ni en el código.

El script espera el seguimiento automático hasta 90 s si el servidor anuncia el
adelanto. Si no lo anuncia, usa «¿Ya te respondieron?» y registra expresamente que
no se grabó un recordatorio de un minuto. La toma del buzón y sus adjuntos también
queda a cargo del operador. El guion final debe respetar estas diferencias.

## Validación y límites

- `npx tsc --noEmit` y `npm run lint`: correctos.
- `npm test`: 78 archivos correctos, 1218 pruebas correctas y 2 omitidas. Emitió un
  aviso `MaxListenersExceededWarning`; no falló ninguna prueba.
- Prueba técnica del micrófono, sin llamar a la app: WAV PCM mono de 48 kHz →
  `getUserMedia` → `MediaRecorder`; 14 761 bytes y pico de 445,3 Hz para un tono
  conocido de 440 Hz. No es un clip de producto ni una respuesta simulada.
- Prueba de privacidad: dos máscaras, campo de correo con puntos y texto original
  preservado. Inspección adicional de cuadros de la grabación real.
- `ffprobe`: máster de 43,84 s, H.264, 780 × 1688 y 25 fps.

No se observó un defecto de la app que impidiera C1–C3. No se afirma que se hayan
probado el envío, el correo recibido, la transición de seguimiento, la voz de
Daniel o los resultados de los caminos E: quedan pendientes para la corrida
autorizada del operador. El grabador no pertenece a la suite de Vitest y no se
modificó código de la app.

El `tomas.json` conserva el contrato publicado por el worker de animaciones
(rama `feat/video-animaciones`), con los mismos nombres de archivo y su esquema
de bloques, piezas y huecos E.
