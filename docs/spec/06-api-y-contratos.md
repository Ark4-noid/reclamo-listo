# 06 · API y contratos

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Todo lo de este documento vive en `src/contracts/` y lo crea el paquete 0. Después del paquete 0 **no se cambia sin pasar por el integrador** (`07-plan-construccion.md`, «Cambios de contrato»).

```
src/contracts/
  agentes.ts     Esquemas y firmas de 03-agentes.md
  caso.ts        Caso, estados, transiciones
  eventos.ts     Eventos de la corrida
  api.ts         Peticiones y respuestas
  servicios.ts   Interfaces de servicios y del contenedor
  errores.ts     Códigos de error y sus textos
  index.ts       Reexporta todo
```

## 1. Caso

```ts
export const EstadoCaso = z.enum([
  'recibido', 'procesando', 'listo_para_aprobar',
  'enviado', 'toca_seguimiento', 'resuelto', 'escalado', 'error',
]);

export const Persona = z.object({
  nombre: z.string().min(2).max(80),
  correo: z.email(),
});

// Lo que recibe RepositorioCasos.crear
export const NuevoCaso = z.object({
  persona: Persona,
  pais: Pais,
  relatoEscrito: z.string().min(15).max(4000).nullable(),
  boleta: z.object({ mime: z.enum(['image/jpeg', 'image/png', 'image/webp']), bytes: z.instanceof(Uint8Array) }),
  audio: z.object({ mime: z.string(), bytes: z.instanceof(Uint8Array) }).nullable(),
}).refine(c => c.relatoEscrito !== null || c.audio !== null, 'Falta el relato');

// Registro durable de un efecto externo. Se escribe 'pendiente' ANTES de ejecutar el efecto.
export const Efecto = z.object({
  estado: z.enum(['pendiente', 'hecho', 'fallo', 'cancelado']),
  clave: z.string(),                       // clave de idempotencia enviada al proveedor
  idProveedor: z.string().nullable(),      // id del correo en Resend
  en: z.iso.datetime().nullable(),
});

export const Envio = z.object({
  modo: z.literal('demo'),
  cartaVersion: z.number().int(),          // versión de la carta que la persona aprobó
  para: z.email(),                         // destino efectivo, congelado al aprobar
  asunto: z.string(),
  canalMostrado: z.string().max(200).nullable(),   // canal real encontrado, solo informativo
  copiaALaPersona: z.boolean(),
  pdfSha256: z.string(),                   // huella del PDF enviado
  correo: Efecto,                          // clave: `correo:{casoId}:v{cartaVersion}`
  enviadoEn: z.iso.datetime().nullable(),
});

export const Seguimiento = z.object({
  programadoPara: z.iso.datetime(),
  aviso: Efecto.nullable(),                // clave: `aviso:{casoId}`. null = no se programa (correo no permitido)
  respuesta: z.enum(['pendiente', 'resuelto', 'sin_respuesta', 'no_sirve']),
  respondidoEn: z.iso.datetime().nullable(),
});

export const ErrorCaso = z.object({
  codigo: CodigoError,
  mensaje: z.string().max(300),            // texto para la persona
  agente: AgenteId.nullable(),
});

export const NormaVista = z.object({
  id: NormaId,
  cita: z.string(),                        // 'artículo 93 de la Ley Federal de Protección al Consumidor'
  resumen: z.string(),
  fuenteUrl: z.url(),
});

export const Caso = z.object({
  id: z.string(),
  creadoEn: z.iso.datetime(),
  actualizadoEn: z.iso.datetime(),
  estado: EstadoCaso,
  runId: z.string().nullable(),            // corrida vigente; las escrituras de otra corrida se rechazan
  corridas: z.number().int(),              // máximo 3 por caso
  pais: Pais,
  persona: Persona,
  relatoEscrito: z.string().max(4000).nullable(),
  tieneAudio: z.boolean(),
  relato: Relato.nullable(),
  boleta: Boleta.nullable(),
  hechos: Hechos.nullable(),
  derecho: AnalisisDerecho.nullable(),
  normas: z.array(NormaVista).max(4),
  canal: CanalReclamo.nullable(),
  carta: Carta.nullable(),
  revision: RevisionCarta.nullable(),
  escalamiento: Escalamiento.nullable(),
  envio: Envio.nullable(),
  seguimiento: Seguimiento.nullable(),
  error: ErrorCaso.nullable(),
});

// Para el panel de Deska. Sin datos personales ni carta.
export const ResumenCaso = z.object({
  id: z.string(),
  estado: EstadoCaso,
  estadoTexto: z.string(),                 // 'Enviado. Te recordamos revisar el 18 de diciembre'
  pais: Pais,
  tienda: z.string().nullable(),
  producto: z.string().nullable(),
  creadoEn: z.iso.datetime(),
  enviadoEn: z.iso.datetime().nullable(),
  seguimientoEl: z.iso.datetime().nullable(),
  url: z.url(),
});
```

