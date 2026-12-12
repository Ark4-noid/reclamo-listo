# 00 · Alcance del módulo «Cancela a tiempo» (núcleo)

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

> Segundo trámite de Reclamo Listo. Versión recortada tras la revisión (`../../revision/03-revision-gpt-suscripciones.md` y `04-respuesta-revision-suscripciones.md`). El flujo de reclamos ya funciona en producción y **no se toca**.

## 1. Objetivo

Que una persona registre una prueba gratis y **no le cobren por olvido**. Un día antes del cobro automático recibe un correo de aviso con la cancelación ya preparada: el enlace oficial, los pasos y la solicitud escrita. Solo decide **Cancelar** o **Mantener**.

Promesa en pantalla: **«¿Prueba gratis? Te avisamos antes de que te cobren.»**

Lo que el módulo entrega es una **solicitud enviada y los pasos para cancelar**. No cancela la suscripción: eso lo termina la persona en su cuenta, y todas las pantallas y el video lo dicen así.

## 2. Reglas de entrada

1. **No se empieza a construir hasta que la H2 de reclamos esté acreditada** (tres corridas reales seguidas, con correo, anotadas en el estado de la construcción). Ver `03-plan-construccion.md`.
2. El módulo vive detrás de la bandera `SUSCRIPCIONES=1`. Sin ella, el inicio no muestra el enlace y las rutas nuevas responden 404.
3. Entra a producción solo si cumple el hito HS de `03-plan-construccion.md`. Si no, queda apagado y fuera del video.

## 3. Usuario

- Persona adulta en México que activó una prueba gratis y sabe que se le va a olvidar cancelarla.
- Usa el teléfono. No quiere dar su contraseña ni conectar su banco.
- Quiere decidir ella, pero con todo listo.

## 4. Historia principal

> Como persona que activó una prueba gratis, quiero registrar la suscripción con una captura del correo de bienvenida, para que me avisen un día antes del cobro con la cancelación lista y yo solo decida.

1. En el inicio toca **«¿Prueba gratis?»**.
2. Sube la captura del correo de bienvenida, y escribe su nombre y su correo.
3. Toca **«Avísame a tiempo»**.
4. Ve al equipo trabajar: el Lector saca servicio, plan, monto y fecha del cobro; el Detective abre la página de ayuda del servicio y confirma dónde se cancela; la solicitud queda escrita y revisada.
5. Ve la confirmación: «Te avisamos el 18 de diciembre, un día antes del cobro». No se ha enviado nada a nadie.
6. Un día antes del cobro recibe un correo y la página cambia sola: **«Mañana Cine Demo te cobra $149.00»**, con dos botones: **Cancelar** y **Mantener**.
7. Si toca **Cancelar**: la solicitud escrita se envía (en demo, al buzón de demostración) y la pantalla dice **«Solicitud enviada. Falta cancelar en tu cuenta.»**, con el enlace oficial y los pasos.
8. Si toca **Mantener**: el registro se cierra y no se envía nada.
9. Si después le cobran algo que no quería, un enlace la lleva al inicio de reclamos.

## 5. Qué entra (núcleo)

| Qué | Cómo |
|---|---|
| País | **Solo México** |
| Entrada | Captura del correo de bienvenida o de la prueba gratis. Obligatoria |
| Lectura | **Lector real** (visión): servicio, plan, monto, fecha de inicio, días de prueba y fecha del cobro |
| Fecha manual | Si la captura no trae la fecha, o la fecha leída no sirve, la pantalla la pide y la corrida se repite con ese dato |
| Cobros admitidos | **Hoy, mañana o dentro de los próximos 30 días** (fecha de México) |
| Dónde se cancela | **Detective real**, sobre la página de ayuda del servicio ficticio, con verificación literal y rótulo de demostración |
| Solicitud escrita | **Por plantilla**, validada por código. Sin modelo |
| Revisión | **Por validadores de código**. Sin modelo |
| Aviso | **Correo programado** en Resend y cambio de estado en la página, gobernados por un único instante. En demo, `FOLLOWUP_SECONDS` |
| Decisión única | **Cancelar** o **Mantener**, excluyentes |
| Envío | **Correo de solicitud**, solo al tocar «Cancelar», al buzón de demostración |
| Tablero del equipo | Los mismos eventos; un adaptador propio para las tarjetas de este trámite |
| Si le cobraron | Enlace simple al inicio de reclamos |

