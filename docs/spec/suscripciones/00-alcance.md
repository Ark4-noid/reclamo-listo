# 00 · Alcance del módulo «Cancela a tiempo»

> Segundo trámite de Reclamo Listo. Congelamiento de código: viernes 11-12 a las 19:30 (Santiago). El flujo de reclamos ya funciona en producción y **no se toca**.

## 1. Objetivo

Que una persona registre una prueba gratis o una suscripción y **no le cobren por olvido**. Un día antes del cobro automático recibe un aviso con la cancelación ya preparada: el enlace oficial, los pasos y la solicitud escrita. Solo decide **Cancelar** o **Mantener**.

Promesa en pantalla: **«¿Prueba gratis? Te avisamos antes de que te cobren.»**

## 2. Regla de entrada

El módulo entra a producción solo si cumple el hito HS2 (`03-plan-construccion.md`). Mientras tanto vive detrás de la bandera `SUSCRIPCIONES=1`: sin ella, el inicio no muestra el enlace y las rutas nuevas responden 404. **Apagar la bandera deja la aplicación exactamente como está hoy.**

## 3. Usuario

- Persona adulta en México que activó una prueba gratis (streaming, música, aplicaciones) y sabe que se le va a olvidar cancelarla.
- Usa el teléfono. No quiere dar su contraseña ni conectar su banco.
- Quiere decidir ella, pero con todo listo.

## 4. Historia principal

> Como persona que activó una prueba gratis, quiero registrar la suscripción con una captura del correo de bienvenida, para que me avisen un día antes del cobro con la cancelación lista y yo solo decida.

1. En el inicio toca **«Tengo una prueba gratis»**.
2. Sube la captura del correo de bienvenida (o pega el texto), y escribe su nombre y su correo.
3. Toca **«Avísame antes del cobro»**.
4. Ve al equipo trabajar: el Lector saca servicio, plan, monto y fecha del cobro; el Detective abre la página oficial del servicio y confirma dónde se cancela; el Redactor y el Revisor dejan escrita la solicitud.
5. Ve la confirmación: «Te avisamos el 18 de diciembre, un día antes del cobro». No aprueba nada todavía: no se ha enviado nada a nadie.
6. Un día antes del cobro recibe un correo y la página cambia sola: **«Mañana Butaca Play te cobra $149.00»**, con dos botones: **Cancelar** y **Mantener**.
7. Si toca **Cancelar**: la solicitud escrita se envía (en demo, al buzón de demostración) y la pantalla muestra el enlace oficial y los pasos para terminar la cancelación en su cuenta.
8. Si toca **Mantener**: el caso se cierra.
9. Si después le cobran algo que no quería, el enlace **«Me cobraron igual»** la lleva al flujo de reclamos con el relato ya escrito.

## 5. Qué entra

| Qué | Cómo |
|---|---|
| Entrada por captura o por texto | Foto o captura del correo de bienvenida o de la prueba gratis; o el texto pegado. Al menos uno de los dos |
| Lectura | El **Lector** (visión) extrae servicio, plan, monto, moneda, fecha de inicio, días de prueba y fecha del primer cobro o de la renovación |
| Fecha manual | Si no se detecta la fecha del cobro, la pantalla la pide y la corrida se repite con ese dato |
| Canal oficial | El **Detective** abre la página de ayuda del servicio y confirma, literalmente, el enlace para cancelar y los pasos |
| Solicitud escrita | **Redactor** y **Revisor**, con los mismos principios: el código arma los datos, el modelo escribe un párrafo, el código valida |
| Aviso | Un día antes del cobro: correo programado en Resend y cambio de estado en la página. En demo, `FOLLOWUP_SECONDS` |
| Decisión única | **Cancelar** o **Mantener**. Es la única aprobación del trámite |
| Envío | Solo al tocar «Cancelar». En modo demostración va al buzón de demostración |
| Conversión a reclamo | Enlace al flujo de reclamos existente, con el relato precargado |
| Tablero del equipo | El mismo componente y los mismos eventos |

## 6. Qué no entra

No se construye. Si alguien lo propone, la respuesta es no.

| Fuera | Motivo |
|---|---|
| Entrar a la cuenta del servicio, pedir contraseñas o códigos | Decisión del coordinador. El agente prepara; la persona cancela |
| Conectar el banco, leer movimientos, OAuth con aplicaciones | Fuera de alcance |
| Detectar suscripciones solas (leyendo el correo o el estado de cuenta) | Fuera de alcance |
| Pagos, reembolsos, contracargos | Fuera de alcance |
| Varias suscripciones en una lista, historial | Una suscripción por registro; se vuelve con el enlace |
| Cobros que se repiten (avisar todos los meses) | Un solo aviso, para el próximo cobro |
| Editar la solicitud antes de enviarla | Igual que en reclamos |
| PDF de la solicitud | La solicitud va en el cuerpo del correo y se copia con un toque |
| Servicios reales en el directorio | La demo usa una marca ficticia. Los servicios fuera del directorio reciben pasos generales y la solicitud para copiar |
| Otros países | México primero. Chile no se construye |
| Afirmar que el servicio «debe» cancelar por el mismo medio en que se contrató | No está en el texto verificado de la ley (`02-agentes-y-contratos.md`, sección 6) |

## 7. Criterios de aceptación

Se verifican con el caso de demo (`05-video.md`, sección 2) en 390 px.

- **CS-01** Con la captura, al tocar «Avísame antes del cobro» el registro llega a `vigilando` sin otra acción de la persona.
- **CS-02** La corrida termina en 60 s o menos y nunca pasa de 100 s.
- **CS-03** La pantalla muestra servicio, plan, monto y fecha del cobro tal como están en la captura, y la fecha del aviso.
- **CS-04** Si la captura no trae fecha de cobro, la pantalla la pide; con la fecha escrita por la persona, la corrida termina en `vigilando`.
- **CS-05** No sale ningún correo hacia el servicio antes de que la persona toque «Cancelar».
- **CS-06** Llegada la hora del aviso, la página abierta cambia sola a la pantalla de decisión, y la persona recibe un correo si su dirección está permitida en la demo.
- **CS-07** «Cancelar» envía **un solo** correo al buzón de demostración, aunque se toque dos veces o desde dos pestañas.
- **CS-08** Tras «Cancelar», la pantalla muestra el enlace oficial verificado, los pasos y la solicitud con botón de copiar.
- **CS-09** «Mantener» cierra el registro y no envía nada.
- **CS-10** El enlace y los pasos mostrados aparecen literalmente en la página que el Detective abrió. Si no se pudo confirmar, la pantalla lo dice y muestra pasos generales.
- **CS-11** La solicitud no contiene contraseñas, números de tarjeta ni montos o fechas distintos de los leídos.
- **CS-12** Ninguna pantalla pide contraseña ni datos de pago.
- **CS-13** Con `SUSCRIPCIONES` apagada, las 392 pruebas de Vitest y el e2e de reclamos pasan igual que hoy.
- **CS-14** «Me cobraron igual» abre el inicio de reclamos con el relato precargado.

## 8. Supuestos

- La persona conserva el correo de bienvenida o sabe la fecha del cobro.
- El cobro está a más de un día. Si es mañana u hoy, el registro pasa directo a la pantalla de decisión.
- Preguntas abiertas: `PREGUNTAS.md`.