### Transiciones

Tabla única, en `caso.ts` como `TRANSICIONES`. `RepositorioCasos.guardar` rechaza cualquier otra.

| De | A | Quién |
|---|---|---|
| `recibido` | `procesando` | Ruta `procesar`, al adquirir el candado |
| `error` | `procesando` | Ruta `procesar` (reintento), si `corridas < 3` |
| `procesando` | `listo_para_aprobar`, `error` | Orquestador de la corrida vigente, **solo con `RepositorioCasos.cerrarCorrida`** |
| `listo_para_aprobar` | `enviado` | Mensajero |
| `enviado` | `toca_seguimiento` | Lectura del caso, cuando llega la fecha |
| `enviado`, `toca_seguimiento` | `resuelto`, `escalado` | La persona |

### Invariantes (se comprueban con `superRefine` en `Caso` y en cada esquema)

- `CanalReclamo`: `tipo = correo` ⇒ `correo` no nulo; `tipo = formulario` ⇒ `urlFormulario` no nula; `tipo = no_encontrado` ⇒ ambos nulos, `verificado = false`, `origen = ninguno`.
- `AnalisisDerecho`: `escenario = dentro_de_plazo` ⇒ `normaPrincipal` no nula y `fechaLimite` no nula; `escenario ≠ dentro_de_plazo` ⇒ `fechaLimite` nula; `escenario = fuera_de_alcance` ⇒ sin normas.
- Toda norma de `derecho`, `carta.normasCitadas` y `normas` pertenece a `caso.pais` (el id empieza por `mx-` o `cl-`).
- `carta.normasCitadas` ⊆ `{derecho.normaPrincipal} ∪ derecho.normasApoyo`.
- `estado ∈ {enviado, toca_seguimiento, resuelto, escalado}` ⇒ `envio` y `seguimiento` no nulos y `envio.correo.estado = hecho`.
- `estado = listo_para_aprobar` ⇒ `hechos`, `derecho`, `canal`, `carta` y `escalamiento` no nulos.
- `hechos.moneda` corresponde al país (`MXN` ↔ `MX`, `CLP` ↔ `CL`).

## 2. Eventos de la corrida

```ts
export const AgenteId = z.enum([
  'coordinador', 'escucha', 'lector', 'derechos', 'detective', 'redactor', 'revisor',
]);

const Base = { seq: z.number().int().nonnegative(), ts: z.iso.datetime(), runId: z.string() };

export const EventoCaso = z.discriminatedUnion('tipo', [
  z.object({ ...Base, tipo: z.literal('caso.estado'), estado: EstadoCaso }),
  z.object({ ...Base, tipo: z.literal('agente.inicio'), agente: AgenteId, texto: z.string().max(120) }),
  z.object({
    ...Base, tipo: z.literal('agente.paso'), agente: AgenteId, texto: z.string().max(160),
    herramienta: z.enum(['transcribir', 'ver_imagen', 'consultar_ley', 'calcular_plazo',
                         'buscar_web', 'leer_pagina', 'directorio', 'escribir', 'validar', 'revisar']).nullable(),
    enlace: z.url().nullable(),
  }),
  z.object({
    ...Base, tipo: z.literal('agente.resultado'), agente: AgenteId,
    texto: z.string().max(200),
    datos: z.array(z.object({ etiqueta: z.string().max(40), valor: z.string().max(160) })).max(6),
  }),
  z.object({ ...Base, tipo: z.literal('agente.mensaje'), de: AgenteId, para: AgenteId, texto: z.string().max(240) }),
  z.object({ ...Base, tipo: z.literal('agente.error'), agente: AgenteId, texto: z.string().max(200), seRecupera: z.boolean() }),
  z.object({ ...Base, tipo: z.literal('caso.listo') }),
  z.object({ ...Base, tipo: z.literal('caso.error'), codigo: CodigoError, texto: z.string().max(300) }),
]);

// Lo que emite el orquestador: sin seq, ts ni runId, que los pone el repositorio.
export type EventoNuevo = DistributiveOmit<z.infer<typeof EventoCaso>, 'seq' | 'ts' | 'runId'>;
```

