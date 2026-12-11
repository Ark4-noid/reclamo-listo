# Spec del módulo «Cancela a tiempo» (suscripciones)

Segundo trámite de Reclamo Listo: la persona registra una prueba gratis y el equipo de agentes le avisa un día antes del cobro, con la cancelación ya preparada. Ella solo decide **Cancelar** o **Mantener**.

Se apoya en la spec principal (`../00-alcance.md` a `../09-panel-deska.md`) y no la reemplaza.

| Documento | Contenido |
|---|---|
| `00-alcance.md` | Qué entra, qué no, historia de usuario y criterios de aceptación |
| `01-flujo-y-pantallas.md` | Pantallas, textos de los botones, componentes reutilizados y la página de ayuda del servicio ficticio |
| `02-agentes-y-contratos.md` | Cambios por agente, prompts, esquemas Zod, estados, rutas, eventos y base legal |
| `03-plan-construccion.md` | Paquetes por worker, calendario, pruebas y orden de recorte |
| `04-riesgos.md` | Riesgos y planes B |
| `05-video.md` | Bloque de 12 segundos para el video y qué se recorta |
| `PREGUNTAS.md` | Preguntas para Daniel y decisiones de diseño |

Tres ideas que ordenan todo:

1. **No se rompe reclamos**: agregado, rutas y carpetas nuevas, detrás de la bandera `SUSCRIPCIONES`.
2. **El agente prepara; la persona cancela**: no entra a la cuenta ni pide contraseñas.
3. **Decisión única el viernes a las 18:00**: si no está estable, la bandera queda apagada y el video no cambia.
