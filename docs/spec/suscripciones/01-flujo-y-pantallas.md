# 01 · Flujo y pantallas

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Dos páginas nuevas y un enlace en el inicio. Mismas reglas de `../05-ui.md`: teléfono (390 px), una columna, «tú», sin jerga, área táctil de 44 px.

- `/suscripcion` — Registrar la suscripción.
- `/suscripcion/[id]` — El registro: una sola página que cambia según el estado.
- `/demo/cine-demo/ayuda` — Página de ayuda del servicio ficticio (sección 6). No es parte del producto.

**Botones con ícono y pocas palabras.** Todo botón lleva un ícono de `lucide-react` y un texto de una a tres palabras.

## 1. Flujo

```mermaid
flowchart TD
  A[Inicio: «¿Prueba gratis?»] --> B[/suscripcion: captura + nombre + correo/]
  B --> C[El equipo trabaja]
  C -- falta la fecha, ya pasó o está muy lejos --> D[Pide o corrige la fecha] --> C
  C --> E[Vigilando: «Te avisamos el 18»]
  E -- llega el instante del aviso --> F[Tú decides: Cancelar o Mantener]
  E -- «Decidir ahora» --> F
  F -- Cancelar --> G[Solicitud enviada. Falta cancelar en tu cuenta]
  F -- Mantener --> H[Se mantiene]
```

## 2. Enlace en el inicio (`/`)

Único cambio en una página existente. Bajo el pie del formulario de reclamos, solo con `SUSCRIPCIONES=1`:

| Elemento | Texto |
|---|---|
| Tarjeta enlace | Ícono `BellRing` · **¿Prueba gratis?** · Te avisamos antes de que te cobren. · `ChevronRight` |

## 3. Registrar (`/suscripcion`)

Componente nuevo `FormularioSuscripcion`. Usa `SelectorFoto`, `reducirFoto`, `validarInicio` y el recuerdo de nombre y correo, sin editarlos.

| Elemento | Texto exacto |
|---|---|
| Marca | **Reclamo Listo** · enlace `ArrowLeft` **Reclamos** |
| Título | **¿Prueba gratis? Te avisamos antes de que te cobren.** |
| Bajada | Sube el correo de bienvenida. Un día antes del cobro te avisamos, con la cancelación lista. |
| Paso 1, título | **1. Sube la captura del correo** |
| Botón | `ImageUp` **Subir captura** |
| Captura cargada | Miniatura · `RefreshCw` **Cambiar** |
| Aviso | Guardamos la captura 45 días. Si muestra datos de tu tarjeta, tápalos. No pedimos contraseñas. |
| Paso 2, título | **2. ¿A quién le avisamos?** |
| Campos | **Tu nombre** · **Tu correo** |
| Botón principal | `BellRing` **Avísame a tiempo** |
| Bajo el botón | No cancelamos nada sin que tú lo decidas. Por ahora, solo cobros de los próximos 30 días. |

Estados:

- Botón apagado hasta tener captura, nombre y correo válido. Debajo: «Te falta: {lo que falte}».
- Al tocar: **«Enviando…»** y navega a `/suscripcion/{id}`.
- Errores y mantenimiento: igual que en `/`.

## 4. El registro (`/suscripcion/[id]`)

Encabezado: **«Tu suscripción a {servicio}»** (antes de conocerlo: «Tu suscripción»). Barra de cuatro pasos: **Registrar · El equipo trabaja · Te avisamos · Tú decides**.

### 4.0 Lecturas (`useSuscripcion`)

Gancho propio, en la carpeta nueva. No se generaliza `useCaso` ni `motorCaso`.

- `recibido`: llama una vez a `procesar` y sondea.
- `recibido`, `procesando`: sondeo cada 1 s.
- `vigilando`: **siempre** hay un despertar armado, falte lo que falte:
  - La espera se calcula con la hora del servidor: `falta = aviso.instante − ahora`, donde `ahora` viene en la respuesta de la lectura. **El reloj del teléfono no se usa.**
  - Se arma un temporizador de `min(falta + 1 s, 30 min)`. Al dispararse, lee. Si sigue en `vigilando` y todavía falta, vuelve a armarlo; si ya no falta, reintenta cada 2 s (30 veces) y luego cada 30 s.
  - Además lee al recuperar el foco o la visibilidad.