Reglas:

- **Los `agente.paso` con `herramienta` se emiten desde el `execute` de la herramienta que de verdad se ejecutó**, con datos reales: la consulta buscada, el dominio abierto, la norma elegida, el canal descartado. No hay pasos decorativos.
- `texto` siempre es una frase lista para mostrar. Sin jerga ni nombres de modelos.
- Tras `caso.listo` o `caso.error` no hay más eventos de esa corrida.
- **Los eventos terminales no los emite el orquestador.** El `caso.estado` final, `caso.listo` y `caso.error` los agrega `RepositorioCasos.cerrarCorrida` en el mismo paso en que guarda el resultado y cambia el estado (sección 4). Una lectura nunca ve `caso.listo` con el caso en `procesando` ni sin carta.
- Los eventos se guardan en Redis; **no hay SSE**. La página los lee por sondeo (sección 3).

Secuencia de ejemplo (caso de México), que el orquestador falso reproduce con pausas:

```
caso.estado      procesando
agente.inicio    lector      "Leyendo tu ticket"
agente.inicio    escucha     "Entendiendo lo que contaste"
agente.paso      lector      "Buscando la tienda, la fecha y el monto"          ver_imagen
agente.resultado lector      "Ticket leído"        Tienda: Coppel · Fecha: 21 nov 2026 · Total: $8,999.00 MXN
agente.resultado escucha     "Entendí tu problema"  Problema: no enciende · Pides: cambio
agente.mensaje   coordinador → derechos   "Pantalla 55'', $8,999.00, comprada el 21 de noviembre en Coppel. Recibida el 23."
agente.mensaje   coordinador → detective  "Necesito el canal oficial de reclamos de Coppel."
agente.inicio    derechos    "Revisando qué dice la ley"
agente.inicio    detective   "Buscando dónde reclamar"
agente.paso      derechos    "Consultando la Ley Federal de Protección al Consumidor"   consultar_ley
agente.paso      detective   "Buscando en coppel.com: atención a clientes"              buscar_web
agente.paso      derechos    "Calculando el plazo desde el 23 de noviembre"             calcular_plazo
agente.paso      detective   "Abriendo centrodeayuda.coppel.com"                        leer_pagina   enlace
agente.resultado derechos    "Estás dentro del plazo"   Norma: arts. 82, 92 y 93 LFPC · Límite: 23 ene 2027 · Quedan: 42 días
agente.resultado detective   "Encontré el canal oficial"  Correo: atencion@coppel.com · Fuente: centrodeayuda.coppel.com
agente.mensaje   derechos → redactor     "Puede pedir cambio o devolución. Cita los artículos 82, 92 y 93."
agente.inicio    redactor    "Escribiendo tu carta"
agente.resultado redactor    "Carta lista"
agente.inicio    revisor     "Revisando el tono y los datos"
agente.paso      revisor     "Comparando monto, fecha y citas con tu ticket y la ley"   validar
agente.resultado revisor     "Carta aprobada"      Tono: respetuoso · Datos: coinciden con el ticket · Citas: verificadas
caso.estado      listo_para_aprobar
caso.listo
```

Cuando el Revisor devuelve la carta, aparecen además `agente.mensaje revisor → redactor "<indicaciones>"`, un `agente.paso redactor "Corrigiendo la carta"` y un segundo `agente.resultado`. No se fuerza: si la carta pasa a la primera, se muestra la aprobación.

## 3. Rutas

Todas bajo `src/app/api/`, `runtime = 'nodejs'`.

Forma única de error:

```ts
export const RespuestaError = z.object({
  error: z.object({
    codigo: CodigoError,
    mensaje: z.string(),
    problemas: z.array(ProblemaCarta).optional(),   // solo con CARTA_NO_VALIDA
  }),
});
```

