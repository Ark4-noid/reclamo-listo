# Errores y observaciones por paquete

Lista viva del paquete 4. Cada entrada dice cómo se encontró y qué se espera. El paquete 4 no corrige nada en `src/**`: lo reporta al dueño.

Gravedad: **B** bloquea la grabación · **M** hay que resolverlo antes de la entrega · **m** menor.

Estado al 10-12-2026 (jueves en la noche): revisado contra `main` con `USE_FAKES=1`, solo por la API. Todavía no hay interfaz ni servicios reales en `main`, así que aún no hay ensayos reales.

## Director (contratos, `lib`, falsos, configuración)

| # | Gravedad | Qué | Cómo se vio | Qué se espera |
|---|---|---|---|---|
| D-1 | m | El adjunto del ticket se llama siempre `ticket.jpg`, aunque la foto sea PNG o WebP | `src/fakes/mensajeroFalso.ts`: `nombre: 'ticket.jpg'` con `mime: boleta.mime`. La API acepta `image/png` e `image/webp`, y el fixture `demo/mx/ticket-coppel.png` es PNG | Que el nombre siga al tipo (`ticket.png`, `ticket.webp`) o que quede escrito que la interfaz siempre reduce a JPEG. Ver P3-1 |
| D-2 | m | Con servicios falsos no se puede comprobar por HTTP cuántos correos «salieron» | Las pruebas de punta a punta verifican CA-05 de forma indirecta: todas las aprobaciones devuelven el mismo `envio` (misma clave, mismo `idProveedor`, misma `enviadoEn`). El conteo directo solo existe en Vitest (`tests/api/flujo.test.ts`) | Aceptable para el MVP. El conteo real se hace en el ensayo, mirando el buzón |
| D-3 | m | El aviso «Caso de demostración. El correo se envía a un buzón de prueba.» no tiene dueño claro | `01-guion-demo.md` pide verlo «durante todo el video» y `08-riesgos.md` lo pone en la lista antes de grabar, pero `05-ui.md` solo define el aviso «Modo demostración» en la pantalla de aprobación | Decidir si es un elemento fijo de la interfaz (paquete 2) o un rótulo que se agrega al editar el video (paquete 4) |
| D-4 | m | `05-ui.md` no dice qué elementos son botón y cuáles enlace en varios casos («¿Ya te respondieron?», «Me respondieron, pero no me sirve», «Hacer otro reclamo», «Hacer un reclamo», «Copiar enlace») | Al escribir las pruebas contra papeles accesibles | Las pruebas buscan esos elementos por texto, no por papel. No requiere cambio |
| D-5 | — | **Resuelto (PR #11).** `npm run e2e` podía fallar antes de empezar con «Timed out waiting 60000ms from config.webServer» | Pasó una vez de tres en local, con la máquina ocupada: `next dev` tardó más de 60 s en responder | El arranque ahora espera 180 s y `DEMO_INBOX` queda fijo en `tienda-demo@example.com` para las pruebas |

## Paquete 1 — Agentes y orquestador

Sin observaciones todavía: no está en `main`. Qué se va a revisar en los ensayos reales:

- Que el resultado sobre `demo/mx` sea el de `demo/mx/caso-esperado.json` (escenario, normas, fecha límite, canal).
- Que la secuencia de eventos conserve el orden que la interfaz y las pruebas esperan: las dos parejas empiezan antes de que termine cualquiera de sus integrantes.
- Duración por etapa y total (80 s o menos en tres corridas).

## Paquete 2 — Interfaz

Sin observaciones todavía: en `main`, `/` es el marcador de posición del paquete 0. Las pruebas de navegador (`tests/e2e/flujo.spec.ts`) están escritas contra los textos de `05-ui.md` y quedan marcadas como pendientes hasta que la interfaz se fusione. Lo que esas pruebas van a exigir:

- Textos exactos de `05-ui.md` en inicio, aprobación, enviado, seguimiento, escalado, resuelto y caso inexistente.
- «Hacer mi reclamo», «Aprobar y enviar», «Sí, se resolvió», «No me han respondido», «Copiar texto», «Tomar o elegir foto» y «Cambiar foto» son **botones** con ese nombre accesible.
- «Ver PDF», «Descargar PDF», «Ver la ley», «Ir a Concilianet» y «¿Algo está mal? Empieza de nuevo» son **enlaces**. «Descargar PDF» apunta a `/api/casos/{id}/pdf`; «Ir a Concilianet» abre en otra pestaña.
- Los campos se encuentran por su etiqueta («Tu nombre», «Tu correo») y el cuadro del relato por su texto de guía.
- El título del caso («Reclamo a Coppel») y los títulos de cada pantalla son encabezados.
- Tras recargar a mitad de la corrida (caso en `procesando`), la página **no** vuelve a llamar a `procesar`: solo el estado `recibido` lo dispara (`05-ui.md`, sección 3). Recupera el mismo `runId` y los eventos ya emitidos con `GET /api/casos/{id}` y vuelve a mostrar lo ya hecho. En todo el recorrido hay una sola llamada a `procesar`. Que un segundo `POST` no inicie otra corrida se prueba aparte, como idempotencia de la API.
- El segundo toque en «Aprobar y enviar» no hace una segunda llamada a la API.
- Con el recordatorio a 15 s, la página pasa sola a «¿Te respondió Coppel?» sin recargar.
- Nada se desborda a lo ancho en 390 px y no aparece ninguna de las palabras prohibidas.

## Paquete 3 — Servicios y entrega

| # | Gravedad | Qué | Cómo se vio | Qué se espera |
|---|---|---|---|---|
| P3-1 | m | Nombre del adjunto del ticket según su tipo | Igual que D-1: revisar que el servicio real no adjunte un PNG con nombre `ticket.jpg` | Nombre y tipo coherentes; `05-ui.md` muestra «ticket.jpg» en la tarjeta del correo, así que conviene acordarlo con la interfaz |

Qué se va a revisar en los ensayos reales: un solo correo con doble toque y con dos pestañas; el PDF con tildes y aviso legal; el recordatorio a los 60 s y su cancelación al responder antes.

## Ideas fuera de alcance (no se construyen)

- Una ruta de solo lectura, activa únicamente con `USE_FAKES=1`, para leer el buzón falso desde las pruebas (resolvería D-2).
