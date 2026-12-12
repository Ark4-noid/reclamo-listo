# Errores y observaciones por paquete

> **Histórico:** describe el ensayo o informe del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Las pruebas, errores y banderas de producción descritos corresponden a ese momento.

Lista viva del paquete 4. Cada entrada dice cómo se encontró y qué se espera. El paquete 4 no corrige nada en `src/**`: lo reporta al dueño.

Gravedad: **B** bloquea la grabación · **M** hay que resolverlo antes de la entrega · **m** menor.

Estado al 10-12-2026 (jueves en la noche): revisado contra `main` con `USE_FAKES=1`, por la API y en el navegador a 390 px (interfaz de los PR #7, #14 y #17). Todavía no hay ensayos con servicios reales.

**`npm run e2e` hoy: 15 de 15** (diez por la API y cinco de navegador), en tres corridas seguidas. No queda ningún defecto abierto de los encontrados con servicios falsos.

**Recorrido en producción con servicios reales (10 de diciembre):** dos corridas completas en el navegador a 390 px, sin defectos críticos. Los defectos de ese recorrido (R-1 a R-6, dos importantes en cómo se lee el canal del Detective) están en [`recorrido-real.md`](recorrido-real.md), con la pantalla y el paquete dueño de cada uno.

## Director (contratos, `lib`, falsos, configuración)

| # | Gravedad | Qué | Cómo se vio | Qué se espera |
|---|---|---|---|---|
| D-1 | m | El adjunto del ticket se llama siempre `ticket.jpg`, aunque la foto sea PNG o WebP | `src/fakes/mensajeroFalso.ts`: `nombre: 'ticket.jpg'` con `mime: boleta.mime`. La API acepta `image/png` e `image/webp`, y el fixture `demo/mx/ticket-coppel.png` es PNG | Que el nombre siga al tipo (`ticket.png`, `ticket.webp`) o que quede escrito que la interfaz siempre reduce a JPEG. Ver P3-1 |
| D-2 | m | Con servicios falsos no se puede comprobar por HTTP cuántos correos «salieron» | Las pruebas de punta a punta verifican CA-05 de forma indirecta: todas las aprobaciones devuelven el mismo `envio` (misma clave, mismo `idProveedor`, misma `enviadoEn`). El conteo directo solo existe en Vitest (`tests/api/flujo.test.ts`) | Aceptable para el MVP. El conteo real se hace en el ensayo, mirando el buzón |
| D-3 | m | El aviso «Caso de demostración. El correo se envía a un buzón de prueba.» no tiene dueño claro | `01-guion-demo.md` pide verlo «durante todo el video» y `08-riesgos.md` lo pone en la lista antes de grabar, pero `05-ui.md` solo define el aviso «Modo demostración» en la pantalla de aprobación | Decidir si es un elemento fijo de la interfaz (paquete 2) o un rótulo que se agrega al editar el video (paquete 4) |
| D-4 | m | `05-ui.md` no dice qué elementos son botón y cuáles enlace en varios casos («¿Ya te respondieron?», «Me respondieron, pero no me sirve», «Hacer otro reclamo», «Hacer un reclamo», «Copiar enlace») | Al escribir las pruebas contra papeles accesibles | Las pruebas buscan esos elementos por texto, no por papel. No requiere cambio |
| D-5 | — | **Resuelto (PR #11).** `npm run e2e` podía fallar antes de empezar con «Timed out waiting 60000ms from config.webServer» | Pasó una vez de tres en local, con la máquina ocupada: `next dev` tardó más de 60 s en responder | El arranque ahora espera 180 s y `DEMO_INBOX` queda fijo en `tienda-demo@example.com` para las pruebas |
| D-6 | — | **Resuelto (PR #21):** los errores de dominio se reconocen por nombre entre copias del módulo; las dos pruebas de `api.spec.ts` vuelven a pasar. Antes: con `next dev`, las rutas responden **500 `ERROR_INTERNO`** en vez del error acordado (404, 409) cuando el error lo lanza código del contenedor creado por otra ruta | Se reproduce siempre: servidor recién iniciado con `USE_FAKES=1`, `GET /api/casos/x` (404, correcto) y luego `POST /api/casos/no-existe/aprobar` → 500 en vez de 404; lo mismo en `seguimiento`. El registro dice `[api] ERROR_INTERNO No encontramos este reclamo.`: es un `ErrorReclamo` que `manejar` no reconoce. Causa: `src/lib/http.ts:36` usa `e instanceof ErrorReclamo`, pero el contenedor vive en `globalThis` y en desarrollo cada ruta carga su propia copia del módulo, así que la clase del que lanza no es la del que atrapa. En `npm run e2e` hace fallar dos pruebas de `api.spec.ts`: `aprobar` con otra versión de carta y `seguimiento` con otra respuesta devuelven 500 en vez de 409 | Reconocer el error por sus datos (`name === 'ErrorReclamo'` y `codigo`) y no por `instanceof`; mismo patrón en `src/fakes/mensajeroFalso.ts:97` y `src/services/mensajero.ts:204` (paquete 3). **No está verificado si ocurre en la compilación de producción**: conviene probar en Vercel que `POST /api/casos/no-existe/aprobar` responde 404. Para la interfaz significa que «Ya estamos enviando tu reclamo» (409) puede verse como error genérico |

## Paquete 1 — Agentes y orquestador

Sin observaciones todavía: no está en `main`. Qué se va a revisar en los ensayos reales:

- Que el resultado sobre `demo/mx` sea el de `demo/mx/caso-esperado.json` (escenario, normas, fecha límite, canal).
- Que la secuencia de eventos conserve el orden que la interfaz y las pruebas esperan: las dos parejas empiezan antes de que termine cualquiera de sus integrantes.
- Duración por etapa y total (80 s o menos en tres corridas).

## Paquete 2 — Interfaz

Revisado con `tests/e2e/flujo.spec.ts` contra `main` (PR #7 y #14), en 390 px.

| # | Gravedad | Qué | Cómo se vio | Qué se espera |
|---|---|---|---|---|
| P2-1 | — | **Resuelto (PR #17):** el enlace abre en otra pestaña y ya no es una descarga; el flujo completo vuelve a pasar. Antes: «Ir a Concilianet» no abre en otra pestaña y está marcado como descarga | `src/components/TextoEscalamiento.tsx:51`: `<a href={escalamiento.portalUrl} download="reclamo.pdf" className="boton">`, sin `target`. Al tocarlo, la persona sale de su reclamo en la misma pestaña; el atributo `download` no corresponde a un enlace externo. Es el plano 1:35–1:42 del video | `05-ui.md`, sección 3.5: «**Ir a {portalNombre}** (otra pestaña)». `target="_blank"` con `rel="noopener noreferrer"` y sin `download` |

Lo que sí pasa en el navegador:

- Inicio: textos exactos, botón apagado con «Te falta: …», relato de menos de 15 caracteres rechazado, foto por el selector de archivos.
- El equipo trabaja: barra de pasos, pasos reales de Derechos con Detective a la vez, traspasos del Coordinador.
- **Recarga a mitad de la corrida**: una sola llamada a `procesar` en todo el recorrido, mismo `runId`, lo ya hecho sigue a la vista.
- Aprobación: hechos, tres fichas de norma con «Ver la ley», canal y fuente, aviso de modo demostración, carta, sello, aviso legal completo.
- **Doble toque en «Aprobar y enviar»**: una sola llamada a la API; una segunda aprobación devuelve el mismo envío.
- Enviado, cambio automático a «¿Te respondió Coppel?» a los 15 s sin recargar, escalado con el texto copiado igual al del caso, resuelto y caso inexistente.
- Nada se desborda a lo ancho en 390 px y no aparece ninguna de las palabras prohibidas.

- **Nota de voz** (`tests/e2e/voz.spec.ts`, con el micrófono simulado de Chromium): grabar, detener, borrar la nota, grabar de nuevo y hacer el reclamo sin escribir nada; el caso se crea con audio y sin relato escrito y llega a la aprobación.

Qué **no** cubre la prueba de voz: Safari de iPhone (graba `audio/mp4`), el permiso de micrófono negado, el corte automático a los 90 s y la transcripción real con ElevenLabs (aquí responde el servicio falso). Eso se revisa a mano en el ensayo.

Notas sin defecto: tras el pulido del PR #17, cada traspaso del historial muestra los nombres con su ícono y una flecha dibujada (el «→» queda solo para lectores de pantalla y ya no lleva dos puntos); la prueba lo busca por los dos nombres y el texto del mensaje. «Reclamo a {tienda}» es un párrafo del encabezado fijo, no un título (el título de cada pantalla sí es encabezado); las pruebas lo buscan por texto.

## Paquete 3 — Servicios y entrega

| # | Gravedad | Qué | Cómo se vio | Qué se espera |
|---|---|---|---|---|
| P3-1 | m | Nombre del adjunto del ticket según su tipo | Igual que D-1: revisar que el servicio real no adjunte un PNG con nombre `ticket.jpg` | Nombre y tipo coherentes; `05-ui.md` muestra «ticket.jpg» en la tarjeta del correo, así que conviene acordarlo con la interfaz |
| P3-2 | m | Un envío que **falló** (no uno incierto) tampoco se reintenta pasadas 23 horas: se da por hecho | `src/services/mensajero.ts`: la regla de la ventana de idempotencia mira `correo.en` y que el estado no sea `hecho`, así que cubre `pendiente` y también `fallo` (Resend respondió con error). Aprobar de nuevo después de 23 horas deja el caso en `enviado` sin que haya salido ninguna carta. Visto al leer el código, no en una corrida | Poco probable en la demo (hay que esperar 23 horas). Si se quiere distinguir: aplicar la regla solo a `pendiente` y dejar que `fallo` reintente |

Qué se va a revisar en los ensayos reales: un solo correo con doble toque y con dos pestañas; el PDF con tildes y aviso legal; el recordatorio a los 60 s y su cancelación al responder antes.

## Ideas fuera de alcance (no se construyen)

- Una ruta de solo lectura, activa únicamente con `USE_FAKES=1`, para leer el buzón falso desde las pruebas (resolvería D-2).
