# 01 · Guion del video y caso de demo

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

> **Reemplazado por [`../video/guion.md`](../video/guion.md)** (v2). Este archivo sigue siendo la fuente del caso de demostración (§1).

Video objetivo: **1:50** (máximo 2:00). El jurado es mexicano y solo ve el video y el código. Un solo caso: México. Casi todo el tiempo se dedica al resultado y a lo que deciden los agentes.

| Puntos | Qué se debe ver | Dónde |
|---|---|---|
| 30 | Una persona pide algo y recibe el resultado terminado | 0:06 a 1:28, sin pasos a mano |
| 25 | Agentes que deciden, usan herramientas y se coordinan | 0:20 a 0:56 |
| 20 | Se entiende sin explicación | Toda la interfaz, en teléfono |
| 15 | No es un chat | Apertura y cierre |
| 10 | Qué es, para quién y cómo funciona por dentro | Narración |
| +10 | Panel de Deska | 1:42 a 1:46, solo si existe |

## 1. Caso de demo (México)

| Dato | Valor |
|---|---|
| Persona | Mariana Torres. Su correo es uno de `ALLOWED_RECIPIENTS` (`PREGUNTAS.md`, P6) |
| Tienda | Coppel (está en el directorio y tiene convenio con Concilianet) |
| Producto | Pantalla LED 55" 4K, marca ficticia «Vista», modelo V55U |
| Precio | $8,999.00 MXN |
| Compra | 21 de noviembre de 2026, ticket folio 0045127 |
| Recepción | 23 de noviembre de 2026 (el ticket indica la entrega) |
| Falla | El 7 de diciembre dejó de encender |
| Petición | Cambio por una nueva |
| Día de grabación | Sábado 12 de diciembre de 2026 |
| Resultado esperado de Derechos | `dentro_de_plazo`. Arts. 82, 92 y 93 de la LFPC. Límite: 23 de enero de 2027. Quedan 42 días |
| Resultado esperado del Detective | Canal oficial de atención a clientes de Coppel, con su página como fuente (por búsqueda, o del directorio si la búsqueda no lo confirma: en ese caso la pantalla lo dice) |
| Recordatorio | 18 de diciembre de 2026 (5 días hábiles). En la grabación: 60 segundos |
| Escalamiento | Texto para Concilianet |

**Relato** (escrito en `demo/mx/relato.txt`; la misma frase para la nota de voz, unos 12 segundos):

> «Hola. El 21 de noviembre compré una pantalla de 55 pulgadas en Coppel, me costó 8,999 pesos. Me llegó el 23 y a las dos semanas dejó de encender. Quiero que me la cambien por una nueva.»

No se agrega ninguna frase para provocar una devolución del Revisor. Si la carta pasa a la primera, el video muestra la aprobación y qué se comparó.

**Ticket** (`demo/mx/ticket-coppel.png` como fixture; para el video, impreso y fotografiado sobre una mesa): texto simple en formato de ticket térmico, **sin logotipos**.

```
COPPEL
Sucursal Centro, Ciudad de México
TICKET DE VENTA          Folio: 0045127
Fecha: 21/11/2026   17:42

1  PANTALLA LED 55" 4K SMART VISTA V55U
                               $8,999.00
TOTAL                          $8,999.00 MXN
Forma de pago: tarjeta de débito
Entrega a domicilio programada: 23/11/2026
Conserve su ticket para cualquier aclaración
```

Aviso en pantalla durante todo el video, en pequeño: **«Caso de demostración. El correo se envía a un buzón de prueba.»**

## 2. Guion, segundo a segundo

Pantalla del teléfono a la izquierda (grabación real) y, cuando corresponde, el buzón de correo a la derecha. Narración en off, español neutro, unas 230 palabras.

