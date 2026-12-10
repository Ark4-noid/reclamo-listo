# 02 · Arquitectura

Criterio: lo más simple que funcione de punta a punta en Vercel y se vea bien en el video. Una sola aplicación, un solo despliegue, tres cuentas externas.

## 1. Stack

| Pieza | Elección | Motivo |
|---|---|---|
| Aplicación | Next.js 15 (App Router) + React 19 + TypeScript `strict` | Recomendado; interfaz y API en un solo despliegue |
| Estilos | Tailwind 4 | Recomendado |
| Validación | Zod 4 | Un solo esquema para contratos, salidas de agentes y API |
| Agentes | Vercel AI SDK **v5** (`ai@^5`, `@ai-sdk/anthropic`, `@ai-sdk/openai` de la línea v5) | Recomendado. Ojo: la versión vigente en npm es la v7; se fija la v5 a propósito porque es la que el equipo domina. No instalar `ai@latest` |
| Modelos | `claude-sonnet-5-5` (visión, derecho, búsqueda, redacción) y `claude-haiku-5-5` (ordenar el relato, cruce, revisión, texto de escalamiento) | Ids por variable de entorno, para cambiarlos sin tocar código |
| Búsqueda web | Herramienta del proveedor: `anthropic.tools.webSearch_20250305` | Sin cuenta extra. Hay que activarla en la consola de Anthropic |
| Transcripción | `experimental_transcribe` del AI SDK con `openai.transcription('gpt-4o-mini-transcribe')` | Una llamada; acepta webm (Chrome) y mp4 (Safari) |
| Datos | Upstash Redis (integración de Vercel) con `@upstash/redis` | Sin servidor propio; plan gratis alcanza. `Redis.fromEnv()` lee `KV_REST_API_*` |
| Correo | Resend (`resend`) | Adjuntos, `replyTo` y envío programado (`scheduledAt`) |
| PDF | `pdf-lib` | JavaScript puro, corre en funciones de Vercel sin binarios |
| Despliegue | Vercel (plan Hobby, Fluid Compute) | 300 s por función: sobra |
| Pruebas | Vitest (unidad y contratos) + Playwright (un flujo de punta a punta con servicios falsos) | Mínimo para integrar sin romper |

Sin cambios respecto del stack recomendado. Se agregan solo Upstash Redis, Resend, `pdf-lib` y Vitest.

No se usa: base de datos SQL, colas, cron, autenticación, almacenamiento de archivos, Zustand (el estado vive en la página del caso y cabe en `useReducer`).

## 2. Diagrama de componentes

```mermaid
flowchart LR
  subgraph Navegador
    F[Formulario: voz + boleta]
    P[Página del caso: agentes, carta, confirmación]
  end
  subgraph Vercel["Next.js en Vercel"]
    A1[POST /api/casos]
    A2[POST /api/casos/:id/procesar  SSE]
    A3[POST /api/casos/:id/aprobar]
    A4[GET /api/casos/:id y /pdf]
    O[Orquestador]
    AG[Agentes: Escucha, Lector, Derechos, Detective, Redactor, Revisor]
    BL[(Base legal en el repositorio)]
    M[Mensajero]
  end
  R[(Upstash Redis)]
  AN[Anthropic: modelos + búsqueda web]
  OA[OpenAI: transcripción]
  RS[Resend]
  B[Buzón de demostración]
  U[Correo de la persona]
  D[Panel de Deska - opcional]

  F --> A1 --> R
  P --> A2 --> O --> AG
  AG --> AN
  AG --> OA
  AG --> BL
  O -- eventos --> R
  A2 -- eventos SSE --> P
  P --> A3 --> M
  M --> RS --> B
  RS -. aviso programado .-> U
  P --> A4 --> R
  D -. GET /api/publico/casos/:id .-> A4
```

## 3. Carpetas y dueños

```
src/
  contracts/      Esquemas Zod, tipos, eventos, interfaces de servicios        → paquete 0
  lib/            env.ts, container.ts, ids.ts, fechas.ts (días hábiles)       → paquete 0
  fakes/          Orquestador y servicios falsos, caso de ejemplo              → paquete 0
  agents/         Un archivo por agente                                        → paquete 1
  orchestrator/   Coordinación y validadores                                   → paquete 1
  legal/          Base legal y sus herramientas                                → paquete 1
  services/       Redis, correo, PDF, transcripción, mensajero, límites        → paquete 3
  app/api/        Rutas                                                        → paquete 3
  app/(sitio)/    Páginas                                                      → paquete 2
  components/     Componentes de interfaz                                      → paquete 2
demo/             Boletas, audios, guion                                       → paquete 4
tests/e2e/        Playwright                                                   → paquete 4
deska-panel/      Panel de Deska (opcional)                                    → paquete 5
```