Si `MAINTENANCE=1`, toda ruta que escribe responde `503` `EN_MANTENIMIENTO`.

### `POST /api/casos`

Crea el caso. `multipart/form-data`:

| Campo | Tipo | Obligatorio |
|---|---|---|
| `nombre` | texto, 2 a 80 | sí |
| `correo` | correo | sí |
| `pais` | `MX` o `CL` (debe estar en `PAISES_ACTIVOS`) | sí |
| `boleta` | `image/jpeg`, `image/png` o `image/webp`, hasta 1 MB | sí |
| `relato` | texto, 15 a 4.000 | uno de los dos |
| `audio` | `audio/webm`, `audio/mp4`, `audio/mpeg`, `audio/wav` u `audio/ogg`, hasta 2,5 MB | uno de los dos |

- `201` → `{ id: string }`
- `400` `DATOS_INVALIDOS` · `413` `ARCHIVO_GRANDE` · `429` `LIMITE_ALCANZADO`

### `POST /api/casos/:id/procesar`

Inicia la corrida y **responde de inmediato**. `maxDuration = 300`. Sin cuerpo.

1. Aplica el límite por IP.
2. Adquiere el candado de corrida de forma atómica (`RepositorioCasos.iniciarCorrida`, sección 4).
3. Programa `after(() => procesarCaso(...))` y responde.

- `202` → `{ runId: string }` — corrida iniciada.
- `200` → `{ runId: string }` — ya había una corrida en curso (devuelve la vigente) o el caso ya está en `listo_para_aprobar` o posterior. No inicia nada.
- `409` `SIN_REINTENTOS` — el caso está en `error` y ya tuvo 3 corridas.
- `404` `CASO_NO_EXISTE` · `429` `LIMITE_ALCANZADO`

### `GET /api/casos/:id?desde=<seq>`

Lectura para el sondeo.

```ts
export const CasoConEventos = z.object({
  caso: Caso,
  eventos: z.array(EventoCaso),      // de la corrida vigente, con seq > desde (por defecto, todos)
  ahora: z.iso.datetime(),           // hora del servidor, para programar la lectura del seguimiento
  // Cuándo saldría el recordatorio si la carta se aprobara ahora (misma regla que al programarlo).
  // No nulo solo en listo_para_aprobar.
  seguimientoPrevisto: z.iso.datetime().nullable().optional(),
});
```

- `200` → `CasoConEventos`. Aplica la transición perezosa a `toca_seguimiento`.
- `seguimientoPrevisto` es la fecha que anuncia la pantalla de aprobación («El {fecha} te recordamos revisar…»): 5 días hábiles desde ahora, o `FOLLOWUP_SECONDS` si existe. En cualquier otro estado es `null`; después de aprobar, la fecha real está en `caso.seguimiento.programadoPara`.
- `404` `CASO_NO_EXISTE`

La página sondea **cada 1 s** mientras el estado es `recibido` o `procesando`.

### `POST /api/casos/:id/aprobar`

```ts
export const AprobarPeticion = z.object({
  cartaVersion: z.number().int(),    // la versión que la persona vio en pantalla
});

export const PasoEnvio = z.object({
  paso: z.enum(['pdf', 'correo', 'seguimiento']),
  ok: z.boolean(),
  texto: z.string().max(160),
});

export const AprobarRespuesta = z.object({ caso: Caso, pasos: z.array(PasoEnvio) });
```

- `200` → `AprobarRespuesta`.
  - Estado `listo_para_aprobar`: ejecuta el envío.
  - Estado `enviado`, `toca_seguimiento`, `resuelto` o `escalado`: **devuelve el resultado existente** sin reenviar nada.
- `409` `ESTADO_INVALIDO` — el caso no está listo, o `cartaVersion` no coincide con la carta vigente.
- `409` `ENVIO_EN_CURSO` — otra petición está enviando. La página espera 2 s y lee el caso.
- `422` `CARTA_NO_VALIDA` con `problemas` — la carta guardada no pasa los validadores de código (defensa final; no debería ocurrir).
- `502` `CORREO_FALLO` — Resend falló. El estado no cambia; se puede reintentar.

### `GET /api/casos/:id/pdf`

- `200` `application/pdf`, `Content-Disposition: inline; filename="reclamo-<tienda>.pdf"`.
- Disponible desde `listo_para_aprobar`. Antes: `409` `ESTADO_INVALIDO`.

