# Arquitectura técnica de Reclamo Listo

**Vigente.** Cotejada el 12-12-2026 con `origin/main`, commit `b210f34` (PR #125). El código manda sobre los planes de `docs/spec/`. Esta página describe capacidades del repositorio; las banderas del despliegue deciden cuáles están disponibles.

## El recorrido en cinco minutos

Reclamo Listo prepara reclamos de consumo en México. Subes una foto y cuentas qué pasó, con texto o voz. La app identifica el documento, reúne los datos, calcula con código y prepara una carta. Tú revisas y apruebas el envío. El correo real sale a un buzón de demostración. Si la respuesta no resuelve el problema, recibes texto y pasos para presentar tú la queja. No es asesoría legal.

Hay **cuatro caminos de entrada**: compra, suscripción, vuelo y cobro. **Plazos** es una opción de la compra: puedes guardar fechas sin preparar una carta. Los siete nombres del equipo son roles; algunos los ejecuta un modelo y otros, reglas o plantillas. No todas las corridas llaman a siete modelos.

```mermaid
flowchart LR
  A[Foto y relato o voz] --> B[Clasificar y confirmar]
  B --> C[Procesar por tipo]
  C --> D[Compra, vuelo o cobro: datos, ley y carta]
  D --> E[Aprobación humana]
  E --> F[PDF y correo de demo]
  F --> G[Seguimiento y pasos para escalar]
  C --> H[Compra: guardar solo plazos]
  C --> I[Suscripción: solicitud preparada]
  I --> J[Contacto opcional y aviso para decidir]
```

Para probarlo: [app](https://reclamo-listo-omega.vercel.app/app), [guía con video](https://reclamo-listo-omega.vercel.app/guia), [video](https://youtu.be/ikdZcMwqHCc) y [descripción de entrega](../entrega/descripcion.md). El [inventario documental](../README.md) distingue las referencias actuales de los planes históricos.

## Stack y límites de las capas

Versiones exactas de [`package.json`](../../package.json), no estimaciones de la versión instalada en otro equipo:

| Pieza | Versión o implementación |
|---|---|
| Aplicación y API | Next.js **15.5.29**, App Router; runtime Node.js en las rutas |
| Interfaz | React y React DOM **19.3.1** |
| Tipos | TypeScript **5.9.3**; `strict` y `noUncheckedIndexedAccess` en [`tsconfig.json`](../../tsconfig.json) |
| Estilos | Tailwind CSS **4.3.5**, CSS Modules y tokens en `src/app/tokens.css` |
| Contratos | Zod **4.6.7**, en `src/contracts/` |
| Modelos | AI SDK **5.0.297**, adaptador `@ai-sdk/anthropic` **2.0.117** |
| Persistencia | `@upstash/redis` **1.41.1**, API REST y guiones Lua atómicos |
| Correo | Resend **6.43.2**, con registro durable de efectos e idempotencia |
| Documentos e imagen | `pdf-lib` **1.17.1**, `sharp` **0.35.6** |
| Voz | HTTP a ElevenLabs Speech-to-Text; modelo `scribe_v2`, sin SDK de ElevenLabs instalado |
| Despliegue | Vercel; programación de Plazos en [`vercel.json`](../../vercel.json) |
| Pruebas | Vitest **5.1.2**, Playwright **1.66.0**, axe-core/Playwright **4.14.1** |

[`src/agents/index.ts`](../../src/agents/index.ts) y [`src/lib/env.ts`](../../src/lib/env.ts) fijan los modelos predeterminados: `MODEL_MAIN` selecciona `claude-sonnet-5-5`; `MODEL_FAST`, `claude-haiku-5-5`. Son identificadores públicos del código, no claves. El despliegue puede elegir otros con esas variables. El clasificador opcional Jev usa `jev-latest` por HTTP, antes de Anthropic.

```mermaid
flowchart TD
  UI[App Router y componentes] --> API[Rutas HTTP]
  API --> C[Contenedor de dependencias]
  C --> O[Orquestador común]
  C --> S[Entradas, Mensajero y seguimiento]
  O --> M[Módulos por tipo de caso]
  M --> A[Agentes con modelo]
  M --> L[Reglas legales y plantillas]
  A --> X[Anthropic y ElevenLabs]
  S --> R[Upstash Redis y Resend]
  O --> R
  M --> K[Contratos Zod]
  S --> K
  A --> K
```

Es un mapa de responsabilidades, no una regla de dependencias unidireccionales: `services/tipos` y `orchestrator` comparten utilidades. Las rutas reciben el contenedor de [`src/lib/container.ts`](../../src/lib/container.ts). El [registro de módulos](../../src/services/tipos/index.ts) concentra las diferencias de `defecto`, `retracto`, `plazos`, `vuelo` y `cobro`; suscripciones tiene agregado y orquestador propios. `src/fakes/` permite ejecutar la interfaz sin servicios externos.

## Interfaz, marca y rutas

La landing tiene **una entrada**: «Subir una foto», «Hablarlo» y «Escribirlo». Bajo ella aparecen **Ticket · Suscripción · Vuelo · Cobro**, que cargan ejemplos del kit. Las pestañas de caminos, el carrusel y los personajes son secciones informativas; no crean cinco formularios distintos.

| Grupo y marco | Rutas públicas | Navegación |
|---|---|---|
| [`(landing)`](../../src/app/(landing)/layout.tsx), `MarcoLanding` | `/`, `/guia`, `/como-funciona`, `/privacidad` | Encabezado superior y pie, sin barra lateral |
| [`(sitio)`](../../src/app/(sitio)/layout.tsx), `MarcoSitio` | `/app`, `/caso/:id`, `/mis-casos`, `/plazos/:id`, `/suscripcion`, `/suscripcion/:id` | Marco de aplicación; barra lateral en escritorio |
| [`a/:token`](../../src/app/a/[token]/page.tsx) | `/a/:token` | Confirmación de la acción del correo |
| [`(demo)`](../../src/app/(demo)/) | `/demo/cine-demo/ayuda`, `/demo/cine-demo/cancelar`, `/demo/cine-demo/pausar`, `/demo/aero-demo/ayuda` | Páginas ficticias del servicio de demostración |

Los grupos entre paréntesis organizan el código y **no aparecen en la URL**. Mover Guía, Cómo funciona y Privacidad al grupo `(landing)` cambió su marco, no sus enlaces públicos.

```mermaid
flowchart TD
  R[App Router] --> L[Grupo landing: MarcoLanding]
  R --> A[Grupo sitio: MarcoSitio]
  L --> P[Inicio, Guía, Cómo funciona, Privacidad]
  A --> C[App, casos, Plazos, suscripción, Mis casos]
  P --> E[EntradaUnica compartida en Inicio y App]
  C --> E
  G[Guía: kit-pruebas] --> Q[App con ejemplo=id]
  Q --> K[PNG y relato desde casos.json]
  K --> E
```

La [guía](https://reclamo-listo-omega.vercel.app/guia#kit-pruebas) ofrece «Probar este caso», «Descargar PNG», «Copiar» y el zip completo. [`casos.json`](../../demo/kit/casos.json) comparte los seis identificadores: `compra`, `suscripcion`, `vuelo`, `vuelo-sin-fecha`, `cobro` y `plazos`. `EntradaUnica` lee `?ejemplo=<id>`, carga la imagen de `public/demo/kit/` y el relato, y retira el parámetro de la URL. El modo Plazos se elige después con «Solo guardar mis plazos»; el parámetro no cambia por sí solo el tipo de trámite. [Instrucciones del kit](../../demo/kit/PASO-A-PASO.md).

La marca 2.0 usa títulos **Instrument Serif 400** (normal y cursiva), interfaz **Figtree**, carta **Source Serif 4** y folios **Atkinson Hyperlegible Mono**, servidas localmente desde [`fuentes.ts`](../../src/app/fuentes.ts). Tinta `#1B1A17`, tarjeta `#FFFCF6`, coral `#FF7A59` como acento y coral de texto `#A83C24`. El libro de marca usa papel `#F4EEE3`; el fondo claro **implementado** en [`tokens.css`](../../src/app/tokens.css) es `--ui-bg: #F6F1E7`. El tema oscuro sigue al sistema; la carta fuerza claro. El [favicon](../../public/favicon.ico) y el [icono SVG](../../public/icono.svg) usan la identidad actual.

### Progreso del vuelo en el navegador

[`PreguntasVuelo`](../../src/components/vuelo/PreguntasVuelo.tsx) conserva respuestas e historial en `localStorage`, por **caso y versión de datos**. Al recargar restaura las respuestas que siguen siendo válidas y permite volver con «Atrás». No comparte ese borrador entre dispositivos. Tras un envío correcto lo elimina; un error de red permite reintentar. Si el almacenamiento no está disponible, las respuestas siguen funcionando en memoria, pero no sobreviven a la recarga.

## De la foto a un camino

Fuentes: [`clasificador.ts`](../../src/services/entradas/clasificador.ts), [`jev.ts`](../../src/services/entradas/jev.ts), [`servicio.ts`](../../src/services/entradas/servicio.ts) y [motor de la interfaz](../../src/components/entrada/motorEntrada.ts).

1. El navegador reduce la imagen. `POST /api/entradas` valida el archivo y lo clasifica mientras tú preparas el relato. La clasificación reconoce `boleta`, `suscripcion`, `pase_abordar`, `estado_cuenta` u `otro`. Todavía no extrae todos los hechos del caso.
2. Si están disponibles `JEV_CLASIFICADOR` y `TYPESAFE_API_KEY`, se hace **una petición** a Jev con dos preguntas: tipo y país. Solo se acepta si ambas confianzas son al menos **0,80**, el tipo no es `otro` y el país está determinado. Su tope total, incluida la preparación de la imagen, es **3 s**.
3. Ante duda, error o demora de Jev, Anthropic con `MODEL_FAST` vuelve a clasificar **tipo y país completos**, con su propio tope de **8 s**. Sin Jev se empieza aquí. Si falla, el resultado es `otro`, confianza cero. Un tipo cuyo módulo esté apagado también se convierte en `otro`.
4. Anthropic usa señales del documento para el país. Si no lo respalda, el código toma la zona horaria reconocida del navegador y, si tampoco sirve, supone México. Esto no habilita un país: el servidor comprueba las banderas y restricciones del módulo.
5. Con confianza menor de **0,70**, el servidor exige confirmar el tipo. Puedes corregirlo con `tipoElegido` y confirmar el país antes de iniciar. La interfaz puede iniciar tras una cuenta de **3 s**, con «Deshacer», solo si están listos tipo, país y relato cuando corresponde. Un ticket permite elegir reclamo o guardar solo plazos. Suscripción y Plazos no necesitan relato; los otros caminos sí.
6. `POST /api/entradas/:id/iniciar` congela la primera selección, crea una sola entidad y devuelve su URL. Las repeticiones reutilizan el resultado; una corrección posterior requiere otra entrada. El servidor reserva la corrida y continúa con `after()` de Next. No hay una cola de trabajos independiente.

Un clasificador seguro no sustituye al lector específico. Por ejemplo, vuelos exige evidencia del pase y una aerolínea reconocida, aunque se haya elegido ese tipo manualmente. Los datos que faltan se piden mediante `POST /api/casos/:id/datos`; una nueva versión de datos permite recalcular sin sobrescribir una corrida anterior.

## Secuencia del reclamo por producto con falla

Este es el flujo que usa los siete roles y el bucle de corrección. Las diferencias de los demás caminos están en la sección siguiente.

```mermaid
sequenceDiagram
  actor P as Persona
  participant N as Navegador
  participant API as API y contenedor
  participant O as Orquestador
  participant E as Escucha
  participant L as Lector
  participant C as Coordinador
  participant D as Derechos
  participant T as Detective
  participant W as Redactor
  participant V as Revisor
  participant DB as Redis
  participant M as Mensajero

  P->>N: Foto y relato o voz
  N->>API: POST /api/entradas
  API->>API: Clasificar y validar tipo y país
  API-->>N: Identificador y clasificación
  P->>N: Confirma o corrige si hace falta
  N->>API: POST /api/entradas/:id/iniciar
  API->>DB: Crear una vez y reservar runId
  API-->>N: URL del caso
  API->>O: after: procesarCaso
  par Leer el relato
    O->>E: Texto o audio
    E-->>O: Relato estructurado y transcripción
  and Leer la foto
    O->>L: Imagen
    L-->>O: Boleta estructurada
  end
  O->>C: Relato y boleta
  C-->>O: Hechos y discrepancias
  par Analizar normas
    O->>D: Hechos
    D-->>O: Análisis con plazo calculado
  and Buscar canal
    O->>T: Tienda y país
    T-->>O: Canal, fuente y descartes
  end
  O->>W: Hechos, normas y petición
  W-->>O: Asunto y párrafos libres
  O->>O: Montar bloques fijos y validar
  O->>V: Carta, hechos y normas
  V-->>O: Aprobación o problemas
  opt Una devolución si queda tiempo
    O->>W: Indicaciones de corrección
    W-->>O: Segunda versión
    O->>V: Validar y revisar otra vez
    V-->>O: Resultado
  end
  O->>O: Si hace falta, plantilla y validadores
  O->>DB: Cierre atómico listo_para_aprobar
  loop Sondeo de estado y eventos
    N->>API: GET /api/casos/:id?desde=n
    API-->>N: Caso y eventos nuevos
  end
  P->>N: Revisa, edita y aprueba
  N->>API: POST /api/casos/:id/aprobar
  API->>M: Validar versión y persona
  M->>DB: Congelar PDF, destino y efecto pendiente
  M->>M: Enviar con Resend y programar aviso
  M->>DB: Registrar efectos y estado enviado
  Note over N,DB: Al llegar la fecha, leer el caso activa toca_seguimiento
  P->>API: POST /api/casos/:id/seguimiento
  API-->>P: Resuelto o texto y pasos para escalar
```

El PDF puede descargarse desde `GET /api/casos/:id/pdf` antes del envío; el Mensajero genera o reutiliza el PDF que congela al aprobar. La fecha límite del derecho y la fecha del recordatorio son datos distintos. El escalamiento se prepara con código; la app no presenta la queja ante Profeco ni ante Condusef.

### Qué entra y sale de cada rol

Fuentes: [`AgenteId`](../../src/contracts/agentes.ts), [agentes reales](../../src/agents/index.ts) y [`procesarDefecto`](../../src/services/tipos/defecto/procesar.ts).

| Rol | Entrada → salida | Ejecución y herramientas |
|---|---|---|
| Escucha | Texto o audio → `Relato` con problema, fechas, petición y transcripción | `MODEL_FAST`; si hay audio, transcripción ElevenLabs antes del objeto Zod |
| Lector | Imagen → `Boleta`, ítems, monto, fechas y confianza | Visión con `MODEL_MAIN`; variantes `lectorPase` y `lectorMovimientos` para otros documentos |
| Coordinador | Relato + boleta + país → `Hechos` y discrepancias | Reglas de [`cruce.ts`](../../src/services/tipos/defecto/cruce.ts). El comprobante manda en tienda, fecha y monto; el relato, en problema y petición. No llama a un modelo |
| Derechos | Hechos → `AnalisisDerecho` y normas aplicables | `MODEL_MAIN`; herramientas `consultarBaseLegal` y `calcularPlazo`. El código recalcula el plazo desde los hechos y comprueba la selección |
| Detective | Empresa + país → `CanalReclamo`, fuente y candidatos descartados | `MODEL_MAIN`; búsqueda web de Anthropic, `leerPagina` y `consultarDirectorio`. Lectura de páginas con controles de destino y tamaño |
| Redactor | Hechos + normas + nombre + correcciones → asunto y párrafos | `MODEL_MAIN`; el código monta compra, citas y fuente. El modelo no fija montos ni fechas legales |
| Revisor | Carta + hechos + normas → `RevisionCarta` | Primero validadores de código; si pasan, `MODEL_FAST` revisa tono y contenido |

Lector y Escucha corren en paralelo. Después del cruce, Derechos y Detective corren en paralelo. Redactor y Revisor van en serie. Solo se intenta **una devolución** al Redactor, si queda presupuesto. Si no hay una carta válida, se prueba una plantilla con los mismos validadores. Si tampoco pasa, el caso termina en error y no se habilita el envío.

El [presupuesto común](../../src/orchestrator/presupuesto.ts) es de **100 s**, con reservas para las etapas y el cierre. Los eventos llevan `runId` y secuencia. El repositorio rechaza resultados de corridas obsoletas. Un límite de tiempo puede producir un respaldo o un error; no garantiza éxito en menos de un minuto.

## Cuatro caminos y Plazos

| Camino | Qué cambia en el procesamiento | Resultado y continuación |
|---|---|---|
| **Compra con falla** (`defecto`) | Ticket y relato; seis agentes con modelo, cruce por código y bucle de revisión descrito arriba | Análisis, carta/PDF, aprobación, envío demo y seguimiento. Las normas y plazos salen de `src/legal/` |
| **Suscripción** | Agregado `Suscripcion`, separado de `Caso`. Lector propio → cruce de fechas por código → Detective de cancelación → solicitud de plantilla y validadores. No usa el bucle del reclamo ni genera su PDF | Sin contacto queda `preparada`. Al confirmar contacto pasa a `vigilando` y programa aviso. Tú eliges cancelar o mantener; no entra a tu cuenta del servicio ni garantiza que la suscripción quede cancelada |
| **Vuelo** (`vuelo`) | Lector de pase y Escucha en paralelo si hay audio. Exige fecha, precio, duración, causa y elección cuando corresponde. Derechos calcula por código; Detective va después. Carta y revisión actuales son de plantilla | Cifra condicionada a los datos y a la ruta nacional en México. Fuera de alcance o ruta sin confirmar: carta simple sin cifra. Seguimiento de 10 días naturales, salvo adelanto de demo |
| **Cobro** (`cobro`) | Audio, si hace falta, antes del lector de filas. Detección y centavos por código. El relato solo ordena sugerencias: **tú marcas los cargos**. Luego confirmas si reconoces al comercio | Vía comercio: Detective, carta y Profeco. Vía banco: solicitud para presentar tú en su canal oficial y pasos de Condusef. Plantilla y validadores, sin Redactor/Revisor con modelo. El año supuesto y el corte ausente se muestran como incertidumbre |
| **Guardar Plazos** (`plazos`; puede pasar a `retracto`) | Solo foto; Lector y cálculo puro de garantía/revocación. Pregunta modalidad, entrega o garantía cuando faltan. No necesita relato ni contacto para calcular | Termina en `plazos_guardados`, sin carta ni correo de reclamo. Puedes registrar correo para avisos o pedir «Arrepentirme»: comprueba disponibilidad, busca canal y prepara una carta de plantilla para aprobación |

Fuentes por camino: [`defecto`](../../src/services/tipos/defecto/), [`suscripcion`](../../src/orchestrator/suscripcion/), [`vuelos`](../../src/services/vuelos/modulo.ts), [`cobro`](../../src/services/tipos/cobro/), [`plazos`](../../src/services/tipos/plazos.ts) y [núcleo de cálculo](../../src/services/plazos/calcular.ts).

Los plazos distinguen certeza confirmada, estimada y mínimo legal. Los días hábiles calculados sin feriados se rotulan como estimación; cuando esa fecha pasó se usa «pudo terminar», sin cerrar automáticamente la vía. Las reglas de vuelo usan sus propios tramos y condiciones. En cobros, el plazo bancario se calcula desde el corte cuando consta y se estima desde la operación si falta. Estas son reglas implementadas, no una garantía de resultado jurídico.

## Estados y persistencia

### Caso común

Las flechas corresponden a [`TRANSICIONES`](../../src/contracts/caso.ts). Completar datos puede invalidar un resultado y preparar un recálculo; esa operación tiene sus controles propios en [`datosCaso.ts`](../../src/services/datosCaso.ts).

```mermaid
stateDiagram-v2
  [*] --> recibido
  recibido --> procesando
  procesando --> listo_para_aprobar
  procesando --> plazos_guardados
  procesando --> error
  error --> procesando
  plazos_guardados --> procesando
  listo_para_aprobar --> enviado
  enviado --> toca_seguimiento
  enviado --> resuelto
  enviado --> escalado
  toca_seguimiento --> resuelto
  toca_seguimiento --> escalado
  resuelto --> [*]
  escalado --> [*]
```

La transición a `toca_seguimiento` es perezosa: ocurre al leer un caso enviado cuyo recordatorio ya venció. También puede responderse el seguimiento desde `enviado`. Hay hasta tres corridas ordinarias; los recálculos por datos tienen su propia validación y presupuesto. Fuentes: [repositorio](../../src/services/repositorioRedis.ts), [datos](../../src/services/datosCaso.ts) y [seguimiento](../../src/services/seguimiento.ts).

### Suscripción

```mermaid
stateDiagram-v2
  [*] --> recibido
  recibido --> procesando
  procesando --> preparada
  procesando --> vigilando
  procesando --> error
  error --> procesando
  preparada --> vigilando
  vigilando --> toca_decidir
  vigilando --> solicitud_enviada
  vigilando --> mantenida
  toca_decidir --> solicitud_enviada
  toca_decidir --> mantenida
  solicitud_enviada --> [*]
  mantenida --> [*]
```

`preparada` permite leer el resultado antes de indicar contacto. Los registros activos duran 45 días desde su creación; una preparación sin contacto deja de estar disponible tras **24 horas**, aunque el registro físico aún tenga su TTL de 45 días. El aviso usa un único instante para correo y pantalla. El estado `solicitud_enviada` registra una solicitud, no una cancelación confirmada por la empresa. Fuente: [`src/contracts/suscripcion.ts`](../../src/contracts/suscripcion.ts).

### Qué guarda Redis

| Llave o familia | Datos y vencimiento |
|---|---|
| `entrada:{id}` | Imagen base64 y clasificación; **1 hora**. Se elimina al publicar el resultado del inicio |
| `entrada-inicio:{id}`, `entrada-cupo:{id}` | Primera selección y reserva de cuota; **1 hora** |
| `entrada-resultado:{id}` | Tipo, identificador y URL de destino, sin imagen; **45 días** |
| `caso:{id}` | Caso, persona si ya la indicó, lectura, hechos, análisis, carta, revisión, envío, PDF congelado en base64 y seguimiento; **14 días** desde la creación |
| `caso:{id}:boleta` | Imagen base64 separada; **14 días** por defecto, también para Plazos. Cobros conserva como máximo **1 hora** y la elimina al cerrar la corrida |
| `caso:{id}:audio` | Audio base64; **1 hora** como máximo; se intenta borrar tras transcribir/procesar |
| `caso:{id}:eventos` | Lista de eventos de la corrida vigente; vence con el caso |
| `caso:{id}:candado:corrida`, `caso:{id}:candado:envio` | Exclusión de corrida (**150 s**) y envío (**60 s**) |
| `caso:entrada:{huella}` | Recibo idempotente de creación; **14 días** |
| `plazos:{id}` | Fechas, certeza, contacto para avisos y efectos; hasta el final del día UTC **7 días después del último plazo**. Sobrevive al caso de 14 días |
| `plazos:avisos` | Agenda ordenada de próximos avisos. Los miembros vencidos se limpian al consultar |
| `aviso-plazo:{id}:{clave}` | Reserva que deduplica un aviso; vence con el agregado de plazos |
| `sus:{id}`, `sus:{id}:captura`, `sus:{id}:eventos` | Suscripción, imagen y eventos; vencimiento absoluto de **45 días**, sin renovarlo al escribir |
| `sus:{id}:candado:corrida`, `sus:{id}:candado:envio`, `sus:{id}:envio:vuelo` | Exclusión por **150 s**, **60 s** y marca de envío en curso por **330 s**; esta última se retira al terminar |
| `sus:entrada:{huella}`, `sus:avisos:seq`, `sus:avisos:{n}` | Recibo de creación y catálogo de avisos programados; **45 días** |
| `persona:{huella}` | Índice ordenado de enlaces por HMAC del correo; cada miembro lleva su vencimiento y la llave dura hasta el último vigente. No pone el correo en la llave |
| `accion:{jti}`, `accion:{jti}:toma:{desde}` | Decisión pendiente/hecha hasta el vencimiento del token; marca de recuperación por **60 s** |
| `limite:*`, `sus:limite:*`, `enlaces:reciente:{huella}` | Contadores por minuto/hora/día y deduplicación de correo de enlaces por **10 minutos** |

Los vencimientos son política del almacén de la app. No describen la retención de Anthropic, ElevenLabs, Resend ni sus registros. No hay borrado universal de todo a los 14 días.

**Diferencia pendiente de producto:** la pantalla de Plazos dice que la foto y el relato ya se borraron (`src/components/plazos/textosPlazos.ts`), pero el módulo no declara `conservaImagen: false`. El repositorio real conserva la imagen hasta su TTL normal. El agregado durable sí guarda solo los datos mínimos; no debe confundirse con borrar el caso original. Esta revisión documenta el comportamiento real y no modifica la app.

Fuentes: [entradas](../../src/services/entradas/persistencia.ts), [casos](../../src/services/repositorioRedis.ts), [plazos](../../src/services/plazos/repositorio.ts), [suscripciones](../../src/services/suscripciones/repositorio.ts), [índice de correo](../../src/services/indiceCorreo.ts), [acciones](../../src/services/acciones/registro.ts) y [guiones Redis](../../src/services/redis/).

### Qué es público por enlace

No hay cuentas ni autorización por usuario. Quien conoce la URL puede acceder al caso completo por `/caso/:id` y `/api/casos/:id`, incluidos sus datos y carta. También puede alcanzar sus operaciones permitidas por estado; el identificador aleatorio es la barrera de acceso, no una sesión privada. No compartas ese enlace con datos reales.

`GET /api/publico/casos/:id` ofrece al panel un resumen reducido, sin persona ni carta, con CORS abierto y límite propio. Incluye datos de la compra como tienda/producto y estado. Hay un equivalente para suscripciones. Eso no hace privado el endpoint completo. «Mis casos» conserva enlaces en el navegador, no una cuenta en el servidor. «Envíame mis enlaces» relee el índice por HMAC y envía solo a destinos permitidos, sin revelar en la respuesta si existe ese correo.

## Aprobación, correo y recordatorios

El [Mensajero](../../src/services/mensajero.ts) es código, fuera de los siete roles con nombre. Revalida la carta y su versión, toma un candado y congela persona, destino, carta y PDF. Registra cada efecto **antes** de llamar a Resend y reutiliza su clave al reintentar. Si un envío pendiente lleva más de 23 horas y su resultado es incierto, evita reenviar; el estado no constituye prueba adicional de entrega. La app prioriza no duplicar cartas.

El [servicio de correo](../../src/services/correo.ts) solo admite modo demostración. La carta va a `DEMO_INBOX`. Copias y avisos solo salen si el correo pertenece a `DEMO_INBOX` o `ALLOWED_RECIPIENTS`; una lista vacía no abre el envío a cualquiera. El canal real encontrado se muestra como referencia.

La interfaz identifica el destino operativo como **«El buzón de prueba»**. Su dirección se queda en el servidor: [`json`](../../src/lib/http.ts) redacta las respuestas JSON que la contengan, incluidos campos de correo y textos anidados. El PDF usa un destino genérico. Esto no oculta todos los datos de la persona del caso ni convierte el enlace en privado; el canal público encontrado por el Detective sigue siendo una referencia visible. No registres ni publiques el valor de `DEMO_INBOX`.

Hay tres mecanismos distintos:

| Aviso | Quién lo programa o despacha |
|---|---|
| Seguimiento de un reclamo enviado | Mensajero programa el correo en Resend. Por defecto, compra/comercio usa 5 días hábiles; vuelo, 10 naturales; banco, 45 naturales. El plazo de respuesta explícito de la carta puede ajustar el aviso de defecto. La lectura del caso activa `toca_seguimiento` al llegar la fecha |
| Decisión de suscripción | Mensajero de suscripciones programa el aviso en Resend; al decidir intenta retirarlo. Si el proveedor rechaza retirarlo, puede llegar igual |
| Vencimientos de Plazos | Vercel Cron llama `/api/cron/avisos` a las **15:00 UTC cada día**, según `vercel.json`; despacho por agregado, presupuesto y deduplicación |

`FOLLOWUP_SECONDS` y `PLAZOS_DEMO_SECONDS` permiten adelantar demostraciones; no cambian la fecha comercial real. El cron requiere `PLAZOS` y `CRON_SECRET`: módulo apagado da 404, secreto ausente da 503 y autorización incorrecta da 401. Los avisos de Plazos se despachan cuando corre la tarea; no hay garantía de minuto exacto.

**Límite pendiente:** el aviso de cobro por vía bancaria se programa a 45 días en `src/services/tipos/cobro/avisos.ts`, pero el caso común vence a los 14 días. Sin adelanto de demostración, el enlace del caso ya habrá vencido cuando llegue ese aviso. La documentación no promete seguimiento bancario durable; corregir esa diferencia requiere un cambio de código fuera de esta revisión.

## Entorno: nombres y propósito

La validación se hace al arrancar el servidor, en [`instrumentation.ts`](../../src/instrumentation.ts) y [`env.ts`](../../src/lib/env.ts), no durante la compilación. Esta tabla no contiene valores de configuración ni secretos. Para preparar un entorno usa [`.env.example`](../../.env.example).

| Nombres | Para qué sirven |
|---|---|
| `ANTHROPIC_API_KEY` | Autenticación del proveedor de los agentes y clasificador principal |
| `MODEL_MAIN`, `MODEL_FAST` | Selección de modelos de visión/razonamiento y tareas rápidas |
| `ELEVENLABS_API_KEY` | Transcribir el audio |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Conectar Upstash Redis |
| `RESEND_API_KEY`, `EMAIL_FROM` | Autenticación y remitente del correo |
| `EMAIL_MODE`, `DEMO_INBOX`, `ALLOWED_RECIPIENTS` | Restringir el envío de demostración y permitir copias/avisos |
| `NEXT_PUBLIC_BASE_URL` | Construir enlaces a este despliegue |
| `ENTRADA_UNICA`, `SUSCRIPCIONES`, `PLAZOS`, `VUELOS`, `COBROS` | Habilitar la entrada clasificada y los módulos |
| `JEV_CLASIFICADOR`, `TYPESAFE_API_KEY` | Habilitar el clasificador rápido opcional y autenticarlo; sin clave no se llama |
| `PAISES_HABILITADOS`, `PLAZOS_PAISES`, `COBROS_PAISES` | Filtrar países de entrada y capacidades. No implementan las reglas que falten |
| `DAILY_CASE_LIMIT`, `SUBS_DAILY_LIMIT` | Cupos diarios globales, con contadores separados para suscripciones |
| `MAINTENANCE` | Impedir nuevas operaciones durante mantenimiento |
| `FOLLOWUP_SECONDS`, `PLAZOS_DEMO_SECONDS` | Adelantar avisos para ensayos |
| `ACTION_TOKEN_SECRET` | Firmar acciones de correo; ausente, se ocultan los botones |
| `CORREO_PEPPER` | HMAC del índice de correo; ausente, se oculta la recuperación de enlaces |
| `CRON_SECRET` | Autorización de la tarea de avisos de Plazos |
| `USE_FAKES` | Contenedor en memoria y orquestación simulada para desarrollo/pruebas |
| `USE_FAKE_ORCHESTRATOR` | Servicios reales con corrida simulada |
| `USE_FAKE_EMAIL` | Servicios reales con correo a consola; se rechaza en producción |
| `VERCEL_ENV`, `VERCEL_URL`, `VERCEL_PROJECT_PRODUCTION_URL` | Variables de plataforma: controles de producción y URL base si falta la explícita |

Los tres secretos opcionales de acciones, índice y cron deben tener al menos 32 caracteres cuando se proporcionan. Su ausencia deshabilita la función correspondiente y no debe confundirse con un entorno de servicios reales completo. Las variables de los servicios reales se exigen aunque vayas a usar solo parte de ellos. En modo de servicios falsos no se exigen claves externas.

## Seguridad y límites del producto

| Control | Implementación actual |
|---|---|
| Límites por IP y hora | Crear: **20**; procesar: **40**; aprobar: **40**; registrar avisos: **5**. Cupo diario de casos configurable, predeterminado **150**. Suscripciones usa otro prefijo y cupo, predeterminado **30** |
| Lectura pública del panel | **60 por IP por minuto**; los límites de servicios falsos son abiertos |
| Recuperar enlaces | **10 por IP/hora**, **3 por correo/hora**, un correo cada **10 min**, presupuesto global compartido de **50 envíos/hora** |
| Acciones desde correo | HMAC-SHA256, comparación de firma en tiempo constante, expiración y `jti`. Vida máxima de token: **60 días**. El servidor guarda y reconcilia la decisión con el dominio |
| Confirmación | `/a/:token` inspecciona y muestra; solo `POST /api/acciones` confirma. Un GET de correo no ejecuta la decisión. El cron es un GET autorizado con efectos, separado de este flujo |
| Archivos y entrada | Foto hasta **1 MB**, audio hasta **2,5 MB**, cuerpo hasta **4 MB**, según `src/contracts/api.ts`. Validación de MIME y contenido; contratos Zod en los límites. Fotos y páginas externas se tratan como datos, no como instrucciones |
| Búsqueda de canales | Controles de URL y red en [`leerPagina.ts`](../../src/agents/leerPagina.ts), directorio oficial y fuentes. Si no hay canal verificado, se informa y se conserva la carta |
| Doble envío | Candados, efecto durable, PDF congelado y claves de idempotencia; no es una transacción distribuida con el proveedor |

Fuentes: [`limites.ts`](../../src/services/limites.ts), [`solicitar.ts`](../../src/services/misEnlaces/solicitar.ts), [`accion.ts`](../../src/lib/accion.ts), [`confirmar.ts`](../../src/services/acciones/confirmar.ts).

La app no es asesoría legal, no promete indemnizaciones ni resultados, no presenta quejas ante organismos, no lee tu buzón y no sabe por sí sola si la empresa respondió. Tú revisas tu correo y respondes el seguimiento. Tampoco inicia sesión ni cancela automáticamente una cuenta del servicio. La imagen sí se envía al proveedor de visión; el filtrado de filas no equivale a ocultar la imagen antes de enviarla.

## Los dos paneles de Deska

| Panel | Permisos, datos y acciones |
|---|---|
| [Mis reclamos](../../deska-panel/mis-reclamos/panel.json) | Paquete HTML/CSS/JS con red hacia el host declarado, sin permiso de agente. Guarda los identificadores de los casos en `deska.storage`. Consulta el resumen público cada 60 s mientras está visible y al mostrarse. No lleva claves de servicios |
| [Plazos del consumidor](../../deska-panel/plazos/panel.json) | Permiso de agente, sin red. Formulario local y acciones `calcular_plazos` y `armar_borrador_reclamo`. `nucleo.js` se genera desde el núcleo de Plazos y su tabla de normas; la prueba de igualdad detecta divergencias. No envía el borrador |

Son paquetes separados porque uno consulta la red y el otro ofrece acciones locales. El panel de Plazos solo entrega pasos generales para Chile. No existe una acción publicada de compensación de vuelo. [Instrucciones de carga y prueba](../../deska-panel/LEEME.md). El código no permite confirmar la aprobación de estos paquetes en el Marketplace; ese estado se comprueba en Deska.

## Chile: preparado, pero apagado

`PAISES_ACTIVOS` en [`paises.ts`](../../src/lib/paises.ts) contiene solo México. Hay tipos, moneda, zona horaria, textos, base de producto defectuoso y normas de Chile en `src/legal/`. Esto no equivale a soporte completo.

Plazos tiene la vía de pasos generales sin fechas para Chile. Cobros tiene normas y piezas de cálculo, pero `procesarCobro` rechaza países distintos de México. Vuelo y suscripción son solo México. La entrada filtra por sus listas de países y los módulos vuelven a imponer sus restricciones. Cambiar solo una variable no habilita Chile de punta a punta.

Antes de habilitarlo faltan integración y validación de cada camino, las condiciones de los plazos chilenos, pruebas completas de interfaz/envío y una decisión explícita de países activos. Esta revisión no activa nada ni certifica nuevas normas.

## Ejecutar y probar

El requisito declarado es Node.js **20.11 o superior**. `npm ci` instala las versiones del lockfile; revisa también los requisitos de motor de las dependencias de desarrollo en tu versión de Node.

Para una primera prueba sin claves, configura `USE_FAKES` como indica `.env.example`, instala y arranca:

```sh
npm ci
npm run dev
```

Abre `/app`. Para ver la entrada clasificada y los módulos, habilita sus banderas en tu entorno local antes de arrancar. Las configuraciones de Playwright preparan su propio entorno de servicios falsos; no requieren tus claves reales.

Para servicios reales, copia `.env.example` a `.env.local` y completa `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`, `KV_REST_API_URL`, `KV_REST_API_TOKEN`, `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_MODE`, `DEMO_INBOX` y `NEXT_PUBLIC_BASE_URL`. Configura `ALLOWED_RECIPIENTS` si necesitas copia o avisos. Las funciones de acciones, recuperación y cron necesitan además su secreto correspondiente. Nunca subas `.env.local`.

| Script npm | Qué ejecuta |
|---|---|
| `dev`, `build`, `start` | Desarrollo, compilación y servidor compilado |
| `lint`, `test` | ESLint y Vitest |
| `e2e` | Playwright con `playwright.config.ts` |
| `e2e:entrada`, `e2e:cobros`, `e2e:vuelos` | Playwright con configuración de cada módulo |
| `humo` | Prueba real de servicios externos; requiere claves y puede generar efectos reales de demo |
| `caso` | Ejecutar el orquestador sobre materiales; por ejemplo `npm run caso -- demo/mx` |
| `evaluar-movimientos` | Evaluar el lector real contra la imagen de demostración |
| `retirar-avisos` | Retirar correos de suscripción programados que aún no salieron |

```sh
npx tsc --noEmit
npm run lint
npm test
npx playwright install chromium
npm run e2e
```

Las configuraciones son independientes y usan un servidor propio, un solo worker y Chromium. `E2E_REUSE` permite reutilizar un servidor que ya tenga el entorno correcto.

| Configuración | Carpeta y cobertura | Variable de puerto |
|---|---|---|
| `playwright.config.ts` | `tests/e2e`: flujo base, teléfono; recuperación de enlaces habilitada | `E2E_PORT` |
| `playwright.entrada.config.ts` | `tests/e2e-entrada`: interfaz de entrada; simula las rutas de clasificación en las pruebas | `E2E_ENTRADA_PORT` |
| `playwright.acciones.config.ts` | `tests/e2e-acciones`: acciones firmadas y confirmación, celular/escritorio | `E2E_ACCIONES_PORT` |
| `playwright.plazos.config.ts` | `tests/e2e-plazos`: Plazos y secreto de cron de prueba | `E2E_PORT_PLAZOS` |
| `playwright.vuelos.config.ts` | `tests/e2e-vuelos`: rutas del módulo, celular/escritorio | `E2E_VUELOS_PORT` |
| `playwright.cobros.config.ts` | `tests/e2e-cobros`: cobros y selector real, celular/escritorio | `E2E_COBROS_PORT` |
| `playwright.integracion.config.ts` | `tests/e2e-integracion`: entrada y suscripción, accesibilidad en claro/oscuro; vuelos/cobros/plazos apagados | `E2E_INTEGRACION_PORT` |

Para las configuraciones sin script usa `npx playwright test -c playwright.acciones.config.ts` y cambia el nombre según la tabla. Entrada y Plazos comparten puerto predeterminado: ejecútalas en serie o cambia sus variables de puerto. Las [pruebas de integración](../../tests/e2e-integracion/README.md) detallan su alcance.

La [CI](../../.github/workflows/ci.yml) de cada PR a `main` ejecuta `npm ci`, tipos, lint y Vitest. No ejecuta Playwright ni el build. No se debe llamar a su total «todas las pruebas de la app». Las cifras fechadas y el modo de reproducirlas están en [metodología](../metodologia.md).
