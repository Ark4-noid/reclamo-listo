# Preguntas para Daniel (v2)

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

> **Cerradas el 11-12.** Q1: correos en modo demostración, todo al buzón de prueba, sin verificar dominio. Q2: se intentan las tres funciones, cada una tras su bandera, con corte duro el sábado a las 06:00. Q3 a Q15: se aceptan los supuestos escritos. Las notas sobre el conteo de toques quedan reemplazadas por R19 de [10-cambios-de-revision.md](10-cambios-de-revision.md).

Ninguna bloquea el boceto. Cada una trae el supuesto con el que se siguió. Las tres primeras conviene responderlas antes de empezar a construir.

## Antes de construir

| # | Pregunta | Supuesto tomado |
|---|---|---|
| Q1 | **¿El remitente de correo ya tiene dominio verificado?** Sin él, los correos solo llegan al dueño de la cuenta: el jurado no recibiría recordatorios, avisos ni «mis enlaces» | Se verifica hoy. Si no, los correos con botones se muestran en el video desde el buzón propio y la app avisa «en la demostración no enviamos a este correo», como hoy |
| Q2 | **Las tres funciones nuevas no caben completas** junto con la marca, el responsivo y el flujo nuevo (53-68 h de trabajo). ¿Aceptas la línea de corte de `09-plan.md` §4? | Sí: garantía y retracto seguro; vuelos con punto de decisión el viernes a las 23:00; cobros queda en spec y boceto |
| Q3 | **La base legal nueva no se pudo cotejar con los textos oficiales** (los servidores no respondieron). Se confirmó en reproducciones y fichas. ¿Quién hace la tarea L0? | Un worker con navegador la hace en la ola 0. Norma que no se logre leer en su fuente oficial, norma que no se cita |

## Alcance y producto

| # | Pregunta | Supuesto tomado |
|---|---|---|
| Q4 | **Guardar plazos por meses.** Un plazo de garantía dura hasta seis meses y hoy un caso vence a los 14 días. ¿Aceptas guardar un registro mínimo (tienda, producto, fechas, correo para avisos) hasta 30 días después del último vencimiento? | Sí, con la foto y el relato borrados a los 14 días, y explicado en «Privacidad» |
| Q5 | **Tarea diaria para los avisos de plazo.** El MVP decidió «sin cron» (D5), pero un aviso a seis meses no se puede dejar agendado en el proveedor de correo | Una tarea diaria protegida con secreto. El recordatorio de seguimiento y el aviso de suscripción siguen como están |
| Q6 | **Calcular un monto en vuelos** cambia la regla «no se calculan indemnizaciones» | Se acepta solo ahí: es el porcentaje mínimo del artículo, aritmética por código, redactado como «podrías tener derecho a al menos…» y condicionado a que la causa sea de la aerolínea |
| Q7 | **Estados de cuenta: la imagen viaja al modelo de visión** para leer los cobros. Tapar el número de cuenta en el navegador antes de subir no entra | Aviso antes de subir («tapa tu número de cuenta y tu saldo»), el Lector no extrae esos datos, saneamiento por código y borrado de la imagen al terminar la corrida. En la demostración, siempre un documento ficticio |
| Q8 | **Chile en garantía y retracto.** `src/legal` solo tiene México; Chile nunca se construyó | México primero. Chile (2-3 h más) solo si L0 confirma los artículos y la función está integrada antes de las 23:00 |
| Q9 | **La foto se sube al elegirla**, antes de que la persona toque un botón de envío, para clasificarla mientras cuenta qué pasó | Sí. La pantalla lo dice («Leemos tu foto para saber qué es»), no se crea ningún caso hasta iniciar y la foto se borra sola a la hora |
| Q10 | **País por zona horaria** cuando el documento no alcanza | Se usa como señal débil y la aprobación pide confirmarlo. Sin señal: México |
| Q11 | **Editar la carta**: ¿basta con editar los dos párrafos del Redactor (hechos y petición)? | Sí. Datos de compra, ley y firma siguen siendo bloques por código, y los validadores corren igual |
| Q12 | **«Parte solo» con relato escrito.** Con voz parte al detener; con texto no hay un final claro | Con texto no parte solo: aparece «Hacer mi reclamo». El conteo sigue siendo 6 |
| Q13 | **Tienda de la demostración.** El boceto y el libro de marca usan «Tienda Centro» (ficticia); el recorrido actual usa una tienda real con resguardos para que el Detective encuentre un canal verdadero (P7 del MVP) | El video mantiene lo decidido en P7. El boceto, las capturas y los ejemplos de la spec usan nombres ficticios |
| Q14 | **Panel de Deska «Mis reclamos».** ¿Cambia con la v2? | Solo el ícono y los colores. No se agregan suscripciones ni acciones |
| Q15 | **Borrar un caso del servidor** desde «Mis casos» | No entra. «Quitar de este dispositivo» solo borra lo local, y lo dice. Los casos vencen solos |

## Notas para la revisión

- El conteo de toques (`01-flujo.md` §1) incluye los diálogos del sistema. Si se prefiere contar solo los de la app: de 8 a 4.
- «Antes: 11» supone dos países activos (un toque en el selector). Hoy en producción hay un solo país: son 10.
- Los ids de normas de Chile para cobros (`08` §3) son provisionales y no llevan número de artículo hasta L0.
- La regla del módulo de suscripciones «ningún componente de reclamos se edita» se relaja en v2 para aplicar la marca y el marco común (`02-ui-responsiva.md` §5).
