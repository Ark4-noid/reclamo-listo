# 09 · Panel de Deska (opcional, última prioridad)

Hasta +10 puntos: **7** si funciona como community panel, **3** más si otros agentes en Deska usan sus acciones. Solo se construye si el hito H2 del viernes (17:00) se cumplió. Si hay que elegir entre esto y un ensayo más del video, gana el ensayo.

Documentación consultada el 10-12-2026: https://deska.dev/docs/tutorial-first-panel, https://deska.dev/docs/panel-mcp, https://deska.dev/docs/panel-manifest, https://deska.dev/docs/panel-sandbox, https://deska.dev/docs/panel-sdk, https://deska.dev/docs/panel-publishing.

## 1. Lo que la documentación obliga a cambiar del plan original

La idea era un solo panel «Mis reclamos» que llamara a nuestro backend y además expusiera `crear_reclamo` y `ver_estado`. **No se puede**: un panel que declara el permiso `agent` (acciones MCP) no puede declarar `network`. La regla queda fijada para ese `id` en todas sus versiones.

Por eso son **dos paquetes separados**, con prioridades distintas:

| Paquete | `id` | Qué hace | Puntos | Prioridad |
|---|---|---|---|---|
| A | `reclamo-listo` | Panel «Mis reclamos»: muestra el estado de los casos consultando nuestro backend | 7 | Primero |
| B | `reclamo-listo-agente` | Acciones MCP sobre una lista local de reclamos | 3 | Solo si A ya está enviado |

Otras restricciones que afectan:

- Un panel es una carpeta con `panel.json` y HTML, CSS y JS planos. Sin compilación, sin CDN: todo lo que carga vive en la carpeta.
- Deska **revisa cada versión** antes de que otros puedan instalarla. El plazo de revisión no está documentado. Por eso se envía el viernes antes de las 22:00.
- Cada envío exige subir `version`. Máximo 10 envíos al día.
- El panel no tiene `localStorage` ni cookies: se usa `deska.storage`.
- Las llamadas de red salen con `Origin: null`: el backend debe responder `Access-Control-Allow-Origin: *`. Solo `https`, solo APIs públicas sin claves.
- Las acciones MCP solo las pueden llamar agentes locales del mismo computador.
- Requiere la aplicación de escritorio de Deska y una cuenta.

## 2. Paquete A — «Mis reclamos»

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

`network` lleva el host exacto del despliegue, sin `https://` ni ruta (por ejemplo `reclamo-listo.vercel.app`). Los subdominios no se heredan: si cambia el dominio, hay que enviar otra versión.

Comportamiento:

1. Carga `/__deska/sdk.js` antes de `app.js` y llama a `deska.ready()`.
2. Lee de `deska.storage` la lista de ids de casos (`casos`).
3. Para cada id pide `GET https://<host>/api/publico/casos/{id}` y pinta una fila: **{producto} — {tienda}**, `estadoTexto` y un punto de color según el estado.
4. Campo «Agregar reclamo»: la persona pega el enlace o el código de su caso (la pantalla «Enviado» de la aplicación ya muestra «Copiar enlace»). El panel extrae el id, comprueba que existe y lo guarda.
5. Refresca cada 60 s mientras el panel está visible (`deska.on('visibility')`).
6. Estados: sin casos («Pega aquí el enlace de tu reclamo»), cargando, sin conexión («No pudimos consultar. Reintentaremos.»), caso que ya no existe (se ofrece quitarlo).
7. Usa las variables de estilo de Deska (`--deska-bg`, `--deska-text`, `--deska-surface`, `--deska-border`).

Lo que **no** hace: crear reclamos (necesita voz y foto: se hace en la aplicación web), mostrar la carta o datos personales.

Dependencia del backend: `GET /api/publico/casos/:id` (`06-api-y-contratos.md`), que devuelve `ResumenCaso` con CORS abierto. Es el paso 7 del paquete 3.

**Listo cuando**: cargado como carpeta en Deska (Marketplace → Yours → My panels → Create a panel → Load a folder), muestra el caso de demo con su estado real y lo actualiza al cambiar; sin problemas en la lista de validación de Deska; enviado a revisión con una captura.

Tiempo estimado: 2 horas.

## 3. Paquete B — Acciones MCP (solo si A ya está enviado)

```
deska-panel/agente/
  panel.json
  index.html
  app.js
  icon.svg
  screenshots/1.png
```

