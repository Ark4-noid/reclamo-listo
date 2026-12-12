# Lista de comprobación del ensayo

> **Histórico:** describe el ensayo o informe del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Las pruebas, errores y banderas de producción descritos corresponden a ese momento.

Para los ensayos del viernes (19:30–21:00), la toma de respaldo y la grabación del sábado. Sale de `docs/spec/01-guion-demo.md`, `docs/spec/08-riesgos.md` (sección 5) y los criterios de aceptación de `docs/spec/00-alcance.md`.

Se ensaya en el **despliegue de Vercel**, con servicios reales, en 390 px. Un ensayo vale solo si se recorre completo sin tocar la consola. **Tres ensayos seguidos sin fallas** antes de grabar; si uno falla, la cuenta vuelve a cero.

Cada falla se anota en [`errores.md`](errores.md), en el paquete dueño.

## Pruebas manuales pendientes

Lo que las pruebas automáticas no cubren. `npm run e2e` corre con servicios falsos, en Chromium y con un micrófono simulado. Lo marcado con [x] ya se probó a mano; el resto sigue pendiente.

Límite a tener en cuenta al ensayar: **20 casos nuevos por hora desde una misma dirección IP**.

### H1 — integración real, en este orden

**H1 y H2 cumplidos el jueves 10 de diciembre**, según el integrador: tres corridas completas seguidas en producción, de 19,7 s, 22,5 s y 19,4 s. Además, dos recorridos en el navegador a 390 px ([`recorrido-real.md`](recorrido-real.md)).

- [x] **1. `npm run humo`** con las claves cargadas: los siete puntos en ✓ (modelos, visión, búsqueda web, Redis, correo con adjuntos, correo programado y su cancelación, transcripción). Cada ✗ se anota con su plan B de `docs/spec/08-riesgos.md`.
- [x] **2. `npm run caso -- demo/mx` tres veces seguidas**: cada corrida termina en **80 s o menos** y ninguna pasa de 100 s. Resultado esperado: dentro de plazo, arts. 82, 92 y 93, límite 23 de enero de 2027, canal oficial de Coppel. Anotar la duración total y por etapa de las tres.

  | Corrida | Total (s) | Etapa más lenta | ¿Resultado esperado? |
  |---|---|---|---|
  | 1 | 19,7 | sin anotar | sí |
  | 2 | 22,5 | sin anotar | sí |
  | 3 | 19,4 | sin anotar | sí |

- [x] **3. Recorrido en producción** (despliegue de Vercel, servicios reales, relato escrito): inicio → equipo → aprobar → llega **un** correo al buzón de demostración con la carta, `reclamo.pdf` y la foto del ticket. Es el recorrido de la sección 2.

### Nota de voz con micrófono real

Daniel la probó con un micrófono real y funcionó. Los botones de la nota son de solo ícono: aquí se nombran por lo que hacen.

- [x] **Con micrófono real** (prueba de Daniel): el navegador pide permiso; grabar unos 12 s con el relato; el botón de reproducir (▶) deja escuchar la nota; el caso se crea y la transcripción dice lo mismo que se habló (tienda, fechas, monto y petición correctos en «Lo que entendimos»).
- [ ] **Safari de iPhone**: lo mismo, si la prueba anterior no fue ahí. Safari graba en otro formato (`audio/mp4`): confirmar que la nota se envía y se transcribe.
- [ ] Permiso de micrófono **negado**: aparece «No pudimos usar el micrófono. Escríbenos qué pasó.» y se puede seguir con el relato escrito.
- [ ] Los botones de grabar de nuevo (micrófono) y de borrar la nota (papelera) funcionan después de una grabación real, y se entiende qué hace cada uno sin texto.
- [ ] A los 90 s la grabación se detiene sola con «Llegaste al máximo de un minuto y medio.» (una vez basta).

### iPhone

- [ ] **Foto con la cámara**: «Tomar o elegir foto» abre la cámara o la galería; una foto real del ticket impreso (varios MB, posiblemente HEIC) se reduce, muestra la miniatura y el caso se crea sin «La foto o el audio pesan demasiado».
- [ ] El Lector lee esa foto real: tienda, fecha y monto correctos. Probar también con poca luz o algo inclinada.
- [ ] **PDF**: «Ver PDF» y «Descargar PDF» abren el documento en Safari; se lee completo, con tildes, ñ, ¿ y ¡ correctas, y se puede volver al reclamo.
- [ ] El PDF adjunto al correo abre en la aplicación de correo del teléfono.
- [ ] «Ir a Concilianet» abre en otra pestaña y el reclamo sigue abierto en la suya.
- [ ] «Copiar texto» copia el reclamo completo (pegarlo en Notas).

## 0. Antes del primer ensayo