### `POST /api/casos/:id/seguimiento`

```ts
export const SeguimientoPeticion = z.object({ respuesta: z.enum(['resuelto', 'sin_respuesta', 'no_sirve']) });
```

- `200` → `{ caso: Caso }`. `resuelto` → estado `resuelto`; `sin_respuesta` y `no_sirve` → estado `escalado`. Al enviar y al escalar, `escalamiento.texto` se completa sobre el texto guardado (nombre firmado, fecha del envío y motivo real): con `no_sirve` dice que la empresa respondió y que la respuesta no resuelve el problema, nunca «no he recibido respuesta».
- Se acepta desde `enviado` y desde `toca_seguimiento`. Repetir la misma respuesta devuelve el caso tal cual.
- Si el aviso programado sigue pendiente, **se cancela** en Resend y queda `aviso.estado = cancelado`.
- `409` `ESTADO_INVALIDO` en otros estados.

### `GET /api/publico/casos/:id` (panel de Deska, opcional)

- `200` → `ResumenCaso`. Sin datos personales.
- `Access-Control-Allow-Origin: *`. Responde también a `OPTIONS`. Sin cookies ni credenciales.

## 4. Servicios y contenedor (`src/contracts/servicios.ts`)

```ts
// Cómo termina una corrida. Ver RepositorioCasos.cerrarCorrida.
export type CierreCorrida =
  | { estado: 'listo_para_aprobar'; cambios: Partial<Caso> }
  | { estado: 'error'; error: ErrorCaso; cambios?: Partial<Caso> };

export interface RepositorioCasos {
  crear(datos: z.infer<typeof NuevoCaso>): Promise<Caso>;
  leer(id: string): Promise<Caso | null>;

  // Adquisición atómica de la corrida (SET NX con vencimiento de 150 s).
  // 'iniciada': generó runId, borró eventos previos, sumó 1 a corridas, estado → procesando.
  // 'en_curso': hay otra corrida viva; devuelve su runId.
  // 'ya_lista': el caso está en listo_para_aprobar o posterior.
  // 'sin_reintentos': el caso está en error con 3 corridas.
  // Si el caso no existe lanza ErrorReclamo('CASO_NO_EXISTE').
  iniciarCorrida(id: string): Promise<
    | { resultado: 'iniciada' | 'en_curso'; runId: string }
    | { resultado: 'ya_lista' | 'sin_reintentos' }
  >;

  // Escrituras de la corrida. Lanzan CorridaObsoleta si runId no es el vigente
  // o si el estado ya no es 'procesando'. Así una corrida tardía no pisa nada.
  // `guardarEnCorrida` NO cambia el estado: lanza TransicionInvalida si `cambios.estado` es otro.
  guardarEnCorrida(id: string, runId: string, cambios: Partial<Caso>): Promise<Caso>;
  agregarEvento(id: string, runId: string, evento: EventoNuevo): Promise<void>;

  // Cierre ATÓMICO de la corrida. Es la ÚNICA vía para salir de 'procesando'.
  // En un solo paso: guarda los campos del resultado, cambia el estado, agrega los eventos
  // terminales y libera el candado de corrida. Los eventos terminales los pone el repositorio:
  //   listo_para_aprobar → `caso.estado` (listo_para_aprobar) + `caso.listo`
  //   error              → `caso.error` con el código y el mensaje de `cierre.error`
  // O ocurre todo o no ocurre nada: si el resultado no cumple los invariantes de `Caso`, lanza
  // y no queda ningún evento terminal. Con un runId viejo, o si la corrida ya cerró, lanza
  // CorridaObsoleta: no puede haber `caso.error` después de `caso.listo`, ni al revés.
  cerrarCorrida(id: string, runId: string, cierre: CierreCorrida): Promise<Caso>;

  // Escrituras fuera de la corrida (Mensajero, seguimiento). Validan TRANSICIONES.
  // No sacan un caso de 'procesando': eso solo lo hace `cerrarCorrida`.
  guardar(id: string, cambios: Partial<Caso>): Promise<Caso>;

  // Candado de envío (SET NX, 60 s). Devuelve el token de ESTA adquisición, o null si otro lo tiene.
  // `soltarCandadoEnvio` solo lo borra si el valor guardado sigue siendo ese token: quien perdió
  // el candado por vencimiento no suelta el de la petición que lo tomó después.
  tomarCandadoEnvio(id: string): Promise<string | null>;
  soltarCandadoEnvio(id: string, token: string): Promise<void>;

  leerEventos(id: string, desde?: number): Promise<z.infer<typeof EventoCaso>[]>;
  leerBoleta(id: string): Promise<{ mime: string; bytes: Uint8Array } | null>;
  leerAudio(id: string): Promise<{ mime: string; bytes: Uint8Array } | null>;
  borrarAudio(id: string): Promise<void>;
}

export interface ServicioTranscripcion {
  transcribir(audio: { mime: string; bytes: Uint8Array }, signal?: AbortSignal): Promise<string>;
}

export interface ServicioCorreo {
  enviar(msg: {
    para: string; cc?: string; responderA?: string;
    asunto: string; texto: string; html?: string;
    adjuntos?: { nombre: string; mime: string; bytes: Uint8Array }[];
    programarPara?: Date;
    claveIdempotencia: string;                 // obligatoria
  }): Promise<{ id: string }>;
  cancelar(id: string): Promise<void>;         // correos programados
}

export interface ServicioPdf {
  generar(caso: Caso): Promise<Uint8Array>;    // determinista: mismo caso, mismos bytes
}

export interface ServicioLimites {
  permitir(ip: string, accion: 'crear' | 'procesar' | 'aprobar'): Promise<boolean>;
}

export interface Servicios {
  casos: RepositorioCasos;
  transcripcion: ServicioTranscripcion;
  correo: ServicioCorreo;
  pdf: ServicioPdf;
  limites: ServicioLimites;
  ahora(): Date;
}

// Paquete 1
export type ProcesarCaso = (casoId: string, runId: string, deps: Servicios) => Promise<void>;

// Paquete 3
export type AprobarYEnviar = (
  casoId: string, cartaVersion: number, deps: Servicios,
) => Promise<z.infer<typeof AprobarRespuesta>>;

export type ResponderSeguimiento = (
  casoId: string, respuesta: 'resuelto' | 'sin_respuesta' | 'no_sirve', deps: Servicios,
) => Promise<Caso>;

// Lo que devuelve lib/container.ts (dueño: el integrador)
export interface Contenedor {
  servicios: Servicios;
  procesarCaso: ProcesarCaso;
  aprobarYEnviar: AprobarYEnviar;
  responderSeguimiento: ResponderSeguimiento;
}
export type ObtenerContenedor = () => Contenedor;
```

