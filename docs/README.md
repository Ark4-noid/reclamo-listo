# Documentación de Reclamo Listo

Inventario revisado el **12-12-2026** contra `origin/main`, **`b210f34` (PR #125)**. Incluye los **61 Markdown versionados** de este PR: 60 existentes y el registro nuevo de capturas. Las capacidades se cotejaron con el código; las capturas proceden de producción.

## Empieza aquí

- [Producto y ejecución local](../README.md).
- [Arquitectura vigente](tecnica/arquitectura.md): agentes, rutas, caminos, contratos, entorno y pruebas.
- [Kit para probar](../demo/kit/PASO-A-PASO.md) y [guía de la app](https://reclamo-listo-omega.vercel.app/guia#kit-pruebas).
- [Capturas actuales y alcance del ensayo](capturas/README.md).
- [Descripción de entrega](entrega/descripcion.md) y [paneles de Deska](../deska-panel/LEEME.md).

## Inventario por archivo

**Estados:** «al día» no necesitó cambios; «actualizado en este PR» corrige o añade una referencia vigente; «histórico» conserva un plan o evidencia de su fecha. Los planes históricos no son instrucciones del comportamiento actual. Una nota de remisión corregida no convierte un plan antiguo en especificación vigente.

| Archivo | Estado | Qué cambió o se verificó |
|---|---|---|
| [`README.md`](../README.md) | actualizado en este PR | Entrada única, ejemplos precargados, marca, rutas, capturas y comando de enlaces. |
| [`demo/kit/LEEME.md`](../demo/kit/LEEME.md) | actualizado en este PR | Enlaces de ejemplo; carga automática; ensayo anterior fechado como evidencia histórica. |
| [`demo/kit/PASO-A-PASO.md`](../demo/kit/PASO-A-PASO.md) | actualizado en este PR | Botones reales, siete roles, vía comercio/banco y seguimiento informado por la persona; copia del zip sincronizada. |
| [`deska-panel/LEEME.md`](../deska-panel/LEEME.md) | actualizado en este PR | Corte actual y uso del kit; envío de demo y recuperación del enlace sin repetirlo. |
| [`docs/README.md`](README.md) | actualizado en este PR | Inventario de todos los Markdown y criterios de conservación. |
| [`docs/capturas/README.md`](capturas/README.md) | actualizado en este PR | Registro nuevo de capturas reales, procedencia, dimensiones y límites del ensayo. |
| [`docs/contexto-deskathon.md`](contexto-deskathon.md) | histórico | Conserva Deskathon 2026 — tema y reglas (capturado el 10-12-2026, 16:17 Santiago), con nota histórica y enlace a arquitectura. |
| [`docs/diseno/decisiones-alineacion.md`](diseno/decisiones-alineacion.md) | histórico | Conserva Decisiones para alinear la app a la marca 2.0, con nota histórica y enlace a arquitectura. |
| [`docs/diseno/encargo-alineacion.md`](diseno/encargo-alineacion.md) | histórico | Conserva Encargo: alinear toda la app Reclamo Listo al libro de marca 2.0 (estilo cálido con personajes), con nota histórica y enlace a arquitectura. |
| [`docs/diseno/mapeo-componentes.md`](diseno/mapeo-componentes.md) | histórico | Conserva Mapeo de componentes: libro de marca 2.0 y maquetas V3 contra el repo, con nota histórica y enlace a arquitectura. |
| [`docs/entrega/descripcion.md`](entrega/descripcion.md) | actualizado en este PR | Corte PR #125, kit disponible y marco de páginas informativas. |
| [`docs/entrega/ensayo.md`](entrega/ensayo.md) | histórico | Conserva Lista de comprobación del ensayo, con nota histórica y enlace a arquitectura. |
| [`docs/entrega/errores.md`](entrega/errores.md) | histórico | Conserva Errores y observaciones por paquete, con nota histórica y enlace a arquitectura. |
| [`docs/entrega/recorrido-real.md`](entrega/recorrido-real.md) | histórico | Conserva Recorrido en el navegador contra producción (servicios reales), con nota histórica y enlace a arquitectura. |
| [`docs/entrega/suscripciones.md`](entrega/suscripciones.md) | histórico | Conserva «Cancela a tiempo»: demo y prueba de punta a punta (paquete N4), con nota histórica y enlace a arquitectura. |
| [`docs/metodologia.md`](metodologia.md) | histórico | Conserva Cómo lo construimos, con nota histórica y enlace a arquitectura. |
| [`docs/registro-de-cambios-del-repo.md`](registro-de-cambios-del-repo.md) | histórico | Conserva Registro de cambios del repositorio, con nota histórica y enlace a arquitectura. |
| [`docs/revision/01-revision-gpt-spec.md`](revision/01-revision-gpt-spec.md) | histórico | Conserva la revisión independiente del MVP del 10-12-2026 y su nota de alcance histórico. |
| [`docs/revision/02-respuesta-a-revision.md`](revision/02-respuesta-a-revision.md) | histórico | Conserva Respuesta a la revisión de la spec (10-12-2026), con nota histórica y enlace a arquitectura. |
| [`docs/revision/03-revision-gpt-suscripciones.md`](revision/03-revision-gpt-suscripciones.md) | histórico | Conserva la revisión independiente de suscripciones del 10-12-2026 y su nota de alcance histórico. |
| [`docs/revision/04-respuesta-revision-suscripciones.md`](revision/04-respuesta-revision-suscripciones.md) | histórico | Conserva Respuesta a la revisión de «Cancela a tiempo» (PR #33), con nota histórica y enlace a arquitectura. |
| [`docs/spec/00-alcance.md`](spec/00-alcance.md) | histórico | Conserva 00 · Alcance del MVP, con nota histórica y enlace a arquitectura. |
| [`docs/spec/01-guion-demo.md`](spec/01-guion-demo.md) | histórico | Conserva 01 · Guion del video y caso de demo, con nota histórica y enlace a arquitectura. |
| [`docs/spec/02-arquitectura.md`](spec/02-arquitectura.md) | histórico | Conserva 02 · Arquitectura, con nota histórica y enlace a arquitectura. |
| [`docs/spec/03-agentes.md`](spec/03-agentes.md) | histórico | Conserva 03 · Agentes, con nota histórica y enlace a arquitectura. |
| [`docs/spec/04-base-legal.md`](spec/04-base-legal.md) | histórico | Conserva 04 · Base legal, con nota histórica y enlace a arquitectura. |
| [`docs/spec/05-ui.md`](spec/05-ui.md) | histórico | Conserva el MVP; nota corregida para remitir a las rutas actuales. |
| [`docs/spec/06-api-y-contratos.md`](spec/06-api-y-contratos.md) | histórico | Conserva 06 · API y contratos, con nota histórica y enlace a arquitectura. |
| [`docs/spec/07-plan-construccion.md`](spec/07-plan-construccion.md) | histórico | Conserva 07 · Plan de construcción, con nota histórica y enlace a arquitectura. |
| [`docs/spec/08-riesgos.md`](spec/08-riesgos.md) | histórico | Conserva 08 · Riesgos y planes B, con nota histórica y enlace a arquitectura. |
| [`docs/spec/09-panel-deska.md`](spec/09-panel-deska.md) | histórico | Conserva 09 · Panel de Deska (opcional, última prioridad), con nota histórica y enlace a arquitectura. |
| [`docs/spec/PREGUNTAS.md`](spec/PREGUNTAS.md) | histórico | Conserva Preguntas para Daniel, con nota histórica y enlace a arquitectura. |
| [`docs/spec/README.md`](spec/README.md) | histórico | Conserva Especificación del MVP — Reclamo Listo, con nota histórica y enlace a arquitectura. |
| [`docs/spec/suscripciones/00-alcance.md`](spec/suscripciones/00-alcance.md) | histórico | Conserva 00 · Alcance del módulo «Cancela a tiempo» (núcleo), con nota histórica y enlace a arquitectura. |
| [`docs/spec/suscripciones/01-flujo-y-pantallas.md`](spec/suscripciones/01-flujo-y-pantallas.md) | histórico | Conserva 01 · Flujo y pantallas, con nota histórica y enlace a arquitectura. |
| [`docs/spec/suscripciones/02-agentes-y-contratos.md`](spec/suscripciones/02-agentes-y-contratos.md) | histórico | Conserva 02 · Agentes y contratos (núcleo), con nota histórica y enlace a arquitectura. |
| [`docs/spec/suscripciones/03-plan-construccion.md`](spec/suscripciones/03-plan-construccion.md) | histórico | Conserva 03 · Plan de construcción (núcleo), con nota histórica y enlace a arquitectura. |
| [`docs/spec/suscripciones/04-riesgos.md`](spec/suscripciones/04-riesgos.md) | histórico | Conserva 04 · Riesgos y planes B (núcleo), con nota histórica y enlace a arquitectura. |
| [`docs/spec/suscripciones/05-video.md`](spec/suscripciones/05-video.md) | histórico | Conserva 05 · El módulo en el video, con nota histórica y enlace a arquitectura. |
| [`docs/spec/suscripciones/PREGUNTAS.md`](spec/suscripciones/PREGUNTAS.md) | histórico | Conserva Preguntas para Daniel, con nota histórica y enlace a arquitectura. |
| [`docs/spec/suscripciones/README.md`](spec/suscripciones/README.md) | histórico | Conserva Spec del módulo «Cancela a tiempo» (suscripciones), con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/00-decisiones.md`](spec/v2/00-decisiones.md) | histórico | Conserva 00 · Decisiones, con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/01-flujo.md`](spec/v2/01-flujo.md) | histórico | Conserva 01 · Flujo: entrada única y menos toques, con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/02-ui-responsiva.md`](spec/v2/02-ui-responsiva.md) | histórico | Conserva 02 · Interfaz responsiva, con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/03-marca-en-app.md`](spec/v2/03-marca-en-app.md) | histórico | Conserva 03 · La marca en la app, con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/04-mis-casos.md`](spec/v2/04-mis-casos.md) | histórico | Conserva 04 · Mis casos, sin cuenta, con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/05-correos-con-acciones.md`](spec/v2/05-correos-con-acciones.md) | histórico | Conserva 05 · Correos con acciones, con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/06-garantia-retracto.md`](spec/v2/06-garantia-retracto.md) | histórico | Conserva 06 · Función 1: garantía y retracto («Tus plazos»), con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/07-vuelos-mx.md`](spec/v2/07-vuelos-mx.md) | histórico | Conserva 07 · Función 2: vuelo retrasado o cancelado (México), con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/08-cobros-indebidos.md`](spec/v2/08-cobros-indebidos.md) | histórico | Conserva 08 · Función 3: cobros indebidos o duplicados, con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/09-plan.md`](spec/v2/09-plan.md) | histórico | Conserva 09 · Plan de construcción, con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/10-cambios-de-revision.md`](spec/v2/10-cambios-de-revision.md) | histórico | Conserva 10 · Cambios tras la revisión de la spec, con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/L0-verificacion.md`](spec/v2/L0-verificacion.md) | histórico | Conserva L0 · Verificación de la base legal contra el texto oficial, con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/PREGUNTAS.md`](spec/v2/PREGUNTAS.md) | histórico | Conserva Preguntas para Daniel (v2), con nota histórica y enlace a arquitectura. |
| [`docs/spec/v2/README.md`](spec/v2/README.md) | histórico | Conserva Especificación v2 — Reclamo Listo, con nota histórica y enlace a arquitectura. |
| [`docs/tecnica/arquitectura.md`](tecnica/arquitectura.md) | actualizado en este PR | Diagramas de caminos y rutas; marca implementada; privacidad del buzón; progreso de vuelo. |
| [`docs/video/ensayo-grabacion.md`](video/ensayo-grabacion.md) | histórico | Conserva Ensayo del grabador · 11 de diciembre de 2026, con nota histórica y enlace a arquitectura. |
| [`docs/video/guion.md`](video/guion.md) | histórico | Conserva Guion del video · v2, con nota histórica y enlace a arquitectura. |
| [`docs/video/produccion.md`](video/produccion.md) | histórico | Conserva Producción del video, con nota histórica y enlace a arquitectura. |
| [`scripts/video/README.md`](../scripts/video/README.md) | histórico | Nota histórica añadida: selectores y tomas del video anterior; no repetir envíos para capturas. |
| [`tests/e2e-integracion/README.md`](../tests/e2e-integracion/README.md) | histórico | Resultados fechados de 6cdbd43/7c6ad20; comando de integración cotejado, sin cambiar pruebas. |

## Diseños e imágenes históricas

El [boceto](boceto/boceto.html) y las [maquetas V3](diseno/v3/) conservan sus avisos históricos visibles. Sus rutas, botones y diagramas pertenecen al diseño de esa etapa. Las [capturas del boceto](boceto/capturas/) y [del ensayo del 10 de diciembre](entrega/capturas-real/) se mantienen como evidencia fechada. El [libro de marca](marca/libro-de-marca-2.html) es referencia de diseño; [los tokens implementados](../src/app/tokens.css) determinan los colores efectivos.

Las [cifras del repositorio](cifras-repositorio.json) y [metodología](metodologia.md) son mediciones fechadas. No se recalcularon ni se renderizó el video para esta revisión. La nota de metodología sobre 99022d3 se refiere a ese corte anterior, no a main actual.

## Verificar enlaces e imágenes

Desde la raíz, sin instalar dependencias:

```sh
node scripts/verificar-enlaces-docs.mjs
```

El [verificador](../scripts/verificar-enlaces-docs.mjs) recorre todos los Markdown de `git ls-files`; comprueba enlaces e imágenes Markdown, referencias y etiquetas HTML de enlace/imagen. Valida rutas respetando mayúsculas y anclas de Markdown/HTML; admite paréntesis en rutas del App Router y destinos codificados. Omite bloques de código y comentarios, que contienen ejemplos. Los archivos nuevos deben estar añadidos a Git para incluirlos. Las URL externas se cuentan, sin hacer peticiones de red; no se afirma que el script compruebe servicios externos. Las rutas públicas principales sí se recorrieron con Playwright.

## Límites que siguen documentados

- Las banderas de despliegue, la recepción del correo y la aprobación del Marketplace son estados externos, no promesas deducidas del repo.
- Los casos completos son accesibles por enlace; el destino operativo del correo se representa como «El buzón de prueba».
- La retención de foto en Plazos y la diferencia entre el aviso bancario a 45 días y el caso a 14 siguen descritas en [arquitectura](tecnica/arquitectura.md). Esta revisión no cambia su implementación.
- No se cambiaron código de la app, pruebas, configuración, dependencias ni variables del despliegue.
