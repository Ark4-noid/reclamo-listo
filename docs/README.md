# Documentación de Reclamo Listo

**Vigente.** Inventario revisado el 12-12-2026 contra `origin/main` (`99022d3`). Si un documento contradice al código, manda el código. No se eliminó ningún documento del hackathon.

## Empieza aquí

| Lo que necesitas | Referencia |
|---|---|
| Entender el producto en cinco minutos | [README](../README.md) |
| Usarlo paso a paso | [Guía con video](https://reclamo-listo-omega.vercel.app/guia) y [app](https://reclamo-listo-omega.vercel.app/app) |
| Entender y ejecutar el código | [Arquitectura técnica vigente](tecnica/arquitectura.md): stack, secuencia, módulos, estados, Redis, entorno y pruebas |
| Ver qué se presenta al jurado | [Descripción de la entrega](entrega/descripcion.md) y [video](https://youtu.be/ikdZcMwqHCc) |
| Cargar los paneles | [LEEME de Deska](../deska-panel/LEEME.md) |

**Estados del inventario:** «Vigente» describe el código cotejado; «Actualizado» corrige documentación que estaba desactualizada; «Histórico» conserva un plan, captura o informe fechado. Un plan histórico sirve para entender decisiones, pero no sustituye los contratos de `src/contracts/`.

La carpeta de especificaciones es **`docs/spec/`**. No existe una carpeta `spec/` en la raíz de este corte.

## Referencias actuales

| Documento | Estado y resultado de la revisión |
|---|---|
| [README](../README.md) | **Actualizado**: recorrido corto, enlaces de entrega, diferencias de caminos, retención y acceso por enlace |
| [Este índice](README.md) | **Actualizado**: inventario completo y separación de implementación e historia |
| [Arquitectura técnica](tecnica/arquitectura.md) | **Vigente, nueva**: referencia técnica basada en código, con diagramas Mermaid |
| [Descripción de entrega](entrega/descripcion.md) | **Actualizado**: capacidades condicionadas por datos y banderas; sin prometer todas las salidas para todos los caminos |
| [LEEME de Deska](../deska-panel/LEEME.md) | **Actualizado**: acciones y versiones del paquete cotejadas; sin afirmar publicación ni envío real al comercio |
| [Libro de marca 2.0](marca/libro-de-marca-2.html) | **Vigente como referencia de marca**; los estilos implementados están en `src/app/tokens.css`, `fuentes.ts` y componentes |

## Planes de producto y contratos históricos

Las especificaciones se conservan con una nota visible arriba. Sus correcciones de revisión mandaban sobre planes anteriores **en esa etapa**; para desarrollar hoy, consulta primero la arquitectura y el código.

### MVP

| Documento | Estado | Fecha de origen |
|---|---|---|
| [`spec/00-alcance.md`](spec/00-alcance.md) | Histórico | 10-12-2026 |
| [`spec/01-guion-demo.md`](spec/01-guion-demo.md) | Histórico | 10-12-2026 |
| [`spec/02-arquitectura.md`](spec/02-arquitectura.md) | Histórico | 10-12-2026 |
| [`spec/03-agentes.md`](spec/03-agentes.md) | Histórico | 10-12-2026 |
| [`spec/04-base-legal.md`](spec/04-base-legal.md) | Histórico | 10-12-2026 |
| [`spec/05-ui.md`](spec/05-ui.md) | Histórico | 10-12-2026 |
| [`spec/06-api-y-contratos.md`](spec/06-api-y-contratos.md) | Histórico | 10-12-2026 |
| [`spec/07-plan-construccion.md`](spec/07-plan-construccion.md) | Histórico | 10-12-2026 |
| [`spec/08-riesgos.md`](spec/08-riesgos.md) | Histórico | 10-12-2026 |
| [`spec/09-panel-deska.md`](spec/09-panel-deska.md) | Histórico | 10-12-2026 |
| [`spec/PREGUNTAS.md`](spec/PREGUNTAS.md) | Histórico | 10-12-2026 |
| [`spec/README.md`](spec/README.md) | Histórico | 10-12-2026 |

### Suscripciones

| Documento | Estado | Fecha de origen |
|---|---|---|
| [`spec/suscripciones/00-alcance.md`](spec/suscripciones/00-alcance.md) | Histórico | 10-12-2026 |
| [`spec/suscripciones/01-flujo-y-pantallas.md`](spec/suscripciones/01-flujo-y-pantallas.md) | Histórico | 10-12-2026 |
| [`spec/suscripciones/02-agentes-y-contratos.md`](spec/suscripciones/02-agentes-y-contratos.md) | Histórico | 10-12-2026 |
| [`spec/suscripciones/03-plan-construccion.md`](spec/suscripciones/03-plan-construccion.md) | Histórico | 10-12-2026 |
| [`spec/suscripciones/04-riesgos.md`](spec/suscripciones/04-riesgos.md) | Histórico | 10-12-2026 |
| [`spec/suscripciones/05-video.md`](spec/suscripciones/05-video.md) | Histórico | 10-12-2026 |
| [`spec/suscripciones/PREGUNTAS.md`](spec/suscripciones/PREGUNTAS.md) | Histórico | 10-12-2026 |
| [`spec/suscripciones/README.md`](spec/suscripciones/README.md) | Histórico | 10-12-2026 |

### Versión ampliada

| Documento | Estado | Fecha de origen |
|---|---|---|
| [`spec/v2/00-decisiones.md`](spec/v2/00-decisiones.md) | Histórico | 11-12-2026 |
| [`spec/v2/01-flujo.md`](spec/v2/01-flujo.md) | Histórico | 11-12-2026 |
| [`spec/v2/02-ui-responsiva.md`](spec/v2/02-ui-responsiva.md) | Histórico | 11-12-2026 |
| [`spec/v2/03-marca-en-app.md`](spec/v2/03-marca-en-app.md) | Histórico | 11-12-2026 |
| [`spec/v2/04-mis-casos.md`](spec/v2/04-mis-casos.md) | Histórico | 11-12-2026 |
| [`spec/v2/05-correos-con-acciones.md`](spec/v2/05-correos-con-acciones.md) | Histórico | 11-12-2026 |
| [`spec/v2/06-garantia-retracto.md`](spec/v2/06-garantia-retracto.md) | Histórico | 11-12-2026 |
| [`spec/v2/07-vuelos-mx.md`](spec/v2/07-vuelos-mx.md) | Histórico | 11-12-2026 |
| [`spec/v2/08-cobros-indebidos.md`](spec/v2/08-cobros-indebidos.md) | Histórico | 11-12-2026 |
| [`spec/v2/09-plan.md`](spec/v2/09-plan.md) | Histórico | 11-12-2026 |
| [`spec/v2/10-cambios-de-revision.md`](spec/v2/10-cambios-de-revision.md) | Histórico | 11-12-2026 |
| [`spec/v2/L0-verificacion.md`](spec/v2/L0-verificacion.md) | Histórico | 11-12-2026 |
| [`spec/v2/PREGUNTAS.md`](spec/v2/PREGUNTAS.md) | Histórico | 11-12-2026 |
| [`spec/v2/README.md`](spec/v2/README.md) | Histórico | 11-12-2026 |

### Revisiones independientes

| Documento | Estado | Fecha de origen |
|---|---|---|
| [`revision/01-revision-gpt-spec.md`](revision/01-revision-gpt-spec.md) | Histórico | 10-12-2026 |
| [`revision/02-respuesta-a-revision.md`](revision/02-respuesta-a-revision.md) | Histórico | 10-12-2026 |
| [`revision/03-revision-gpt-suscripciones.md`](revision/03-revision-gpt-suscripciones.md) | Histórico | 10-12-2026 |
| [`revision/04-respuesta-revision-suscripciones.md`](revision/04-respuesta-revision-suscripciones.md) | Histórico | 10-12-2026 |

### Diseño

| Documento | Estado | Fecha de origen |
|---|---|---|
| [`diseno/decisiones-alineacion.md`](diseno/decisiones-alineacion.md) | Histórico | 11-12-2026 |
| [`diseno/encargo-alineacion.md`](diseno/encargo-alineacion.md) | Histórico | 11-12-2026 |
| [`diseno/mapeo-componentes.md`](diseno/mapeo-componentes.md) | Histórico | 11-12-2026 |

### Ensayos y evidencia de entrega

| Documento | Estado | Fecha de origen |
|---|---|---|
| [`entrega/ensayo.md`](entrega/ensayo.md) | Histórico | 10-12-2026 |
| [`entrega/errores.md`](entrega/errores.md) | Histórico | 10-12-2026 |
| [`entrega/recorrido-real.md`](entrega/recorrido-real.md) | Histórico | 10-12-2026 |
| [`entrega/suscripciones.md`](entrega/suscripciones.md) | Histórico | 11-12-2026 |

### Video

| Documento | Estado | Fecha de origen |
|---|---|---|
| [`video/ensayo-grabacion.md`](video/ensayo-grabacion.md) | Histórico | 11-12-2026 |
| [`video/guion.md`](video/guion.md) | Histórico | 11-12-2026 |
| [`video/produccion.md`](video/produccion.md) | Histórico | 11-12-2026 |

### Contexto y construcción

| Documento | Estado | Fecha de origen |
|---|---|---|
| [`contexto-deskathon.md`](contexto-deskathon.md) | Histórico | 10-12-2026 |
| [`metodologia.md`](metodologia.md) | Histórico | 11-12-2026 |
| [`registro-de-cambios-del-repo.md`](registro-de-cambios-del-repo.md) | Histórico | 12-12-2026 |

## Maquetas, capturas y cifras

Las maquetas HTML son documentos históricos del diseño del 11-12-2026 y llevan una nota visible. No son pantallas ejecutables de la app actual.

| Documento | Estado |
|---|---|
| [`boceto/boceto.html`](boceto/boceto.html) | Histórico: maqueta del 11-12-2026 |
| [`diseno/v3/landing.html`](diseno/v3/landing.html) | Histórico: maqueta del 11-12-2026 |
| [`diseno/v3/V3-Carta.dc.html`](diseno/v3/V3-Carta.dc.html) | Histórico: maqueta del 11-12-2026 |
| [`diseno/v3/V3-Equipo.dc.html`](diseno/v3/V3-Equipo.dc.html) | Histórico: maqueta del 11-12-2026 |
| [`diseno/v3/V3-Esc-Carta.dc.html`](diseno/v3/V3-Esc-Carta.dc.html) | Histórico: maqueta del 11-12-2026 |
| [`diseno/v3/V3-Esc-Caso.dc.html`](diseno/v3/V3-Esc-Caso.dc.html) | Histórico: maqueta del 11-12-2026 |
| [`diseno/v3/V3-Esc-Inicio.dc.html`](diseno/v3/V3-Esc-Inicio.dc.html) | Histórico: maqueta del 11-12-2026 |
| [`diseno/v3/V3-Esc-Seguimiento.dc.html`](diseno/v3/V3-Esc-Seguimiento.dc.html) | Histórico: maqueta del 11-12-2026 |
| [`diseno/v3/V3-Inicio.dc.html`](diseno/v3/V3-Inicio.dc.html) | Histórico: maqueta del 11-12-2026 |
| [`diseno/v3/V3-Pregunta.dc.html`](diseno/v3/V3-Pregunta.dc.html) | Histórico: maqueta del 11-12-2026 |
| [`diseno/v3/V3-Seguimiento.dc.html`](diseno/v3/V3-Seguimiento.dc.html) | Histórico: maqueta del 11-12-2026 |
| [`diseno/v3/V3-Veredicto.dc.html`](diseno/v3/V3-Veredicto.dc.html) | Histórico: maqueta del 11-12-2026 |

| Evidencia | Estado y alcance |
|---|---|
| [Cifras del repositorio](cifras-repositorio.json) | **Histórico**: captura del 11-12-2026 a las 14:49, commit `5acd916`. Se conserva el JSON original; no es el total actual ni el del video final |
| [Metodología](metodologia.md) | **Histórico con nota actualizada**: conserva el relato del proceso y separa las cifras de cada corte |
| [Capturas de marca 2.0](capturas/marca2/) | **Vigentes como ilustración** del README; son imágenes estáticas, no evidencia de todas las banderas del despliegue |
| [Capturas del boceto](boceto/capturas/) | **Histórico**: acompañan la maqueta de la v2 |
| [Capturas del recorrido real](entrega/capturas-real/) | **Histórico**: evidencia de los ensayos del 10-12-2026, no del estado del servidor hoy |

## Qué se corrigió y qué no se puede certificar desde el código

- Las notas ⚠ del equipo del MVP, la interfaz, la entrada de foto y «Mis casos» ahora remiten a una referencia vigente. Se conservan sus escenarios originales como historia.
- El README y la arquitectura distinguen siete roles de las llamadas a modelos reales, cuatro documentos de entrada de la opción Plazos, y tres mecanismos distintos de avisos.
- La retención ya no se resume en «todo dura 14 días»: hay entradas de una hora, casos de 14 días, suscripciones de 45 y plazos durables.
- Se registraron dos diferencias de producto que requieren cambios de código: Plazos anuncia borrado de foto aunque se conserva con TTL de 14 días; el seguimiento bancario se programa a 45 días aunque su caso vence a los 14. La [arquitectura](tecnica/arquitectura.md) explica ambos límites.
- La selección de cargos requiere una decisión de la persona. Vuelos exige evidencia del pase y aplica condiciones. Suscripciones usa una solicitud propia, sin el PDF del reclamo.
- La visibilidad del repositorio, la aprobación de paneles y la recepción de correo son estados externos. Las banderas del despliegue tampoco se deducen de los valores predeterminados del código.
- No se cambian informes antiguos para declarar resueltos todos sus hallazgos. Cada informe conserva fecha y alcance; las pruebas actuales son la evidencia de este corte.

No se añadieron claves ni valores de secretos. No se modificaron `src/`, `tests/` ni configuraciones.