Las firmas de cada agente están en `03-agentes.md`, sección 3, y se declaran en `contracts/agentes.ts`.

Reglas de idempotencia del Mensajero (detalle en `02-arquitectura.md`, sección 7):

- El registro `Envio` se guarda con `correo.estado = pendiente` **antes** de llamar a Resend, con destinatario, asunto, versión de carta y huella del PDF ya fijados.
- Resend recibe `claveIdempotencia`. Un reintento con la misma clave no duplica (Resend la conserva 24 horas); el registro en Redis es lo que manda pasado ese tiempo.
- **Ventana de 23 horas** (`VENTANA_IDEMPOTENCIA_MS`, las 24 de Resend con una hora de margen): `correo.en` guarda el instante del primer intento mientras el efecto no esté `hecho`. Si se aprueba otra vez pasadas 23 horas de ese intento y el correo no quedó `hecho`, **no se reenvía**: repetir la clave ya no está protegido y podría salir una segunda carta. El efecto se da por hecho con el instante de aquel intento (sin `idProveedor`), se deja constancia en el registro del servidor y el flujo continúa con el seguimiento.
- Correo y aviso usan claves distintas.

`ServicioCorreo.enviar` es el único punto por donde sale correo. Si `para` o `cc` no están en `DEMO_INBOX` ∪ `ALLOWED_RECIPIENTS`, lanza `DESTINO_NO_PERMITIDO`.

## 5. Errores (`src/contracts/errores.ts`)

