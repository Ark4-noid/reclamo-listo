# 06 · API y contratos

Todo lo de este documento vive en `src/contracts/` y lo crea el paquete 0. Después del paquete 0 **no se cambia sin avisar a todos los paquetes** (ver `07-plan-construccion.md`, «Cambios de contrato»).

Archivos:

```
src/contracts/
  agentes.ts     Esquemas de 03-agentes.md
  caso.ts        Caso, estados, vistas
  eventos.ts     Eventos de streaming
  api.ts         Peticiones y respuestas
  servicios.ts   Interfaces de servicios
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

export const Envio = z.object({
  enviadoEn: z.iso.datetime(),
  modo: z.literal('demo'),
  para: z.email(),                       // destino efectivo (buzón de demostración)
  canalMostrado: z.string().max(200).nullable(),   // canal real encontrado, solo informativo
  copiaALaPersona: z.boolean(),
  mensajeId: z.string(),
});

export const Seguimiento = z.object({
  programadoPara: z.iso.datetime(),
  aviso: z.enum(['programado', 'no_programado']),
  avisoId: z.string().nullable(),
  respuesta: z.enum(['pendiente', 'resuelto', 'sin_respuesta']),
  respondidoEn: z.iso.datetime().nullable(),
});

export const ErrorCaso = z.object({
  codigo: CodigoError,
  mensaje: z.string().max(300),          // texto para la persona
  agente: AgenteId.nullable(),
});

export const Caso = z.object({
  id: z.string(),
  ownerId: z.string(),
  creadoEn: z.iso.datetime(),
  actualizadoEn: z.iso.datetime(),
  estado: EstadoCaso,
  paisElegido: Pais,
  persona: Persona,
  relatoEscrito: z.string().max(4000).nullable(),
  tieneAudio: z.boolean(),
  relato: Relato.nullable(),
  boleta: Boleta.nullable(),
  hechos: Hechos.nullable(),
  derecho: AnalisisDerecho.nullable(),
  normas: z.array(NormaVista).max(4),    // normas citadas, ya resueltas para mostrar
  canal: CanalReclamo.nullable(),
  carta: Carta.nullable(),
  revision: RevisionCarta.nullable(),
  escalamiento: Escalamiento.nullable(),
  envio: Envio.nullable(),
  seguimiento: Seguimiento.nullable(),
  error: ErrorCaso.nullable(),
});

export const NormaVista = z.object({
  id: NormaId,
  cita: z.string(),                      // 'artículo 21 de la Ley N.º 19.496'
  resumen: z.string(),
  fuenteUrl: z.url(),
});

// Lo que ve la página: el caso más sus eventos.
export const CasoConEventos = z.object({
  caso: Caso,
  eventos: z.array(EventoCaso),
});

// Para listados y para el panel de Deska. Sin datos personales ni carta.
export const ResumenCaso = z.object({
  id: z.string(),
  estado: EstadoCaso,
  estadoTexto: z.string(),               // 'Enviado. Seguimiento el 18 de diciembre'
  pais: Pais,
  tienda: z.string().nullable(),
  producto: z.string().nullable(),
  creadoEn: z.iso.datetime(),
  enviadoEn: z.iso.datetime().nullable(),
  seguimientoEl: z.iso.datetime().nullable(),
  url: z.url(),
});
```

Transiciones válidas (el repositorio rechaza las demás):

| De | A | Quién |
|---|---|---|
| `recibido` | `procesando` | Orquestador |
| `procesando` | `listo_para_aprobar`, `error` | Orquestador |
| `listo_para_aprobar` | `enviado` | Mensajero |
| `enviado` | `toca_seguimiento` | Lectura del caso, cuando llega la fecha |
| `toca_seguimiento` | `resuelto`, `escalado` | La persona |
| `error` | `procesando` | Reintento |

## 2. Eventos de streaming

```ts
export const AgenteId = z.enum([
  'coordinador', 'escucha', 'lector', 'derechos', 'detective', 'redactor', 'revisor',
]);

const Base = { seq: z.number().int().nonnegative(), ts: z.iso.datetime() };

export const EventoCaso = z.discriminatedUnion('tipo', [
  z.object({ ...Base, tipo: z.literal('caso.estado'), estado: EstadoCaso }),
  z.object({ ...Base, tipo: z.literal('agente.inicio'), agente: AgenteId, texto: z.string().max(120) }),
  z.object({
    ...Base, tipo: z.literal('agente.paso'), agente: AgenteId, texto: z.string().max(160),
    herramienta: z.enum(['transcribir', 'ver_imagen', 'consultar_ley', 'calcular_plazo',
                         'buscar_web', 'leer_pagina', 'escribir', 'revisar']).nullable(),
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

// Lo que emite el orquestador: sin seq ni ts, que los pone la ruta.
export type EventoNuevo = DistributiveOmit<z.infer<typeof EventoCaso>, 'seq' | 'ts'>;
```

