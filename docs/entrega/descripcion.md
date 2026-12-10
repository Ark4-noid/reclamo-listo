# Descripción de la entrega — Reclamo Listo

> **Borrador.** Texto para el campo de descripción en «Mi equipo» (Deskathon 2026, equipo Shinsekai). Los puntos marcados con ⚠ se confirman el sábado, después del último ensayo: la descripción solo afirma lo que se ve funcionar.

## Texto para pegar

**Reclamo Listo — Tú lo cuentas. Nosotros reclamamos.**

**Qué problema resuelve.** Cuando un producto sale malo, reclamar es un trámite que casi nadie termina: hay que saber qué ley aplica, a quién escribirle y cómo decirlo. La mayoría se queda con el producto fallado. Reclamo Listo no te explica cómo reclamar: hace el reclamo por ti.

**Cómo se usa.** Cuentas qué pasó —por escrito o con una nota de voz ⚠— y subes la foto de tu ticket. En cerca de un minuto recibes el reclamo completo: lo que entendimos, la ley que te respalda, a dónde va y la carta. Lo apruebas con un toque y Reclamo Listo envía el correo con el PDF y tu ticket adjuntos, programa un recordatorio y te deja escrito el reclamo ante Profeco por si la tienda no responde. Una sola aprobación, desde el teléfono, sin cuentas ni contraseñas.

**Cómo usamos agentes.** Seis agentes coordinados por un orquestador. Escucha ordena el relato; Lector lee el ticket con visión. Derechos consulta una base legal verificada y calcula el plazo con herramientas; Detective busca el canal oficial en el sitio de la tienda y lo comprueba abriendo la página. Redactor escribe la carta y Revisor compara cada dato con el ticket y cada cita con la ley; si algo no coincide, la devuelve. Trabajan en parejas, en paralelo, y cada paso que se ve en pantalla es una herramienta que de verdad se ejecutó, con sus datos reales. El código verifica cada cita, cada monto y cada fecha, y nada se envía sin la aprobación de la persona.

**Qué es real en la demo.** Todo, salvo el destinatario: el correo sale de verdad, pero hacia un buzón propio que simula a la tienda. El caso es una compra ficticia y ninguna empresa recibe nada.

**No es asesoría legal.** La carta dice lo que dispone la ley y lo que la persona solicita; no calcula indemnizaciones ni afirma resultados.

Hecho con Next.js 15, Vercel AI SDK v5 con modelos de Anthropic, Upstash Redis, Resend y ElevenLabs.

## Enlaces de la entrega

| Campo | Valor |
|---|---|
| Repositorio (público) | https://github.com/Ark4-noid/reclamo-listo ⚠ hacerlo público el sábado, después de revisar secretos en el historial |
| Video (2:00 o menos, visible sin cuenta) | ⚠ pendiente |
| Enlace para probarlo | ⚠ URL del despliegue en Vercel |
| Panel de Deska | ⚠ solo si se construyó y fue aprobado |

## Qué confirmar antes de pegar

- [ ] **Nota de voz**: si no quedó estable, quitar «o con una nota de voz» y dejar solo el relato escrito.
- [ ] **Detective**: si en el video el canal salió del directorio y no de la búsqueda, cambiar «busca el canal oficial en el sitio de la tienda y lo comprueba abriendo la página» por «encuentra el canal oficial de la tienda en un directorio verificado».
- [ ] **Devolución del Revisor**: la frase «si algo no coincide, la devuelve» describe lo que el Revisor puede hacer; no afirmar que ocurre en el video si la carta pasó a la primera.
- [ ] **Chile**: mencionarlo solo si se construyó («También funciona con la ley chilena y el SERNAC»). No entra al video.
- [ ] **Panel de Deska**: mencionarlo solo si existe («Disponible también como panel en Deska»).
- [ ] **«Cerca de un minuto»**: coincide con los tres ensayos (80 s o menos).
- [ ] El video abre en una ventana privada, sin iniciar sesión.
- [ ] El repositorio abre sin iniciar sesión y el `README.md` explica cómo correrlo.
- [ ] La entrega quedó **guardada** en «Mi equipo» antes de las 14:30 (cierre oficial: 15:00, hora de Santiago).

## Versión corta (si el campo limita el largo)

Cuando un producto sale malo, casi nadie termina el reclamo. En Reclamo Listo cuentas qué pasó, subes la foto de tu ticket y recibes el reclamo hecho: la carta enviada con el PDF, un recordatorio programado y el texto listo para Profeco. Por dentro, seis agentes se reparten el trabajo: leen el ticket, eligen la ley que aplica y calculan el plazo, buscan el canal oficial de la tienda, escriben la carta y la revisan contra el ticket y la ley. Cada paso en pantalla es una herramienta que se ejecutó. Tú apruebas una sola vez. En la demo el correo es real y llega a un buzón de prueba.

## Cómo calza con la rúbrica

| Puntos | Criterio | Dónde se ve |
|---|---|---|
| 30 | Resultado de punta a punta | Relato y foto → correo real con PDF en el buzón → recordatorio → texto para Profeco. Sin pasos a mano |
| 25 | Los agentes hacen el trabajo | Tablero del equipo: herramientas ejecutadas con sus datos, decisiones (norma, plazo, canal y su fuente) y traspasos entre agentes |
| 20 | Para el consumidor | Teléfono, lenguaje sin tecnicismos, una sola aprobación |
| 15 | Originalidad | No es un chat ni un generador de texto: entrega el trámite hecho y le da seguimiento |
| 10 | Video y descripción | Guion de 1:50 en `docs/spec/01-guion-demo.md` |
| +10 | Integrado a Deska | Solo si el panel «Mis reclamos» se construyó |