- [ ] `npm run e2e` pasa completo en `main` (servicios falsos).
- [ ] `npm run humo` con todos los puntos en ✓ (servicios reales).
- [ ] El despliegue de Vercel corresponde al último commit de `main`.
- [ ] En Vercel: `EMAIL_MODE=demo`, `FOLLOWUP_SECONDS=60`, `MAINTENANCE` vacío, `USE_FAKES` y `USE_FAKE_ORCHESTRATOR` vacíos.
  - El 10 de diciembre `FOLLOWUP_SECONDS` no estaba definido en producción: el recordatorio quedó a 7 días y la pantalla de seguimiento solo se alcanza con «¿Ya te respondieron?» ([`recorrido-real.md`](recorrido-real.md)).
- [ ] El correo de «Mariana» está en `ALLOWED_RECIPIENTS` (recibe copia y recordatorio).
- [ ] El buzón de demostración (`DEMO_INBOX`) está abierto en otra ventana, con la bandeja limpia.
- [ ] Materiales a mano: el relato de `demo/mx/relato.txt`, la foto real del ticket y, si se usa voz, la nota grabada.
- [ ] El ticket impreso no trae logotipos y dice lo mismo que el de `01-guion-demo.md`.

## 1. El caso

| Dato | Valor |
|---|---|
| Persona | Mariana Torres, con un correo de `ALLOWED_RECIPIENTS` |
| Tienda | Coppel |
| Producto | Pantalla LED 55" 4K Vista V55U, $8,999.00 MXN |
| Compra · recepción · falla | 21 de noviembre · 23 de noviembre · 7 de diciembre de 2026 |
| Petición | Cambio por una nueva |

Relato, tal cual:

> Hola. El 21 de noviembre compré una pantalla de 55 pulgadas en Coppel, me costó 8,999 pesos. Me llegó el 23 y a las dos semanas dejó de encender. Quiero que me la cambien por una nueva.

## 2. Recorrido (marcar en cada ensayo)

Anotar la hora de inicio y la duración de la corrida de agentes.

| | Ensayo 1 | Ensayo 2 | Ensayo 3 |
|---|---|---|---|
| Fecha y hora | | | |
| Duración de la corrida (s) | | | |
| ¿Sin fallas? | | | |

### Inicio

- [ ] Se ve el aviso «Caso de demostración. El correo se envía a un buzón de prueba.»
- [ ] El botón «Hacer mi reclamo» está apagado y dice qué falta.
- [ ] Relato escrito (o nota de voz, si está estable) y foto del ticket cargados; se ve la miniatura.
- [ ] Al tocar «Hacer mi reclamo» dice «Enviando…» y pasa sola a la página del caso.

### El equipo trabaja

- [ ] Lector y Escucha trabajan a la vez. Aparecen tienda, fecha y monto: **Coppel · 21 nov 2026 · $8,999.00 MXN**.
- [ ] Se ven los mensajes del Coordinador a Derechos y a Detective.
- [ ] Derechos y Detective trabajan a la vez. Se leen los pasos reales: «Consultando la Ley Federal de Protección al Consumidor», «Calculando el plazo desde el 23 de noviembre», la búsqueda en coppel.com y la página abierta.
- [ ] Derechos: **dentro del plazo**, arts. 82, 92 y 93 de la LFPC, límite **23 de enero de 2027**. El sábado 12 quedan **42 días** (el viernes 11, 43).
- [ ] Detective: canal oficial de Coppel con su página como fuente. Si salió del directorio, la pantalla lo dice.
- [ ] Revisor: «Comparando monto, fecha y citas con tu ticket y la ley» y «Carta aprobada». Si devolvió la carta, se ve «Devuelta para corregir» y la segunda versión. No se fuerza.
- [ ] **Recarga a mitad de la corrida** (en al menos un ensayo): la página retoma donde iba; no empieza otra corrida ni se repiten pasos.
- [ ] La corrida termina en **80 s o menos**. Ninguna pasa de 100 s.
- [ ] Ningún respaldo entró sin que la pantalla lo diga («Análisis con reglas fijas», «De nuestro directorio», «Carta estándar»).

### Tú apruebas

- [ ] «Lo que entendimos»: tienda, producto, fecha, monto y problema correctos.
- [ ] «Lo que dice la ley»: tres fichas, cada una con «Ver la ley».
- [ ] «A dónde va»: el canal real de Coppel y dónde se encontró.
- [ ] Aviso «Modo demostración: el correo se envía a un buzón de prueba, no a la tienda.»
- [ ] La carta: monto $8,999.00, fecha de compra, folio 0045127, artículos 82, 92 y 93, petición de cambio, respuesta solicitada en 5 días hábiles. Sin otros montos ni fechas ajenas. Tono firme y respetuoso.
- [ ] «Ver PDF» abre el PDF.
- [ ] Aviso legal completo («…no es asesoría legal… Tú decides si la envías.»).
- [ ] No ha salido ningún correo hasta aquí (buzón vacío).