Reglas:

- `texto` siempre es una frase lista para mostrar a la persona. Sin jerga, sin nombres de modelos.
- `datos` son pares cortos para la tarjeta del agente (por ejemplo «Tienda: Coppel»).
- Tras `caso.listo` o `caso.error` no hay más eventos y la respuesta se cierra.
- El caso completo no viaja en el evento: la página pide `GET /api/casos/:id` al recibir `caso.listo`.

Formato en el cable (`text/event-stream`): una línea `data: <JSON del evento>` y una línea en blanco por evento. Cada 15 s, un comentario `: ping`.

Secuencia de ejemplo (caso de México), que el orquestador falso reproduce:

```
caso.estado      procesando
agente.inicio    escucha     "Escuchando tu nota de voz"
agente.inicio    lector      "Leyendo tu ticket"
agente.paso      escucha     "Pasando tu voz a texto"                          transcribir
agente.paso      lector      "Buscando la tienda, la fecha y el monto"         ver_imagen
agente.resultado lector      "Ticket leído"       Tienda: Coppel · Fecha: 21 nov 2026 · Total: $8,999 MXN
agente.resultado escucha     "Entendí tu problema" Problema: no enciende · Pides: cambio
agente.mensaje   coordinador → derechos   "Pantalla 55'', $8,999, comprada el 21 de noviembre en Coppel. Recibida el 23."
agente.mensaje   coordinador → detective  "Necesito el canal formal de reclamos de Coppel en México."
agente.inicio    derechos    "Revisando qué dice la ley"
agente.inicio    detective   "Buscando dónde reclamar"
agente.paso      derechos    "Consultando la Ley Federal de Protección al Consumidor"   consultar_ley
agente.paso      detective   "Buscando en la web: Coppel atención a clientes"           buscar_web
agente.paso      derechos    "Calculando si estás dentro del plazo"                     calcular_plazo
agente.paso      detective   "Abriendo coppel.com"                                      leer_pagina  enlace
agente.resultado derechos    "Estás dentro del plazo"   Norma: arts. 82, 92 y 93 LFPC · Límite: 23 ene 2027 · Quedan: 42 días
agente.resultado detective   "Encontré el canal oficial"  Correo: … · Fuente: coppel.com
agente.mensaje   derechos → redactor     "Puede pedir cambio o devolución. Cita los artículos 82, 92 y 93."
agente.inicio    redactor    "Escribiendo tu carta"
agente.paso      redactor    "Redactando con tus datos y la ley"               escribir
agente.resultado redactor    "Carta lista (versión 1)"
agente.inicio    revisor     "Revisando el tono y los datos"
agente.mensaje   revisor → redactor      "La frase sobre 'tomar otras medidas' suena a amenaza. Quítala."
agente.paso      redactor    "Corrigiendo la carta"                            escribir
agente.resultado redactor    "Carta lista (versión 2)"
agente.resultado revisor     "Carta aprobada"     Tono: respetuoso · Datos: coinciden con el ticket · Citas: verificadas
agente.paso      redactor    "Dejando listo el texto para Profeco"             escribir
caso.estado      listo_para_aprobar
caso.listo
```

## 3. Rutas

Todas bajo `src/app/api/`, `runtime = 'nodejs'`. Las respuestas de error tienen siempre la forma `{ error: { codigo, mensaje } }`.

### `POST /api/casos`

Crea el caso. `multipart/form-data`:

| Campo | Tipo | Obligatorio |
|---|---|---|
| `ownerId` | texto | sí |
| `nombre` | texto, 2 a 80 | sí |
| `correo` | correo | sí |
| `pais` | `CL` o `MX` | sí |
| `boleta` | archivo `image/jpeg`, `image/png` o `image/webp`, hasta 1 MB | sí |
| `audio` | archivo `audio/webm`, `audio/mp4`, `audio/mpeg`, `audio/wav` u `audio/ogg`, hasta 2,5 MB | uno de los dos |
| `relato` | texto, 15 a 4.000 | uno de los dos |

- `201` → `{ id: string }`
- `400` `DATOS_INVALIDOS` · `413` `ARCHIVO_GRANDE` · `429` `LIMITE_ALCANZADO`

### `POST /api/casos/:id/procesar`

