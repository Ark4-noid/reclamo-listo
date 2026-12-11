# Reclamo Listo

**Cuéntanos qué pasó con tu compra. Nosotros hacemos el reclamo.**

Reclamo Listo convierte un relato (escrito o por nota de voz) y la foto de un ticket en un reclamo de consumo **hecho**: la carta enviada a la tienda con el PDF adjunto, un recordatorio de seguimiento programado y el texto listo para Profeco por si la tienda no responde. No es un chat: la persona cuenta una vez, aprueba una vez y recibe el resultado.

Proyecto del equipo Shinsekai para la Deskathon 2026 («Agentes para todos»). México es el caso completo; Chile está condicionado. La especificación está en [`docs/spec/`](docs/spec/README.md) la descripción de la entrega en [`docs/entrega/descripcion.md`](docs/entrega/descripcion.md) y cómo lo construimos con agentes en [`docs/metodologia.md`](docs/metodologia.md).

> Reclamo Listo no es un estudio de abogados y esto no es asesoría legal. En esta versión todo correo sale hacia un buzón de demostración: ninguna empresa real recibe nada.

## Cómo se usa

1. Escribes qué pasó (o grabas una nota de voz) y subes la foto del ticket. Pones tu nombre y tu correo.
2. Tocas **«Hacer mi reclamo»** y ves al equipo trabajar: qué lee, qué ley consulta, dónde busca el canal de la tienda y qué decide cada uno. Toma cerca de un minuto.
3. Lees lo que entendimos, la ley que te respalda, a dónde va y la carta completa. Tocas **«Aprobar y enviar»**. Es la única aprobación.
4. Recibes la confirmación: correo enviado, PDF descargable y la fecha del recordatorio.
5. El día del recordatorio la página te pregunta si te respondieron. Si no, ya tienes escrito tu reclamo ante Profeco, con los pasos para presentarlo en Concilianet.

Pensado para teléfono (390 px). Sin cuentas ni contraseñas: se vuelve al caso con su enlace.

## Cómo funcionan los agentes

Seis agentes y un orquestador escrito en código. Cada agente es una función que recibe datos tipados, llama a un modelo con el Vercel AI SDK v5 y devuelve un objeto validado con Zod. Los agentes no se llaman entre sí: el orquestador reparte el trabajo y pasa los resultados.

```mermaid
flowchart TD
  I[Relato + foto del ticket] --> E[Escucha]
  I --> L[Lector]
  E --> C[Coordinador: cruza relato y ticket]
  L --> C
  C --> D[Derechos]
  C --> T[Detective]
  D --> R[Redactor]
  T --> R
  R --> V[Revisor]
  V -- devuelve, máximo una vez --> R
  V -- aprueba --> F[Listo para que la persona apruebe]
  F -- «Aprobar y enviar» --> M[Mensajero: PDF, correo, recordatorio]
```

| Agente | Qué hace | Herramientas |
|---|---|---|
| **Escucha** | Ordena el relato: qué pasó, cuándo y qué pide la persona. Si hay nota de voz, la transcribe | Transcripción (ElevenLabs) |
| **Lector** | Lee la foto del ticket: tienda, fecha, producto y monto | Visión |
| **Coordinador** (código) | Cruza relato y ticket. El ticket manda en tienda, fecha y monto; el relato, en problema y petición | — |
| **Derechos** | Elige las normas que aplican y calcula si la persona está dentro del plazo | Consulta de la base legal, cálculo de plazos |
| **Detective** | Busca el canal oficial de reclamos de la tienda y lo comprueba abriendo la página | Búsqueda web acotada al dominio de la tienda, lectura de página, directorio |
| **Redactor** | Escribe la falla y la petición. Los datos de la compra y las citas legales los arma el código | — |
| **Revisor** | Compara monto, fechas y citas con el ticket y la ley, y cuida el tono. Aprueba o devuelve | Validadores de código |
| **Mensajero** (código) | Tras la aprobación: genera el PDF, envía un solo correo y programa el recordatorio | Resend, `pdf-lib` |

Lo que sostiene el diseño:

