# Panel de Deska «Mis reclamos»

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
2. Abre el caso de demo en el navegador, llega a la pantalla «Enviado» y toca **«Copiar enlace»**.
3. Pega el enlace en «Agregar reclamo» y toca **Agregar**. Debe aparecer la fila **{producto} — {tienda}** con el texto del estado y su punto de color.
4. Cambia el estado del caso (por ejemplo, con `FOLLOWUP_SECONDS=60` espera a que pase a «Toca revisar»). El panel consulta cada 60 s mientras está a la vista y al volver a mostrarse: la fila debe cambiar sola, con el punto ámbar.
5. Cierra y vuelve a abrir Deska: el reclamo debe seguir en la lista.
6. Cambia Deska entre tema claro y oscuro: el panel debe seguir legible en ambos (Deska exige que pase «en los dos temas»).
7. Opcional: pega un enlace inventado. Debe decir «No encontramos ese reclamo. Revisa el enlace.» y no guardar nada.

Puntos de color (desde la versión 0.1.1, con la marca nueva): gris = en preparación · maíz, con borde y la fila marcada = te toca a ti (aprobar o revisar) · petróleo = enviado, escalado o solo plazos guardados · verde = resuelto · rojo = error. El botón «Agregar» va en petróleo. Petróleo y maíz siguen el tema de Deska (claro u oscuro) con `light-dark()`; fondo, texto y bordes siguen siendo las variables de Deska.

## La captura

Deska exige de 1 a 5 imágenes en `mis-reclamos/screenshots/` (PNG, JPG o WebP; cada una de 320 a 4.096 px por lado y de 2 MB como máximo).

`screenshots/1.png` ya existe, pero **está hecha en un navegador con un Deska simulado y casos inventados**. Reemplázala por una real antes de enviar:

1. Con el caso de demo de Mariana en la lista y en su estado real, toma la captura del panel dentro de Deska (el panel completo, sin el resto del escritorio). En la página de la carpeta, el botón **Add screenshots** la guarda directo en `screenshots/`.
2. Déjala como `screenshots/1.png` (se muestran en orden de nombre).
3. Que no se vea ningún dato personal: el panel no muestra ninguno, pero revisa que no entre otra ventana en el encuadre.

Es la misma toma que pide el guion del video (1:42 a 1:46).

## Enviarlo a revisión (lo hace Daniel, viernes antes de las 20:00)

1. En *Loaded folders*, la carpeta debe estar en **Ready**.
2. **Submit…** en la carpeta, o **Submit for review** en su página (en versiones antiguas de Deska el botón dice *Publish*).
3. Escribe qué cambió (hasta 1.000 caracteres). Texto sugerido para la **0.1.1**:

   > Marca nueva de Reclamo Listo: ícono del ticket con visto y colores petróleo y maíz, legibles en los temas claro y oscuro. Muestra el estado «Plazos guardados» y acepta casos sin país. Sin cambios de permisos, sitios ni datos: solo lee el resumen público de cada reclamo.

   Texto que se usó para la 0.1.0:

   > Primera versión. Muestra el estado de los reclamos de consumo hechos con Reclamo Listo: la persona pega el enlace de su reclamo y el panel consulta su estado cada minuto. Solo lee un resumen público sin datos personales. Trabajo futuro: acciones para agentes.

   Antes de enviar la 0.1.1, **vuelve a tomar `screenshots/1.png` en Deska**: la actual es real pero de la 0.1.0 (botón y punto con el acento de Deska, no en petróleo). Con la carpeta cargada, usa **Add screenshots**. No corras `verificar.ts` sin descartar después su cambio en ese archivo.
4. Revisa lo que muestra Deska antes de confirmar: versión `0.1.1`, autor `Shinsekai`, color `#0e6b63`, permisos: ninguno, sitios: `reclamo-listo-omega.vercel.app`, y la captura.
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
