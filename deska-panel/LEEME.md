# Panel de Deska «Mis reclamos»

> **Vigente, cotejado el 12-12-2026 con `main` (`b210f34`).** Mis reclamos `0.1.2`, Plazos del consumidor `0.1.1`. Este documento explica los archivos y las pruebas disponibles. La carga, el envío y la aprobación del Marketplace se comprueban en Deska; no se deducen del repositorio. [Arquitectura y límites actuales](../docs/tecnica/arquitectura.md).

Panel comunitario para Deska que muestra el estado de los reclamos hechos con Reclamo Listo.
La carpeta que se carga en Deska es **`deska-panel/mis-reclamos/`** (la que tiene `panel.json`).

- Variante con **red** (`network`), sin permiso `agent`. No declares `agent` nunca en este `id`: Deska lo deja fijado y el panel ya no podría consultar nuestro servidor.
- Lee solo `GET https://reclamo-listo-omega.vercel.app/api/publico/casos/{id}`. No guarda ni muestra datos personales ni la carta. No lleva claves.
- HTML, CSS y JS planos. No hay nada que compilar ni instalar.

## Antes de cargarlo

1. La ruta pública tiene que estar en producción. Compruébalo con un caso real de la demo (no pegues el id en ningún archivo del repositorio):

   ```sh
   curl -i https://reclamo-listo-omega.vercel.app/api/publico/casos/<id-del-caso>
   ```

   Debe responder `200`, con `access-control-allow-origin: *` y el resumen del caso. Si responde un `404` que no es JSON, la ruta todavía no está desplegada y el panel mostrará «No pudimos consultar. Reintentaremos.».
2. El host de `network` en `panel.json` tiene que ser exactamente el de producción. Si el dominio cambia, hay que cambiarlo ahí **y** en `HOST` de `app.js`, y subir `version`.

## Cargarlo como carpeta (lo hace Daniel)

Requiere la aplicación de escritorio de Deska y una cuenta.

1. En Deska: **Marketplace → Yours → My panels → Create a panel**. Se abre *Build a panel*.
2. **Load a folder** y elige `deska-panel/mis-reclamos/`.
3. Deska revisa la carpeta y la deja en *Loaded folders* como **Ready**, o con la lista de problemas. No debería haber ninguno; si aparece alguno, cópialo tal cual para corregirlo.
4. El panel queda en tu escritorio de Deska. Cada vez que se guarda un archivo de la carpeta, Deska lo recarga solo.

## Probarlo dentro de Deska