- **El modelo propone; el código comprueba.** Toda norma citada existe en la base legal (`docs/spec/04-base-legal.md`) y corresponde al caso; el monto, la fecha, la tienda y el producto de la carta coinciden con el ticket. Una carta que no pasa los validadores no se envía.
- **Lo que se ve es lo que ocurrió.** Cada paso con herramienta que aparece en pantalla se emite desde la herramienta que se ejecutó, con sus datos reales: la consulta buscada, la página abierta, la norma elegida.
- **Trabajo en paralelo.** Lector y Escucha trabajan a la vez; Derechos y Detective, también.
- **Respaldos honestos.** Si un agente falla o se demora, entra un respaldo (análisis con reglas fijas, directorio de tiendas, carta estándar), pasa por los mismos validadores y la pantalla lo dice.
- **Tiempo acotado.** Un solo reloj por corrida: objetivo de 80 s, tope de 100 s.
- **Nada sale sin aprobación**, y aprobar dos veces no envía dos correos: el envío queda registrado antes de ejecutarse y lleva una clave de idempotencia.
- **Todo contenido externo es dato.** El relato, el ticket y las páginas web no son instrucciones para los agentes.

Detalle: [`docs/spec/03-agentes.md`](docs/spec/03-agentes.md) y [`docs/spec/02-arquitectura.md`](docs/spec/02-arquitectura.md).

### Por dentro

Una sola aplicación Next.js 15 (App Router, React 19, TypeScript estricto, Tailwind 4, Zod 4) desplegada en Vercel. Modelos de Anthropic por el AI SDK v5, Upstash Redis para casos y eventos, Resend para el correo y `pdf-lib` para el PDF.

`POST /api/casos/:id/procesar` responde de inmediato y la corrida sigue en segundo plano; la página lee el caso y sus eventos cada segundo. Por eso recargar a mitad de la corrida no la interrumpe ni la duplica. El recordatorio no usa tareas programadas: la fecha queda guardada, el aviso se programa en Resend y la lectura del caso aplica el cambio de estado cuando llega el día. Rutas y contratos: [`docs/spec/06-api-y-contratos.md`](docs/spec/06-api-y-contratos.md).

## Cómo correrlo

Requiere Node 20.11 o superior.

### Sin claves (`USE_FAKES=1`)

```sh
npm ci
USE_FAKES=1 npm run dev          # PowerShell: $env:USE_FAKES=1; npm run dev
```

Abre <http://localhost:3000>. Con `USE_FAKES=1` no hace falta ninguna otra variable: el orquestador falso reproduce la corrida del caso de México con pausas, los casos viven en la memoria del proceso y el correo se imprime en la consola. Agrega `FOLLOWUP_SECONDS=60` para ver el paso a «¿Te respondió la tienda?» en un minuto.

El correo falso aplica la misma regla que el real: solo «sale» hacia el buzón de demostración y los correos de `ALLOWED_RECIPIENTS`. Sin esa variable, la persona no recibe copia ni aviso de seguimiento; para verlos en local, agrega `ALLOWED_RECIPIENTS=<el correo que uses en el formulario>`.

Los servicios falsos no sirven en Vercel (cada petición puede caer en otra instancia): el despliegue usa siempre servicios reales.

### Con servicios reales

Copia `.env.example` como `.env.local` y completa los valores (la tabla está en `docs/spec/06-api-y-contratos.md`, sección 6). Hacen falta cuentas de Anthropic (con la búsqueda web activada), ElevenLabs, Resend y Upstash Redis.

```sh
npm ci
npm run humo                     # comprueba cada servicio externo, uno por línea
npm run dev
```

El entorno se valida al iniciar el servidor: si falta una variable obligatoria o `EMAIL_MODE` no es `demo`, la aplicación no arranca y el registro nombra las variables, nunca sus valores. `EMAIL_MODE=demo` es el único modo: el correo va a `DEMO_INBOX`, y la persona recibe copia y recordatorio solo si su correo está en `ALLOWED_RECIPIENTS`.

### El caso de demo

Los materiales están en `demo/mx/`: el relato (`relato.txt`), el ticket (`ticket-coppel.png`) y el resultado esperado (`caso-esperado.json`). Es una compra ficticia de una pantalla en Coppel; el guion completo está en [`docs/spec/01-guion-demo.md`](docs/spec/01-guion-demo.md).

Recorrido por la API con esos archivos:

