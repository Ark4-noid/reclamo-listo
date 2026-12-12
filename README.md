# Reclamo Listo

**Sube una foto. Nosotros hacemos el trámite.**

Reclamo Listo ayuda a reclamarle a una empresa en México. Subes una foto (un ticket, el correo de una suscripción, un pase de abordar o un estado de cuenta) y cuentas qué pasó, por escrito o con tu voz. Un equipo de siete agentes lee la foto, calcula tus plazos, busca la ley que te respalda y el canal oficial de la empresa, y escribe y revisa la carta. Tú la apruebas con un botón y se envía.

No es un chat: cuentas una vez, apruebas una vez y recibes el trámite hecho.

- **Para quién:** cualquier persona que compró algo que falló, a la que le cobraron de más o le cancelaron un vuelo, y que no sabe qué ley la protege ni a quién escribirle.
- **Producción:** <https://reclamo-listo-omega.vercel.app>
- **Video (1:52):** <https://youtu.be/ikdZcMwqHCc>
- **Guía de uso y video:** <https://reclamo-listo-omega.vercel.app/guia> · el video también está en el repositorio: [`public/video/reclamo-listo.mp4`](public/video/reclamo-listo.mp4)
- **La app, sin la landing:** <https://reclamo-listo-omega.vercel.app/app>
- **Deskathon 2026**, tema «Agentes para todos». Equipo SHINSEKAI.

> **Aviso.** Reclamo Listo no es un estudio de abogados y esto no es asesoría legal. En esta versión todos los correos van a un buzón de demostración: ninguna empresa real recibe nada.

## Contenido