## 6. Qué no entra

No se construye en esta entrega. Si alguien lo propone, la respuesta es no.

| Fuera | Motivo |
|---|---|
| Entrar a la cuenta del servicio, pedir contraseñas o códigos | Decisión del coordinador. El agente prepara; la persona cancela |
| Conectar el banco, OAuth con aplicaciones, detectar suscripciones solas, pagos | Fuera de alcance |
| **Artículos legales** en la solicitud o en pantalla | Recorte de la revisión. La solicitud funciona sin artículos |
| **Entrada por texto y Escucha** | Recorte de la revisión |
| **Redactor y Revisor con modelo** | Recorte de la revisión: plantilla y validadores desde el comienzo |
| **Conversión a reclamo con relato precargado** | Recorte de la revisión: queda un enlace simple |
| Cobros a más de 30 días (planes anuales, pruebas largas) | El correo programado y el vencimiento de los datos están acotados a 30 días |
| Cobros que se repiten, varias suscripciones, historial | Un registro, un aviso, un cobro |
| Editar la solicitud, PDF, adjuntos | La solicitud va en el cuerpo del correo y se copia con un toque |
| Servicios reales en el directorio | La demo usa un servicio ficticio. No se afirma cobertura de servicios reales |
| Chile u otros países | Solo México |

## 7. Criterios de aceptación

Se verifican con el caso de demo (`05-video.md`, sección 2) en 390 px.

- **CS-01** Con la captura, al tocar «Avísame a tiempo» el registro llega a `vigilando` sin otra acción de la persona.
- **CS-02** La corrida termina en 40 s o menos y nunca pasa de 100 s.
- **CS-03** La pantalla muestra servicio, plan, monto y fecha del cobro tal como están en la captura, y el día del aviso.
- **CS-04** Sin fecha en la captura, la pantalla la pide; con la fecha escrita, la corrida termina en `vigilando`.
- **CS-05** Un cobro ya pasado o a más de 30 días no se registra: la pantalla lo dice y deja corregir la fecha.
- **CS-06** **Un solo instante** gobierna el correo de aviso, la transición en el servidor y el despertar de la página. Con `FOLLOWUP_SECONDS=60`, los tres ocurren a los 60 s.
- **CS-07** Con la página abierta, sin recargar ni cambiar de pestaña, y aunque el reloj del teléfono esté mal, la pantalla pasa sola a «Tú decides».
- **CS-08** Si el servidor se interrumpe antes de programar el aviso, la siguiente lectura del registro lo recupera y el correo sale una sola vez.
- **CS-09** No sale ningún correo hacia el servicio antes de que la persona toque «Cancelar».
- **CS-10** «Cancelar» envía **un solo** correo al buzón de demostración, aunque se toque dos veces o desde dos pestañas.
- **CS-11** «Cancelar» y «Mantener» son excluyentes: una vez registrada una opción, la contraria se rechaza, también si el primer intento quedó a medias.
- **CS-12** Tras decidir, no llega ningún aviso «Tú decides»: el correo programado se cancela aunque Resend ya lo hubiera aceptado.
- **CS-13** El enlace y los pasos mostrados aparecen literalmente en la página que el Detective abrió. Si no se confirmaron, la pantalla lo dice y muestra pasos generales.
- **CS-14** La solicitud no contiene contraseñas, números de tarjeta ni montos o fechas distintos de los leídos, y no afirma con qué correo está registrada la cuenta.
- **CS-15** Agotar los límites de suscripciones no impide crear un reclamo.
- **CS-16** Con `SUSCRIPCIONES` apagada, las pruebas de Vitest y el e2e de reclamos pasan sin cambios en sus archivos.

## 8. Supuestos

- La persona conserva el correo de bienvenida o sabe la fecha del cobro.
- Su correo está en `ALLOWED_RECIPIENTS`; si no, la pantalla avisa que en la demostración no recibirá el correo.
- Preguntas abiertas: `PREGUNTAS.md`.