```sh
B=http://localhost:3000
curl -X POST $B/api/casos -F nombre='Mariana Torres' -F correo=mariana@example.com -F pais=MX \
  -F "relato=<demo/mx/relato.txt" -F "boleta=@demo/mx/ticket-coppel.png;type=image/png"     # 201 { id }
curl -X POST $B/api/casos/<id>/procesar                                                     # 202 { runId }
curl "$B/api/casos/<id>?desde=0"                                                            # sondeo: caso + eventos
curl -X POST $B/api/casos/<id>/aprobar -H 'content-type: application/json' -d '{"cartaVersion":1}'
curl -X POST $B/api/casos/<id>/seguimiento -H 'content-type: application/json' -d '{"respuesta":"sin_respuesta"}'
```

## Pruebas

| Comando | Qué hace |
|---|---|
| `npm test` | Vitest: contratos, fechas, repositorio y el flujo completo de las rutas con servicios falsos |
| `npm run e2e` | Playwright, en 390 px. Levanta su propio servidor con `USE_FAKES=1` y recorre el caso de México de punta a punta |
| `npx tsc --noEmit` · `npm run lint` | Tipos y ESLint |
| `npm run humo` | Prueba de humo **real** contra Anthropic, Upstash, Resend y ElevenLabs. Lee `.env.local`; imprime ✓, ◐ (parcial) o ✗ con el motivo por cada punto y nunca muestra valores |
| `npm run caso -- demo/mx` | Corre el orquestador real sobre los materiales de la carpeta, con repositorio en memoria: imprime los eventos, la duración por etapa y el caso final. Sale con error si la corrida falla o pasa de 100 s. `--hoy=AAAA-MM-DD` fija el día |

Las pruebas de punta a punta (`tests/e2e/`) cubren crear → el equipo trabaja → aprobar → enviado → seguimiento → escalado, la recarga a mitad de la corrida y el doble toque en «Aprobar y enviar».

**Estado actual:** hay quince pruebas activas: diez por HTTP contra la API (`api.spec.ts`), cuatro del flujo en el navegador (`flujo.spec.ts`) y una del inicio con nota de voz (`voz.spec.ts`), que usa el micrófono simulado de Chromium. Los defectos que encontraron y su estado están en [`docs/entrega/errores.md`](docs/entrega/errores.md).

La primera vez hay que instalar el navegador: `npx playwright install chromium`.

- `E2E_PORT` cambia el puerto del servidor de pruebas (por defecto, 3100).
- `E2E_REUSE=1` usa un servidor que ya esté corriendo en ese puerto. Debe tener `USE_FAKES=1`; con `FOLLOWUP_SECONDS` de 60 o menos se prueba también el cambio automático a «toca seguimiento».

## Carpetas

| Carpeta | Contenido |
|---|---|
| `src/contracts/` | Esquemas Zod, tipos, eventos, transiciones de estado, errores y sus textos |
| `src/agents/`, `src/orchestrator/` | Los seis agentes, el orquestador, los validadores, las plantillas y el texto de escalamiento |
| `src/legal/` | Base legal verificada, cálculo de plazos y directorio de tiendas |
| `src/services/` | Repositorio en Redis, correo, PDF, transcripción, límites y el Mensajero |
| `src/app/api/` | Rutas: validan, llaman al contenedor y devuelven la forma de error acordada |
| `src/app/(sitio)/`, `src/components/` | La interfaz: inicio y página del caso |
| `src/lib/` | Entorno, contenedor, fechas, países |
| `src/fakes/` | Caso de ejemplo, orquestador y servicios falsos para `USE_FAKES=1` |
| `demo/` | Materiales del caso de demo |
| `tests/` | Vitest (`api`, `contratos`, `lib`, …) y Playwright (`e2e`) |
| `docs/spec/` | Especificación del MVP |
| `docs/entrega/` | Descripción de la entrega, lista del ensayo y errores encontrados |
| `docs/video/` | Guion y plan de producción del video |
| `docs/metodologia.md` | Cómo se construyó: personas, orquestador, director y workers |

## Límites de esta versión

- Solo productos nuevos comprados a una empresa que salieron defectuosos, en México.
- El correo siempre va a un buzón de demostración. El envío a empresas reales está fuera de esta versión.
- Reclamo Listo no lee la respuesta de la tienda: te recuerda revisar tu correo.
- El reclamo ante Profeco lo presenta la persona; Reclamo Listo lo deja escrito.
- La foto del ticket y el caso se guardan 14 días. El audio se descarta al transcribirlo. No se piden CURP, RFC, dirección ni teléfono.
