# Spec del módulo «Cancela a tiempo» (suscripciones)

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Segundo trámite de Reclamo Listo: la persona registra una prueba gratis y recibe un aviso un día antes del cobro, con la cancelación ya preparada. Ella solo decide **Cancelar** o **Mantener**.

Esta es la versión de **núcleo recortado**, posterior a la revisión (`../../revision/03-revision-gpt-suscripciones.md`; respuesta punto por punto en `../../revision/04-respuesta-revision-suscripciones.md`). Se apoya en la spec principal (`../00-alcance.md` a `../09-panel-deska.md`) y no la reemplaza.

| Documento | Contenido |
|---|---|
| `00-alcance.md` | Qué entra, qué no, historia de usuario y criterios de aceptación |
| `01-flujo-y-pantallas.md` | Pantallas, textos de los botones, lecturas de la página y la ayuda del servicio ficticio |
| `02-agentes-y-contratos.md` | Quién hace qué, reglas de fecha, instante único del aviso, decisión, esquemas Zod, rutas, límites y eventos |
| `03-plan-construccion.md` | Condición de inicio, paquetes, pruebas, puntos de abandono, ventana protegida, retroceso y estimación |
| `04-riesgos.md` | Riesgos y planes B |
| `05-video.md` | El video principal no cambia; bloque opcional de 6 a 9 segundos |
| `PREGUNTAS.md` | Preguntas para Daniel y decisiones de diseño |

Cuatro ideas que ordenan todo:

1. **Reclamos primero**: no se empieza sin la H2 acreditada, y el módulo vive en carpetas nuevas, con límites propios, detrás de la bandera `SUSCRIPCIONES`.
2. **Un solo instante de aviso** para Resend, el servidor, la página y las pantallas.
3. **El agente prepara; la persona cancela**: el resultado es una solicitud enviada y los pasos, no una suscripción cancelada.
4. **Se abandona temprano**: si a las 15:00 no hay recorrido integrado, o a las 19:00 no pasa la comprobación, queda apagado y fuera del video.
