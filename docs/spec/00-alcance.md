# 00 · Alcance del MVP

> Reclamo Listo — Deskathon 2026, equipo Shinsekai. Entrega interna: sábado 12-12 a las 13:00 (Santiago). Entrega oficial: 15:00.

## 1. Objetivo

Que una persona que no programa cuente su problema con una compra y reciba **el reclamo hecho**: carta enviada a la empresa, PDF guardado, seguimiento programado y el texto listo para SERNAC (Chile) o Profeco (México). No es un chat: la persona habla una vez, aprueba una vez y recibe el resultado.

Promesa en pantalla: **«Cuéntanos qué pasó con tu compra. Nosotros hacemos el reclamo.»**

## 2. Regla de priorización

Entra al MVP solo lo que cumple una de estas dos condiciones:

1. Suma puntos en la rúbrica (punta a punta 30 · agentes 25 · consumidor 20 · originalidad 15 · video 10 · panel +10).
2. Sin eso, el flujo no llega al final en el video.

Todo lo demás está en la sección 7, «Fuera del MVP». Ante la duda, queda fuera.

## 3. Usuario

- Persona adulta en México o Chile que compró un producto que salió malo y no sabe cómo reclamar, o le da flojera hacerlo.
- Usa el teléfono. No conoce la ley ni quiere leerla.
- Quiere delegar, pero no quiere que alguien envíe algo a su nombre sin verlo.

## 4. Historia principal

> Como persona que compró algo que falló, quiero contar el problema con una nota de voz y una foto de la boleta, para recibir el reclamo ya enviado a la tienda, con seguimiento, sin tener que escribir ni buscar nada.

Pasos, desde el punto de vista de la persona:

1. Abre la aplicación, elige país (viene sugerido), escribe su nombre y correo.
2. Graba una nota de voz contando qué pasó (o lo escribe) y sube la foto de la boleta o ticket.
3. Toca **«Hacer mi reclamo»**.
4. Ve a seis agentes trabajar en pantalla y pasarse la información (menos de 90 segundos).
5. Lee la carta, el derecho que la respalda y a dónde se va a enviar. Toca **«Aprobar y enviar»**. Es la única aprobación.
6. Ve la confirmación: correo enviado, PDF descargable, fecha de seguimiento y el texto listo para SERNAC o Profeco por si la empresa no responde.
7. El día del seguimiento recibe un aviso; si no le respondieron, abre el caso y tiene el reclamo ante el organismo listo para copiar y pegar.

## 5. Qué hace cada parte (resumen)

| Paso | Quién | Resultado |
|---|---|---|
| Entender el relato | Agente **Escucha** | Transcripción y hechos ordenados: qué pasó, cuándo, qué pide |
| Leer la boleta | Agente **Lector** (visión) | Tienda, fecha, producto, monto, moneda, país |
| Identificar el derecho | Agente **Derechos** | Norma aplicable con número de artículo, plazo y si está dentro de plazo |
| Buscar el canal | Agente **Detective** | Correo o formulario formal de reclamos de la empresa, con la página donde lo encontró |
| Redactar | Agente **Redactor** | Carta firme y respetuosa, con petición concreta y plazo de respuesta |
| Revisar | Agente **Revisor** | Aprueba o devuelve la carta (tono, datos, citas). Máximo dos rondas |
| Enviar y agendar | **Mensajero** (código, tras la aprobación) | PDF, correo enviado, seguimiento programado |

Detalle en `03-agentes.md`.

## 6. Criterios de aceptación

Cada criterio se verifica con el caso de demo de México (`01-guion-demo.md`) en el despliegue de Vercel, desde un teléfono o una ventana de 390 px de ancho.

### Flujo de punta a punta

- **CA-01** Con nota de voz (hasta 90 s) y foto de boleta, al tocar «Hacer mi reclamo» el caso llega al estado `listo_para_aprobar` sin ninguna otra acción de la persona.
- **CA-02** El tiempo entre «Hacer mi reclamo» y la carta en pantalla es de 90 s o menos en el caso de demo.
- **CA-03** Entre la carta en pantalla y el final del flujo hay exactamente una acción obligatoria: «Aprobar y enviar».
- **CA-04** Al aprobar, en menos de 15 s: llega un correo al buzón de destino con la carta en el cuerpo, el PDF y la foto de la boleta adjuntos, y con respuesta dirigida al correo de la persona.
- **CA-05** El PDF se puede descargar desde la pantalla de confirmación y contiene: datos de la persona, datos de la compra, hechos, norma citada con artículo, petición, plazo de respuesta y fecha.
- **CA-06** La pantalla de confirmación muestra la fecha de seguimiento. Llegada esa fecha, el caso pasa solo a `toca_seguimiento` y la persona recibe un correo de aviso (si su correo está en la lista permitida de la demo).
- **CA-07** El texto para SERNAC (Chile) o Profeco (México) queda generado en la misma corrida y se puede copiar con un toque, junto al enlace al portal oficial.

