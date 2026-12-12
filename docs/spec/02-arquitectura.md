# 02 · Arquitectura

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Criterio: lo más simple que funcione de punta a punta en Vercel y se vea bien en el video. Una sola aplicación, un solo despliegue, cuatro cuentas externas.

## 1. Stack

| Pieza | Elección | Motivo |
|---|---|---|
| Aplicación | Next.js 15 (App Router) + React 19 + TypeScript `strict` | Recomendado; interfaz y API en un solo despliegue |
| Estilos | Tailwind 4 | Recomendado |
| Validación | Zod 4 | Un solo esquema para contratos, salidas de agentes y API |
| Agentes | Vercel AI SDK **v5**: `ai` 5.x y `@ai-sdk/anthropic` **2.x** (los proveedores de major 2 son los del AI SDK 5) | Recomendado. La versión vigente en npm es la v7: se fija la v5 a propósito. Versiones exactas en `package.json` y `package-lock.json` en el repositorio |
| Modelos | `claude-sonnet-5-5` (visión, derecho, búsqueda, redacción) y `claude-haiku-5-5` (ordenar el relato, revisión) | Ids por variable de entorno |
| Búsqueda web | Herramienta del proveedor: `anthropic.tools.webSearch_20250305`, con `allowedDomains` | Sin cuenta extra. Hay que activarla en la consola de Anthropic |
| Transcripción | **ElevenLabs Speech-to-Text**, por HTTP (`POST https://api.elevenlabs.io/v1/speech-to-text`, cabecera `xi-api-key`, `multipart` con `file`, `model_id` y `language_code=es`) | Decisión de Daniel. Sin dependencia nueva. El `model_id` vigente (familia Scribe) se confirma en la prueba de humo del paquete 0 y queda como constante en `services/transcripcion.ts` |
| Datos | Upstash Redis (integración de Vercel) con `@upstash/redis` | Sin servidor propio. `Redis.fromEnv()` lee `KV_REST_API_*` |
| Correo | Resend (`resend`) | Adjuntos, `replyTo`, envío programado, claves de idempotencia |
| PDF | `pdf-lib` | JavaScript puro, corre en funciones de Vercel sin binarios |
| Despliegue | Vercel, proyecto `reclamo-listo` (**ya existe**, conectado al repositorio, despliega desde `main`). **Necesita `vercel.json` en la raíz con `"framework": "nextjs"`**, que declara el marco para la compilación en Vercel | 300 s por función |
| Pruebas | Vitest (unidad y contratos) + Playwright (un flujo con servicios falsos) | Mínimo para integrar sin romper |

No se usa: base de datos SQL, colas, cron, autenticación, almacenamiento de archivos, SSE, Zustand, proveedor de OpenAI.

## 2. Diagrama de componentes

```mermaid
flowchart LR
  subgraph Navegador
    F[Formulario: relato + ticket]
    P[Página del caso: sondeo cada 1 s]
  end
  subgraph Vercel["Next.js en Vercel"]
    A1[POST /api/casos]
    A2[POST /api/casos/:id/procesar → 202]
    A3[POST /api/casos/:id/aprobar]
    A4[GET /api/casos/:id  y  /pdf]
    O[Orquestador, dentro de after]
    AG[Agentes: Escucha, Lector, Derechos, Detective, Redactor, Revisor]
    BL[(Base legal y directorio)]
    M[Mensajero]
  end
  R[(Upstash Redis: caso, eventos, candados)]
  AN[Anthropic: modelos + búsqueda web]
  EL[ElevenLabs: voz a texto]
  RS[Resend]
  B[Buzón de demostración]
  U[Correo de la persona]
  D[Panel de Deska - opcional]

  F --> A1 --> R
  P --> A2 --> O --> AG
  AG --> AN
  AG --> EL
  AG --> BL
  O -- eventos --> R
  P -- lee eventos --> A4 --> R
  P --> A3 --> M
  M --> RS --> B
  RS -. aviso programado .-> U
  D -. GET /api/publico/casos/:id .-> A4
```

## 3. Carpetas y dueños