No usa la red. Mantiene una libreta local de reclamos en `deska.storage`, que otros agentes de Deska pueden leer y escribir. Así un agente puede, por ejemplo, anotar un reclamo pendiente cuando detecta una compra fallida, o consultar cuáles vencen esta semana.

`panel.json` (lo que cambia respecto de A):

```json
{
  "id": "reclamo-listo-agente",
  "name": "Reclamos: libreta para agentes",
  "permissions": ["agent"],
  "network": [],
  "sdk": 8,
  "agent": {
    "summary": "Libreta de reclamos de consumo. Los agentes anotan reclamos y consultan su estado y fecha de seguimiento.",
    "actions": [
      {
        "name": "crear_reclamo",
        "description": "Anota un reclamo de consumo pendiente: tienda, producto, problema y fecha de compra.",
        "kind": "write",
        "input": {
          "type": "object",
          "properties": {
            "tienda": { "type": "string", "maxLength": 120 },
            "producto": { "type": "string", "maxLength": 160 },
            "problema": { "type": "string", "maxLength": 400 },
            "fecha_compra": { "type": "string", "maxLength": 10 },
            "pais": { "type": "string", "maxLength": 2 }
          },
          "required": ["tienda", "producto", "problema"]
        }
      },
      {
        "name": "ver_estado",
        "description": "Devuelve los reclamos anotados con su estado y fecha de seguimiento.",
        "kind": "read",
        "input": { "type": "object" },
        "output": {
          "type": "object",
          "properties": {
            "reclamos": {
              "type": "array",
              "maxItems": 50,
              "items": {
                "type": "object",
                "properties": {
                  "id": { "type": "string", "maxLength": 40 },
                  "tienda": { "type": "string", "maxLength": 120 },
                  "producto": { "type": "string", "maxLength": 160 },
                  "estado": { "type": "string", "maxLength": 40 },
                  "seguimiento": { "type": "string", "maxLength": 10 }
                }
              }
            }
          },
          "required": ["reclamos"]
        }
      }
    ]
  }
}
```

Reglas del esquema que exige Deska: todo `string` con `maxLength`, todo `array` con `maxItems`; solo las acciones `read` llevan `output`; las `write` responden `{ ok, revision?, error? }`.

Manejador (se registra antes de `deska.ready()`; 30 s por llamada):

```js
deska.on('agent.action', async ({ callId, action, input }) => {
  const reclamos = (await deska.storage.get('reclamos')) ?? [];
  if (action === 'ver_estado') {
    await deska.agent.respond(callId, { reclamos });
    return;
  }
  if (action === 'crear_reclamo') {
    const nuevo = { id: String(Date.now()), estado: 'pendiente', seguimiento: '', ...input };
    await deska.storage.set('reclamos', [...reclamos, nuevo]);
    await deska.agent.respond(callId, { ok: true, revision: String(reclamos.length + 1) });
  }
});
await deska.ready();
```

La interfaz del panel muestra la libreta y, en cada reclamo pendiente, un botón «Hacer este reclamo» que explica cómo abrir Reclamo Listo en el navegador (un panel con `agent` no puede declarar el permiso para abrir enlaces).

Límite honesto, que se dice en la descripción: esta libreta es local y no comparte datos con el paquete A ni con la aplicación web.

**Listo cuando**: «Try an action» en Deska ejecuta `crear_reclamo` y `ver_estado` sin errores; un agente de Deska las ve como `reclamo-listo-agente__crear_reclamo` y `reclamo-listo-agente__ver_estado` y las usa; enviado a revisión.

Tiempo estimado: 1 hora 30 minutos. Las versiones con `agent` pasan por revisión humana: puede no aprobarse antes del cierre.

## 4. Qué se muestra en el video

Cuatro segundos (1:52 a 1:56): el panel «Mis reclamos» dentro de Deska con el caso de Mariana en estado «Enviado». Si el paquete B existe, un segundo plano de un agente de Deska llamando a `ver_estado`.

Si el panel no alcanzó a aprobarse, se graba cargado como carpeta local y la descripción dice «enviado a revisión».

## 5. No documentado (se averigua al construir)

- Plazo de revisión de Deska.
- Si un panel se puede compartir antes de ser aprobado.
- Sistemas operativos soportados por la aplicación de escritorio.
- Comportamiento de las peticiones `OPTIONS` previas (el backend las responde por si acaso).