Regla de nombres: los conceptos del dominio van en español (`Caso`, `Boleta`, `Carta`, `procesarCaso`); la plomería técnica y las variables de entorno, en inglés (`container`, `EMAIL_FROM`).

Reglas de dependencia:

- `contracts` no importa nada del proyecto.
- `agents`, `orchestrator` y `legal` importan `contracts` y `lib`. No importan `services` ni `app`: reciben los servicios por parámetro.
- `services` importa `contracts` y `lib`.
- `app/api` importa `lib/container` (que decide entre lo real y lo falso) y nada más del dominio.
- `components` y páginas importan `contracts` (tipos) y llaman a la API por HTTP. No importan `agents` ni `services`.

## 4. Modelo de datos

Un solo agregado: `Caso`. Esquema completo en `06-api-y-contratos.md`.

Claves en Redis:

| Clave | Contenido | Vence |
|---|---|---|
| `caso:{id}` | JSON del caso, sin imagen ni audio | 30 días |
| `caso:{id}:boleta` | `{ mime, base64 }` de la foto ya comprimida | 30 días |
| `caso:{id}:audio` | `{ mime, base64 }` del audio | 1 hora; se borra al transcribir |
| `caso:{id}:eventos` | Lista de eventos (JSON por elemento) | 30 días |
| `owner:{ownerId}:casos` | Conjunto de ids de casos | 30 días |
| `limite:ip:{ip}:{hora}` y `limite:dia:{fecha}` | Contadores | 1 hora / 1 día |

- `id` del caso: `nanoid` de 21 caracteres. Es la única credencial: quien tiene el enlace ve el caso. Aceptable para el MVP y dicho en `08-riesgos.md`.
- `ownerId`: `nanoid` generado en el navegador y guardado en `localStorage`. Sirve para listar «Tus reclamos».
- Estados: `recibido → procesando → listo_para_aprobar → enviado → toca_seguimiento → resuelto | escalado`, y `error` desde cualquier punto antes de `enviado`.

Datos personales: nombre y correo de la persona, y lo que aparezca en la boleta. No se pide RUT, CURP, RFC, dirección ni teléfono. El Lector tiene instrucción de no extraer números de tarjeta ni identificadores personales.

## 5. Entrada: voz y foto

- Voz: `MediaRecorder` en el navegador, tope de 90 s. Se sube tal cual (webm u mp4).
- Foto: el navegador la reduce a 1.600 px de lado mayor, JPEG calidad 0,8, antes de subirla. Tope de 1 MB tras reducir.
- El cuerpo de `POST /api/casos` debe pesar menos de 4 MB (Vercel corta en 4,5 MB). El navegador lo comprueba antes de enviar.
- Si el navegador no puede grabar o la persona no quiere, escribe el relato. El flujo es el mismo sin el paso de transcripción.

## 6. Agentes en vivo

- `POST /api/casos/:id/procesar` responde con `text/event-stream`. El orquestador corre dentro de esa misma petición (`runtime = 'nodejs'`, `maxDuration = 300`).
- Cada evento se **guarda en Redis y luego se escribe en la respuesta**. El orden lo da un contador `seq`.
- El orquestador se envuelve con `after()` de Next 15 (equivale a `waitUntil`) para que termine aunque el navegador se desconecte.
- Recuperación: si la conexión se corta o la persona recarga, la página pide `GET /api/casos/:id` (trae el caso y todos sus eventos) cada 2 s hasta que el estado deja de ser `procesando`. No hay otro mecanismo.
- Los eventos son frases cortas ya redactadas para la persona («Leyendo tu boleta», «Encontré el correo de atención a clientes»). No se transmite el texto del modelo letra por letra: la carta aparece completa y la interfaz la anima.
- Tope: si a los 120 s no hay `caso.listo`, el orquestador emite `caso.error` con código `TIEMPO_AGOTADO`.

Contrato de eventos en `06-api-y-contratos.md`. Coordinación en `03-agentes.md`.

## 7. Aprobación y envío (Mensajero)

`POST /api/casos/:id/aprobar` ejecuta, en orden, y devuelve el caso actualizado con el detalle de cada paso:

