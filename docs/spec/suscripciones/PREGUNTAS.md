# Preguntas para Daniel

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Ninguna bloquea el paquete N0. Cada una trae el supuesto con el que se sigue trabajando.

## Decisiones que conviene confirmar

| # | Pregunta | Supuesto tomado |
|---|---|---|
| PS1 | **¿Quién acredita la H2 de reclamos y dónde queda anotada?** Es la condición para empezar | El integrador anota las tres corridas reales (hora y resultado) en el estado de la construcción. Sin esa anotación antes del viernes a las 10:30, el módulo no se construye |
| PS2 | **¿El Detective puede leer una página de ayuda publicada por nosotros?** El servicio es ficticio. La página, la tarjeta y la pantalla lo rotulan | Sí. Demuestra uso de herramientas contra una página pública; no demuestra cobertura de servicios reales, y no se afirma |
| PS3 | **Nombre del servicio ficticio.** «Cine Demo», plan «Estándar», $149.00 MXN al mes, prueba de 7 días, dominio `cinedemo.example` | «Cine Demo». Es una constante |
| PS4 | **¿Sin artículos legales en esta entrega?** La reforma del artículo 76 Bis existe y la revisión la confirmó, pero citarla bien exige el matiz contractual de la fracción IX | Sí, sin artículos. Queda anotado para después de la entrega (`../../revision/04-respuesta-revision-suscripciones.md`, punto 8) |
| PS5 | **¿`FOLLOWUP_SECONDS=60` también en producción para grabar?** Aquí adelanta el aviso y enciende el rótulo «Tiempo adelantado para demo» | Se graba en una vista previa con `FOLLOWUP_SECONDS=60` |
| PS6 | **¿El bloque opcional del video?** De 6 a 9 segundos, solo si el video principal queda en 1:51 o menos | Se decide en el montaje. El video principal no se recorta |

## Operación

| # | Qué se necesita | Supuesto tomado |
|---|---|---|
| PS7 | `SUSCRIPCIONES=1` en Preview desde que parte N0; en Production solo tras A2 | El integrador la carga |
| PS8 | `SUBS_DAILY_LIMIT` | 30 registros al día (máximo 60 correos y 60 llamadas a modelos) |
| PS9 | **¿Se puede dar a las vistas previas un Redis separado?** Aísla también las cuotas de pruebas | Si no se puede, el prefijo `sus:` ya separa contadores y registros dentro del mismo Redis |
| PS10 | ¿Quién ejecuta `npm run retirar-avisos` si hay que retroceder? Necesita las claves de Redis y de Resend | El integrador, contra el entorno afectado, antes de apagar la bandera |
| PS11 | ¿Quién arma la captura del correo de bienvenida? | N4, con el texto de `05-video.md` |

## Decisiones de diseño (avisa si no estás de acuerdo)

| # | Decisión | Motivo |
|---|---|---|
| DS1 | **`Suscripcion` es un agregado aparte**; no se extiende `Caso` ni se edita ningún componente de reclamos | No romper reclamos. La revisión lo considera acertado |
| DS2 | **Un solo instante de aviso**, guardado al cerrar la corrida, con el ajuste de demo ya aplicado | Correo, servidor y página no pueden desfasarse |
| DS3 | **Sin cron**: el aviso se recupera desde las rutas que se repiten | Lo más simple. Límite dicho: si el servidor cae y nadie abre la página, el correo no sale |
| DS4 | **Cobros a 30 días o menos; todo vence a los 45 días de creado** | Calza con el máximo de Resend para programar y evita extender vencimientos |
| DS5 | **Límites propios**, con otro prefijo y otro tope diario | El módulo no puede dejar sin cupo a reclamos |
| DS6 | **La opción se congela antes del primer efecto** | «Cancelar» y «Mantener» no pueden cruzarse tras una caída |
| DS7 | **Redactor por plantilla y Revisor por validadores**, rotulados | Recorte de la revisión. No se presentan como modelos |
| DS8 | **«Cancelar» no cancela**: envía la solicitud y entrega el enlace y los pasos | El agente no entra a la cuenta. Pantalla y video lo dicen |
| DS9 | **Sin PDF ni adjuntos**; la solicitud no afirma con qué correo está registrada la cuenta | La captura puede mostrar datos de pago y puede ser de otra dirección |