```
src/
  contracts/      Esquemas Zod, tipos, eventos, interfaces                    → integrador (lo crea el paquete 0)
  lib/            env.ts, container.ts, ids.ts, fechas.ts, paises.ts          → integrador (lo crea el paquete 0)
  fakes/          Orquestador y servicios falsos, caso de ejemplo             → integrador (lo crea el paquete 0)
  agents/         Un archivo por agente                                       → paquete 1
  orchestrator/   Coordinación, presupuesto, validadores, plantillas          → paquete 1
  legal/          Base legal, directorio y sus herramientas                   → paquete 1
  services/       Redis, correo, PDF, transcripción, mensajero, límites       → paquete 3
  app/api/        Rutas                                                       → paquete 3 (las crea el paquete 0)
  app/(sitio)/    Páginas                                                     → paquete 2
  components/     Componentes de interfaz                                     → paquete 2
demo/             Comprobantes, audios, relatos                               → paquete 4 (fixtures iniciales: paquete 0)
scripts/          humo.ts, caso.ts                                            → integrador
tests/e2e/        Playwright                                                  → paquete 4
deska-panel/      Panel de Deska (opcional)                                   → paquete 5
```

Raíz (`package.json`, lockfile, `tsconfig.json`, configuración de Next, Tailwind, Vitest y Playwright): **integrador**.

Regla de nombres: conceptos del dominio en español (`Caso`, `Carta`, `procesarCaso`); plomería técnica y variables de entorno, en inglés.

Reglas de dependencia:

- `contracts` no importa nada del proyecto.
- `agents`, `orchestrator` y `legal` importan `contracts` y `lib`. No importan `services` ni `app`: reciben los servicios por parámetro.
- `services` importa `contracts` y `lib`.
- `app/api` importa `lib/container` y `contracts`. Nada más.
- `components` y páginas importan `contracts` (tipos y `textoCarta`) y llaman a la API por HTTP.

`src/lib/paises.ts` exporta `PAISES_ACTIVOS`, que empieza en `['MX']`. El integrador agrega `'CL'` cuando la base de Chile esté lista y probada.

## 4. Modelo de datos

Un solo agregado: `Caso`. Esquema, transiciones e invariantes en `06-api-y-contratos.md`.

| Clave en Redis | Contenido | Vence |
|---|---|---|
| `caso:{id}` | JSON del caso, sin imagen ni audio | 14 días |
| `caso:{id}:boleta` | `{ mime, base64 }` de la foto ya reducida | 14 días |
| `caso:{id}:audio` | `{ mime, base64 }` del audio | 1 hora; se borra al transcribir |
| `caso:{id}:eventos` | Lista de eventos de la corrida vigente | 14 días |
| `caso:{id}:candado:corrida` | `runId` | 150 s |
| `caso:{id}:candado:envio` | marca | 60 s |
| `limite:{accion}:ip:{ip}:{hora}` y `limite:dia:{fecha}` | Contadores | 1 hora / 1 día |

- `id`: `nanoid` de 21 caracteres. Es la única credencial: quien tiene el enlace ve el caso.
- No hay historial ni identificador de dueño: la persona vuelve a su caso con el enlace.
- Datos personales: nombre y correo, y **lo que traiga la foto del comprobante**. El Lector no extrae números de tarjeta ni identificadores, pero la imagen los conserva y se adjunta al correo. La pantalla de inicio lo dice y todo vence a los 14 días.

## 5. Entrada

- **Relato escrito: es la entrada garantizada.** Se construye y se prueba primero.
- **Nota de voz: mejora**, después de comprobar formatos con ElevenLabs (webm de Chrome, mp4 de Safari). `MediaRecorder` en el navegador, tope de 90 s. Si el navegador no puede grabar, la pantalla solo ofrece escribir.
- Foto: el navegador la reduce a 1.600 px de lado mayor, JPEG calidad 0,8. Tope de 1 MB tras reducir.
- El cuerpo de `POST /api/casos` debe pesar menos de 4 MB (Vercel corta en 4,5 MB). El navegador lo comprueba antes.

## 6. Ejecución de la corrida y agentes en vivo

Sin SSE. Tres pasos:

1. `POST /api/casos/:id/procesar` adquiere el candado de corrida (operación atómica en Redis), obtiene un `runId`, **registra el trabajo con `after()` y responde `202`**. `after()` ejecuta su función cuando la respuesta ya terminó; la función sigue viva hasta `maxDuration = 300`.
2. Dentro de `after()`, `procesarCaso(casoId, runId, servicios)` corre el orquestador. Cada evento se guarda en la lista `caso:{id}:eventos`.
3. La página sondea `GET /api/casos/:id?desde=<último seq>` **cada 1 s** y pinta los eventos nuevos. Deja de sondear cuando el estado sale de `recibido`/`procesando`.

Consecuencias:

- No hay conexión larga que se pueda cortar. Recargar la página o perder la red no afecta la corrida: al volver, el sondeo trae todo.
- Dos pestañas o un doble toque no lanzan dos corridas: la segunda petición recibe el `runId` de la primera.
- El retraso visible máximo es de 1 s por evento. La interfaz reparte los eventos que llegan juntos con 250 ms de separación.
- Los eventos son frases ya redactadas con datos reales de la herramienta ejecutada. La carta aparece completa al final.

