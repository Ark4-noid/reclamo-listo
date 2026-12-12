# 00 · Alcance del MVP

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

> Reclamo Listo — Deskathon 2026, equipo Shinsekai. Entrega interna: sábado 12-12 a las 13:00 (Santiago). Entrega oficial: 15:00.

## 1. Objetivo

Que una persona que no programa cuente su problema con una compra y reciba **el reclamo hecho**: carta enviada a la empresa, PDF guardado, recordatorio de seguimiento programado y el texto listo para Profeco. No es un chat: la persona cuenta una vez, aprueba una vez y recibe el resultado.

Promesa en pantalla: **«Cuéntanos qué pasó con tu compra. Nosotros hacemos el reclamo.»**

## 2. Regla de priorización

Entra al MVP solo lo que cumple una de estas dos condiciones:

1. Suma puntos en la rúbrica (punta a punta 30 · agentes 25 · consumidor 20 · originalidad 15 · video 10 · panel +10).
2. Sin eso, el flujo no llega al final en el video.

**Un solo caso obligatorio: México, producto nuevo defectuoso.** Chile y el panel de Deska se construyen solo si ese flujo ya está estable (`07-plan-construccion.md`, hito H2).

## 3. Usuario

- Persona adulta en México que compró un producto que salió malo y no sabe cómo reclamar, o le da flojera hacerlo.
- Usa el teléfono. No conoce la ley ni quiere leerla.
- Quiere delegar, pero no quiere que alguien envíe algo a su nombre sin verlo.

## 4. Historia principal

> Como persona que compró algo que falló, quiero contar el problema y subir la foto del ticket, para recibir el reclamo ya enviado a la tienda, sin tener que redactar ni buscar nada.

1. Abre la aplicación, escribe su nombre y correo.
2. Cuenta qué pasó —**escribiéndolo** o con una nota de voz— y sube la foto del ticket.
3. Toca **«Hacer mi reclamo»**.
4. Ve al equipo de agentes trabajar: qué herramienta usa cada uno, qué decide y qué le pasa al siguiente (objetivo: 80 segundos).
5. Lee la carta, la norma que la respalda y a dónde va. Toca **«Aprobar y enviar»**. Es la única aprobación.
6. Ve la confirmación: correo enviado, PDF descargable, fecha del recordatorio y el texto listo para Profeco por si la empresa no responde.
7. El día del recordatorio recibe un aviso; si no le respondieron, abre el caso y tiene el reclamo ante Profeco listo para copiar y pegar.

El relato escrito es la entrada garantizada. La nota de voz se construye después, cuando los formatos de audio estén probados.

## 5. Qué hace cada parte

| Paso | Quién | Resultado |
|---|---|---|
| Entender el relato | Agente **Escucha** | Hechos ordenados: qué pasó, cuándo, qué pide |
| Leer el ticket | Agente **Lector** (visión) | Tienda, fecha, producto, monto |
| Identificar el derecho | Agente **Derechos** | Norma aplicable con artículo y plazo, o «hay que revisar tu garantía» |
| Buscar el canal | Agente **Detective** | Canal oficial de reclamos, con la página donde lo encontró |
| Redactar | Agente **Redactor** | Carta firme y respetuosa, con petición concreta |
| Revisar | Agente **Revisor** | Aprueba o devuelve la carta. Máximo una devolución |
| Enviar y agendar | **Mensajero** (código, tras la aprobación) | PDF, un correo enviado, recordatorio programado |

Detalle en `03-agentes.md`.

## 6. Criterios de aceptación

Se verifican con el caso de demo de México (`01-guion-demo.md`) en el despliegue de Vercel, en 390 px de ancho.

### Flujo de punta a punta

- **CA-01** Con el relato (escrito o de voz) y la foto del ticket, al tocar «Hacer mi reclamo» el caso llega a `listo_para_aprobar` sin ninguna otra acción de la persona.
- **CA-02** La corrida del caso de demo termina en **80 s o menos** en tres ensayos seguidos. Ninguna corrida pasa de 100 s: si no alcanza, termina con un error claro.
- **CA-03** Entre la carta en pantalla y el final del flujo hay exactamente una acción obligatoria: «Aprobar y enviar».
- **CA-04** Al aprobar, en menos de 15 s llega **un solo** correo al buzón de destino, con la carta en el cuerpo, el PDF y la foto del ticket adjuntos, y con respuesta dirigida al correo de la persona.
- **CA-05** Tocar «Aprobar y enviar» dos veces, o desde dos pestañas, no envía dos correos.
- **CA-06** El PDF se descarga desde la confirmación y contiene: datos de la persona, datos de la compra, hechos, norma citada con artículo, petición, plazo de respuesta solicitado, fecha y aviso legal.
- **CA-07** La confirmación muestra la fecha del recordatorio. Llegada esa fecha, la página abierta cambia sola a «toca seguimiento» y la persona recibe un correo (si su correo está permitido en la demo).
- **CA-08** El texto para Profeco queda generado en la misma corrida y se copia con un toque, junto al enlace al portal oficial.