- Otros estados: sin sondeo.

El día y la hora que muestra la pantalla salen de `aviso.instante`, el mismo valor que usan el servidor y el correo (`02-agentes-y-contratos.md`, sección 5).

### 4.1 El equipo trabaja (`recibido`, `procesando`)

`TableroSuscripcion`: adaptador nuevo que usa `reducirEventos` (código puro) y pinta tres etapas propias. No edita `TableroEquipo`.

| Etapa | Tarjeta | Oficio | Qué se ve |
|---|---|---|---|
| ① Leer | Lector | «Lee tu correo de bienvenida» | Servicio, plan, monto y fecha del cobro |
| ② Buscar | Detective | «Encuentra dónde se cancela» | Abre la página de ayuda, elige el enlace para cancelar y descarta el de pausa. Rótulo: **«Servicio de demostración»** |
| ③ Escribir | Redactor | «Arma tu solicitud» | Rótulo: **«Solicitud estándar»** |
| ③ Escribir | Revisor | «Comprueba los datos» | Qué comparó. Rótulo: **«Por reglas»** |

Debajo, `HistorialTraspasos` con los mensajes del Coordinador: el cálculo del cobro y del aviso se ve ahí.

Título **«Tu equipo está trabajando»**; bajada «Toma menos de un minuto.»

### 4.2 Falta o hay que corregir la fecha (`error` con `FALTA_FECHA_COBRO`, `COBRO_YA_PASO` o `COBRO_MUY_LEJOS`)

| Elemento | Texto |
|---|---|
| Título | `FALTA_FECHA_COBRO`: **¿Qué día te cobran?** · `COBRO_YA_PASO`: **Ese cobro ya pasó** · `COBRO_MUY_LEJOS`: **Ese cobro está muy lejos** |
| Bajada | Respectivamente: «No encontramos la fecha del cobro en tu captura.» · «Leímos {fecha}. Si está mal, corrígela.» · «Leímos {fecha}. Por ahora solo avisamos cobros de los próximos 30 días. Si está mal, corrígela.» |
| Campo | Fecha. Mínimo: hoy **en México**; máximo: hoy + 30 días. Los dos límites se calculan con la hora del servidor, no con la del teléfono |
| Botón principal | `CalendarCheck` **Continuar** (llama a `procesar` con la fecha) |
| Enlace | `ImageUp` **Subir otra captura** · en `COBRO_YA_PASO`, además `ReceiptText` **Hacer un reclamo** (va a `/`) |

### 4.3 Vigilando (`vigilando`)

| Elemento | Texto |
|---|---|
| Título | **Listo. Te avisamos el {día del aviso}.** |
| Rótulo de demo (si `aviso.adelantado`) | ⏩ **Tiempo adelantado para demo: {N} segundos.** En la vida real: el {día real del aviso}, un día antes del cobro. |
| Bloque «Lo que entendimos» | Servicio · Plan · Cobro: {monto} · Día del cobro: {fecha}. Origen de la fecha: «Fecha que tú indicaste» o «Calculada: {inicio} + {n} días de prueba». Enlace **«¿Algo está mal? Empieza de nuevo»** |
| Línea de tiempo | ✓ **Hoy** — Registrada · ⏳ **{día del aviso}** — Te avisamos, con la cancelación lista · ○ **{día del cobro}** — {servicio} cobra {monto} |
| Nota del aviso | Con correo programado: «Te escribimos a {correo}.» · Sin correo (`aviso.correo = null`): «En la demostración no enviamos el aviso a este correo. Guarda el enlace y vuelve ese día.» · Con `fallo`: «No pudimos programar el correo. Guarda el enlace y vuelve ese día.» |
| Bloque plegado «Lo que dejamos preparado» | Dónde se cancela (4.5) y la solicitud en `HojaCarta` |
| Enlace | `Zap` **Decidir ahora** (lleva a 4.4 sin esperar) |
| Pie | Guarda este enlace: {url} · `Copy` **Copiar enlace** |