Presupuesto de tiempo: objetivo 80 s, tope 100 s, un solo reloj (`03-agentes.md`, sección 5). El trabajo se corta a los 98 s para reservar el cierre, y la corrida sale de `procesando` solo por `RepositorioCasos.cerrarCorrida`, que guarda el resultado, cambia el estado y agrega los eventos terminales en un solo paso. Una corrida abortada o tardía no puede escribir: el repositorio rechaza toda escritura cuyo `runId` no sea el vigente.

Si la función muere a mitad de corrida, el candado vence a los 150 s. La página, tras 110 s sin `caso.listo` ni `caso.error`, muestra el error `TIEMPO_AGOTADO` con «Intentar de nuevo» (máximo 3 corridas por caso).

## 7. Aprobación y envío (Mensajero)

`POST /api/casos/:id/aprobar` con `{ cartaVersion }`. Objetivo: **un solo correo por caso**, aunque lleguen dos peticiones a la vez o la función muera a mitad.

1. Lee el caso.
   - Estado `enviado` o posterior → devuelve el resultado existente. Fin.
   - Estado distinto de `listo_para_aprobar`, o `cartaVersion` distinta de la vigente → `409`.
2. Toma el candado de envío (`SET NX`, 60 s) y recibe el **token** de esa adquisición. Si no lo obtiene → `409` `ENVIO_EN_CURSO`.
3. Vuelve a leer el caso (pudo cambiar) y repite la comprobación del paso 1.
4. `validarCarta` sobre la carta guardada. Si falla → `422` `CARTA_NO_VALIDA`.
5. Genera el PDF y calcula su huella.
6. **Guarda `envio` con `correo.estado = pendiente`**: destinatario, asunto, versión de carta, huella del PDF y clave `correo:{id}:v{versión}`. Si ya existía un `envio` pendiente (intento anterior interrumpido), reutiliza ese registro tal cual: mismo destinatario, misma clave.
7. Llama a Resend con esa clave de idempotencia:
   - `to`: siempre `DEMO_INBOX`. El canal real encontrado va en el cuerpo y en pantalla.
   - `cc`: el correo de la persona, solo si está en `ALLOWED_RECIPIENTS`.
   - `replyTo`: el correo de la persona.
   - `attachments`: `reclamo.pdf` y la foto del comprobante.
8. Guarda `correo.estado = hecho`, `idProveedor`, `enviadoEn`.
9. Calcula `seguimiento.programadoPara`: 5 días hábiles desde hoy, o `FOLLOWUP_SECONDS` si existe.
10. Si el correo de la persona está permitido: guarda `aviso.estado = pendiente` con clave `aviso:{id}`, programa el aviso en Resend (`scheduledAt`, sin adjuntos) con esa clave, y guarda `hecho` con su id. Si falla, queda `fallo`: no es fatal.
11. Estado → `enviado`. Suelta el candado **con su token**: si el candado venció y otra petición lo tomó, no se le suelta el suyo.

Qué pasa si algo se interrumpe:

| Momento de la falla | Estado que queda | Al reintentar |
|---|---|---|
| Antes del paso 6 | `listo_para_aprobar`, sin `envio` | Empieza de cero |
| Entre 6 y 8 (no se sabe si Resend envió) | `listo_para_aprobar`, `correo: pendiente` | Dentro de 23 horas: reenvía **con la misma clave** y Resend no duplica. Después: no reenvía (ver abajo) |
| Resend responde error | `correo: fallo` → `502` | Dentro de 23 horas: reenvía con la misma clave. Después: no reenvía (ver abajo) |
| Después del 8 | `correo: hecho`, estado aún `listo_para_aprobar` | Salta el envío y continúa desde el paso 9 |
| En el 10 | `enviado`, `aviso: fallo` | No se reintenta. El seguimiento funciona igual por la sección 8 |

Resend conserva las claves de idempotencia 24 horas. El registro en Redis es la fuente de verdad, y `correo.en` guarda el instante del primer intento mientras el efecto no esté `hecho`. **Pasadas 23 horas de ese intento** (las 24 de Resend con una hora de margen), un envío que no quedó `hecho` **no se reintenta**: no se sabe si la carta salió y repetir la clave ya no protege de una segunda carta. Al aprobar de nuevo, el efecto se da por hecho con el instante de aquel intento (sin id del proveedor), queda constancia en el registro del servidor y el flujo sigue con el seguimiento.

En un reintento, el PDF regenerado debe tener la misma huella que se registró; si no coincide, no se envía (`502` `CORREO_FALLO`).

