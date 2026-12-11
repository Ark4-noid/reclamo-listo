# 01 · Flujo y pantallas

Dos páginas nuevas y un enlace en el inicio. Mismas reglas de `../05-ui.md`: teléfono (390 px), una columna, «tú», sin jerga, área táctil de 44 px.

- `/suscripcion` — Registrar la suscripción.
- `/suscripcion/[id]` — El registro: una sola página que cambia según el estado.
- `/demo/butaca-play/ayuda` — Página de ayuda del servicio ficticio (sección 6). No es parte del producto.

**Botones con ícono y pocas palabras.** Todo botón lleva un ícono de `lucide-react` (ya instalado) y un texto de una a tres palabras. El ícono nunca va solo.

## 1. Flujo

```mermaid
flowchart TD
  A[Inicio: «Tengo una prueba gratis»] --> B[/suscripcion: captura + nombre + correo/]
  B --> C[El equipo trabaja]
  C -- sin fecha de cobro --> D[Pide la fecha] --> C
  C --> E[Vigilando: «Te avisamos el 18»]
  E -- un día antes del cobro --> F[Decide: Cancelar o Mantener]
  E -- «Decidir ahora» --> F
  F -- Cancelar --> G[Solicitud enviada + enlace + pasos]
  F -- Mantener --> H[Se mantiene]
  G -- «Me cobraron igual» --> R[Flujo de reclamos]
  H -- «Me cobraron igual» --> R
```

## 2. Enlace en el inicio (`/`)

Único cambio en una página existente. Bajo el pie del formulario de reclamos, solo con `SUSCRIPCIONES=1`:

| Elemento | Texto |
|---|---|
| Tarjeta enlace | Ícono `BellRing` · **¿Prueba gratis?** · Te avisamos antes de que te cobren. · `ChevronRight` |

No se cambia ningún texto ni componente del formulario de reclamos.

## 3. Registrar (`/suscripcion`)

Componente nuevo `FormularioSuscripcion`. Reutiliza `SelectorFoto`, `reducirFoto`, `validarInicio` (correo y nombre) y el recuerdo de nombre y correo.

| Elemento | Texto exacto |
|---|---|
| Marca | **Reclamo Listo** · enlace `ArrowLeft` **Reclamos** |
| Título | **¿Prueba gratis? Te avisamos antes de que te cobren.** |
| Bajada | Sube el correo de bienvenida. Un día antes del cobro te avisamos, con la cancelación lista. |
| Paso 1, título | **1. Sube la captura del correo** |
| Botón | `ImageUp` **Subir captura** |
| Captura cargada | Miniatura · `RefreshCw` **Cambiar** |
| Alternativa | Enlace `Type` **Mejor pego el texto** → cuadro de texto. Guía: «Pega aquí el correo de bienvenida o escribe: servicio, monto y fecha del cobro.» |
| Aviso | Guardamos la captura hasta 14 días después del cobro. No escribas contraseñas: no las necesitamos. |
| Paso 2, título | **2. ¿A quién le avisamos?** |
| Campos | **Tu nombre** · **Tu correo** |
| Botón principal | `BellRing` **Avísame antes del cobro** |
| Bajo el botón | No cancelamos nada sin que tú lo decidas. |
| Pie | Reclamo Listo no es un estudio de abogados y esto no es asesoría legal. |

Estados:

- Botón apagado hasta tener captura o texto (15 caracteres o más), nombre y correo válido. Debajo: «Te falta: {lo que falte}».
- Al tocar: **«Enviando…»** y navega a `/suscripcion/{id}`.
- Errores y mantenimiento: igual que en `/`.

## 4. El registro (`/suscripcion/[id]`)

Encabezado: **«Tu suscripción a {servicio}»** (antes de conocerlo: «Tu suscripción»). `BarraPasos` con cuatro pasos: **Registrar · El equipo trabaja · Te avisamos · Tú decides**.