### 4.4 Tú decides (`toca_decidir`, o `vigilando` con «Decidir ahora»)

| Elemento | Texto |
|---|---|
| Título | Según el día del cobro comparado con hoy **en México**: hoy → **Hoy {servicio} te cobra {monto}.** · mañana → **Mañana {servicio} te cobra {monto}.** · después → **El {fecha} {servicio} te cobra {monto}.** · ya pasó → **{servicio} iba a cobrarte {monto} el {fecha}.** Sin monto, se omite «{monto}» |
| Bajada | Antes del cobro: «¿Qué hacemos con tu suscripción?» · Si ya pasó: «Todavía puedes pedir la cancelación para que no te cobren otra vez.» |
| Rótulo de demo (si `aviso.adelantado`) | ⏩ **Tiempo adelantado para demo: {N} segundos.** |
| Botón 1 | `X` **Cancelar** |
| Botón 2 | `Check` **Mantener** |
| Bajo los botones | Si cancelas, enviamos tu solicitud y te mostramos dónde terminar la cancelación en tu cuenta. |
| Aviso de demostración | 🧪 **Modo demostración:** la solicitud se envía a un buzón de prueba, no al servicio. |
| Bloque plegado | **Ver la solicitud** (`HojaCarta`) y **Dónde se cancela** |

Al tocar **Cancelar**: los dos botones se apagan de inmediato y aparecen dos líneas: **Enviando tu solicitud** · **Preparando los pasos**.

Al tocar **Mantener**: los dos botones se apagan y pasa a 4.6.

Respuestas:

- `409 ENVIO_EN_CURSO`: «Estamos en eso.» y se lee el registro a los 2 s.
- `409 DECISION_YA_TOMADA`: se lee el registro. Si quedó un «Cancelar» a medias: «Estamos terminando de enviar tu solicitud.» y botón `RotateCw` **Terminar envío** (repite «Cancelar»). «Mantener» ya no se ofrece.
- `502 CORREO_FALLO`: «No pudimos completar el paso. Inténtalo de nuevo.» y botón **Intentar de nuevo**, con la misma opción.

### 4.5 Solicitud enviada (`solicitud_enviada`)

| Elemento | Texto |
|---|---|
| Título | **Solicitud enviada. Falta cancelar en tu cuenta.** |
| Bajada | Nosotros no entramos a tu cuenta. Termina la cancelación aquí: |
| Botón principal | `ExternalLink` **Ir a cancelar** (abre `urlCancelacion` en otra pestaña) |
| Bloque «Dónde se cancela» | **Página:** {dominio} · 🧪 **Servicio de demostración: esta página de ayuda la publicamos nosotros.** · Con `origen = pagina`: **Lo confirmamos en:** {fuente}. Con `origen = directorio`: **De nuestro directorio.** Plegado: «Lo que descartamos» |
| Pasos | Lista numerada. Si son generales: «Pasos generales: no pudimos confirmar los de {servicio}.» |
| Tarjeta del correo | **Para:** {destino} · **Asunto:** {asunto} · **Te responden a:** {correo} |
| Solicitud | `HojaCarta` · `Copy` **Copiar** |
| Enlace | `ReceiptText` **¿Te cobraron igual? Haz un reclamo** (va a `/`, sin datos precargados) |

Variante sin canal (`tipo = no_encontrado`): sin botón «Ir a cancelar». **«No encontramos la página para cancelar {servicio}.»** · «Búscala en tu cuenta, en “Membresía” o “Suscripción”. Te dejamos la solicitud lista para pegarla en su soporte.»

### 4.6 Se mantiene (`mantenida`)

**«Hecho. Mantienes {servicio}.»** · «{servicio} te cobra {monto} el {fecha}.» · `ReceiptText` **¿Te cobraron algo que no era? Haz un reclamo** · `BellRing` **Registrar otra**.

### 4.7 Error (`error`, otros códigos)

Pantalla de error propia con los textos de `02-agentes-y-contratos.md`, sección 7. `CAPTURA_ILEGIBLE` → `ImageUp` **Subir otra captura** · `SIN_REINTENTOS` → **Empezar de nuevo** · otros → `RotateCw` **Intentar de nuevo**.