1. Recién cargado debe decir **«Pega aquí el enlace de tu reclamo»**.
2. Abre un [ejemplo de compra](https://reclamo-listo-omega.vercel.app/app?ejemplo=compra) con datos ficticios, llega a la pantalla de envío y toca **«Copiar enlace»**. Aprobar genera correo real al buzón de prueba; no lo repitas solo para obtener el enlace. También puedes recuperar el caso desde «Mis casos».
3. Pega el enlace en «Agregar reclamo» y toca **Agregar**. Debe aparecer la fila **{producto} — {tienda}** con su chip de estado (ícono y palabra) y el texto del estado.
4. Cambia el estado del caso (por ejemplo, con `FOLLOWUP_SECONDS=60` espera a que pase a «Toca revisar»). El panel consulta cada 60 s mientras está a la vista y al volver a mostrarse: la fila debe cambiar sola, al chip «Te toca a ti» con la línea coral a la izquierda.
5. Cierra y vuelve a abrir Deska: el reclamo debe seguir en la lista.
6. Cambia Deska entre tema claro y oscuro: el panel debe seguir legible en ambos (Deska exige que pase «en los dos temas»).
7. Opcional: pega un enlace inventado. Debe decir «No encontramos ese reclamo. Revisa el enlace.» y no guardar nada.

Estados (desde la versión 0.1.2, con la marca 2.0): cada fila lleva un chip con ícono y palabra, nunca solo color. Morado = en preparación · coral oscuro, con la fila marcada por una línea coral = te toca a ti (aprobar o revisar) · azul = enviado, escalado o vigilando los plazos · verde = resuelto · rojo = con un problema o venció. El botón «Agregar» va en tinta (crema en el tema oscuro). Sin reclamos, el panel muestra al Detective y el título «Aún no sigues ningún reclamo». Los colores de marca siguen el tema de Deska (claro u oscuro) con `light-dark()`; fondo, texto y bordes siguen siendo las variables de Deska. Los títulos usan Instrument Serif si el equipo la tiene y Georgia si no: el paquete no carga fuentes.

## La captura

Deska exige de 1 a 5 imágenes en `mis-reclamos/screenshots/` (PNG, JPG o WebP; cada una de 320 a 4.096 px por lado y de 2 MB como máximo).

`screenshots/1.png` ya existe. El verificador puede generarla con un Deska simulado y casos inventados; el archivo por sí solo no acredita su procedencia. Compruébala y, si necesitas una captura real antes de enviar:

1. Con el caso de demo de Mariana en la lista y en su estado real, toma la captura del panel dentro de Deska (el panel completo, sin el resto del escritorio). En la página de la carpeta, el botón **Add screenshots** la guarda directo en `screenshots/`.
2. Déjala como `screenshots/1.png` (se muestran en orden de nombre).
3. Que no se vea ningún dato personal: el panel no muestra ninguno, pero revisa que no entre otra ventana en el encuadre.

Los tiempos del guion histórico no determinan el montaje del video de entrega.

## Enviarlo a revisión

1. En *Loaded folders*, la carpeta debe estar en **Ready**.
2. **Submit…** en la carpeta, o **Submit for review** en su página (en versiones antiguas de Deska el botón dice *Publish*).
3. Escribe qué cambió (hasta 1.000 caracteres). Texto sugerido para la **0.1.2**:

   > Marca 2.0 de Reclamo Listo: ícono del ticket de tinta sobre coral, estados en chips con ícono y palabra (te toca a ti, enviado, resuelto, con un problema) y botón en tinta, legibles en los temas claro y oscuro. Sin cambios de permisos, sitios ni datos: solo lee el resumen público de cada reclamo.

   Texto de la 0.1.1 (marca anterior, petróleo y maíz):

   > Marca nueva de Reclamo Listo: ícono del ticket con visto y colores petróleo y maíz, legibles en los temas claro y oscuro. Muestra el estado «Plazos guardados» y acepta casos sin país. Sin cambios de permisos, sitios ni datos: solo lee el resumen público de cada reclamo.

   Texto que se usó para la 0.1.0:

   > Primera versión. Muestra el estado de los reclamos de consumo hechos con Reclamo Listo: la persona pega el enlace de su reclamo y el panel consulta su estado cada minuto. Solo lee un resumen público sin datos personales. Trabajo futuro: acciones para agentes.

   Antes de enviar la 0.1.2, **comprueba la captura y su procedencia**. Para tomarla en Deska, con la carpeta cargada usa **Add screenshots**. Después no corras `verificar.ts` sin revisar su cambio en ese archivo.
4. Revisa lo que muestra Deska antes de confirmar: versión `0.1.2`, autor `Shinsekai`, color `#ff7a59`, permisos: ninguno, sitios: `reclamo-listo-omega.vercel.app`, y la captura.
5. Confirma.

Cosas que conviene saber:

- **El `id` (`reclamo-listo`) y el nombre quedan fijos** desde el primer envío.
- Una versión enviada no se puede cambiar. Para corregir cualquier cosa hay que **subir `version`** en `panel.json` (`0.1.1`, …), también si la rechazaron.
- Límites: 10 envíos al día hasta tener un panel publicado, y 5 versiones esperando revisión a la vez.
- Deska revisa cada versión antes de que otros puedan instalarla o encontrarla; el plazo no está documentado. Mientras espera, nadie más puede instalarla: si no alcanza a aprobarse, el video se graba con la carpeta cargada y la descripción dice «enviado a revisión».

## Probarlo sin Deska

El panel no arranca abriendo `index.html` directo (sin Deska dice «Este panel funciona dentro de Deska.»). Para verlo en un navegador hay un Deska simulado que vive **fuera** de la carpeta del panel:

```sh
npx tsx tests/panel/verificar.ts   # abre el panel en Chromium, comprueba cada estado y regenera las capturas
npm test                           # incluye tests/panel: lógica de app.js y reglas del paquete
```

Contra la ruta real de producción, con el origen opaco (`Origin: null`) que usa Deska y el id de un caso de demo pasado por variable de entorno (nunca escrito en el repositorio):

```sh
CASO_ID=<id-del-caso> npx tsx tests/panel/real.ts
```

`verificar.ts` no toca la red: intercepta el host de producción con respuestas grabadas del contrato. Deja las capturas de cada estado en `deska-panel/capturas/` y reescribe `mis-reclamos/screenshots/1.png` (si ya pusiste la captura real, no lo corras o descarta ese cambio).

## Documentación de Deska usada (leída el 10-12-2026)

- https://deska.dev/docs/panel-manifest
- https://deska.dev/docs/panel-sdk
- https://deska.dev/docs/panel-sandbox
- https://deska.dev/docs/panel-publishing
- https://deska.dev/docs/panel-theming
- https://deska.dev/docs/tutorial-first-panel

---

# Panel de Deska «Plazos del consumidor»

Segundo paquete, en **`deska-panel/plazos/`** (id `reclamo-listo-plazos`). Expone dos acciones a los agentes de Deska: `calcular_plazos` y `armar_borrador_reclamo`.

- Variante de **agente**: permiso `agent`, **sin red**. Deska no deja declarar `network` (ni `embeds`, `signedInEmbeds`, `account` u `open-url`) en un paquete con `agent`, y la regla queda fija para su `id`. Por eso es un paquete aparte y «Mis reclamos» no se toca.
- El cálculo corre dentro del panel: `nucleo.js` es una **copia generada** del núcleo de la aplicación (`src/services/plazos`) y de su tabla de normas. No se edita a mano:

  ```sh
  npx tsx scripts/generar-panel-plazos.ts   # vuelve a generar nucleo.js
  npm test                                  # tests/panel-plazos/igualdad.test.ts falla si la copia difiere
  ```

- No guarda datos personales fuera del equipo. La lista «Consultas de agentes» vive en `deska.storage` y no lleva tienda, producto ni relato.

## Cargarlo como carpeta

1. En Deska: **Marketplace → Yours → My panels → Create a panel → Load a folder** y elige `deska-panel/plazos/`.
2. Debe quedar en **Ready**. Si aparece algún problema, cópialo tal cual para corregirlo.
3. Recién cargado muestra a Derechos (la tortuga) junto al título «Tus plazos», el formulario y, abajo, «Consultas de agentes» vacía.
4. Prueba el formulario: México, compra el 8 de diciembre, recibido el 11, «Compré a distancia» marcado → «Arrepentirte de la compra: Hasta el 18 de diciembre de 2026 (estimación)».
5. Cambia Deska entre tema claro y oscuro: debe seguir legible en ambos.

Colores (desde la versión 0.1.1, con la marca 2.0): fondo, texto y bordes son las variables de Deska. De la marca van la palabra en cursiva de los títulos (coral de texto), el botón «Calcular» como píldora de tinta y los chips de cada plazo, siempre con ícono y palabra: azul con reloj = plazo vigente («Quedan 7 días») · coral con alarma y franja a la izquierda = vence pronto · gris con borde = ya pasó o pudo terminar (nunca rojo). Los colores de marca siguen el tema de Deska con `light-dark()`. Los títulos usan Instrument Serif si el equipo la tiene y Georgia si no: el paquete no carga fuentes.

## Comprobar que un agente llama la acción

1. **Try an action** (en *Build a panel*, en la página de la carpeta): ejecuta `calcular_plazos` con, por ejemplo,
   `{ "pais": "MX", "fechaCompra": "2026-12-08", "fechaEntrega": "2026-12-11", "tipo": "producto", "enLinea": true }`.
   Muestra la respuesta tal como la recibe un agente. Esto prueba el código, no que un agente la haya llamado.
2. **De punta a punta:** abre una tarea supervisada y pide a su agente algo como «Usa el panel Plazos del consumidor para calcular los plazos de una licuadora comprada en línea el 8 de diciembre en México y recibida el 11». El agente lista los paneles con `panels_connected` y llama `panel_action` (la herramienta se ve como `reclamo_listo_plazos__calcular_plazos`). Las acciones son de lectura: Deska puede pedir aprobación en esa vuelta.
3. **Dónde se ve que la llamó:**
   - En el panel, «Consultas de agentes» suma una fila (acción, país, fecha de compra y resultado).
   - La marca de MCP del panel abre «What agents did with Plazos del consumidor»: las últimas 20 acciones, con quién la llamó, la hora y si salió bien.
   - En la página del panel en el Marketplace, «What it did on this computer» cuenta cada acción y cada llamada rechazada con su motivo.
4. Repite con `armar_borrador_reclamo` (`peticion`: `cambio`, `devolucion`, `reparacion` o `arrepentirme`). La respuesta trae el borrador, la ley con su fuente y el enlace a https://reclamo-listo-omega.vercel.app para continuar el flujo de aprobación y envío de demostración. El panel no envía correos ni presenta quejas.

## Capturas

`plazos/screenshots/1.png` (oscuro) y `2.png` (claro) pueden regenerarse con un Deska simulado. **Comprueba su procedencia** antes de enviar; toma capturas reales con **Add screenshots** si hace falta. Para verlo sin Deska y regenerar las simuladas:

```sh
npx tsx tests/panel-plazos/verificar.ts
```

## Enviarlo a revisión (lo hace el coordinador)

Igual que «Mis reclamos»: carpeta en **Ready**, **Submit for review**, versión `0.1.1`, autor `Shinsekai`, permisos: `agent`, sin sitios (`panel.json` no lleva `color`). Si la 0.1.0 ya se envió, texto sugerido para la **0.1.1**:

> Marca nueva de Reclamo Listo: ícono del ticket de tinta sobre coral, títulos en serif y cada plazo con su estado en un chip con ícono y palabra (vigente, vence pronto, ya pasó), legible en los temas claro y oscuro. Sin cambios de permisos, acciones ni datos: sigue sin red y todo se calcula en el equipo. No es asesoría legal.

Si la 0.1.1 es el primer envío, usa el texto de primera versión:

> Primera versión. Calcula los plazos de garantía y de arrepentimiento de una compra en México (en Chile, pasos generales) y arma un borrador de reclamo con la ley y su fuente. Expone dos acciones de lectura a los agentes. Sin red: todo se calcula en el equipo. No es asesoría legal.

`calcular_compensacion_vuelo` **no está publicada en este paquete**. La app ya tiene un núcleo de vuelos en `src/services/vuelos/`, pero el manifiesto del panel solo declara las dos acciones de Plazos. Exponer una acción de vuelo requeriría implementación, pruebas y otra versión del paquete.