| Tiempo | Imagen | Narración / sonido |
|---|---|---|
| 0:00–0:06 | Texto grande: «Tu pantalla nueva dejó de encender.» Corte al inicio de Reclamo Listo | «Reclamo Listo no te explica cómo reclamar. Lo hace por ti.» |
| 0:06–0:14 | Mariana toca «Grabar nota de voz». Se oye la nota, recortada | Audio: «…compré una pantalla en Coppel… dejó de encender… quiero que me la cambien.» |
| 0:14–0:20 | Sube la foto del ticket. Toca **«Hacer mi reclamo»** | «Cuentas qué pasó y subes tu ticket. Nada más.» |
| 0:20–0:28 | Tablero del equipo. Lector y Escucha a la vez. Aparecen tienda, fecha y monto. Mensajes del Coordinador | «Un equipo de agentes se reparte el trabajo. Uno lee el ticket; otro ordena lo que contó.» |
| 0:28–0:42 | Derechos y Detective a la vez: «Consultando la Ley Federal de Protección al Consumidor», «Calculando el plazo desde el 23 de noviembre», «Buscando en coppel.com», «Abriendo centrodeayuda.coppel.com» | «Este consulta la ley, elige los artículos que aplican y calcula si está en plazo. Este otro busca el canal oficial de la tienda, abre la página y comprueba que el dato esté ahí.» |
| 0:42–0:56 | Redactor escribe. Revisor: «Comparando monto, fecha y citas con tu ticket y la ley». Sello «Carta aprobada». Rótulo «×2» | «El redactor escribe; el revisor compara cada dato con el ticket y cada cita con la ley. Si algo no coincide, la devuelve.» |
| 0:56–1:08 | Pantalla de aprobación: lo que entendimos, la ley, a dónde va, la carta | «Mariana recibe el reclamo completo: los hechos, el artículo, el destinatario y la carta.» |
| 1:08–1:12 | Dedo sobre **«Aprobar y enviar»**. Toque | «Y decide una sola cosa: enviarlo.» |
| 1:12–1:20 | Lista: PDF ✓, correo ✓, recordatorio ✓. A la derecha, el buzón: entra el correo | «El agente genera el PDF, envía el correo y programa el recordatorio.» |
| 1:20–1:28 | Se abre el correo: carta, `reclamo.pdf` y la foto del ticket. Se abre el PDF | «En la demo, la tienda es un buzón nuestro. El correo es real.» |
| 1:28–1:35 | Rótulo «Un minuto después (en la vida real: 5 días hábiles)». La página cambia sola a «¿Te respondió Coppel?». Llega el aviso | «Si la tienda no responde, Reclamo Listo te lo recuerda.» |
| 1:35–1:42 | Mariana toca «No me han respondido». Texto para Concilianet, «Copiar texto», «Ir a Concilianet» | «Y ya tiene escrito su reclamo ante Profeco, listo para Concilianet.» |
| 1:42–1:46 | Si existe: panel «Mis reclamos» dentro de Deska. Si no: el tablero con todo en verde | «También como panel en Deska.» / «Un equipo de agentes, una sola aprobación.» |
| 1:46–1:50 | Marca y lema: **«Reclamo Listo. Tú lo cuentas. Nosotros reclamamos.»** Enlace y equipo Shinsekai | (cierre musical) |

Reglas de grabación:

- La corrida de agentes se graba de una vez. Se puede acelerar (con el rótulo «×2»); no se editan los resultados.
- Se graba con `FOLLOWUP_SECONDS=60` y se dice en pantalla.
- Tres ensayos completos antes de grabar.
- **Toma de respaldo completa el viernes en la noche.** Si el sábado cae un proveedor, se entrega esa toma: no se improvisa otro camino durante la grabación.
- Si la nota de voz no está estable, se graba con el relato escrito: el flujo es el mismo.
- 1080p; ventana del navegador en modo teléfono con zoom al 125 %.

## 3. Chile (solo si se construyó)

Si el viernes a las 16:00 Chile está funcionando, se puede mencionar en la descripción y en el `README.md`. **No entra al video**: no hay segundos para eso. Caso de prueba para quien lo construya:

| Dato | Valor |
|---|---|
| Tienda | Falabella |
| Producto | Freidora de aire 5 L, marca ficticia «Kallpa», modelo AF50, $59.990 |
| Compra y recepción | 2 de octubre de 2026, boleta electrónica N.º 884213 |
| Relato | «El 2 de octubre compré una freidora de aire en Falabella, me salió 59.990. Hace una semana dejó de calentar. Prefiero que me devuelvan la plata.» |
| Resultado esperado | `dentro_de_plazo`. Arts. 20 y 21 de la Ley N.º 19.496. Petición de devolución: el plazo se cuenta desde la boleta. Límite: 2 de abril de 2027 |

## 4. Borrador de la descripción para la entrega

**Qué problema resuelve.** Cuando un producto sale malo, reclamar es un trámite que casi nadie termina: hay que saber qué ley aplica, a quién escribirle y cómo decirlo. En México un proceso ante Profeco puede tardar años.

**Cómo se usa.** Cuentas qué pasó —por voz o por escrito— y subes la foto de tu ticket. Recibes la carta de reclamo lista, la apruebas con un toque y Reclamo Listo la envía con el PDF adjunto, programa un recordatorio y te deja escrito el reclamo ante Profeco por si no responden.

**Cómo usamos agentes.** Seis agentes coordinados por un orquestador: Escucha ordena el relato, Lector lee el ticket con visión, Derechos consulta una base legal verificada y calcula plazos con herramientas, Detective busca el canal oficial en el sitio de la tienda y lo comprueba abriendo la página, Redactor y Revisor escriben y controlan la carta. Trabajan en paralelo y cada paso que se ve en pantalla es una herramienta que se ejecutó. El código verifica cada cita, cada monto y cada fecha, y nada se envía sin una aprobación.

**Qué es real en la demo.** Todo, salvo el destinatario: el correo sale de verdad, pero hacia un buzón propio que simula a la tienda.
