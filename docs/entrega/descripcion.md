# Descripción de la entrega — Reclamo Listo

> Texto para el campo de descripción en «Mi equipo» (Deskathon 2026, equipo Shinsekai). Actualizado el sábado 12-12 con lo que funciona en producción. Solo afirma lo que se puede ver funcionar.

## Texto para pegar

**Reclamo Listo — Tú lo cuentas. Nosotros reclamamos.**

**Qué problema resuelve.** Cuando una compra sale mal, reclamar es un trámite que casi nadie termina. Hay que saber qué ley aplica, a quién escribirle, cómo decirlo y hasta cuándo se puede. Reclamo Listo no te explica cómo reclamar: prepara el reclamo por ti y te acompaña hasta el final.

**Cómo se usa.** Subes una foto y cuentas qué pasó, por escrito o con una nota de voz. La app reconoce qué tipo de caso es:
- un ticket o una compra con problema;
- una suscripción o prueba gratis que quieres cancelar a tiempo;
- un vuelo retrasado o cancelado;
- un cobro repetido o no reconocido en tu estado de cuenta.

En menos de un minuto recibes el veredicto con la ley que te respalda y la fecha límite, y la carta lista en PDF. La apruebas con un toque y se envía. Queda un recordatorio programado y, si la empresa no responde o su respuesta no sirve, el texto de la queja listo para que tú la presentes ante Profeco o Condusef. También puedes guardar solo tus plazos (retracto y garantías) y recibir un aviso antes de que venzan. Todo desde el teléfono, sin cuentas ni contraseñas.

**Cómo usamos agentes.** Un orquestador reparte el caso entre siete agentes que trabajan a la vista, en un tablero:
- Escucha ordena el relato y transcribe la voz.
- Lector lee la foto con visión.
- Coordinador cruza la foto con el relato.
- Derechos elige las normas de una base legal verificada y calcula el plazo con herramientas.
- Detective busca el canal oficial de la empresa y lo comprueba abriendo la página.
- Redactor escribe la carta.
- Revisor coteja cada monto, fecha y cita con la foto y la ley, y si algo no coincide, devuelve la carta.

Cada paso que se ve en pantalla es una herramienta que de verdad se ejecutó, con sus datos. Nada se envía sin la aprobación de la persona.

**Integrado a Deska.** Dos community panels:
- «Mis reclamos» sigue el estado de tus casos.
- «Plazos del consumidor» calcula garantías y retracto sin red y expone dos acciones (`calcular_plazos` y `armar_borrador_reclamo`) que otros agentes de Deska pueden usar.

**Qué es real en la demo.** Todo, salvo el destinatario. El correo sale de verdad, pero hacia un buzón propio que simula a la empresa. Los casos y las empresas de las pruebas son ficticios.

**No es asesoría legal.** La carta cita lo que dispone la ley y lo que la persona solicita. No promete resultados.

**Más información.** Guía completa con video: https://reclamo-listo-omega.vercel.app/guia

Hecho con Next.js 15, Vercel AI SDK v5 con modelos de Anthropic, Upstash Redis, Resend y ElevenLabs.

## Versión corta (si el campo limita el largo)

Cuando una compra sale mal, casi nadie termina el reclamo. En Reclamo Listo subes una foto (ticket, suscripción, pase de abordar o estado de cuenta) y cuentas qué pasó, por escrito o por voz. Recibes el reclamo hecho: la ley que te respalda, la fecha límite y la carta en PDF. Se envía solo cuando la apruebas, con un recordatorio y el texto para Profeco o Condusef si no te responden. Por dentro, siete agentes se reparten el trabajo a la vista: leen la foto, eligen la ley y calculan el plazo, buscan el canal oficial, escriben la carta y la revisan contra la foto y la ley. También hay dos paneles en Deska, uno con acciones para otros agentes. En la demo, el correo es real y llega a un buzón de prueba.

## Enlaces de la entrega

| Campo | Valor |
|---|---|
| Repositorio (público) | https://github.com/Ark4-noid/reclamo-listo ⚠ Daniel lo hace público |
| Video (2:00 o menos, visible sin cuenta) | https://youtu.be/ikdZcMwqHCc (no listado, 1:51,9) |
| Enlace para probarlo | https://reclamo-listo-omega.vercel.app |
| Guía de uso | https://reclamo-listo-omega.vercel.app/guia |
| Panel de Deska | `deska-panel/mis-reclamos/` y `deska-panel/plazos/` ⚠ cargados y enviados por Daniel |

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
