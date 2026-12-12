# Especificación v2 — Reclamo Listo

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Spec, boceto y plan de la v2. El boceto fue aprobado el 11-12 y la spec pasó por revisión: sus correcciones están en `10-cambios-de-revision.md`.

Leer en este orden. La spec del MVP (`../`) sigue vigente en todo lo que estos documentos no cambian.

| Documento | Para qué |
|---|---|
| [00-decisiones.md](00-decisiones.md) | Las decisiones ya tomadas y lo que cambian del MVP |
| [01-flujo.md](01-flujo.md) | Entrada única, clasificación y conteo de toques antes y después |
| [02-ui-responsiva.md](02-ui-responsiva.md) | Marco común y layout de cada pantalla en celular y escritorio |
| [03-marca-en-app.md](03-marca-en-app.md) | Tokens, fuentes, logo, favicon, modo oscuro y accesibilidad |
| [04-mis-casos.md](04-mis-casos.md) | Lista guardada en el navegador y «Envíame mis enlaces» |
| [05-correos-con-acciones.md](05-correos-con-acciones.md) | Botones en los correos, tokens firmados y página de confirmación |
| [06-garantia-retracto.md](06-garantia-retracto.md) | Función 1: «Tus plazos» desde la boleta |
| [07-vuelos-mx.md](07-vuelos-mx.md) | Función 2: vuelo retrasado o cancelado (México) |
| [08-cobros-indebidos.md](08-cobros-indebidos.md) | Función 3: cobros duplicados o no reconocidos |
| [09-plan.md](09-plan.md) | Cortes de trabajo, dependencias, banderas, línea de corte y reparto |
| [10-cambios-de-revision.md](10-cambios-de-revision.md) | **Correcciones de la revisión y decisiones del 11-12. Manda sobre 00 a 09** |
| [PREGUNTAS.md](PREGUNTAS.md) | Dudas abiertas, cada una con el supuesto tomado |

Boceto navegable: [`../../boceto/boceto.html`](../../boceto/boceto.html). Capturas en `../../boceto/capturas/`.

Si dos documentos se contradicen: manda primero `10-cambios-de-revision.md`; después `00-decisiones.md` para alcance y, para contratos, el documento de cada función sobre `../06-api-y-contratos.md`.

## Convenciones

- **Escenario verificable (EV-nn):** una situación concreta con su resultado esperado. Cada uno se convierte en una prueba.
- **Toque:** una pulsación sobre un control de la app o de un diálogo del sistema (cámara, selector de archivos). Escribir no cuenta como toque; enfocar un campo sí.
- Los nombres de tiendas, aerolíneas, bancos y servicios de los ejemplos son ficticios («Tienda Centro», «Aero Demo», «Banco Demo», «Cine Demo»).