### PDF

- Tamaño carta, `StandardFonts.Helvetica`. Contenido: encabezado «Reclamo de consumo», lugar y fecha, destinatario, datos de la compra, texto de la carta (`textoCarta`), firma con nombre y correo, y pie con el aviso legal.
- `pdf-lib` no ajusta líneas: función propia de corte por ancho. **Con salto de página** si el texto no cabe.
- Helvetica estándar solo codifica WinAnsi: se eliminan los caracteres fuera de ese conjunto y se normalizan las comillas tipográficas. Tildes, ñ, ¿ y ¡ deben salir bien: se prueba.
- Determinista: la fecha que muestra es **`carta.fecha`**, fijada al generar la carta, y los metadatos usan `caso.creadoEn`. No depende del día en que se aprueba o se descarga: el adjunto del correo, un reintento y una descarga posterior dan los mismos bytes y la misma huella.
- No se guarda el archivo: `GET /api/casos/:id/pdf` lo genera cada vez.

## 8. Seguimiento

Sin cron ni colas. Lo que hacemos es **recordar**, no leer respuestas: Reclamo Listo no ve el buzón de la persona. Los textos lo dicen así («te recordamos revisar»).

1. **Fecha guardada**: `seguimiento.programadoPara`.
2. **Aviso por correo**, programado en Resend al aprobar.
3. **Transición perezosa**: cada `GET /api/casos/:id` compara la hora con `programadoPara`; si ya pasó y el estado es `enviado`, lo cambia a `toca_seguimiento`.
4. **Lectura programada en la página**: como el sondeo termina al salir de `procesando`, la página, estando en `enviado`, calcula cuánto falta con el campo `ahora` del servidor. Si faltan 10 minutos o menos, programa una lectura para ese momento más 1 s, y reintenta cada 2 s hasta ver el cambio. Además lee al volver a tener foco. Así el cambio de estado **se ve sin recargar**.

En `toca_seguimiento` (o antes, si la persona se adelanta) la página pregunta «¿Te respondió la tienda?»:

- «Sí, se resolvió» → `resuelto`.
- «No me han respondido» → `escalado`: texto para Profeco o SERNAC, botón de copiar y enlace al portal.

En ambos casos, si el aviso programado sigue pendiente, **se cancela** en Resend.

Para el video: `FOLLOWUP_SECONDS=60`, dicho en pantalla.

## 9. Protecciones mínimas

- **Modo demostración** (`EMAIL_MODE=demo`, único modo): ningún correo sale hacia direcciones fuera de `DEMO_INBOX` y `ALLOWED_RECIPIENTS`. Se comprueba en un solo lugar. Con otro valor, la aplicación no arranca.
- **Sin dominio verificado en Resend**: solo se puede enviar desde `onboarding@resend.dev` al **correo exacto del dueño de la cuenta**. Ese correo es entonces `DEMO_INBOX` y el único valor útil de `ALLOWED_RECIPIENTS`. Otros buzones o alias fallan con 403 aunque estén en nuestra lista.
- **Límites por IP**, por acción: crear 20 por hora, procesar 40 por hora, aprobar 40 por hora. Tope diario de casos `DAILY_CASE_LIMIT` (150). Máximo 3 corridas por caso.
- **Recursos agotados**: se activa `MAINTENANCE=1` y la aplicación muestra «Estamos en mantenimiento». **No se pasa producción a servicios falsos en silencio.**
- **Lectura de páginas web**: solo `https`, solo dominios oficiales del directorio (también tras redirecciones), tope de 6 s y 500 KB, solo texto.
- **Claves**: solo en variables de entorno de Vercel. Nada con prefijo `NEXT_PUBLIC_` salvo la URL base.
- **Instrucciones dentro del contenido**: relato, comprobante y páginas web se tratan como datos; el texto que viene de la persona no entra a la carta sin pasar por los validadores.

## 10. Modo sin claves (`USE_FAKES=1`)

Solo para desarrollo local y la prueba de Playwright. `lib/container.ts` entrega:

- Orquestador falso: emite la secuencia de ejemplo con pausas de 400 a 900 ms y termina en `listo_para_aprobar`.
- Servicios falsos: casos en memoria, correo que registra en consola, PDF real, transcripción fija.

Los falsos guardan en memoria del proceso: **no sirven en Vercel**, donde cada petición puede caer en una instancia distinta. El despliegue usa siempre servicios reales; mientras el paquete 1 no esté listo, el contenedor puede combinar servicios reales con el orquestador falso (`USE_FAKE_ORCHESTRATOR=1`, variable temporal del integrador que se elimina en la integración).
