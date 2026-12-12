# Respuesta a la revisión de la spec (10-12-2026)

> **Histórico:** describe la revisión de diseño del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Los hallazgos y respuestas se conservan como evidencia de esa etapa, no como una lista de defectos vigentes.

Responde a `01-revision-gpt-spec.md`. Se aplicaron los 16 puntos. No se rechazó ninguno; cuatro se aplicaron con un matiz, explicado abajo.

## 1. Qué se aplicó

| # | Punto | Dónde quedó |
|---|---|---|
| 1 | Recortes iniciales | `00` §§2, 4, 7 y 8; `07` §10. México es el único caso obligatorio. Fuera: edición de carta, historial, segundo aviso, libreta MCP. El relato escrito es la entrada garantizada |
| 2 | Prueba real adelantada y versiones exactas | `07` §2: `npm run humo` con siete comprobaciones reales antes de cerrar el paquete 0. `ai` 5.x y `@ai-sdk/anthropic` 2.x, sin `^`, con lockfile |
| 3 | Ejecución y transporte | `02` §6; `06` §3: `POST procesar → 202`, corrida dentro de `after()`, sondeo cada 1 s de eventos guardados. Sin SSE |
| 4 | Idempotencia real | `02` §7; `06` §§1 y 4: candados atómicos de corrida y de envío, `runId`, `cartaVersion`, registro `Efecto` guardado antes de ejecutar, destinatario y huella del PDF congelados, claves distintas para correo y aviso |
| 5 | Contratos completos | `06`: `NuevoCaso`, tabla única de transiciones (incluye `enviado → resuelto/escalado`), invariantes, `RespuestaError` con `problemas`, `Contenedor`. `03` §3: firma de cada agente |
| 6 | Presupuesto de tiempo | `03` §5: un reloj, objetivo 80 s, tope 100 s, topes recortados por lo que queda, corrección solo si caben 30 s, escrituras tardías rechazadas por `runId`. Escalamiento por plantilla |
| 7 | México | `04` §2: art. 77 solo si consta la garantía; art. 93 limitado a la reclamación del art. 92; `fuera_de_plazo` reemplazado por `revisar_garantia` («no podemos determinarlo sin revisar tu garantía»); los quince días del art. 93 separados del plazo solicitado en la carta |
| 8 | Chile | `04` §3: garantía mayor del proveedor; devolución del dinero contada desde la boleta y sin suspensión; el art. 23 sale de la base |
| 9 | Plantilla validada | `03` §§7 y 8: datos de compra y citas como bloques deterministas; `problemaDetalle` filtrado o reemplazado por texto fijo; importes completos, sufijos BIS/TER, datos contradictorios; si la plantilla no valida, `CARTA_NO_VALIDA` y no hay envío |
| 10 | Decisiones verificables | `06` §2; `03` §10; `05` §3.1: pasos emitidos desde la herramienta ejecutada; canal descartado con motivo; etapas con la pareja activa e historial compacto de traspasos; no se fuerza la devolución del Revisor |
| 11 | Detective acotado | `03` §6.4: solo dominios oficiales del directorio, también tras redirecciones; una búsqueda y luego directorio; respaldo `atencion@coppel.com` con su fuente y origen visible |
| 12 | Seguimiento observable | `02` §8; `05` §§3.3 y 3.4: lectura programada en la página al vencer el plazo; textos «te recordamos revisar»; cancelación del aviso al marcar resuelto o escalar |
| 13 | Entrega y planes B | `02` §9; `08` R14: sin dominio verificado, solo el correo exacto del dueño de Resend; pruebas de paginación, tildes y textos máximos del PDF; sin SMTP improvisado: toma de respaldo |
| 14 | Propiedad e integración | `07` §§1, 2 y 8: el paquete 0 no crea `app/page.tsx`; el integrador es dueño de `lib/container.ts`, `scripts`, raíz y configuración; fixtures al cerrar el paquete 0; integración real el viernes a las 12:00; los falsos no son requisito en Vercel |
| 15 | Confianza y abuso | `02` §§4 y 9; `05` §2; `08` R29 y R35: aviso sobre la foto y vencimiento a 14 días; límites para crear, procesar y aprobar, y 3 corridas por caso; `MAINTENANCE=1` en vez de pasar a falsos en silencio |
| 16 | Extra concentrado | `09`: solo el panel «Mis reclamos», con estados reales, enviado el viernes antes de las 20:00. `01`: video de 1:50, sin Chile y sin cifras de apertura |

Cambios de Daniel:

- Transcripción con ElevenLabs Speech-to-Text (`ELEVENLABS_API_KEY`). Se quitaron `OPENAI_API_KEY`, `MODEL_TRANSCRIBE`, el proveedor de OpenAI y la pregunta P2.
- El proyecto de Vercel ya existe; P4 pide solo Upstash y las variables.
- Calendario recalculado desde las 18:15 del jueves: paquete 0 de 18:30 a 21:00.

## 2. Matices

**Punto 1 — la voz.** Se aplicó el orden que propone la revisión (texto primero, voz después de verificar formatos), pero la voz **sigue dentro del MVP**: es la entrada que diferencia el producto en el video y la transcripción ya tiene proveedor decidido. Es lo último en la lista de recortes y el video se puede grabar con relato escrito.

**Punto 4 — PDF congelado.** No se guarda el archivo del PDF por intento. Se guarda su huella y la versión de carta aprobada; el PDF es determinista a partir de esos datos, así que se puede regenerar idéntico. Evita sumar almacenamiento de archivos.

**Punto 9 — más allá de lo pedido.** Los bloques deterministas se aplican también a la carta del Redactor, no solo a la plantilla: el modelo escribe únicamente el párrafo de la falla y el de la petición. Cierra el mismo riesgo en los dos caminos con el mismo código.

**Punto 11 — costo del acotamiento.** Para una tienda que no está en el directorio, el Detective no busca y la carta se entrega para llevarla. Es una pérdida real de generalidad, aceptada para el MVP y dicha en pantalla. El directorio parte con siete tiendas mexicanas (solo dominios) y respaldo únicamente para Coppel.

## 3. Pendientes de verificar al construir

No se pudieron comprobar al escribir la spec. Cada uno tiene dueño:

| Qué | Quién | Cuándo |
|---|---|---|
| Que `atencion@coppel.com` aparece en https://centrodeayuda.coppel.com/s/ | Paquete 1, antes de dejarlo en el directorio | Jueves en la noche |
| `model_id` vigente de ElevenLabs Speech-to-Text y formatos webm y mp4 | Prueba de humo, punto 7 | Jueves en la noche |
| Cancelación de correos programados en Resend | Prueba de humo, punto 6 | Jueves en la noche |
| Búsqueda web con `allowedDomains` en la cuenta de Anthropic | Prueba de humo, punto 3 | Jueves en la noche |
