# Preguntas para Daniel

Ninguna bloquea la escritura de la spec. Las cuatro primeras **bloquean la integración del viernes**: conviene resolverlas el jueves en la noche. Cada una trae el supuesto con el que se siguió trabajando.

Los valores de las claves van directo a las variables de entorno de Vercel y a `.env.local`. No se pegan en el repositorio ni en los documentos.

## Cuentas y claves (antes del viernes a las 09:00)

| # | Qué se necesita | Supuesto tomado |
|---|---|---|
| P1 | **Clave de Anthropic** con la herramienta de búsqueda web activada en la consola | Existe y tiene búsqueda web. Si no se puede activar, el Detective usa el directorio de respaldo (`08-riesgos.md`, R11) |
| P2 | **Clave de OpenAI** para transcribir la voz | Existe. Si no, se parte solo con relato escrito y se evalúa otro proveedor |
| P3 | **Cuenta de Resend y dominio de correo verificado** para el remitente (`EMAIL_FROM`). Sin dominio verificado, Resend solo deja enviar desde `onboarding@resend.dev` al correo del dueño de la cuenta | Se verifica un dominio que ya tengas (por ejemplo un subdominio `reclamos.`). Si no hay dominio: se usa `onboarding@resend.dev` y el correo de la cuenta de Resend hace de buzón de demostración |
| P4 | **Proyecto en Vercel** conectado a `Ark4-noid/reclamo-listo`, con la integración de **Upstash Redis** (inyecta `KV_REST_API_URL` y `KV_REST_API_TOKEN`) | Plan Hobby, proyecto nuevo, despliegue automático desde `main` y vistas previas por rama |

## Demo

| # | Pregunta | Supuesto tomado |
|---|---|---|
| P5 | **¿Qué buzón simula a la tienda?** (`DEMO_INBOX`) Debe poder abrirse en pantalla durante la grabación | Un buzón nuevo de Gmail creado para esto, sin correos personales a la vista |
| P6 | **¿Qué correo usa «Mariana» en el video?** Va en `ALLOWED_RECIPIENTS` para que reciba la copia y el aviso de seguimiento | Un segundo buzón de prueba (o un alias `+mariana` del mismo) |
| P7 | **¿Usamos tiendas reales en la demo?** El Detective necesita una empresa real para buscar su canal. La spec usa Coppel (México) y Falabella (Chile), con relato neutro, ticket sin logotipos, aviso «Caso de demostración» y sin enviarles nada | Sí, tiendas reales con esos resguardos. Alternativa si prefieres no nombrar marcas: tienda ficticia y el Detective muestra «no encontramos un correo oficial» (se pierde el momento más vistoso del agente) |
| P8 | **¿Quién graba la nota de voz y narra el video?** El jurado es mexicano; una voz con acento mexicano para «Mariana» ayuda | Daniel narra; la nota de voz la graba quien tenga a mano. Si no hay voz mexicana, se usa español neutro |
| P9 | **¿Quién imprime y fotografía el ticket y la boleta de demo?** El paquete 4 los necesita el viernes antes de las 10:30 | Daniel o David, con el texto de `01-guion-demo.md` |

## Reparto y entrega

| # | Pregunta | Supuesto tomado |
|---|---|---|
| P10 | **¿Qué toma David?** | Paquete 4 (materiales de demo, ensayos, video) junto a su orquestador; Daniel integra |
| P11 | **¿El paquete 0 parte el jueves en la noche?** | Sí, de 21:00 a 23:30, apenas se apruebe la spec |
| P12 | **¿Se incluye el caso de Chile en el video?** | Sí, 8 segundos, solo si está estable el viernes a las 20:00 |
| P13 | **¿Se intenta el panel de Deska?** Requiere la aplicación de escritorio de Deska y una cuenta; la revisión no tiene plazo documentado | Solo el panel «Mis reclamos» (7 puntos), si el flujo completo funciona el viernes a las 17:00. Las acciones MCP (3 puntos), solo si sobra tiempo |
| P14 | **¿El enlace de prueba queda abierto al jurado después de la entrega?** Gasta claves; tiene límites por IP y por día | Sí, con `DAILY_CASE_LIMIT=150` y modo demostración |
| P15 | **¿Dónde se sube el video?** Debe verse sin cuenta | YouTube, no listado |

## Decisiones de diseño tomadas (avisa si no estás de acuerdo)

| # | Decisión | Motivo |
|---|---|---|
| D1 | **El envío real a empresas queda fuera del MVP.** La aplicación solo corre en modo demostración | Evita envíos no deseados a nombre de terceros desde un enlace público |
| D2 | **AI SDK v5 fijado**, aunque la versión vigente es la v7 | Es la que el equipo domina; migrar no da puntos |
| D3 | **El orquestador es código, no un modelo.** Los agentes deciden dentro de su tarea (qué norma, qué canal, aprobar o devolver) y el orden lo fija el código | Predecible y mostrable; menos riesgo en 40 horas |
| D4 | **Seguimiento sin cron**: fecha guardada, aviso programado en Resend y cambio de estado al abrir el caso. En la demo, un minuto | Lo más simple que se ve funcionar |
| D5 | **Sin retracto ni servicios**: solo producto nuevo defectuoso | Reduce el riesgo de aplicar mal una norma |
| D6 | **El agente «Abogado de bolsillo» se llama «Derechos»** | Evita sugerir asesoría legal |
| D7 | **La demo de México usa Coppel y no Liverpool** | Coppel figura en la lista de empresas con convenio de Concilianet; Liverpool no apareció |
| D8 | **Panel de Deska en dos paquetes** | Deska no permite red y acciones MCP en el mismo panel |
| D9 | **Los feriados no se consideran** al contar días hábiles | Simplificación; la fecha de seguimiento es orientativa |
