# 09 · Panel de Deska (opcional, última prioridad)

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Hasta +10 puntos: **7** si funciona como community panel, **3** más si otros agentes en Deska usan sus acciones. **El MVP apunta solo a los 7.** Se construye únicamente si el hito H2 del viernes (16:00) se cumplió. Si hay que elegir entre esto y un ensayo más del video, gana el ensayo.

Documentación consultada el 10-12-2026: https://deska.dev/docs/tutorial-first-panel, https://deska.dev/docs/panel-mcp, https://deska.dev/docs/panel-manifest, https://deska.dev/docs/panel-sandbox, https://deska.dev/docs/panel-sdk, https://deska.dev/docs/panel-publishing.

## 1. Por qué no hay acciones MCP

Un panel que declara el permiso `agent` (acciones MCP) **no puede declarar `network`**, y la regla queda fijada para ese `id`. Un panel que consulta nuestro backend no puede exponer acciones; uno que expone acciones no puede consultar nada.

La alternativa era un segundo paquete con una libreta local de reclamos para agentes. **Queda fuera**: no comparte datos con la aplicación ni con el panel principal, aporta poca continuidad y sus versiones pasan por revisión humana sin plazo conocido. Se menciona en la descripción como trabajo futuro.

Restricciones que sí afectan:

- Un panel es una carpeta con `panel.json` y HTML, CSS y JS planos. Sin compilación ni CDN.
- Deska **revisa cada versión** antes de que otros puedan instalarla. Plazo no documentado: **se envía el viernes antes de las 20:00**.
- Cada envío exige subir `version`. Máximo 10 envíos al día.
- No hay `localStorage` ni cookies: se usa `deska.storage`.
- Las llamadas de red salen con `Origin: null`: el backend responde `Access-Control-Allow-Origin: *`. Solo `https`, solo APIs públicas sin claves.
- Requiere la aplicación de escritorio de Deska y una cuenta.

## 2. Panel «Mis reclamos»

```
deska-panel/mis-reclamos/
  panel.json
  index.html
  app.css
  app.js
  icon.svg
  screenshots/1.png
```

`panel.json`:

```json
{
  "schema": 1,
  "id": "reclamo-listo",
  "name": "Mis reclamos",
  "version": "0.1.0",
  "description": "Sigue el estado de tus reclamos de consumo hechos con Reclamo Listo.",
  "author": "Shinsekai",
  "icon": "icon.svg",
  "category": "other",
  "permissions": [],
  "network": ["<host-de-vercel>"],
  "sdk": 1,
  "contributes": {
    "panel": { "entry": "index.html", "scope": "workspace", "size": { "width": 360, "height": 420 } }
  }
}
```

`network` lleva el host exacto del despliegue de producción, sin `https://` ni ruta. Los subdominios no se heredan: si cambia el dominio, hay que enviar otra versión.

Comportamiento, **con estados reales**:

1. Carga `/__deska/sdk.js` antes de `app.js` y llama a `deska.ready()`.
2. Lee de `deska.storage` la lista de ids de casos (`casos`).
3. Para cada id pide `GET https://<host>/api/publico/casos/{id}` y pinta una fila: **{producto} — {tienda}**, `estadoTexto` y un punto de color según el estado.
4. Campo «Agregar reclamo»: la persona pega el enlace de su caso (la pantalla «Enviado» ya ofrece «Copiar enlace»). El panel extrae el id, comprueba que existe y lo guarda.
5. Refresca cada 60 s mientras está visible (`deska.on('visibility')`). Como la lectura aplica la transición perezosa, el panel muestra solo el cambio a «Toca revisar».
6. Estados: sin casos («Pega aquí el enlace de tu reclamo»), cargando, sin conexión («No pudimos consultar. Reintentaremos.»), caso que ya no existe (se ofrece quitarlo).
7. Usa las variables de estilo de Deska (`--deska-bg`, `--deska-text`, `--deska-surface`, `--deska-border`).

No hace: crear reclamos, mostrar la carta ni datos personales.

Dependencia: `GET /api/publico/casos/:id` (`06-api-y-contratos.md`), paso 7 del paquete 3.

**Listo cuando**: cargado como carpeta en Deska (Marketplace → Yours → My panels → Create a panel → Load a folder), muestra el caso de demo con su estado real y lo actualiza al cambiar; sin problemas en la validación de Deska; enviado a revisión con una captura.

Tiempo estimado: 2 horas.

## 3. Qué se muestra en el video

Cuatro segundos (1:42 a 1:46): el panel dentro de Deska con el caso de Mariana en su estado real. Si no alcanzó a aprobarse, se graba cargado como carpeta local y la descripción dice «enviado a revisión».

## 4. No documentado (se averigua al construir)

- Plazo de revisión de Deska.
- Si un panel se puede compartir antes de ser aprobado.
- Sistemas operativos soportados por la aplicación de escritorio.
- Comportamiento de las peticiones `OPTIONS` previas (el backend las responde por si acaso).
