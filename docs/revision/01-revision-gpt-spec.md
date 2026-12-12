> **Histórico:** describe la revisión de diseño del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Los hallazgos y respuestas se conservan como evidencia de esa etapa, no como una lista de defectos vigentes.

**informe-revision-reclamo-listo.md**

Es viable en 40 horas con un caso mexicano completo y recortes desde el inicio.  
La especificación actual necesita corregir contratos, concurrencia y reglas legales antes de repartir paquetes.  
Protegería correo real, PDF y coordinación visible; Chile y los extras quedarían condicionados al primer flujo estable.

Revisión documental de todos los archivos solicitados, sin modificar el repositorio. Las referencias siguientes corresponden a `docs/spec/`.

1. **[CRÍTICO] `00-alcance.md`, §§4–7; `07-plan-construccion.md`, §10 — Recortar antes de construir.**  
   México es el único caso obligatorio. Quitar inicialmente edición de carta, listado histórico, segundo aviso y libreta MCP. Mantener relato escrito como entrada garantizada; voz como mejora tras verificar formatos. Esto conserva el resultado principal y reduce pantallas, llamadas y validaciones.

2. **[CRÍTICO] `PREGUNTAS.md`, P1–P6; `07-plan-construccion.md`, §2 — Adelantar la prueba real.**  
   Antes de cerrar P0: probar ambos modelos, búsqueda, escritura/lectura persistente y correo con PDF y foto. No esperar al viernes a las 13:00 para descubrir que el remitente falla. Congelar versiones exactas y lockfile: AI SDK 5 corresponde a proveedores `@ai-sdk/*` de major 2; «línea v5» es ambiguo. [Guía oficial](https://ai-sdk.dev/v5/docs/migration-guides/migration-guide-5-0).

3. **[CRÍTICO] `02-arquitectura.md`, §6; `06-api-y-contratos.md`, §3 — Resolver ejecución y transporte.**  
   Recomiendo `POST procesar → 202`, ejecución mediante `after()` y sondeo de eventos persistidos cada segundo. Se pierde algo de inmediatez, pero se elimina el parser SSE y su reconexión. `after()` ejecuta el callback después de finalizar la respuesta: envolver ahí el productor de una respuesta SSE abierta es una instrucción peligrosa. [Next.js 15](https://nextjs.org/docs/15/app/api-reference/functions/after).

4. **[CRÍTICO] `02-arquitectura.md`, §7; `06-api-y-contratos.md`, §4 — Idempotencia real.**  
   Agregar adquisición atómica de procesamiento/envío, `runId`, versión de carta aprobada y registro durable de cada efecto. Congelar destinatario, contenido y PDF por intento. Reutilizar claves distintas para correo y seguimiento. Comprobar únicamente `estado === enviado` permite duplicados concurrentes y tras una caída posterior al envío. Resend conserva sus claves durante 24 horas; no sustituye el registro persistente. [Resend](https://resend.com/docs/dashboard/emails/idempotency-keys).

5. **[CRÍTICO] `03-agentes.md`, §2; `06-api-y-contratos.md`, §§1–5 — Completar contratos antes de congelarlos.**  
   Definir `NuevoCaso`, firmas de cada agente, retorno del contenedor y error 422 con `problemas`. Resolver `enviado → resuelto/escalado`: la ruta lo permite y la tabla lo prohíbe. Aprobar nuevamente cualquier estado posterior al envío debe devolver el resultado existente. Añadir invariantes entre `tipo`, correo/formulario, país y normas.

6. **[CRÍTICO] `03-agentes.md`, §3; `00-alcance.md`, CA-02 — Presupuesto temporal imposible de garantizar.**  
   Los topes permiten **135 segundos** sin cruce ni escalamiento; con una corrección, **195 segundos**, frente al límite global de 120. Definir presupuesto restante compartido, cancelación efectiva y prohibición de escrituras tardías. Objetivo: 80 segundos más margen. Reducir búsqueda y generar el escalamiento mediante plantilla.

7. **[CRÍTICO] `04-base-legal.md`, §3; `03-agentes.md`, §4.3 — Corregir México.**  
   El artículo 77 condiciona el mínimo de 90 días a bienes ofrecidos con garantía. El artículo 93 regula la reclamación del 92; no permite declarar extinguidos todos los derechos a los dos meses. Después de 90 días puede existir garantía mayor. Sustituir «fuera de plazo» por «no podemos determinarlo sin revisar tu garantía». Separar los quince días legales del artículo 93 del plazo solicitado en la carta, cuyo esquema actualmente solo admite 3–10 días hábiles. [LFPC vigente, arts. 77–82 y 92–93](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf).

8. **[IMPORTANTE] `04-base-legal.md`, §2 — Matizar Chile.**  
   El artículo 21 contempla garantía mayor y contiene una regla específica para devolución: cómputo desde factura/boleta y sin suspensión. No aplicar universalmente «recepción + seis meses, suspendible». Tampoco una negativa comercial prueba la negligencia del artículo 23: eliminar ese disparador automático. [Texto oficial](https://www.bcn.cl/leychile/navegar?idNorma=1160403).

9. **[CRÍTICO] `03-agentes.md`, §§5–6; `08-riesgos.md`, R5–R6 — La plantilla también debe validarse.**  
   Insertar `problemaDetalle` sin depurarlo puede reproducir insultos o instrucciones; «siempre pasa» es falso. Construir datos de compra y citas como bloques deterministas. Verificar importes completos, artículos con sufijos y ausencia de datos contradictorios. Si falla la plantilla, detener el envío.

10. **[IMPORTANTE] `03-agentes.md`, §7; `05-ui.md`, §3.1 — Mostrar decisiones verificables.**  
    Emitir eventos desde herramientas realmente ejecutadas: fuente consultada, norma seleccionada, canal descartado y corrección solicitada. Mostrar la pareja activa y conservar los traspasos como historial compacto para 390 px. No forzar una devolución del Revisor: una aprobación auténtica también demuestra coordinación. Seis tarjetas animadas por sí solas no prueban autonomía.

11. **[IMPORTANTE] `03-agentes.md`, §4.4; `08-riesgos.md`, R2–R3 — Acotar al Detective.**  
    Para el MVP, permitir únicamente dominios oficiales de las tiendas soportadas, incluidos redireccionamientos. Limitar búsqueda y pasar pronto al directorio, indicando su origen. Coppel publica `atencion@coppel.com`: incorporar esa fuente concreta como respaldo. [Centro oficial](https://centrodeayuda.coppel.com/s/).

12. **[CRÍTICO] `02-arquitectura.md`, §8; `05-ui.md`, §§3.3–3.4 — Hacer observable el seguimiento.**  
    El sondeo descrito termina al salir de `procesando`; la transición perezosa necesita otra lectura. Programar esa lectura al vencer el plazo mientras la página esté abierta. Decir «te recordamos revisar», porque no se leen respuestas entrantes. Cancelar avisos pendientes cuando la persona marque el caso resuelto.

13. **[IMPORTANTE] `02-arquitectura.md`, §7; `08-riesgos.md`, R8–R9 — Cerrar entrega y planes B.**  
    Sin dominio verificado, usar exclusivamente el correo exacto del dueño de Resend; otro buzón o alias no queda autorizado por nuestra lista. [Restricción oficial](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain). Probar paginación, tildes y textos máximos del PDF. Si cae el proveedor, entregar la toma real de respaldo; no improvisar SMTP durante la grabación.

14. **[IMPORTANTE] `07-plan-construccion.md`, §§2–6 — Corregir propiedad e integración.**  
    P0 debe retirar su `/page.tsx` provisional antes de que P2 cree `(sitio)/page.tsx`. Asignar explícitamente `lib/container.ts`, scripts y configuración de pruebas al integrador. Entregar fixtures al terminar P0. Exigir una integración real el viernes al mediodía; las 17:00 dejan poco margen. Los falsos en memoria no deben ser requisito de persistencia en Vercel.

15. **[IMPORTANTE] `08-riesgos.md`, R21/R27–R30 — Corregir confianza y abuso.**  
    La foto conserva identificadores aunque el Lector no los extraiga. Informarlo y limitar retención. Limitar también procesamiento y reintentos, no solo creación. No cambiar silenciosamente producción a falsos después del video: mostrar mantenimiento si se agotan recursos.

16. **[IMPORTANTE] `09-panel-deska.md`, §§2–4; `01-guion-demo.md`, §3 — Concentrar el extra.**  
    Construir solo el panel A con estados reales y solicitar revisión temprano. La incompatibilidad entre red y permiso `agent` está confirmada; la libreta B separada aporta poca continuidad. [Deska](https://deska.dev/docs/panel-mcp). Coppel sí figura en [Concilianet](https://concilianet.profeco.gob.mx/Concilianet/proveedores_que_concilian.jsp). Apuntar a un video de 1:50, eliminando Chile y cifras introductorias que consumen tiempo del resultado.

**Quitar:** editor, historial, libreta MCP, segundo aviso y Chile obligatorio.  
**Agregar:** contratos completos, exclusión atómica, presupuesto temporal y pruebas de doble aprobación, desconexión y fallo posterior al envío.

## Key Learnings:

1. La prioridad es demostrar decisiones, herramientas y un resultado verificable; el número de agentes no garantiza puntaje.
2. Los respaldos también necesitan validación y deben identificarse honestamente.