### Agentes visibles

- **CA-08** Mientras el caso se procesa, la pantalla muestra una tarjeta por agente con su estado (en espera, trabajando, listo, con problema) y al menos un paso descrito en lenguaje simple por agente.
- **CA-09** Se ve al menos un traspaso entre agentes (por ejemplo, Lector → Derechos) y, cuando ocurre, la devolución del Revisor al Redactor.
- **CA-10** Escucha y Lector trabajan a la vez; Derechos y Detective trabajan a la vez. Se nota en pantalla.
- **CA-11** El Detective muestra la página web de donde sacó el canal. El Derechos muestra el número de artículo.

### Verificación y control

- **CA-12** Toda norma citada en la carta existe en la base legal del repositorio (`04-base-legal.md`); el código rechaza una carta que cite otra.
- **CA-13** Monto, fecha y nombre de la tienda de la carta coinciden con lo leído en la boleta; el código lo comprueba antes de mostrar la carta.
- **CA-14** No sale ningún correo antes de la aprobación.
- **CA-15** En modo demostración, ningún correo llega a una empresa real: el destino siempre es el buzón de demostración y la pantalla lo dice.
- **CA-16** El aviso «no es asesoría legal» aparece en la pantalla de aprobación y en el pie del PDF.

### Consumidor

- **CA-17** Ningún texto de la interfaz usa términos técnicos (agente LLM, API, token, JSON, prompt). Ver `05-ui.md`.
- **CA-18** Funciona con la nota escrita en vez de la voz (plan B de transcripción).
- **CA-19** Si un agente falla, la pantalla dice qué pasó en una frase y ofrece una acción clara. Nunca queda cargando sin fin: tope de 120 s.
- **CA-20** Al recargar la página de un caso, se recupera su estado.

### Entrega

- **CA-21** Repositorio público, `README.md` con cómo correrlo y `.env.example` sin valores reales.
- **CA-22** Video de 2:00 o menos que muestra el caso de México completo, sin cortes dentro de la corrida de agentes (se puede acelerar, no editar el resultado).

## 7. Fuera del MVP

No se construye. Si alguien lo propone durante la construcción, la respuesta es no.

| Fuera | Motivo |
|---|---|
| Cuentas, contraseñas, inicio de sesión | No suma puntos. Los casos se asocian a un identificador anónimo guardado en el navegador |
| Envío real a empresas reales | Riesgo de envíos no deseados. Requiere verificar el correo de la persona. En la demo se envía al buzón propio |
| Presentar el reclamo ante SERNAC o Profeco por la persona | Exige ClaveÚnica o identificación; lo envía la persona. Entregamos el texto listo |
| Leer la respuesta de la empresa automáticamente (correo entrante) | Infraestructura extra; la persona marca si le respondieron |
| Segundo aviso automático a la empresa | Solo si sobra tiempo el sábado (ver `07-plan-construccion.md`, «Si sobra») |
| Servicios (telefonía, aerolíneas, bancos, luz), compras entre particulares, vehículos, inmuebles | El MVP cubre **productos nuevos comprados a una empresa** |
| Otros países | Solo Chile y México |
| Cálculo de indemnizaciones, demandas, juzgados | Es asesoría legal |
| Varias boletas o varios productos por caso | Un producto, una boleta |
| Editar la carta conversando con el agente | Se puede editar el texto a mano antes de aprobar; nada más |
| WhatsApp, aplicación nativa, notificaciones push | Web responsiva basta para el video |
| Guardar el audio | Se transcribe y se descarta |
| RUT, CURP, RFC, dirección, teléfono de la persona | No se piden ni se guardan |
| Multilenguaje | Solo español |
| Panel de administración, métricas, analítica | No suma puntos |
| Pagos | No aplica |
| Llamada de voz a la empresa (idea B) | Riesgo alto; solo se menciona como futuro en la descripción |

## 8. Supuestos

- Una sola compra por caso, con boleta o ticket legible.
- La persona tiene correo electrónico.
- Las preguntas abiertas y los supuestos tomados están en `PREGUNTAS.md`.