Inicia la corrida y transmite los eventos. `maxDuration = 300`. Sin cuerpo.

- `200` `text/event-stream` (sección 2).
- Si el caso ya está `procesando`: `409` `YA_EN_PROCESO` (la página pasa a sondear).
- Si ya está en `listo_para_aprobar` o posterior: `200` con los eventos guardados y cierre inmediato.
- Si está en `error`: reinicia la corrida (borra eventos anteriores).
- `404` `CASO_NO_EXISTE`

### `GET /api/casos/:id`

- `200` → `CasoConEventos`. Aplica la transición perezosa a `toca_seguimiento`.
- `404` `CASO_NO_EXISTE`

### `GET /api/casos?owner=:ownerId`

- `200` → `{ casos: ResumenCaso[] }`, del más nuevo al más antiguo, máximo 20.

### `POST /api/casos/:id/aprobar`

```ts
export const AprobarPeticion = z.object({
  cartaEditada: z.object({
    parrafos: z.array(z.string().max(900)).min(1).max(8),
    peticion: z.string().max(300),
  }).optional(),
});

export const PasoEnvio = z.object({
  paso: z.enum(['pdf', 'correo', 'seguimiento']),
  ok: z.boolean(),
  texto: z.string().max(160),            // 'Correo enviado a buzón de demostración'
});

export const AprobarRespuesta = z.object({ caso: Caso, pasos: z.array(PasoEnvio) });
```

- `200` → `AprobarRespuesta`. Idempotente: si ya estaba `enviado`, devuelve lo mismo sin reenviar.
- `409` `ESTADO_INVALIDO` si no está en `listo_para_aprobar` ni `enviado`.
- `422` `CARTA_NO_VALIDA` con la lista de problemas, si la carta editada no pasa los validadores.
- `502` `CORREO_FALLO` si Resend falla. El estado no cambia.

### `GET /api/casos/:id/pdf`

- `200` `application/pdf`, `Content-Disposition: inline; filename="reclamo-<tienda>.pdf"`.
- Disponible desde `listo_para_aprobar`. Antes: `409` `ESTADO_INVALIDO`.

### `POST /api/casos/:id/seguimiento`

```ts
export const SeguimientoPeticion = z.object({ respuesta: z.enum(['resuelto', 'sin_respuesta']) });
```

- `200` → `{ caso: Caso }`. `resuelto` → estado `resuelto`. `sin_respuesta` → estado `escalado`.
- Se acepta desde `enviado` y desde `toca_seguimiento` (la persona puede adelantarse).

### `GET /api/publico/casos/:id` (panel de Deska, opcional)

- `200` → `ResumenCaso`. Sin datos personales.
- Cabeceras: `Access-Control-Allow-Origin: *`. Responde también a `OPTIONS`.
- Sin cookies ni credenciales.

## 4. Servicios (`src/contracts/servicios.ts`)

Lo que el orquestador y las rutas reciben por `lib/container.ts`. El paquete 3 implementa lo real; el paquete 0, lo falso.

```ts
export interface RepositorioCasos {
  crear(datos: NuevoCaso): Promise<Caso>;
  leer(id: string): Promise<Caso | null>;
  guardar(id: string, cambios: Partial<Caso>): Promise<Caso>;     // valida transiciones
  leerBoleta(id: string): Promise<{ mime: string; bytes: Uint8Array } | null>;
  leerAudio(id: string): Promise<{ mime: string; bytes: Uint8Array } | null>;
  borrarAudio(id: string): Promise<void>;
  agregarEvento(id: string, evento: EventoNuevo): Promise<z.infer<typeof EventoCaso>>;  // asigna seq y ts
  leerEventos(id: string): Promise<z.infer<typeof EventoCaso>[]>;
  borrarEventos(id: string): Promise<void>;
  listarPorOwner(ownerId: string): Promise<Caso[]>;
}

export interface ServicioTranscripcion {
  transcribir(audio: { mime: string; bytes: Uint8Array }): Promise<string>;
}

export interface ServicioCorreo {
  enviar(msg: {
    para: string; cc?: string; responderA?: string;
    asunto: string; texto: string; html?: string;
    adjuntos?: { nombre: string; mime: string; bytes: Uint8Array }[];
    programarPara?: Date;
  }): Promise<{ id: string }>;
}

export interface ServicioPdf {
  generar(caso: Caso): Promise<Uint8Array>;
}

export interface ServicioLimites {
  permitir(ip: string): Promise<boolean>;
}

export interface Servicios {
  casos: RepositorioCasos;
  transcripcion: ServicioTranscripcion;
  correo: ServicioCorreo;
  pdf: ServicioPdf;
  limites: ServicioLimites;
  ahora(): Date;
}

// Orquestador (paquete 1) y Mensajero (paquete 3)
export type ProcesarCaso = (
  casoId: string, deps: Servicios, emitir: (e: EventoNuevo) => Promise<void>,
) => Promise<void>;

export type AprobarYEnviar = (
  casoId: string, deps: Servicios, cartaEditada?: z.infer<typeof AprobarPeticion>['cartaEditada'],
) => Promise<z.infer<typeof AprobarRespuesta>>;
```