### 4.8 Registro que no existe

**«No encontramos esta suscripción.»** · `BellRing` **Registrar una**.

## 5. Componentes

Todo lo nuevo vive en `src/components/suscripcion/` y `src/app/(sitio)/suscripcion/`.

| Se usa tal cual, sin editar | Nuevo |
|---|---|
| `SelectorFoto`, `reducirFoto`, `validarInicio`, `reducirEventos`, `HistorialTraspasos`, `HojaCarta`, `BotonCopiar`, `TituloBloque` | `FormularioSuscripcion`, `PantallaSuscripcion`, `TableroSuscripcion`, `TarjetaSuscripcion`, `PantallaFecha`, `PantallaVigilando`, `PantallaDecision`, `PantallaSolicitudEnviada`, `PantallaMantenida`, `PantallaErrorSuscripcion`, `ResumenSuscripcion`, `DondeSeCancela`, `useSuscripcion`, `despertarAviso`, `clienteSuscripcion`, `textosSuscripcion` |

Regla: **ningún componente de reclamos se edita**. Si uno sirve con sus propiedades actuales, se usa; si su texto o su tipo está atado a `Caso` (como las tarjetas, la barra de pasos, el bloque del canal o la línea de tiempo), se escribe el propio en la carpeta nueva. El único archivo existente que cambia es `src/app/(sitio)/page.tsx` (la tarjeta enlace).

## 6. Página de ayuda del servicio ficticio

`src/app/(demo)/demo/cine-demo/ayuda/page.tsx`. Página estática, sin JavaScript de cliente, para que una descarga simple lea todo su texto. Sin logotipos ni marcas reales. Encabezado visible en las tres páginas: **«Página de demostración de Reclamo Listo. Cine Demo no existe.»**

Contenido (texto exacto; el Detective lo lee):

```
Cine Demo · Centro de ayuda
¿Cómo cancelo mi membresía?
Puedes cancelar cuando quieras. Tu prueba gratis sigue activa hasta el último día.
1. Entra a tu cuenta y abre «Membresía».
2. Toca «Cancelar membresía».
3. Confirma con «Finalizar cancelación».
Cancelar membresía: https://<host>/demo/cine-demo/cancelar
¿Prefieres una pausa? Pausar membresía: https://<host>/demo/cine-demo/pausar
```

`/cancelar` y `/pausar` son páginas mínimas con el mismo encabezado y el texto «Aquí cancelarías tu membresía» / «Aquí pausarías tu membresía». El enlace de pausa existe para que el Detective **lo descarte con motivo**.

Qué demuestra y qué no: demuestra que el Detective usa herramientas reales (abre una página pública, elige, descarta y el código comprueba). **No demuestra cobertura de servicios reales**, y ni la pantalla ni la descripción lo afirman.

Estas páginas se publican siempre, también con la bandera apagada: no enlazan a nada.

## 7. Correos

### Aviso a la persona

- **Asunto**: {servicio} te cobra {monto} el {fecha del cobro}
- **Cuerpo**: «Hola, {nombre}. Tu prueba gratis de {servicio} termina el {fecha del cobro}. Ya dejamos lista la cancelación: tú decides.» · botón **Decidir ahora** → `/suscripcion/{id}` · «No cancelamos nada sin ti.»
- El asunto y el cuerpo usan la fecha, no «mañana»: el mismo texto es válido si el correo sale adelantado en la demo o se recupera tarde.
- `to`: la persona. Solo si está en `ALLOWED_RECIPIENTS`.

### Solicitud de cancelación (al tocar «Cancelar»)

- **Asunto**: Solicitud de cancelación de mi suscripción a {servicio}
- **Cuerpo**: primera línea en gris: «[Demostración de Reclamo Listo. Cine Demo es un servicio ficticio. Este correo se envió a un buzón de prueba.]». Luego `textoSolicitud`, con firma («{nombre}», «{correo}»).
- **Adjuntos**: ninguno.
- `to`: `DEMO_INBOX`. `cc`: la persona, si está permitida. `replyTo`: la persona.
