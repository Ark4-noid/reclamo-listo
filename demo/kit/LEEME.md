# Probar Reclamo Listo en cinco minutos

No necesitas documentos propios. En **[la guía](https://reclamo-listo-omega.vercel.app/guia#kit-pruebas)**, toca **«Probar este caso»**: abre la app con la imagen y el relato cargados. Bajo la entrada de la landing y de `/app` también tienes **Ticket · Suscripción · Vuelo · Cobro**.

Si prefieres subirlo tú, descarga una imagen, abre **[la app](https://reclamo-listo-omega.vercel.app/app)** y elige **«Subir una foto»**. Si pide un relato, copia el archivo de texto indicado en **«Escribirlo»** o léelo en **«Hablarlo»**.

Todos los datos de transacciones y personas son inventados. Los documentos no tienen valor fiscal, bancario ni de viaje.
Si apruebas una carta, llega a un buzón de prueba, nunca a la empresa. Para el recorrido completo, paso a paso, lee **[PASO-A-PASO.md](PASO-A-PASO.md)** o descarga **[todo el kit en un zip](https://reclamo-listo-omega.vercel.app/demo/kit/kit-reclamo-listo.zip)**.

## Recorrido rápido

Enlaces directos: [compra](https://reclamo-listo-omega.vercel.app/app?ejemplo=compra), [suscripción](https://reclamo-listo-omega.vercel.app/app?ejemplo=suscripcion), [vuelo](https://reclamo-listo-omega.vercel.app/app?ejemplo=vuelo), [vuelo sin fecha](https://reclamo-listo-omega.vercel.app/app?ejemplo=vuelo-sin-fecha), [cobro](https://reclamo-listo-omega.vercel.app/app?ejemplo=cobro) y [Plazos](https://reclamo-listo-omega.vercel.app/app?ejemplo=plazos). Para Plazos toca después **«Solo guardar mis plazos»**; cargar el ejemplo no selecciona automáticamente esa opción.

| Camino | Imagen para descargar y subir | Relato para copiar o leer | Qué esperar | Tiempo orientativo |
|---|---|---|---|---|
| Compra con falla | [Ticket de Coppel](ticket-coppel.png) | [compra-relato.txt](compra-relato.txt) | Ticket de compra; «Hacer mi reclamo»; equipo leyendo pantalla de 55 pulgadas, $8,999 MXN y compra/entrega del 10/12/2026. | 45–90 s |
| Suscripción | [Bienvenida de Cine Demo](bienvenida-cine-demo.png) | [suscripcion-relato.txt](suscripcion-relato.txt), opcional: arranca sin relato | Cine Demo, plan Estándar, prueba de 7 días, primer cobro de $149 MXN el 19/12/2026. No hace falta registrar un correo. | 15–30 s |
| Vuelo | [Pase de Aero Demo](pase-aero-demo.png) | [vuelo-relato.txt](vuelo-relato.txt) | Pase de abordar; «Hacer mi reclamo»; primera pregunta: «¿Cuánto pagaste por el boleto?». Para continuar: 1749, «Tripulación u operación», «Mi dinero de vuelta», si los pide. | 30–60 s |
| Cobro repetido | [Estado de cuenta de Banco Demo](estado-cuenta-banco-demo.png) | [cobro-relato.txt](cobro-relato.txt) | Estado de cuenta; equipo leyendo movimientos. Después, dos cargos de Tienda Centro por $1,299 MXN del 30/11/2026: elige tú el segundo. | 30–60 s |
| Plazos | [El mismo ticket de Coppel](ticket-coppel.png) | [plazos-relato.txt](plazos-relato.txt), opcional | Tras subir el ticket, toca «Solo guardar mis plazos». Muestra «Reclamar si falla: hasta el 10 de febrero de 2027», sin carta. | 15–30 s |

Alternativa para comprobar un dato faltante: **[pase sin fecha](pase-aero-demo-sin-fecha.png)** + **[vuelo-sin-fecha-relato.txt](vuelo-sin-fecha-relato.txt)**.
Primero se responden las preguntas iniciales de precio y situación. Después de leer el pase, el flujo debe pedir **«¿Qué día era tu vuelo?»**;
responde **11/12/2026**. El relato omite la fecha a propósito. Esta última pregunta no se alcanzó en la comprobación de producción descrita abajo.

Los cinco minutos cubren la clasificación, primeras preguntas y vista de Plazos. Completar todas las cartas depende de los tiempos de lectura del servicio.
La compra/entrega es del **10/12/2026**: el plazo de dos meses mostrado por la app termina el **10/02/2027**, por lo que sigue abierto durante enero.
La prueba de Cine Demo tiene fechas fijas y termina el **19/12/2026**; después de ese día la app puede mostrar el cobro como pasado.

## Resultado en producción

La tabla siguiente es **evidencia histórica del ensayo de las 13:22–13:26**: no describe la carga automática añadida después en el PR #125 ni certifica el final de los caminos. Para las pantallas actuales y la comprobación documental posterior, consulta el [registro de capturas](../../docs/capturas/README.md).

Verificado el **12/12/2026, entre las 13:22 y las 13:26 de Santiago**, con Playwright Chromium en
`https://reclamo-listo-omega.vercel.app/app`. Se eligió «Subir una foto» y se cargaron los PNG desde disco.
**7 subidas en total; ninguna aprobación de envío ni alta de avisos.** No se modificó la lógica de clasificación.

| Subida | Documento / modo | Clasificación observada | Pantalla alcanzada | Tiempo hasta esa pantalla |
|---|---|---|---|---|
| 1 | Ticket / compra | `boleta`, MX, confianza 1 | Equipo: Lector reconoció Coppel, 10 dic 2026 y $8,999 MXN; Derechos y Detective en curso. | 12 s |
| 2 | Bienvenida de Cine Demo | `suscripcion`, MX, confianza 1 | Equipo: Cine Demo, Estándar, $149 MXN y 7 días; coordinador calculó cobro el 19 de diciembre. | 13 s |
| 3 | Pase con fecha | `pase_abordar`, MX, confianza 1 | «¿Cuánto pagaste por el boleto?». | 7 s |
| 4 | Pase sin fecha, relato inicial con fecha | `pase_abordar`, MX, confianza 1 | «¿Cuánto pagaste por el boleto?». | 6 s |
| 5 | Estado de cuenta | `estado_cuenta`, MX, confianza 1 | Equipo: Lector leyendo fechas, comercios y montos. | 7 s |
| 6 | Ticket / Plazos | `boleta`, MX, confianza 1 | Plazos: reclamo hasta 10/02/2027; garantía mínima hasta 10/03/2027; Coppel y compra/entrega del 10/12/2026 correctos. | 7 s |
| 7 | Pase sin fecha, relato final sin fecha | `pase_abordar`, MX, confianza 1 | Primera pregunta de precio, correcta. La sonda esperó 90 s una pregunta de fecha sin contestar antes el precio: agotó su espera. | Primera pregunta alcanzada; espera posterior de 90 s |

**Límite de la comprobación:** se cumple la llegada al equipo o a la primera pregunta en todos los documentos.
No se verificó el final de las cartas, la selección de duplicados ni la pregunta posterior de fecha del pase sin fecha.
El código activa esa pregunta cuando el lector devuelve `FALTA_FECHA` (`src/services/vuelos/datos.ts`, `pideFechaVuelo`);
no aparece antes de completar las preguntas iniciales. No hicimos más subidas para respetar el máximo compartido de siete.

## Fuentes y reproducción

Desde la raíz del repositorio, con las dependencias instaladas y Chromium de Playwright disponible:

```sh
node demo/kit/generar.mjs
```

El generador usa HTML y CSS locales, sin descargar fuentes, imágenes ni logos; renderiza a PNG con densidad 1.5,
comprueba que cada imagen pese menos de 400 KB y copia los mismos bytes a `public/demo/kit/`.
Los HTML quedan aquí para inspeccionar o editar su contenido. `casos.json` es la fuente compartida de relatos para la guía y los `.txt`.

| Documento | Medidas PNG | Tamaño |
|---|---|---|
| Ticket | 720 × 1544 | 111,784 bytes |
| Bienvenida | 975 × 1373 | 119,655 bytes |
| Pase con fecha | 1200 × 917 | 78,072 bytes |
| Pase sin fecha | 1200 × 917 | 76,390 bytes |
| Estado de cuenta | 1200 × 1550 | 150,880 bytes |

Cada documento tiene diseño propio: papel térmico y borde dentado, correo de bienvenida, pase con talón y código de barras simulado,
y estado de cuenta con movimientos y total de $4,405.40 MXN. El ticket cuadra: $7,757.76 + IVA de $1,241.24 = $8,999.00 MXN.
Los números de tarjeta son únicamente los últimos cuatro dígitos ficticios. Direcciones, RFC y folios son de muestra.

Los nombres **Aero Demo**, **Cine Demo** y **Banco Demo** coinciden con los catálogos de demostración.
**Coppel** se usa solo como nombre de texto, sin logotipo: es la tienda del caso original y tiene canal en `src/legal/directorio.ts`.
No hay afiliación ni compra real. No se sustituyen los PNG antiguos: `rg` confirmó referencias desde las pruebas, los dobles por dimensiones,
los scripts de video y `demo/recorrido/recorrido-real.mjs`.