- [Qué hace](#qué-hace)
- [Cómo funciona](#cómo-funciona)
- [Capturas](#capturas)
- [Arquitectura en breve](#arquitectura-en-breve)
- [Correrlo en local](#correrlo-en-local)
- [Scripts y pruebas](#scripts-y-pruebas)
- [Paneles de Deska](#paneles-de-deska)
- [Límites y aviso legal](#límites-y-aviso-legal)
- [Equipo](#equipo)
- [Documentación](#documentación)

## Qué hace

| Traes | Reclamo Listo prepara | Si la empresa no responde |
|---|---|---|
| Ticket de un producto que falló | Carta de reclamo por garantía, con los artículos de la Ley Federal de Protección al Consumidor (LFPC) y el canal oficial de la tienda | Texto y pasos para tu queja ante Profeco (Concilianet) |
| Ticket de una compra reciente | «Tus plazos»: hasta cuándo puedes arrepentirte o usar la garantía, con avisos antes de que venzan | — |
| Pase de abordar de un vuelo retrasado o cancelado | Reclamo a la aerolínea con la compensación que corresponde según la Ley de Aviación Civil | Texto y pasos para tu queja ante Profeco |
| Estado de cuenta con un cobro raro o duplicado | Reclamo al comercio o solicitud de aclaración al banco | Texto y pasos ante Profeco (comercio) o la Condusef (banco) |
| Correo de una prueba gratis | «Cancela a tiempo»: aviso un día antes del cobro, con la cancelación preparada | — |

Cada camino nuevo está detrás de una bandera (`ENTRADA_UNICA`, `PLAZOS`, `VUELOS`, `COBROS`, `SUSCRIPCIONES`); con todas apagadas queda el reclamo por producto con falla. México es el único país activo: Chile está en el código, pero apagado hasta validar cada módulo (`PAISES_HABILITADOS`).

## Cómo funciona

```mermaid
flowchart LR
  A[Subes una foto] --> B[Clasificador: qué documento es]
  B --> C[Cuentas qué pasó: texto o voz]
  C --> D[El equipo de agentes trabaja<br/>y lo ves paso a paso]
  D --> E{Tú revisas la carta}
  E -- «Aprobar y enviar» --> F[Mensajero: PDF, correo<br/>y recordatorio]
  F --> G{¿Te respondieron?}
  G -- Sí --> H[Resuelto]
  G -- No --> I[Texto y pasos para<br/>Profeco o la Condusef]
```

1. **Subes la foto.** El navegador la achica y la envía de inmediato; un clasificador decide si es ticket, suscripción, pase de abordar o estado de cuenta.
2. **Cuentas qué pasó.** Por escrito o con una nota de voz, mientras la foto se lee.
3. **El equipo trabaja** (cerca de un minuto). Ves qué lee cada agente, qué ley consulta, qué página abre y qué se pasan entre ellos.
4. **Apruebas.** Ves lo que entendimos, la ley con su fuente, a dónde va y la carta completa. Puedes editarla. Sin tu aprobación no sale nada.
5. **Se envía.** Un solo correo con el PDF, y queda programado el recordatorio.
6. **Seguimiento.** El día del recordatorio te preguntamos si te respondieron. Si no, te dejamos escrita la queja y los pasos: **la presentas tú**.

### El equipo de agentes

Siete integrantes con nombre (`AgenteId` en [`src/contracts/agentes.ts`](src/contracts/agentes.ts)). Seis llaman a un modelo con el AI SDK v5 y devuelven un objeto validado con Zod; el Coordinador trabaja con reglas en código. Los agentes no se llaman entre sí: el orquestador reparte el trabajo y pasa los resultados.

```mermaid
flowchart TD
  F[Foto] --> L[Lector<br/>lee la foto]
  R[Relato o nota de voz] --> E[Escucha<br/>entiende lo que contaste]
  L --> C[Coordinador<br/>cruza foto y relato]
  E --> C
  C --> D[Derechos<br/>ley y plazos]
  C --> T[Detective<br/>canal oficial de la empresa]
  D --> W[Redactor<br/>escribe la carta]
  T --> W
  W --> V[Revisor<br/>coteja datos, citas y tono]
  V -- devuelve, máximo una vez --> W
  V -- aprueba --> P[Lista para que apruebes]
  P -- «Aprobar y enviar» --> M[Mensajero, en código:<br/>PDF, correo y recordatorio]
```

| Agente | Qué hace | Dónde |
|---|---|---|
| **Escucha** | Ordena el relato: qué pasó, cuándo y qué pides. Si hay nota de voz, la transcribe (ElevenLabs) | [`src/agents/escucha.ts`](src/agents/escucha.ts) |
| **Lector** | Lee la foto: tienda, fecha, producto y monto. Tiene variantes para pases de abordar y estados de cuenta | [`src/agents/lector.ts`](src/agents/lector.ts), `lectorPase.ts`, `lectorMovimientos.ts` |
| **Coordinador** | Cruza foto y relato: la foto manda en tienda, fecha y monto; el relato, en el problema y la petición. Reparte el trabajo | [`src/services/tipos/defecto/cruce.ts`](src/services/tipos/defecto/cruce.ts) |
| **Derechos** | Elige las normas que aplican de una base legal verificada y calcula si estás en plazo | [`src/agents/derechos.ts`](src/agents/derechos.ts), [`src/legal/`](src/legal/) |
| **Detective** | Busca el canal oficial de reclamos de la empresa y lo comprueba abriendo la página | [`src/agents/detective.ts`](src/agents/detective.ts) |
| **Redactor** | Escribe la falla y la petición; los datos de la compra y las citas legales los arma el código | [`src/agents/redactor.ts`](src/agents/redactor.ts) |
| **Revisor** | Compara montos, fechas y citas con la foto y la ley, y cuida el tono. Aprueba o devuelve | [`src/agents/revisor.ts`](src/agents/revisor.ts), [`src/orchestrator/validadores.ts`](src/orchestrator/validadores.ts) |

Lo que sostiene el diseño:

- **El modelo propone; el código comprueba.** Toda norma citada existe en la base legal y corresponde al caso; montos, fechas y plazos se calculan con código y pruebas.
- **Lo que se ve es lo que pasó.** Cada paso en pantalla lo emite la herramienta que de verdad se ejecutó.
- **Respaldos honestos.** Si un agente falla o se demora, entra un respaldo (reglas fijas, directorio de tiendas, carta estándar), pasa por los mismos validadores y la pantalla lo dice.
- **Tiempo acotado.** Un solo presupuesto por corrida, con tope de 100 s ([`src/orchestrator/presupuesto.ts`](src/orchestrator/presupuesto.ts)).
- **Nada sale sin aprobación**, y aprobar dos veces no manda dos correos.
- **Todo contenido externo es dato.** El relato, la foto y las páginas web no son instrucciones para los agentes.

## Capturas

La app actual, con el libro de marca 2.0, en escritorio (1440 px) y celular (375 px). Están en [`docs/capturas/marca2/`](docs/capturas/marca2/).

![Entrada: sube una foto y cuéntanos qué pasó](docs/capturas/marca2/entrada-1440-claro.png)

| El equipo trabaja | En tema oscuro |
|---|---|
| ![El equipo trabaja en tu caso, paso a paso](docs/capturas/marca2/equipo-1440-claro.png) | ![El equipo trabaja, en tema oscuro](docs/capturas/marca2/equipo-1440-oscuro.png) |
| **El veredicto, en el celular** | **La carta y la aprobación** |
| ![Veredicto de Derechos: sí tienes derecho a reclamar y cuántos días te quedan](docs/capturas/marca2/veredicto-375-claro.png) | ![La carta completa, el veredicto, lo que entendimos y el botón «Aprobar y enviar»](docs/capturas/marca2/aprobacion-1440-claro.png) |
| **Enviado** | **Mis casos** |
| ![Confirmación de envío](docs/capturas/marca2/enviado-1440-claro.png) | ![Mis casos, guardados en este navegador](docs/capturas/marca2/mis-casos-1440-claro.png) |

## Arquitectura en breve

Una sola aplicación **Next.js 15** (App Router, React 19, TypeScript estricto, Tailwind 4, Zod 4) desplegada en **Vercel**.

| Pieza | Qué usa |
|---|---|
| Modelos | Anthropic por el **Vercel AI SDK v5** (`MODEL_MAIN` y `MODEL_FAST`) |
| Voz a texto | ElevenLabs |
| Casos y eventos | Upstash Redis |
| Correo | Resend, siempre en modo demostración |
| PDF | `pdf-lib` |
| Avisos | Una tarea diaria de Vercel (`vercel.json` → `/api/cron/avisos`) |

```
src/
├── contracts/     Esquemas Zod, tipos, eventos, estados y errores: la fuente de verdad
├── agents/        Los agentes con modelo
├── orchestrator/  Orquestador, presupuesto de tiempo, validadores y respaldos
├── services/      Un módulo por tipo de caso (tipos/), entradas, plazos, vuelos, cobros,
│                  suscripciones, correo, PDF, Mensajero y repositorio
├── legal/         Base legal verificada de México, plazos y directorio de tiendas
├── app/           Páginas (sitio) y rutas de la API
├── components/    Interfaz
├── lib/           Entorno, contenedor, fechas y países
└── fakes/         Servicios y orquestador falsos para USE_FAKES=1
```

`POST /api/entradas/:id/iniciar` responde de inmediato y la corrida sigue en segundo plano (`after()` de Next); la página consulta el caso y sus eventos. Por eso recargar a mitad de la corrida no la corta ni la duplica. Más detalle, con diagramas, en [`docs/README.md`](docs/README.md).

## Correrlo en local

Requiere **Node 20.11 o más**.

### Sin claves

```sh
npm ci
USE_FAKES=1 npm run dev          # PowerShell: $env:USE_FAKES=1; npm run dev
```

Abre <http://localhost:3000>. Con `USE_FAKES=1` no hace falta ninguna otra variable: el orquestador falso reproduce una corrida con pausas, los casos viven en memoria y el correo se escribe en la consola. Agrega `FOLLOWUP_SECONDS=60` para ver el seguimiento en un minuto. Los servicios falsos no sirven en Vercel.

### Con servicios reales

Copia [`.env.example`](.env.example) como `.env.local` y completa los valores. Nunca subas `.env.local`. Cada variable está descrita en `.env.example` y en [`docs/spec/06-api-y-contratos.md`](docs/spec/06-api-y-contratos.md), sección 6.

| Grupo | Variables |
|---|---|
| Obligatorias | `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`, `KV_REST_API_URL`, `KV_REST_API_TOKEN`, `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_MODE` (solo admite `demo`), `DEMO_INBOX`, `NEXT_PUBLIC_BASE_URL` |
| Modelos y correo | `MODEL_MAIN`, `MODEL_FAST`, `ALLOWED_RECIPIENTS` |
| Comportamiento | `FOLLOWUP_SECONDS`, `DAILY_CASE_LIMIT`, `MAINTENANCE`, `USE_FAKES`, `USE_FAKE_ORCHESTRATOR`, `USE_FAKE_EMAIL` |
| Banderas de módulos | `ENTRADA_UNICA`, `PLAZOS`, `VUELOS`, `COBROS`, `SUSCRIPCIONES`, `SUBS_DAILY_LIMIT`, `JEV_CLASIFICADOR` |
| Opcionales | `TYPESAFE_API_KEY`, `ACTION_TOKEN_SECRET`, `CORREO_PEPPER`, `CRON_SECRET`, `PLAZOS_DEMO_SECONDS` |
| Países | `PLAZOS_PAISES`, `COBROS_PAISES`, `PAISES_HABILITADOS` (por defecto `MX`) |

```sh
npm ci
npm run humo                     # comprueba cada servicio externo; nunca muestra valores
npm run dev
```

El entorno se valida al arrancar ([`src/lib/env.ts`](src/lib/env.ts)): si falta una variable obligatoria, la app no arranca y el registro nombra la variable, nunca su valor. La persona recibe copia y recordatorio solo si su correo está en `ALLOWED_RECIPIENTS`.

### Materiales de demo

En [`demo/`](demo/): el caso de México (relato, ticket de Coppel y resultado esperado), un estado de cuenta de «Banco Demo», un pase de abordar de «Aero Demo» y una bienvenida de «Cine Demo». Todo es ficticio.

## Scripts y pruebas

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Vitest: contratos, agentes con modelos simulados, servicios, rutas e interfaz |
| `npx tsc --noEmit` · `npm run lint` | Tipos y ESLint |
| `npm run e2e` | Playwright con `playwright.config.ts`: levanta su propio servidor con `USE_FAKES=1` |
| `npm run e2e:entrada` · `e2e:cobros` · `e2e:vuelos` | Playwright por módulo, cada uno con su configuración |
| `npx playwright test -c playwright.<módulo>.config.ts` | Las otras configuraciones: `acciones`, `integracion`, `plazos` |
| `npm run humo` | Prueba de humo **real** contra Anthropic, Upstash, Resend y ElevenLabs |
| `npm run caso -- demo/mx` | Corre el orquestador real sobre una carpeta de materiales e imprime eventos y tiempos |
| `npm run evaluar-movimientos` | Mide el lector de estados de cuenta real contra la imagen de demo |
| `npm run retirar-avisos` | Cancela los avisos de suscripción programados que no han salido |
| `npx tsx scripts/generar-panel-plazos.ts` | Regenera el núcleo del panel de plazos desde `src/services/plazos` |

La primera vez instala el navegador: `npx playwright install chromium`. La CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) corre tipos, lint y Vitest en cada PR a `main`; Playwright se corre a mano. Las cifras de pruebas están en [`docs/metodologia.md`](docs/metodologia.md).

## Paneles de Deska

Dos paquetes para la app de escritorio Deska, en HTML, CSS y JS planos, sin compilar. Cómo cargarlos, probarlos y enviarlos: [`deska-panel/LEEME.md`](deska-panel/LEEME.md).

| Panel | Carpeta | Qué hace |
|---|---|---|
| **Mis reclamos** | [`deska-panel/mis-reclamos/`](deska-panel/mis-reclamos/) | Sigue el estado de tus reclamos. Solo lee el resumen público de cada caso (`/api/publico/casos/:id`); no guarda datos personales ni lleva claves |
| **Plazos del consumidor** | [`deska-panel/plazos/`](deska-panel/plazos/) | Calcula plazos de garantía y retracto dentro del panel, sin red. Expone dos acciones a los agentes de Deska: `calcular_plazos` y `armar_borrador_reclamo` |

## Límites y aviso legal

- **No somos abogados** y esto no es asesoría legal. Las normas citadas vienen de una base verificada contra el texto oficial ([`docs/spec/v2/L0-verificacion.md`](docs/spec/v2/L0-verificacion.md)), pero cada caso es distinto.
- **Nunca presentamos la queja ante Profeco ni ante la Condusef.** Te dejamos el texto y los pasos; la presentas tú.
- En esta versión **todos los correos van a un buzón de demostración**: ninguna empresa real recibe nada.
- No leemos tu correo ni entramos a tus cuentas: te recordamos revisar si te respondieron.
- Solo México. Chile está en el código, apagado.
- No pedimos CURP, RFC, domicilio, contraseñas ni datos de tu banco. El caso se guarda 14 días y se borra solo; el detalle está en la página `/privacidad`.

## Equipo

**SHINSEKAI** — Daniel y David. Construimos Reclamo Listo en la Deskathon 2026, del 10 al 12 de diciembre, con agentes de IA haciendo casi todo el trabajo y personas aprobando cada paso importante. Cómo lo hicimos, con lo que falló: [`docs/metodologia.md`](docs/metodologia.md).

## Documentación

Toda la documentación, ordenada por propósito: **[`docs/README.md`](docs/README.md)**.