`useSuscripcion(id)` sigue el mismo patrón que `useCaso` (y reutiliza `motorCaso`, `ritmoEventos` y `recordatorio` si sus firmas lo permiten; si no, se copian en la carpeta nueva, sin editarlos):

- `recibido`: llama una vez a `procesar` y sondea.
- `recibido`, `procesando`: sondeo cada 1 s.
- `vigilando`: una lectura programada para la hora del aviso (si faltan 10 minutos o menos) y otra al recuperar el foco.
- Otros estados: sin sondeo.

### 4.1 El equipo trabaja (`recibido`, `procesando`)

`TableroEquipo` tal cual, con los mismos eventos. Título **«Tu equipo está trabajando»**; bajada «Toma menos de un minuto.»

Las tarjetas usan los oficios de este trámite (variante de textos, sección 5):

| Agente | Oficio en este trámite | Qué se ve |
|---|---|---|
| Lector | «Lee tu correo de bienvenida» | Servicio, plan, monto y fecha del cobro |
| Escucha | «Ordena lo que escribiste» | Con texto: lo ordena. Sin texto: «No escribiste nada más. Uso solo la captura.» |
| Derechos | «Calcula cuándo avisarte» | Consulta la ley de cobros recurrentes y calcula el día del aviso. Nota: «Con reglas fijas» |
| Detective | «Encuentra dónde se cancela» | Abre la página de ayuda del servicio, elige el enlace para cancelar y descarta los que no sirven |
| Redactor | «Escribe tu solicitud» | — |
| Revisor | «Cuida el tono y los datos» | Qué comparó |

### 4.2 Falta la fecha (`error` con `FALTA_FECHA_COBRO`)

| Elemento | Texto |
|---|---|
| Título | **¿Qué día te cobran?** |
| Bajada | No encontramos la fecha del cobro en tu captura. Búscala en el correo o en tu cuenta. |
| Campo | Fecha (selector nativo), mínimo: hoy |
| Botón principal | `CalendarCheck` **Continuar** (llama a `procesar` con la fecha) |
| Enlace | `ImageUp` **Subir otra captura** (vuelve a `/suscripcion`) |

### 4.3 Vigilando (`vigilando`)

| Elemento | Texto |
|---|---|
| Título | **Listo. Te avisamos el {fecha del aviso}.** |
| Bloque «Lo que entendimos» | Servicio · Plan · Cobro: {monto} · Día del cobro: {fecha}. Si la fecha la escribió la persona: «Fecha que tú indicaste». Si se calculó: «Calculada: {inicio} + {n} días de prueba». Enlace **«¿Algo está mal? Empieza de nuevo»** |
| Línea de tiempo (`LineaTiempo`) | ✓ **Hoy** — Registrada · ⏳ **{fecha del aviso}** — Te avisamos, con la cancelación lista · ○ **{fecha del cobro}** — {servicio} cobra {monto} |
| Bloque plegado «Lo que dejamos preparado» | Dónde se cancela (sección 4.5, bloque «Dónde se cancela») y la solicitud en `HojaCarta` |
| Nota (si el correo no está permitido en la demo) | En la demostración no enviamos el aviso a este correo. Guarda el enlace y vuelve ese día. |
| Enlace | `Zap` **Decidir ahora** (lleva a 4.4 sin esperar) |
| Pie | Guarda este enlace: {url} · `Copy` **Copiar enlace** |

Cuando llega la hora con la página abierta, pasa sola a 4.4.

### 4.4 Tú decides (`toca_decidir`)

Es la pantalla del video. Dos botones grandes, lado a lado.

| Elemento | Texto |
|---|---|
| Título | **Mañana {servicio} te cobra {monto}.** (si el cobro es hoy: «Hoy…»; si ya pasó: «{servicio} cobraba {monto} el {fecha}.») |
| Bajada | Tu prueba gratis termina el {fecha del cobro}. ¿Qué hacemos? |
| Botón 1 (rojo suave) | `X` **Cancelar** |
| Botón 2 (acento) | `Check` **Mantener** |
| Bajo los botones | Si cancelas, enviamos tu solicitud escrita y te mostramos dónde terminarla en tu cuenta. |
| Aviso de demostración | 🧪 **Modo demostración:** la solicitud se envía a un buzón de prueba, no al servicio. |
| Bloque plegado | **Ver la solicitud** (`HojaCarta`) y **Dónde se cancela** |
| Aviso legal | Texto completo de `../04-base-legal.md`, sección 1 |

