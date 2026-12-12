# Preguntas para Daniel

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Las tres primeras **bloquean la prueba de humo del paquete 0**, que corre el jueves en la noche. Cada una trae el supuesto con el que se siguió trabajando.

Los valores de las claves van directo a las variables de entorno de Vercel y a `.env.local`. No se pegan en el repositorio ni en los documentos.

## Cuentas y claves (jueves, antes de las 21:00)

| # | Qué se necesita | Supuesto tomado |
|---|---|---|
| P1 | **Claves de Anthropic y de ElevenLabs.** Anthropic con la herramienta de búsqueda web activada en la consola. ElevenLabs con acceso a Speech-to-Text | Existen. Si la búsqueda web no se puede activar, el Detective usa el directorio. Si ElevenLabs falla, se usa el relato escrito |
| P3 | **Resend: remitente.** Con dominio verificado se puede enviar a cualquier buzón de nuestra lista. **Sin dominio verificado, Resend solo envía desde `onboarding@resend.dev` al correo exacto del dueño de la cuenta**: ni otros buzones ni alias | Si no hay dominio verificado el jueves: `EMAIL_FROM=onboarding@resend.dev`, y `DEMO_INBOX` y `ALLOWED_RECIPIENTS` son ese mismo correo |
| P4 | **Upstash Redis en el proyecto de Vercel.** El proyecto `reclamo-listo` ya existe y despliega desde `main`; falta agregar la integración de Upstash (inyecta `KV_REST_API_URL` y `KV_REST_API_TOKEN`) y cargar las demás variables | Daniel la agrega el jueves. Las mismas variables se copian a `.env.local` para la prueba de humo |

(P2 se eliminó: la transcripción ya no usa OpenAI.)

## Demo

| # | Pregunta | Supuesto tomado |
|---|---|---|
| P5 | **¿Qué buzón simula a la tienda?** (`DEMO_INBOX`) Debe poder abrirse en pantalla durante la grabación | Con dominio verificado: un buzón nuevo creado para esto. Sin dominio: el correo del dueño de la cuenta de Resend, con la bandeja limpia |
| P6 | **¿Qué correo usa «Mariana» en el video?** Debe estar en `ALLOWED_RECIPIENTS` para recibir copia y recordatorio | Con dominio verificado: un segundo buzón de prueba. Sin dominio: el mismo correo del dueño; la copia y el recordatorio llegan a la misma bandeja |
| P7 | **¿Usamos una tienda real en la demo?** El Detective necesita una empresa real. La spec usa Coppel, con relato neutro, ticket sin logotipos, aviso «Caso de demostración» y sin enviarles nada | Sí, con esos resguardos. Alternativa: tienda ficticia y el Detective muestra «no encontramos un canal oficial» (se pierde el momento más vistoso) |
| P8 | **¿Quién graba la nota de voz y narra?** El jurado es mexicano | Daniel narra; la nota de voz la graba quien tenga a mano. Sin voz mexicana, español neutro |
| P9 | **¿Quién imprime y fotografía el ticket?** El viernes antes de las 10:30 | Daniel o David, con el texto de `01-guion-demo.md` |

## Reparto y entrega

| # | Pregunta | Supuesto tomado |
|---|---|---|
| P10 | **¿Qué toma David?** | Paquete 4 (materiales, ensayos, video) junto a su orquestador; Daniel integra |
| P12 | **¿Se construye Chile?** | Solo si el flujo de México está estable el viernes a las 16:00. No entra al video |
| P13 | **¿Se intenta el panel de Deska?** Requiere la aplicación de escritorio y una cuenta | Solo «Mis reclamos» (7 puntos), con la misma condición. Sin acciones MCP |
| P14 | **¿El enlace de prueba queda abierto al jurado?** | Sí, con límites y modo demostración. Si se agotan recursos: `MAINTENANCE=1` |
| P15 | **¿Dónde se sube el video?** | YouTube, no listado |

(P11 se eliminó: el paquete 0 parte apenas la spec revisada esté en `main`.)

## Decisiones de diseño (avisa si no estás de acuerdo)

| # | Decisión | Motivo |
|---|---|---|
| D1 | **Envío real a empresas, fuera del MVP.** Solo modo demostración | Evita envíos no deseados desde un enlace público |
| D2 | **AI SDK v5 fijado** (`ai` 5.x, `@ai-sdk/anthropic` 2.x, versiones exactas), aunque la vigente es la v7 | Es la que el equipo domina |
| D3 | **El orquestador es código, no un modelo** | Predecible y mostrable |
| D4 | **Sin SSE**: `procesar` responde 202, la corrida sigue con `after()` y la página sondea cada segundo | Se elimina el parser y la reconexión; recargar no rompe nada |
| D5 | **Recordatorio sin cron**: fecha guardada, aviso programado en Resend y lectura programada en la página | Lo más simple que se ve funcionar |
| D6 | **Solo producto nuevo defectuoso; solo México obligatorio** | Menos reglas, menos errores |
| D7 | **Nunca decimos «fuera de plazo»**: decimos «hay que revisar tu garantía» | Los plazos de los arts. 93 (México) y 21 (Chile) no agotan los derechos |
| D8 | **El modelo solo escribe la falla y la petición**; datos de compra y citas son bloques armados por código | La carta no puede traer montos, fechas ni artículos inventados |
| D9 | **Detective acotado al directorio de tiendas**, con respaldo para Coppel | Menos riesgo; para otras tiendas la carta se entrega para llevar |
| D10 | **Escalamiento por plantilla**, sin modelo | No consume tiempo ni puede inventar |
| D11 | **Fuera: editar la carta, historial, segundo aviso, acciones MCP** | Recorte inicial tras la revisión |
| D12 | **Transcripción con ElevenLabs** | Decisión de Daniel |