### Agentes visibles

- **CA-09** Cada paso que muestra una herramienta corresponde a una herramienta que se ejecutó, con sus datos reales (consulta, dominio, norma).
- **CA-10** Se ven las decisiones: la norma y el escenario elegidos; el canal elegido con su fuente y los descartados; la aprobación o devolución del Revisor con su motivo.
- **CA-11** Lector y Escucha trabajan a la vez; Derechos y Detective trabajan a la vez. Se nota en pantalla.
- **CA-12** Cuando se usa un respaldo (análisis por reglas, directorio, carta estándar), la pantalla lo dice.

### Verificación y control

- **CA-13** Toda norma citada existe en la base legal y corresponde al escenario; el código rechaza cualquier otra.
- **CA-14** Monto, fecha, tienda y producto de la carta coinciden con el ticket; cualquier otro monto o fecha en el texto se rechaza.
- **CA-15** La carta de respaldo pasa por los mismos validadores. Si no pasa, no se envía nada.
- **CA-16** No sale ningún correo antes de la aprobación.
- **CA-17** Ningún correo llega a una empresa real: el destino siempre es el buzón de demostración y la pantalla lo dice.
- **CA-18** El aviso «no es asesoría legal» aparece en la aprobación y en el pie del PDF. Nunca se le dice a la persona que perdió sus derechos.

### Consumidor

- **CA-19** Ningún texto de la interfaz usa términos técnicos. Ver `05-ui.md`.
- **CA-20** Si un agente falla, la pantalla dice qué pasó en una frase y ofrece una acción clara.
- **CA-21** Recargar la página a mitad de la corrida no la interrumpe ni la duplica.

### Entrega

- **CA-22** Repositorio público, `README.md` con cómo correrlo y `.env.example` sin valores.
- **CA-23** Video de 2:00 o menos (objetivo 1:50) con el caso de México completo. La corrida se puede acelerar; no se editan los resultados.

## 7. Fuera del MVP

No se construye. Si alguien lo propone durante la construcción, la respuesta es no.

| Fuera | Motivo |
|---|---|
| Editar la carta antes de aprobar | Recorte inicial. Si algo está mal, la persona empieza de nuevo |
| Historial «Tus reclamos» | Recorte inicial. Se vuelve al caso con su enlace |
| Segundo aviso automático a la empresa | Recorte inicial |
| Acciones MCP en Deska (libreta para agentes) | Recorte inicial. Solo el panel «Mis reclamos», y condicionado |
| Texto de escalamiento escrito por un modelo | Se arma por plantilla |
| Cuentas, contraseñas, inicio de sesión | No suma puntos |
| Envío real a empresas reales | Riesgo de envíos no deseados. En la demo se envía al buzón propio |
| Presentar el reclamo ante Profeco o SERNAC por la persona | Exige cuenta e identificación; lo envía la persona |
| Leer la respuesta de la empresa | No vemos el buzón de la persona: solo recordamos revisar |
| Tiendas fuera del directorio en la búsqueda del Detective | Para ellas la carta se entrega para llevarla |
| Servicios, compras entre particulares, vehículos, inmuebles, productos usados | Solo productos nuevos comprados a una empresa |
| Retracto o arrepentimiento de compra | Solo producto defectuoso |
| Otros países | México obligatorio; Chile condicionado |
| Cálculo de indemnizaciones o bonificaciones, demandas, juzgados | Es asesoría legal |
| Varios comprobantes o productos por caso | Uno y uno |
| WhatsApp, aplicación nativa, notificaciones push | Web responsiva basta |
| Guardar el audio | Se transcribe y se descarta |
| CURP, RFC, RUT, dirección, teléfono de la persona | No se piden ni se guardan |
| Multilenguaje, modo oscuro, panel de administración, analítica, pagos | No suman puntos |

## 8. Condicionado (solo con el hito H2 cumplido)

| Qué | Condición |
|---|---|
| **Chile** (base legal, textos «boleta», SERNAC) | Flujo de México estable el viernes a las 16:00 |
| **Panel de Deska «Mis reclamos»** | Ídem. Se envía a revisión el viernes antes de las 20:00 |

## 9. Supuestos

- Una sola compra por caso, con ticket legible.
- La persona tiene correo electrónico.
- Preguntas abiertas y supuestos: `PREGUNTAS.md`.