Al tocar **Cancelar**: los dos botones se apagan de inmediato y aparece `PasosEnvio` con dos líneas: **Enviando tu solicitud** · **Preparando los pasos**. Respuestas: las mismas de «Aprobar y enviar» (`ENVIO_EN_CURSO`, `ESTADO_INVALIDO`, `CORREO_FALLO` con **Intentar de nuevo**).

Al tocar **Mantener**: pasa a 4.6 sin confirmación adicional.

### 4.5 Solicitud enviada (`solicitud_enviada`)

| Elemento | Texto |
|---|---|
| Título | **Solicitud enviada. Falta un paso tuyo.** |
| Bajada | Nosotros no entramos a tu cuenta. Termina la cancelación aquí: |
| Botón principal | `ExternalLink` **Ir a cancelar** (abre `urlCancelacion` en otra pestaña) |
| Bloque «Dónde se cancela» | `BloqueCanal` con variante: **Página oficial:** {dominio}. Con `origen = pagina`: **Lo confirmamos en:** {fuente}. Con `origen = directorio`: **De nuestro directorio, verificado el {fecha}**. Plegado: «Lo que descartamos» |
| Pasos | Lista numerada de `pasos`. Si son generales: nota «Pasos generales: no pudimos confirmar los de {servicio}.» |
| Tarjeta del correo | **Para:** {destino} · **Asunto:** {asunto} · **Te responden a:** {correo} |
| Solicitud | `HojaCarta` · `Copy` **Copiar** |
| Nota | Guarda el correo de confirmación que te mande {servicio}. |
| Enlace | `ReceiptText` **Me cobraron igual** (sección 4.8) |

Variante sin canal (`tipo = no_encontrado`): sin botón «Ir a cancelar». Texto: **«No encontramos la página oficial para cancelar {servicio}.»** · «Búscala en tu cuenta, en “Membresía” o “Suscripción”. Te dejamos la solicitud lista para pegarla en su soporte.»

### 4.6 Se mantiene (`mantenida`)

**«Hecho. Mantienes {servicio}.»** · «{servicio} te cobra {monto} el {fecha}.» · Enlace `ReceiptText` **Me cobraron algo que no era** (4.8) · `BellRing` **Registrar otra**.

### 4.7 Error (`error`)

`PantallaError` con los textos de los códigos nuevos (`02-agentes-y-contratos.md`, sección 8). Botón principal: `CAPTURA_ILEGIBLE` → `ImageUp` **Subir otra captura** · `COBRO_YA_PASO` → `ReceiptText` **Hacer un reclamo** · `SIN_REINTENTOS` → **Empezar de nuevo** · otros → `RotateCw` **Intentar de nuevo**.

### 4.8 Conversión a reclamo

No hay ruta nueva. El enlace guarda un borrador con `borrador.ts` y navega a `/`:

> «El {fecha del cobro} {servicio} me cobró {monto} por una suscripción que no quería mantener. {Si hubo solicitud: Pedí la cancelación el {fecha de la solicitud}.} Quiero que me devuelvan el dinero.»

La persona sube la captura del cobro como comprobante y sigue el flujo de reclamos sin cambios. Limitación conocida y dicha en `04-riesgos.md` (RS9): el flujo de reclamos trata los servicios como «fuera de alcance» y entrega una carta simple, sin artículos.

### 4.9 Registro que no existe

**«No encontramos esta suscripción.»** · `BellRing` **Registrar una**.

## 5. Componentes

Todo lo nuevo vive en `src/components/suscripcion/` y `src/app/(sitio)/suscripcion/`.