| Código | HTTP | Texto para la persona |
|---|---|---|
| `DATOS_INVALIDOS` | 400 | Falta un dato. Revisa tu nombre, tu correo y la foto. |
| `ARCHIVO_GRANDE` | 413 | La foto o el audio pesan demasiado. Prueba con una nota más corta. |
| `LIMITE_ALCANZADO` | 429 | Hoy ya recibimos muchos reclamos. Inténtalo más tarde. |
| `EN_MANTENIMIENTO` | 503 | Estamos en mantenimiento. Vuelve en un rato. |
| `CASO_NO_EXISTE` | 404 | No encontramos este reclamo. |
| `ESTADO_INVALIDO` | 409 | Este reclamo todavía no está listo para ese paso. |
| `ENVIO_EN_CURSO` | 409 | Ya estamos enviando tu reclamo. |
| `SIN_REINTENTOS` | 409 | Ya lo intentamos varias veces. Empieza un reclamo nuevo. |
| `RELATO_VACIO` | — | No alcanzamos a entender qué pasó. Escríbelo con un poco más de detalle. |
| `TRANSCRIPCION_FALLO` | — | No pudimos escuchar tu nota de voz. Escríbenos qué pasó. |
| `BOLETA_ILEGIBLE` | — | No pudimos leer el ticket. Sácale otra foto, con luz y de frente. |
| `FALTA_FECHA` | — | No encontramos la fecha de compra. Sácale otra foto al ticket. |
| `TIEMPO_AGOTADO` | — | Nos demoramos más de la cuenta. Inténtalo de nuevo. (El orquestador lo declara a los 98 s: `03-agentes.md`, sección 5) |
| `CARTA_NO_VALIDA` | 422 | No pudimos dejar la carta en condiciones de enviarse. Inténtalo de nuevo. |
| `CORREO_FALLO` | 502 | No pudimos enviar el correo. Tu carta está guardada; inténtalo de nuevo. |
| `DESTINO_NO_PERMITIDO` | 500 | (interno; no se muestra) |
| `ERROR_INTERNO` | 500 | Algo falló de nuestro lado. Inténtalo de nuevo. |

Los códigos sin HTTP llegan por el evento `caso.error` y quedan en `caso.error`. `CARTA_NO_VALIDA` puede llegar por las dos vías. En Chile, «ticket» se reemplaza por «boleta».

## 6. Variables de entorno

Nombres en `.env.example`. Se validan con Zod en `src/lib/env.ts`; si falta una obligatoria, la aplicación no arranca y dice cuál.

| Variable | Obligatoria | Para qué |
|---|---|---|
| `ANTHROPIC_API_KEY` | sí | Modelos y búsqueda web |
| `ELEVENLABS_API_KEY` | sí | Transcripción de voz (Speech-to-Text) |
| `RESEND_API_KEY` | sí | Envío de correo |
| `KV_REST_API_URL` | sí | Upstash Redis (la inyecta la integración de Vercel) |
| `KV_REST_API_TOKEN` | sí | Upstash Redis |
| `EMAIL_FROM` | sí | Remitente: `Reclamo Listo <reclamos@dominio>`, o `onboarding@resend.dev` sin dominio verificado |
| `EMAIL_MODE` | sí | `demo`. Cualquier otro valor impide arrancar |
| `DEMO_INBOX` | sí | Buzón que simula a la tienda. Sin dominio verificado, **debe ser el correo exacto del dueño de la cuenta de Resend** |
| `ALLOWED_RECIPIENTS` | no | Correos de personas que sí reciben copia y aviso, separados por coma. Sin dominio verificado, solo sirve el mismo correo del dueño |
| `FOLLOWUP_SECONDS` | no | Si existe, reemplaza los 5 días hábiles del seguimiento |
| `MODEL_MAIN` | no | Por defecto `claude-sonnet-5-5` |
| `MODEL_FAST` | no | Por defecto `claude-haiku-5-5` |
| `DAILY_CASE_LIMIT` | no | Por defecto `150` |
| `MAINTENANCE` | no | `1` muestra «Estamos en mantenimiento» y rechaza escrituras |
| `USE_FAKE_ORCHESTRATOR` | no | Temporal del integrador: servicios reales con el orquestador falso. Se elimina en la integración |
| `USE_FAKES` | no | `1` usa orquestador y servicios falsos, solo para desarrollo local y pruebas. Con `1`, las demás no son obligatorias |
| `NEXT_PUBLIC_BASE_URL` | sí | URL pública, para los enlaces de los correos |