`ServicioCorreo.enviar` es el único punto por donde sale correo. Ahí se aplica la regla del modo demostración: si `para` o `cc` no están en `DEMO_INBOX` ∪ `ALLOWED_RECIPIENTS`, lanza `DESTINO_NO_PERMITIDO`.

## 5. Errores (`src/contracts/errores.ts`)

| Código | HTTP | Texto para la persona |
|---|---|---|
| `DATOS_INVALIDOS` | 400 | Falta un dato. Revisa tu nombre, tu correo y la foto. |
| `ARCHIVO_GRANDE` | 413 | La foto o el audio pesan demasiado. Prueba con una nota más corta. |
| `LIMITE_ALCANZADO` | 429 | Hoy ya recibimos muchos reclamos. Inténtalo más tarde. |
| `CASO_NO_EXISTE` | 404 | No encontramos este reclamo. |
| `YA_EN_PROCESO` | 409 | Ya estamos trabajando en tu reclamo. |
| `ESTADO_INVALIDO` | 409 | Este reclamo todavía no está listo para ese paso. |
| `RELATO_VACIO` | — | No alcanzamos a escuchar qué pasó. Cuéntalo de nuevo o escríbelo. |
| `TRANSCRIPCION_FALLO` | — | No pudimos escuchar tu nota de voz. Escríbenos qué pasó. |
| `BOLETA_ILEGIBLE` | — | No pudimos leer la boleta. Sácale otra foto, con luz y de frente. |
| `FALTA_FECHA` | — | No encontramos la fecha de compra. Sácale otra foto a la boleta o dinos la fecha. |
| `TIEMPO_AGOTADO` | — | Nos demoramos más de la cuenta. Inténtalo de nuevo. |
| `CARTA_NO_VALIDA` | 422 | La carta tiene algo que conviene cambiar antes de enviarla. |
| `CORREO_FALLO` | 502 | No pudimos enviar el correo. Tu carta está guardada; inténtalo de nuevo. |
| `DESTINO_NO_PERMITIDO` | 500 | (interno; no se muestra) |
| `ERROR_INTERNO` | 500 | Algo falló de nuestro lado. Inténtalo de nuevo. |

Los códigos sin HTTP llegan por el evento `caso.error`. En México, «boleta» se reemplaza por «ticket».

## 6. Variables de entorno

Nombres en `.env.example` (raíz del repositorio). Se validan con Zod en `src/lib/env.ts`; si falta una obligatoria, la aplicación no arranca y dice cuál.

| Variable | Obligatoria | Para qué |
|---|---|---|
| `ANTHROPIC_API_KEY` | sí | Modelos y búsqueda web |
| `OPENAI_API_KEY` | sí | Transcripción de voz |
| `RESEND_API_KEY` | sí | Envío de correo |
| `KV_REST_API_URL` | sí | Upstash Redis (la inyecta la integración de Vercel) |
| `KV_REST_API_TOKEN` | sí | Upstash Redis |
| `EMAIL_FROM` | sí | Remitente, con el formato `Reclamo Listo <reclamos@dominio>` |
| `EMAIL_MODE` | sí | `demo`. Cualquier otro valor impide arrancar |
| `DEMO_INBOX` | sí | Buzón que simula a la tienda |
| `ALLOWED_RECIPIENTS` | no | Correos de personas que sí reciben copia y aviso, separados por coma |
| `FOLLOWUP_SECONDS` | no | Si existe, reemplaza los 5 días hábiles del seguimiento |
| `MODEL_MAIN` | no | Por defecto `claude-sonnet-5-5` |
| `MODEL_FAST` | no | Por defecto `claude-haiku-5-5` |
| `MODEL_TRANSCRIBE` | no | Por defecto `gpt-4o-mini-transcribe` |
| `DAILY_CASE_LIMIT` | no | Por defecto `150` |
| `USE_FAKES` | no | `1` usa orquestador y servicios falsos. Con `1`, las demás no son obligatorias |
| `NEXT_PUBLIC_BASE_URL` | sí | URL pública, para los enlaces de los correos |