### Aprobar y enviar

- [ ] Al tocar «Aprobar y enviar» el botón se apaga de inmediato y se marcan los tres pasos: PDF, correo, recordatorio.
- [ ] **Doble toque** (en al menos un ensayo): sigue llegando **un solo** correo.
- [ ] El correo llega al buzón en menos de 15 s.
- [ ] El correo trae: la línea de demostración con el canal real, la carta completa, `reclamo.pdf` y la foto del ticket. Al responder, el destinatario es el correo de Mariana.
- [ ] El PDF abre bien en teléfono y en computador: tildes, ñ, ¿ y ¡ correctas; datos de la persona y de la compra, hechos, artículos citados, petición, plazo solicitado, fecha y aviso legal al pie.
- [ ] Mariana recibe su copia.

### Enviado

- [ ] «Listo. Tu reclamo fue enviado.» con la línea de tiempo y la fecha del recordatorio.
- [ ] «Descargar PDF» descarga el mismo PDF del correo.
- [ ] El enlace del caso se copia y abre el mismo caso en otra pestaña.

### Seguimiento y escalado

- [ ] Con `FOLLOWUP_SECONDS=60`, **la página cambia sola** a «¿Te respondió Coppel?» al minuto, sin recargar.
- [ ] Llega el correo de recordatorio a Mariana, con el botón «Abrir mi reclamo» que lleva al caso.
- [ ] «No me han respondido» muestra «Sigamos: tu reclamo ante Profeco está listo».
- [ ] El texto para Concilianet trae los hechos, los artículos y `[TU DOMICILIO]`. «Copiar texto» lo copia completo (pegarlo en una nota para comprobar).
- [ ] «Ir a Concilianet» abre el portal oficial en otra pestaña.

### Toda la corrida

- [ ] Ningún término técnico ni mensaje de error técnico en pantalla.
- [ ] Nada se desborda ni se corta en 390 px.
- [ ] Ningún correo salió hacia una dirección que no sea el buzón de demostración o el correo de Mariana.

## 3. Grabación

- [ ] 1080p; ventana del navegador en modo teléfono, zoom al 125 %. Buzón de correo a la derecha.
- [ ] Notificaciones del sistema apagadas; pestañas y marcadores personales fuera de cuadro.
- [ ] La corrida de agentes se graba de una vez. Si se acelera, lleva el rótulo «×2». No se editan los resultados.
- [ ] Rótulo «Un minuto después (en la vida real: 5 días hábiles)» en el salto al recordatorio.
- [ ] El aviso «Caso de demostración. El correo se envía a un buzón de prueba.» se ve durante todo el video.
- [ ] Si la nota de voz no está estable, se graba con el relato escrito: el flujo es el mismo.
- [ ] Duración final: **1:50** (máximo 2:00).
- [ ] **Toma de respaldo completa guardada el viernes en la noche**, en dos lugares. Si el sábado cae un proveedor, se entrega esa toma: no se improvisa otro camino.

## 4. Si algo falla durante el ensayo

| Qué pasa | Qué hacer |
|---|---|
| La corrida pasa de 80 s | Anotar la duración por etapa (`npm run caso -- demo/mx`). Se recorta primero la búsqueda del Detective |
| El Detective no confirma el canal | Vale el directorio, si la pantalla lo dice. Anotarlo y ajustar la descripción |
| No llega el correo | Revisar `DEMO_INBOX` y el remitente en Resend. No reintentar a ciegas: anotar la respuesta de «Aprobar y enviar» |
| Llegan dos correos | Falla que bloquea la grabación. Anotar los pasos exactos (doble toque, dos pestañas, reintento) |
| La nota de voz no se transcribe | Grabar con el relato escrito |
| La página no cambia sola al minuto | Recargar: si recién entonces cambia, es de la interfaz; si no cambia, es del servicio |
| Un proveedor está caído | Esperar y repetir. El sábado: usar la toma de respaldo |

## 5. Antes de entregar (sábado)

- [ ] `README.md` y `docs/entrega/descripcion.md` revisados contra lo que quedó construido.
- [ ] Revisión de secretos en todo el historial antes de hacer público el repositorio; `.env.example` sin valores.
- [ ] Repositorio público; abre sin iniciar sesión.
- [ ] Video subido; abre sin cuenta en una ventana privada.
- [ ] Enlace de prueba funcionando, con `FOLLOWUP_SECONDS` de vuelta a su valor normal si corresponde.
- [ ] Entrega guardada en «Mi equipo» antes de las 14:30 (Santiago).