1. Comprueba que el estado es `listo_para_aprobar` (si ya es `enviado`, devuelve el caso tal cual: la operación es idempotente).
2. Si la persona editó la carta, guarda el texto editado y vuelve a pasar los validadores de código (no el Revisor).
3. Genera el PDF con `pdf-lib`.
4. Envía el correo con Resend:
   - `to`: en modo `demo`, siempre `DEMO_INBOX`; el canal real encontrado se muestra en el cuerpo y en pantalla.
   - `cc`: el correo de la persona, solo si está en `ALLOWED_RECIPIENTS`.
   - `replyTo`: el correo de la persona.
   - `attachments`: `reclamo.pdf` y la foto de la boleta.
5. Calcula la fecha de seguimiento: 5 días hábiles desde hoy (o `FOLLOWUP_SECONDS` segundos si la variable existe).
6. Programa el aviso a la persona con Resend `scheduledAt` (sin adjuntos), solo si su correo está en `ALLOWED_RECIPIENTS`.
7. Guarda `envio` y `seguimiento`, y pasa el estado a `enviado`.

Si falla el paso 4, el estado sigue en `listo_para_aprobar` y la interfaz ofrece reintentar. Si fallan los pasos 5 a 7 después de un envío correcto, el caso queda `enviado` con `seguimiento.aviso = 'no_programado'`: el seguimiento igual funciona por la regla de la sección 8.

### PDF

- Una página carta, `StandardFonts.Helvetica`. Contenido: encabezado «Reclamo de consumo», lugar y fecha, destinatario, datos de la compra en una tabla, párrafos de la carta, petición destacada, firma con nombre y correo, y pie con el aviso legal.
- `pdf-lib` no ajusta líneas: se necesita una función propia de corte de texto por ancho.
- Helvetica estándar solo codifica WinAnsi: antes de dibujar se eliminan los caracteres fuera de ese conjunto (emojis, comillas tipográficas raras se reemplazan por simples).
- No se guarda el archivo: `GET /api/casos/:id/pdf` lo genera cada vez desde el caso. Mismo caso, mismo PDF.

## 8. Seguimiento programado

Sin cron ni colas. Tres piezas:

1. **Fecha guardada**: `seguimiento.programadoPara` en el caso.
2. **Aviso por correo**: programado en Resend al aprobar. Texto: «Hoy toca revisar tu reclamo» con un botón que abre el caso.
3. **Transición perezosa**: cada lectura del caso (`GET /api/casos/:id` y el listado) compara la hora actual con `programadoPara`; si ya pasó y el estado es `enviado`, lo cambia a `toca_seguimiento` y lo guarda.

En `toca_seguimiento` la página pregunta «¿Te respondió la tienda?»:

- «Sí, se resolvió» → `resuelto`.
- «No me han respondido» → `escalado`: muestra el texto para SERNAC o Profeco (generado en la corrida inicial), el botón de copiar y el enlace al portal oficial.

Para el video: `FOLLOWUP_SECONDS=60`. El aviso llega al minuto y el caso cambia de estado solo. En el video se dice «para la demo, el plazo es de un minuto en vez de cinco días».

## 9. Protecciones mínimas

- **Modo demostración** (`EMAIL_MODE=demo`, único modo del MVP): ningún correo sale hacia direcciones fuera de `DEMO_INBOX` y `ALLOWED_RECIPIENTS`. El servicio de correo lo comprueba en un solo lugar y lanza error si se intenta otra cosa. Con `EMAIL_MODE=real` el servicio se niega a arrancar: el envío real está fuera del MVP.
- **Límites**: 5 casos por hora por IP y `DAILY_CASE_LIMIT` por día en total (por defecto 150). Al superarlos: HTTP 429 con mensaje claro.
- **Lectura de páginas web** (herramienta del Detective): solo `https`, sin IP privadas ni `localhost`, tope de 8 s y 500 KB, se extrae solo texto.
- **Claves**: solo en variables de entorno de Vercel. `.env.example` lleva nombres sin valores. Nada con prefijo `NEXT_PUBLIC_` salvo la URL base.
- **Instrucciones dentro del contenido**: el texto de la boleta, del relato y de las páginas web se trata como datos. Los prompts lo dicen de forma explícita (`03-agentes.md`).

## 10. Modo sin claves (`USE_FAKES=1`)

`lib/container.ts` entrega, según `USE_FAKES`:

- Orquestador falso: emite la secuencia de eventos del caso de ejemplo con pausas de 400 a 900 ms y termina en `listo_para_aprobar`.
- Servicios falsos: casos en memoria, correo que solo registra en consola, PDF real (no necesita claves), transcripción fija.

Sirve para construir la interfaz y la API en paralelo con los agentes, y para la prueba de Playwright.