| Componente | Estado |
|---|---|
| `SelectorFoto`, `BarraPasos`, `TableroEquipo`, `EtapaEquipo`, `TarjetaAgente`, `HistorialTraspasos`, `HojaCarta`, `BloqueCanal`, `LineaTiempo`, `PasosEnvio`, `BotonCopiar`, `PantallaError`, `TituloBloque` | **Se reutilizan** |
| `FormularioSuscripcion`, `PantallaSuscripcion`, `PantallaVigilando`, `PantallaDecision`, `PantallaSolicitudEnviada`, `PantallaMantenida`, `PantallaFaltaFecha`, `ResumenSuscripcion`, `PasosCancelacion`, `useSuscripcion`, `clienteSuscripcion`, `textosSuscripcion` | **Nuevos** |

Cambios permitidos en componentes existentes, todos opcionales y con valor por defecto igual al comportamiento actual:

1. `TableroEquipo`, `EtapaEquipo`, `TarjetaAgente`: propiedad opcional `oficios?: Record<AgenteConTarjeta, string>` para los oficios de este trámite. Sin ella, se ven los de hoy.
2. `BarraPasos`: si hoy tiene los pasos fijos, propiedad opcional `pasos?: string[]`.
3. `BloqueCanal` y `LineaTiempo`: si están atados al tipo `Caso`, **no se editan**: se crea la versión propia en la carpeta nueva.

Regla: si reutilizar exige cambiar el comportamiento de un componente de reclamos, se copia. Ninguna prueba existente de `src/components` puede cambiar.

## 6. Página de ayuda del servicio ficticio

`src/app/(demo)/demo/butaca-play/ayuda/page.tsx`. Página estática, sin JavaScript de cliente, para que una descarga simple lea todo su texto (lo que con Coppel no ocurre). Sin logotipos ni marcas reales. Encabezado visible: **«Página de demostración de Reclamo Listo. Butaca Play no existe.»**

Contenido (texto exacto; el Detective lo lee):

```
Butaca Play · Centro de ayuda
¿Cómo cancelo mi membresía?
Puedes cancelar cuando quieras. Tu prueba gratis sigue activa hasta el último día.
1. Entra a tu cuenta y abre «Membresía».
2. Toca «Cancelar membresía».
3. Confirma con «Finalizar cancelación».
Cancelar membresía: https://<host>/demo/butaca-play/cancelar
¿Prefieres una pausa? Pausar membresía: https://<host>/demo/butaca-play/pausar
Soporte: soporte@butacaplay.example
```

`/demo/butaca-play/cancelar` y `/pausar` son páginas mínimas con el mismo aviso de demostración y el texto «Aquí cancelarías tu membresía» / «Aquí pausarías tu membresía». El enlace de pausa existe para que el Detective **lo descarte con motivo** («pausa la membresía, no la cancela»).

Esta página se publica **siempre**, también con `SUSCRIPCIONES` apagada: no enlaza a nada y debe estar en producción antes de la primera corrida real.

## 7. Correos

### Aviso a la persona (un día antes)

- **Asunto**: Mañana {servicio} te cobra {monto}
- **Cuerpo**: «Hola, {nombre}. Tu prueba gratis de {servicio} termina el {fecha}. Ya dejamos lista la cancelación: tú decides.» · botón **Decidir ahora** → `/suscripcion/{id}` · «No cancelamos nada sin ti.»

### Solicitud de cancelación (al tocar «Cancelar»)

- **Asunto**: el de la solicitud («Solicitud de cancelación de mi suscripción a {servicio}»).
- **Cuerpo**: primera línea en gris: «[Demostración de Reclamo Listo. Canal real encontrado: {canal}. Este correo se envió a un buzón de prueba.]». Luego `textoSolicitud`, con firma («{nombre}», «{correo}»).
- **Adjuntos**: ninguno. La captura no se adjunta: puede mostrar datos de pago.
- `to`: `DEMO_INBOX`. `cc`: la persona, si está permitida. `replyTo`: la persona.
