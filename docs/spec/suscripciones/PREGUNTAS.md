# Preguntas para Daniel

Ninguna bloquea el paquete S0. Cada una trae el supuesto con el que se sigue trabajando.

## Decisiones que conviene confirmar

| # | Pregunta | Supuesto tomado |
|---|---|---|
| PS1 | **¿Se construye de verdad, a un día de la entrega?** El flujo de reclamos aún no cumple su H2 | Sí, detrás de la bandera `SUSCRIPCIONES`, con decisión única el viernes a las 18:00. Si H2 de reclamos falla a las 16:00, se detiene |
| PS2 | **¿El Detective puede leer una página de ayuda publicada por nosotros?** La marca es ficticia, así que no existe un sitio oficial real. La página dice «Página de demostración» y la pantalla marca el servicio como de demostración | Sí. Alternativa: sin página, el Detective responde «no encontramos la página oficial» y se pierde su mejor momento (confirmar un dato en la fuente, que con Coppel no se logra) |
| PS3 | **¿Derechos por código en este trámite?** Calcula el día del aviso y trae dos fracciones fijas; la tarjeta dice «Con reglas fijas» | Sí. Un modelo aquí no decide nada y agrega riesgo |
| PS4 | **Nombre del servicio ficticio.** Propuesta: «Butaca Play», plan «Estándar», $149.00 MXN al mes, prueba de 7 días. Hay que buscar que no sea una marca real antes de grabar | «Butaca Play». Es una constante: cambiarlo cuesta un minuto |
| PS5 | **¿Se cita el artículo 76 Bis en la solicitud?** Está verificado contra el decreto oficial, pero es una reforma reciente y S1 debe cotejar la paráfrasis | Sí, con cotejo previo. Si hay duda, la solicitud sale sin artículos |
| PS6 | **«Me cobraron igual» lleva al flujo de reclamos, que trata los servicios como «fuera de alcance»** (carta simple, sin artículos ni canal). ¿Basta para la demo? | Sí: no se toca la base legal de reclamos. No se muestra en el video |
| PS7 | **¿`FOLLOWUP_SECONDS=60` también en producción para grabar?** Es la misma pregunta 5 del estado de la construcción. Aquí acorta además el aviso de suscripciones | Se graba en una vista previa con `FOLLOWUP_SECONDS=60`, igual que el seguimiento de reclamos |
| PS8 | **¿Entra al video?** Propuesta de 12 segundos en `05-video.md`, recortando otros planos | Sí, solo si HS2 se cumple. Si existe el panel de Deska, se usa la variante que lo conserva |

## Operación

| # | Qué se necesita | Supuesto tomado |
|---|---|---|
| PS9 | `SUSCRIPCIONES=1` en Preview desde el viernes en la mañana; en Production solo tras HS2 | Daniel o el integrador la cargan |
| PS10 | ¿Hasta cuántos días permite Resend programar un correo? Define si una prueba de 30 días recibe aviso por correo | S3 lo confirma en la prueba de humo. La demo usa 7 días |
| PS11 | ¿Quién arma la captura del correo de bienvenida para el video? | S4, con el texto de `05-video.md`; se muestra como una captura de pantalla de teléfono |

## Decisiones de diseño (avisa si no estás de acuerdo)

| # | Decisión | Motivo |
|---|---|---|
| DS1 | **`Suscripcion` es un agregado aparte**, con sus claves, rutas y repositorio. No se extiende `Caso` | Los invariantes de `Caso` son estrictos y están probados. Es la forma más segura de no romper reclamos, aunque duplica parte del repositorio |
| DS2 | **Sin aprobación al registrar.** La única decisión es «Cancelar» o «Mantener» | Al registrar no sale nada hacia terceros: solo se programa un aviso a la propia persona |
| DS3 | **«Cancelar» no cancela**: envía la solicitud escrita y entrega el enlace y los pasos. La pantalla lo dice | El agente no entra a la cuenta |
| DS4 | **Sin PDF ni adjuntos** en la solicitud | La captura puede mostrar datos de pago; el PDF no aporta |
| DS5 | **Sin búsqueda web en el Detective** de este trámite | En reclamos no entregó datos verificables; aquí la página de ayuda está en el directorio |
| DS6 | **Mismos eventos y mismo tablero**, sin cambios de contrato | Cero riesgo para la interfaz de reclamos |
| DS7 | **No se afirma «por el mismo medio de contratación»** | No aparece en el texto del decreto que abrimos |
| DS8 | **Un solo aviso, un solo cobro** | Los cobros recurrentes necesitarían cron |
