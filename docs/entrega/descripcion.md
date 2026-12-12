# Descripción de la entrega — Reclamo Listo

> **Vigente, cotejado el 12-12-2026 con `main` (`b210f34`, PR #125).** Texto para «Mi equipo» (Deskathon 2026, equipo Shinsekai). Las capacidades disponibles dependen de las banderas del despliegue. Detalle y límites: [arquitectura técnica](../tecnica/arquitectura.md).

## Texto para pegar

**Reclamo Listo — Tú lo cuentas. Nosotros reclamamos.**

**Qué problema resuelve.** Cuando una compra sale mal, reclamar es un trámite que casi nadie termina. Hay que saber qué ley aplica, a quién escribirle, cómo decirlo y hasta cuándo se puede. Reclamo Listo no te explica cómo reclamar: prepara el reclamo por ti y te acompaña hasta el final.

**Cómo se usa.** Subes una foto y cuentas qué pasó, por escrito o con una nota de voz. La app reconoce qué tipo de caso es:

- un ticket o una compra con problema;
- una suscripción o prueba gratis que quieres cancelar a tiempo;
- un vuelo retrasado o cancelado;
- un cobro repetido o no reconocido en tu estado de cuenta.

En los reclamos recibes el análisis, las normas y la carta descargable en PDF. Si faltan datos, la app te los pide; los cálculos muestran sus condiciones y estimaciones. Revisas y apruebas la carta para enviarla al buzón de demostración. Queda el seguimiento y, si informas que no hubo una solución, el texto y los pasos para que tú presentes la queja ante Profeco o Condusef. En la vía bancaria, tú presentas la aclaración en el canal oficial del banco. También puedes guardar solo plazos y registrar correo para avisos. La suscripción prepara su propia solicitud y el aviso para que decidas si cancelas o mantienes; no entra a tu cuenta ni confirma la cancelación. Todo desde el teléfono, sin cuentas de Reclamo Listo.

**Cómo usamos agentes.** Un orquestador reparte el caso entre siete agentes que trabajan a la vista, en un tablero:
- Escucha ordena el relato y transcribe la voz.
- Lector lee la foto con visión.
- Coordinador cruza la foto con el relato.
- Derechos elige las normas de una base legal verificada y calcula el plazo con herramientas.
- Detective busca el canal oficial de la empresa y lo comprueba abriendo la página.
- Redactor escribe la carta.
- Revisor coteja cada monto, fecha y cita con la foto y la ley, y si algo no coincide, devuelve la carta.

Son siete roles, no siete llamadas a modelos por cada caso: el Coordinador usa código, y los caminos de vuelos, cobros, Plazos y suscripciones emplean cálculos, plantillas y validadores propios. El bucle de devolución del Revisor al Redactor corresponde al reclamo por producto con falla. El tablero registra los pasos ejecutados e informa los respaldos. Las cartas y las solicitudes de cancelación necesitan tu aprobación; los recordatorios pueden salir después de que registras el contacto.

**Integrado a Deska.** Dos community panels:
- «Mis reclamos» sigue el estado de tus casos.
- «Plazos del consumidor» calcula garantías y retracto sin red y expone dos acciones (`calcular_plazos` y `armar_borrador_reclamo`) que otros agentes de Deska pueden usar.

**Qué es real en la demo.** Con servicios reales configurados, la app consulta modelos, calcula, persiste el caso y envía correo con Resend. La carta va a un buzón propio que simula a la empresa. Copias y avisos solo llegan a direcciones permitidas. El repositorio también incluye servicios simulados para pruebas locales. Los materiales de demo usan datos ficticios.

**No es asesoría legal.** La carta cita lo que dispone la ley y lo que la persona solicita. No promete resultados.

**Más información.** Guía completa con video: https://reclamo-listo-omega.vercel.app/guia

**Para probar sin documentos propios.** El [kit de la guía](https://reclamo-listo-omega.vercel.app/guia#kit-pruebas) ofrece «Probar este caso»: carga imagen y relato de compra, suscripción, vuelo o cobro. Incluye Plazos, pase sin fecha y zip descargable con instrucciones. La landing, la guía, Cómo funciona y Privacidad usan encabezado y pie sin barra lateral; la navegación de los casos está dentro de la app.

Hecho con Next.js 15, Vercel AI SDK v5 con modelos de Anthropic, Upstash Redis, Resend y ElevenLabs.

## Versión corta (si el campo limita el largo)

Reclamo Listo prepara reclamos de consumo en México desde una foto y tu relato, escrito o por voz. En los reclamos recibes análisis y carta en PDF para revisar y aprobar; después puedes seguir el caso y obtener los pasos para escalarlo tú. También guarda plazos y prepara solicitudes de cancelación de suscripciones. Los siete roles combinan modelos, cálculos y plantillas según el camino. Hay dos paneles de Deska, uno con acciones locales para otros agentes. En la demostración con servicios reales, el correo llega a un buzón de prueba. No es asesoría legal ni presenta quejas ante organismos.

## Enlaces de la entrega

| Campo | Valor |
|---|---|
| Repositorio | https://github.com/Ark4-noid/reclamo-listo — verifica acceso sin iniciar sesión antes de entregar |
| Video (2:00 o menos, visible sin cuenta) | https://youtu.be/ikdZcMwqHCc (no listado, 1:51,9) |
| Enlace para probarlo | https://reclamo-listo-omega.vercel.app |
| Guía de uso | https://reclamo-listo-omega.vercel.app/guia |
| Paneles de Deska | `deska-panel/mis-reclamos/` y `deska-panel/plazos/` — paquetes en el repo; verifica carga, envío y revisión en Deska |

## Antes de enviar

- [ ] El video abre en una ventana privada, sin iniciar sesión.
- [ ] El repositorio abre sin iniciar sesión.
- [ ] Los paneles de Deska aparecen como «Ready».
- [ ] La entrega quedó **guardada** en «Mi equipo» antes de las 13:00 (cierre oficial: 15:00, hora de Santiago).

## Cómo calza con la rúbrica

| Puntos | Criterio | Dónde se ve |
|---|---|---|
| 30 | Resultado de punta a punta | Video: foto y relato → equipo → carta → aprobar → correo enviado → recordatorio |
| 25 | Los agentes hacen el trabajo | Tablero del equipo: herramientas ejecutadas con sus datos, decisiones con su fuente y traspasos |
| 20 | Para el consumidor | Teléfono, lenguaje sin tecnicismos, una sola aprobación, guía de uso |
| 15 | Originalidad | No es un chat: entrega el trámite hecho y le da seguimiento, en cuatro tipos de caso |
| 10 | Video y descripción | Video de 1:51,9 y esta descripción |
| +10 | Integrado a Deska | Dos community panels, uno con acciones para otros agentes |
