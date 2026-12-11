# 02 · Agentes y contratos

Principio de construcción: **agregado nuevo, archivos nuevos**. `Suscripcion` no es un `Caso`. No se cambia ningún esquema, estado, transición ni invariante de reclamos. Lo compartido se usa tal cual: `EventoCaso`, `AgenteId`, `Persona`, `Efecto`, `Fecha`, `Pais`, `Moneda`, `ServicioCorreo`, `ServicioLimites`, los filtros de `orchestrator/filtros.ts`, `leerPaginaSegura`, `crearPresupuesto` y el almacén de Redis.

Valen los principios de `../03-agentes.md`: el modelo propone y el código comprueba; los agentes no se llaman entre sí; lo que se muestra es lo que ocurrió; todo contenido externo es dato; los respaldos se validan y se identifican.

## 1. Cambios por agente

| Agente | En reclamos | En suscripciones | Modelo | Archivo nuevo |
|---|---|---|---|---|
| Lector | Lee el ticket | Lee la captura del correo de bienvenida → `LecturaSuscripcion` | `MODEL_MAIN` (visión) | `src/agents/suscripcion/lector.ts` |
| Escucha | Ordena el relato | Solo si hay texto pegado: lo convierte en `LecturaSuscripcion`. Sin texto, emite su resultado y termina | `MODEL_FAST` | `src/agents/suscripcion/escucha.ts` |
| Coordinador | Cruce → `Hechos` | Cruce por código → `DatosSuscripcion`. La captura manda; la fecha escrita por la persona manda sobre ambas | código | `src/orchestrator/suscripcion/cruce.ts` |
| Derechos | Norma y plazo | **Por código, sin modelo**: consulta la base de cobros recurrentes y calcula el día del aviso → `PlanAviso` | código | `src/orchestrator/suscripcion/aviso.ts` |
| Detective | Canal de reclamos | Página oficial para cancelar, pasos y correo de soporte → `CanalCancelacion` | `MODEL_MAIN` | `src/agents/suscripcion/detective.ts` |
| Redactor | Dos párrafos de la carta | Un párrafo de la solicitud → `SolicitudCancelacion` | `MODEL_MAIN` | `src/agents/suscripcion/redactor.ts` |
| Revisor | Validadores + tono | `validarSolicitud` (código) + tono | `MODEL_FAST` | `src/agents/suscripcion/revisor.ts` |
| Mensajero | PDF, correo, recordatorio | Sin PDF. Programa el aviso al terminar la corrida; envía la solicitud al tocar «Cancelar» | código | `src/services/suscripciones/` |

Los archivos de `src/agents/*.ts` de reclamos no se editan. Los agentes nuevos importan `comun.ts` y `leerPagina.ts`.

**Derechos por código**: en este trámite no hay nada que interpretar (una fecha menos un día y dos fracciones fijas). Sus pasos se emiten desde las funciones que de verdad se ejecutan y la tarjeta dice «Con reglas fijas», como ya hace el análisis por reglas. No se presenta como decisión de un modelo.

## 2. Coordinación

```mermaid
flowchart TD
  I[Inicio] --> L[Lector]
  I --> E[Escucha]
  L --> C[Coordinador: cruce → DatosSuscripcion]
  E --> C
  C --> D[Derechos: base legal + día del aviso]
  C --> T[Detective: página para cancelar]
  D --> R[Redactor]
  T --> R
  R --> V[Revisor: validarSolicitud + modelo]
  V -- devuelve, máx. 1 vez --> R
  V -- aprueba --> F[vigilando]
```

`procesarSuscripcion(id, runId, deps, opciones)` en `src/orchestrator/suscripcion/index.ts`:

1. Presupuesto de 100 s con `crearPresupuesto` (objetivo: 60 s; esperado: unos 20 s).
2. **En paralelo**: `lector` (si hay captura) y `escucha` (si hay texto).
3. **Cruce** por código. Fecha del cobro, en orden: la escrita por la persona (`fechaCobroManual`); la explícita de la captura; `fechaInicio + diasPrueba` (queda `fechaCobroOrigen = 'calculada'`); la del texto. Sin ninguna: `FALTA_FECHA_COBRO`. Si la fecha ya pasó: `COBRO_YA_PASO`.
4. **En paralelo**: `derechos` (código) y `detective`.
5. `redactor` versión 1; el código arma `bloqueDatos` y `bloqueLey` y fija `fecha`.
6. `revisor`: `validarSolicitud`, luego el modelo. Una devolución como máximo y solo si quedan 30 s.
7. Si sigue con problemas: `solicitudDePlantilla`, que pasa por `validarSolicitud`. Si no pasa: `SOLICITUD_NO_VALIDA`.
8. `cerrarCorrida(id, runId, { estado: 'vigilando', cambios })`.

Después del cierre, **fuera del orquestador**, la ruta llama a `programarAviso(id, deps)` (sección 7).

Respaldos (todos se dicen en pantalla):

| Falla | Respaldo | Fatal |
|---|---|---|
| Lector sin servicio legible y sin texto | — | `CAPTURA_ILEGIBLE` |
| Sin fecha de cobro | La pantalla la pide | `FALTA_FECHA_COBRO` (se repite con la fecha) |
| Sin monto | `monto: null`; la pantalla y la solicitud no lo mencionan | no |
| Detective falla o no confirma | Entrada del directorio; si no hay: `no_encontrado` y pasos generales | no |
| Redactor o Revisor fallan | Solicitud de plantilla / solo validadores | no |

## 3. Detective: la página para cancelar

Directorio propio en `src/legal/servicios.ts` (no se toca `directorio.ts`):

```ts
export type ServicioConocido = {
  pais: Pais;
  nombres: string[];                 // variantes para reconocerlo en la captura
  dominios: string[];                // dominios que se pueden abrir
  paginaAyuda: string;               // dónde empieza a leer el Detective
  respaldo: { urlCancelacion: string; correoSoporte: string | null; fuenteUrl: string; verificadoEl: Fecha } | null;
  demostracion: boolean;             // true = marca ficticia; la pantalla lo dice
};
```

Contenido inicial: **solo Butaca Play** (`demostracion: true`), con dominio fijo `reclamo-listo-omega.vercel.app` y `paginaAyuda` = `https://reclamo-listo-omega.vercel.app/demo/butaca-play/ayuda`. El dominio es una constante y no depende del despliegue: así también lo lee una vista previa, donde la página propia está protegida por Vercel Authentication. Un servicio fuera del directorio: `no_encontrado`, sin búsqueda.

Herramientas (cada `execute` emite su `agente.paso` real):

```ts
consultarDirectorio: tool({ inputSchema: z.object({}), execute: async () => ({ paginaAyuda, respaldo }) }),   // 'directorio'
leerPagina: tool({ inputSchema: z.object({ url: z.url() }),
                   execute: async ({ url }) => leerPaginaSegura(url, servicio.dominios) }),                    // 'leer_pagina'
```

No se usa `web_search`: la página de ayuda del servicio conocido está en el directorio, y la búsqueda no aportó datos verificables en reclamos.

Proceso: `generateText` con las dos herramientas y `stopWhen: stepCountIs(3)`; luego `generateObject` con `CanalCancelacion` (sin `verificado` ni `origen`, que fija el código).

Prompt base:

```
Tarea: encuentra cómo se cancela una suscripción a {servicio} en {pais}.
1. Llama a consultarDirectorio y abre la página de ayuda con leerPagina.
2. urlCancelacion: el enlace que CANCELA la suscripción. No sirve un enlace que la pausa,
   la cambia de plan o lleva a una oferta. Anótalos en "descartados" con el motivo.
3. pasos: copia los pasos de la página tal como están escritos, en orden. No agregues pasos.
4. correoSoporte: solo si está escrito en la página.
No inventes enlaces ni correos ni los deduzcas del dominio.
```

Validación de código:

- `urlCancelacion` es `https`, su dominio está en `servicio.dominios` y aparece **literalmente** en el texto de una página leída. Entonces `origen: 'pagina'`, `verificado: true`, `fuenteUrl` = esa página.
- Cada paso debe aparecer literalmente en la página (comparación sin tildes ni mayúsculas). Si alguno no aparece, se descartan todos y se usan `PASOS_GENERALES` con `pasosVerificados: false`.
- `correoSoporte` literal en la página, o `null`.
- Si la URL no se confirma y hay respaldo: se usa con `origen: 'directorio'`. Sin respaldo: `tipo: 'no_encontrado'`.
- Nunca es fatal.

`PASOS_GENERALES`: «Entra a tu cuenta.» · «Abre “Membresía” o “Suscripción”.» · «Elige “Cancelar” y confirma.» · «Guarda el correo de confirmación.»

## 4. Redactor, Revisor y validadores

El código arma:

- `bloqueDatos`: «Soy titular de una suscripción a {servicio}{, plan {plan}}, registrada con el correo {correo}. El próximo cobro automático{ de {monto}} está previsto para el {fecha larga}.»
- `bloqueLey` (opcional, sección 6): cita y resumen exactos de la base.
- Cierre fijo: «Agradeceré la confirmación por escrito de la cancelación.»

El modelo escribe solo `asunto` y `parrafoSolicitud` (máximo 60 palabras):

```
Tarea: escribe un párrafo de una solicitud de cancelación de {nombre} dirigida a {servicio}.
El sistema ya escribió los datos de la suscripción y lo que dispone la ley. No los repitas:
no escribas montos, fechas ni artículos.
- parrafoSolicitud: pide cancelar la suscripción antes del próximo cobro y que no se realicen
  más cargos. Una o dos frases. Primera persona. Trato de "ustedes".
- asunto: "Solicitud de cancelación de mi suscripción a {servicio}".
Prohibido: acusar, amenazar, mencionar multas o sanciones, afirmar que la empresa incumple la ley,
pedir reembolsos (todavía no hay cobro), incluir contraseñas o datos de pago.
```

`validarSolicitud(solicitud, datos, normas, hoy)` en `src/orchestrator/suscripcion/validadores.ts`, sobre `textoSolicitud(solicitud)`. Reutiliza las funciones de `filtros.ts`:

| Validador | Regla |
|---|---|
| Servicio | El nombre del servicio aparece |
| Monto | Si hay monto, aparece completo con el formato del país. Cualquier otro importe: `dato_contradictorio` |
| Fechas | La fecha del cobro aparece en formato largo. Cualquier otra fecha larga debe ser la de hoy |
| Citas | Todo artículo mencionado está en `normas` |
| Lista negra, mayúsculas, datos personales, instrucciones | Los mismos filtros de reclamos, sobre `asunto` y `parrafoSolicitud`. Además: «contraseña», «clave», «reembolso» |
| Largo | 180 palabras o menos |

Plantilla (`solicitudDePlantilla`): `parrafoSolicitud` = «Solicito la cancelación de mi suscripción antes de esa fecha y que no se realice ningún cargo posterior.» Pasa por `validarSolicitud`. En pantalla: sello «Solicitud estándar».

## 5. Contratos nuevos (`src/contracts/suscripcion.ts`)

Archivo nuevo, reexportado desde `index.ts`. No modifica ningún esquema existente.

```ts
import { z } from 'zod';
import { AgenteId, Fecha, Moneda, Pais, ProblemaCarta } from './agentes';
import { Efecto, Persona, MIMES_BOLETA } from './caso';
import { CodigoError } from './errores';

export const EstadoSuscripcion = z.enum([
  'recibido', 'procesando', 'vigilando', 'toca_decidir',
  'solicitud_enviada', 'mantenida', 'error',
]);

export const NormaSuscripcionId = z.enum(['mx-art76bis-viii', 'mx-art76bis-ix']);

export const NuevaSuscripcion = z.object({
  persona: Persona,
  pais: Pais,
  captura: z.object({ mime: z.enum(MIMES_BOLETA), bytes: z.instanceof(Uint8Array) }).nullable(),
  texto: z.string().min(15).max(4000).nullable(),
}).refine(s => s.captura !== null || s.texto !== null, 'Falta la captura o el texto');

// Salida del Lector y de Escucha
export const LecturaSuscripcion = z.object({
  legible: z.boolean(),
  servicio: z.string().max(120).nullable(),
  plan: z.string().max(120).nullable(),
  monto: z.number().nonnegative().nullable(),
  moneda: Moneda.nullable(),                       // otra moneda: monto null y se dice en observaciones
  periodicidad: z.enum(['mensual', 'anual', 'otra']).nullable(),
  fechaInicio: Fecha.nullable(),
  diasPrueba: z.number().int().min(1).max(366).nullable(),
  fechaCobro: Fecha.nullable(),                    // solo si está escrita
  correoCuenta: z.email().nullable(),              // el correo con que se registró, si se ve
  confianza: z.enum(['alta', 'media', 'baja']),
  observaciones: z.string().max(300).nullable(),
});

// Salida del cruce
export const DatosSuscripcion = z.object({
  pais: Pais,
  servicio: z.string().max(120),
  plan: z.string().max(120).nullable(),
  monto: z.number().nonnegative().nullable(),
  moneda: Moneda,
  periodicidad: z.enum(['mensual', 'anual', 'otra']).nullable(),
  fechaInicio: Fecha.nullable(),
  diasPrueba: z.number().int().nullable(),
  fechaCobro: Fecha,
  fechaCobroOrigen: z.enum(['captura', 'calculada', 'texto', 'persona']),
  discrepancias: z.array(z.string().max(200)).max(5),
});

export const NormaSuscripcionVista = z.object({
  id: NormaSuscripcionId, cita: z.string(), resumen: z.string(), fuenteUrl: z.url(),
});

// Salida de Derechos (código)
export const PlanAviso = z.object({
  avisoPara: z.iso.datetime(),                     // fechaCobro − 1 día, 09:00 en la zona del país
  diasParaElCobro: z.number().int(),
  normas: z.array(NormaSuscripcionId).max(2),      // vacío si la base legal se recortó
  explicacionSimple: z.string().max(400),
});

export const CanalCancelacion = z.object({
  tipo: z.enum(['pagina', 'no_encontrado']),
  urlCancelacion: z.url().nullable(),
  correoSoporte: z.email().nullable(),
  pasos: z.array(z.string().max(200)).min(1).max(6),
  pasosVerificados: z.boolean(),                   // lo fija el código
  fuenteUrl: z.url().nullable(),
  fuenteTitulo: z.string().max(200).nullable(),
  verificado: z.boolean(),                         // lo fija el código
  origen: z.enum(['pagina', 'directorio', 'ninguno']),
  demostracion: z.boolean(),                       // servicio ficticio del directorio
  descartados: z.array(z.object({ valor: z.string().max(200), motivo: z.string().max(160) })).max(3),
});

export const SolicitudCancelacion = z.object({
  asunto: z.string().max(120),
  destinatario: z.string().max(160),
  bloqueDatos: z.string().max(400),                // código
  bloqueLey: z.string().max(700).nullable(),       // código
  parrafoSolicitud: z.string().max(400),           // modelo o plantilla
  normasCitadas: z.array(NormaSuscripcionId).max(2),
  version: z.number().int().min(1),
  fecha: Fecha,
  origen: z.enum(['redactor', 'plantilla']),
});

export const RevisionSolicitud = z.object({
  aprobada: z.boolean(),
  problemas: z.array(ProblemaCarta).max(8),
  indicaciones: z.string().max(500).nullable(),
});

export const Aviso = z.object({
  programadoPara: z.iso.datetime(),
  correo: Efecto.nullable(),                       // clave `aviso-sus:{id}`. null = no se programa
});

export const Decision = z.object({
  opcion: z.enum(['cancelar', 'mantener']),
  en: z.iso.datetime(),
  solicitudVersion: z.number().int().nullable(),   // la versión que la persona vio; null al mantener
  para: z.email().nullable(),                      // destino efectivo, congelado al decidir
  canalMostrado: z.string().max(200).nullable(),
  correo: Efecto.nullable(),                       // clave `cancelacion:{id}:v{version}`. null al mantener
});

export const ErrorSuscripcion = z.object({
  codigo: CodigoError, mensaje: z.string().max(300), agente: AgenteId.nullable(),
});

export const SuscripcionBase = z.object({
  id: z.string(),
  creadoEn: z.iso.datetime(),
  actualizadoEn: z.iso.datetime(),
  estado: EstadoSuscripcion,
  runId: z.string().nullable(),
  corridas: z.number().int(),                      // máximo 3
  pais: Pais,
  persona: Persona,
  texto: z.string().max(4000).nullable(),
  tieneCaptura: z.boolean(),
  fechaCobroManual: Fecha.nullable(),              // la escribe la persona si no se detectó
  lectura: LecturaSuscripcion.nullable(),
  datos: DatosSuscripcion.nullable(),
  plan: PlanAviso.nullable(),
  normas: z.array(NormaSuscripcionVista).max(2),
  canal: CanalCancelacion.nullable(),
  solicitud: SolicitudCancelacion.nullable(),
  revision: RevisionSolicitud.nullable(),
  aviso: Aviso.nullable(),
  decision: Decision.nullable(),
  error: ErrorSuscripcion.nullable(),
});
export const Suscripcion = SuscripcionBase.superRefine(/* invariantes */);

export const textoSolicitud = (s: SolicitudCancelacion): string => /* bloqueDatos + bloqueLey? + parrafoSolicitud + cierre fijo */;
```

### Transiciones (`TRANSICIONES_SUSCRIPCION`)

| De | A | Quién |
|---|---|---|
| `recibido` | `procesando` | Ruta `procesar`, al adquirir el candado |
| `error` | `procesando` | Ruta `procesar` (reintento o fecha manual), si `corridas < 3` |
| `procesando` | `vigilando`, `error` | Orquestador, **solo con `cerrarCorrida`** |
| `vigilando` | `toca_decidir` | Lectura del registro, cuando `ahora ≥ plan.avisoPara` |
| `vigilando`, `toca_decidir` | `solicitud_enviada`, `mantenida` | La persona |

`solicitud_enviada` y `mantenida` son finales. «Me cobraron igual» no cambia el estado: crea un reclamo aparte.

### Invariantes

- `estado ∈ {vigilando, toca_decidir, solicitud_enviada, mantenida}` ⇒ `datos`, `plan`, `canal` y `solicitud` no nulos.
- `estado = solicitud_enviada` ⇒ `decision.opcion = cancelar` y `decision.correo.estado = hecho`.
- `estado = mantenida` ⇒ `decision.opcion = mantener` y `decision.correo = null`.
- `canal.tipo = pagina` ⇒ `urlCancelacion` y `fuenteUrl` no nulos; `no_encontrado` ⇒ `urlCancelacion` nulo, `verificado = false`, `origen = ninguno`.
- `solicitud.normasCitadas ⊆ plan.normas`.
- `datos.moneda` corresponde al país.

## 6. Base legal (México)

**Verificado el 10-12-2026** contra el decreto oficial: «DECRETO por el que se adicionan las fracciones VIII y IX al artículo 76 Bis de la Ley Federal de Protección al Consumidor, en materia de cancelación de suscripciones y membresías con cobro recurrente» (https://sidof.segob.gob.mx/notas/docFuente/5775999). Entra en vigor al día siguiente de su publicación en el DOF. Coincide con la «última reforma publicada en el DOF el 12-12-2025» que ya registra `../04-base-legal.md` para el texto vigente de la Cámara de Diputados.

| id | Artículo | Qué establece (paráfrasis) | Cuándo se usa |
|---|---|---|---|
| `mx-art76bis-viii` | Art. 76 Bis, fracción VIII | El proveedor debe informar de forma clara, destacada y accesible si el servicio implica cobros automáticos recurrentes, su periodicidad, monto y fecha de cobro. Esos cobros requieren consentimiento expreso e informado. Si el contrato prevé renovación automática, debe notificar con al menos cinco días naturales de anticipación a la renovación y permitir la cancelación | Apoyo. Explica por qué la persona puede cancelar antes del cobro |
| `mx-art76bis-ix` | Art. 76 Bis, fracción IX | El proveedor debe contar con mecanismos que permitan a la persona consumidora cancelar el servicio, la suscripción o la membresía de manera inmediata | Principal en la solicitud |

Reglas:

- **No se afirma que la cancelación deba hacerse «por el mismo medio de contratación».** Esa frase circula en notas de prensa, pero no está en el texto del decreto que abrimos. La ley dice «de manera inmediata».
- La solicitud dice «la fracción IX del artículo 76 Bis dispone…». No dice «ustedes están obligados» ni menciona sanciones.
- No se afirma que el servicio incumplió por no avisar con cinco días: no vemos el buzón de la persona.
- **Antes de escribir `base.suscripciones.mx.ts`, el paquete S1 abre la fuente y coteja las dos paráfrasis palabra por palabra**, incluidos dos puntos que esta spec no confirmó con cita literal: (a) si la fracción VIII dice «sin penalización»; (b) que el encabezado del artículo 76 Bis cubre las contrataciones por medios electrónicos. Si algo no coincide, se corrige el resumen o se quita la norma.
- Si no hay tiempo o hay duda: **la solicitud funciona sin artículos** (`bloqueLey = null`, `plan.normas = []`). Es el tercer recorte del plan.

Archivo: `src/legal/base.suscripciones.mx.ts`, con el mismo tipo `Norma` adaptado (`id: NormaSuscripcionId`). No se toca `NormaId` ni `base.mx.ts`: las pruebas que cuentan once normas siguen pasando.

El aviso «no es asesoría legal» de `../04-base-legal.md` se muestra en la pantalla de decisión.

## 7. Servicios

`src/contracts/servicios.ts` recibe solo adiciones:

```ts
export interface RepositorioSuscripciones {
  crear(datos: NuevaSuscripcion): Promise<Suscripcion>;
  leer(id: string): Promise<Suscripcion | null>;          // aplica vigilando → toca_decidir cuando corresponde
  iniciarCorrida(id: string, cambios?: { fechaCobroManual: Fecha }): Promise<ResultadoIniciarCorrida>;
  guardarEnCorrida(id: string, runId: string, cambios: Partial<Suscripcion>): Promise<Suscripcion>;
  agregarEvento(id: string, runId: string, evento: EventoNuevo): Promise<void>;
  cerrarCorrida(id: string, runId: string, cierre: CierreCorridaSuscripcion): Promise<Suscripcion>;
  guardar(id: string, cambios: Partial<Suscripcion>): Promise<Suscripcion>;
  tomarCandadoEnvio(id: string): Promise<string | null>;
  soltarCandadoEnvio(id: string, token: string): Promise<void>;
  leerEventos(id: string, desde?: number): Promise<EventoCaso[]>;
  leerCaptura(id: string): Promise<Archivo | null>;
}

export type ProcesarSuscripcion = (id: string, runId: string, deps: ServiciosSuscripcion) => Promise<void>;
export type ProgramarAviso      = (id: string, deps: ServiciosSuscripcion) => Promise<Suscripcion>;
export type DecidirSuscripcion  = (id: string, decision: 'cancelar' | 'mantener', solicitudVersion: number,
                                   deps: ServiciosSuscripcion) => Promise<DecidirRespuesta>;

export type ServiciosSuscripcion = Pick<Servicios, 'correo' | 'limites' | 'ahora'> & { suscripciones: RepositorioSuscripciones };

export interface Contenedor {            // campo nuevo y opcional: undefined con la bandera apagada
  suscripciones?: {
    servicios: ServiciosSuscripcion;
    procesar: ProcesarSuscripcion;
    programarAviso: ProgramarAviso;
    decidir: DecidirSuscripcion;
  };
}
```

Claves en Redis (prefijo propio; no comparten espacio con `caso:`):

| Clave | Contenido | Vence |
|---|---|---|
| `sus:{id}` | JSON del registro | 14 días después de `fechaCobro` (mínimo 14 días, máximo 60) |
| `sus:{id}:captura` | `{ mime, base64 }` | igual |
| `sus:{id}:eventos` | Eventos de la corrida vigente | igual |
| `sus:{id}:candado:corrida` | `runId` | 150 s |
| `sus:{id}:candado:envio` | token | 60 s |

Al crear, antes de conocer la fecha, todo vence a los 14 días; `cerrarCorrida` extiende el vencimiento.

`cerrarCorrida` agrega los eventos terminales: en éxito, solo `caso.listo` (no hay `caso.estado` final, porque `vigilando` no es un `EstadoCaso`); en error, `caso.error`.

**`programarAviso`** (idempotente; lo llama la ruta `procesar` tras el orquestador):

1. Si el estado no es `vigilando` o `aviso` ya existe: devuelve el registro.
2. `programadoPara` = `plan.avisoPara`, o ahora + `FOLLOWUP_SECONDS` si existe. Si ya pasó: ahora.
3. Guarda `aviso` con `correo.estado = pendiente` y clave `aviso-sus:{id}`, **solo si** el correo de la persona está permitido y `programadoPara` cabe en la ventana de envío programado del proveedor (constante `VENTANA_PROGRAMADO_DIAS`, que S3 confirma en la prueba de humo). Si no: `correo = null` y la página lo dice.
4. Programa en Resend con `programarPara` y guarda `hecho`. Si falla: `fallo`. No es fatal: la página cambia igual.

**`decidirSuscripcion`**, con el mismo patrón del Mensajero (`../02-arquitectura.md`, sección 7):

- `mantener`: con el candado, guarda `decision`, cancela el aviso si sigue pendiente y pasa a `mantenida`.
- `cancelar`: candado con token → relee → `validarSolicitud` (422 si falla) → guarda `decision.correo = pendiente` con destinatario y clave congelados → `correo.enviar` con esa clave → `hecho` → cancela el aviso pendiente → `solicitud_enviada`. Reintentos con la misma clave; ventana de 23 horas igual que en reclamos.
- Repetir la misma decisión en un estado final devuelve el resultado existente. La contraria: `409 ESTADO_INVALIDO`.

## 8. Rutas nuevas

Todas bajo `src/app/api/suscripciones/`, `runtime = 'nodejs'`. Con `SUSCRIPCIONES` apagada responden `404`. Con `MAINTENANCE=1`, las que escriben responden `503`. Forma de error: la misma `RespuestaError`.

| Ruta | Entrada | Respuestas |
|---|---|---|
| `POST /api/suscripciones` | `multipart`: `nombre`, `correo`, `pais`, `captura` (imagen, hasta 1 MB) y/o `texto` (15 a 4.000) | `201 { id }` · `400` · `413` · `429` |
| `POST /api/suscripciones/:id/procesar` | JSON opcional `{ fechaCobroManual?: Fecha }` | `202 { runId }` iniciada · `200 { runId }` en curso o ya lista · `409 SIN_REINTENTOS` · `404` · `429`. `maxDuration = 300`; `after(async () => { await procesar(...); await programarAviso(...); })` |
| `GET /api/suscripciones/:id?desde=<seq>` | — | `200 SuscripcionConEventos { suscripcion, eventos, ahora }` · `404`. Aplica la transición perezosa |
| `POST /api/suscripciones/:id/decidir` | `{ decision: 'cancelar' \| 'mantener', solicitudVersion }` | `200 DecidirRespuesta { suscripcion, pasos }` · `409 ESTADO_INVALIDO` · `409 ENVIO_EN_CURSO` · `422 SOLICITUD_NO_VALIDA` · `502 CORREO_FALLO` |

Límites por IP: se reutilizan las acciones `crear`, `procesar` y `aprobar` de `ServicioLimites` (los contadores se comparten con reclamos; no hay cambio de contrato).

Ninguna ruta de `/api/casos/**` cambia.

### Códigos de error nuevos (adición a `errores.ts`)

| Código | HTTP | Texto para la persona |
|---|---|---|
| `SUSCRIPCION_NO_EXISTE` | 404 | No encontramos esta suscripción. |
| `CAPTURA_ILEGIBLE` | — | No pudimos leer la captura. Sube otra donde se vea el nombre del servicio. |
| `FALTA_FECHA_COBRO` | — | No encontramos la fecha del cobro. Escríbela y seguimos. |
| `COBRO_YA_PASO` | — | Ese cobro ya pasó. Si te cobraron y no querías, podemos hacer el reclamo. |
| `SOLICITUD_NO_VALIDA` | 422 | No pudimos dejar la solicitud en condiciones de enviarse. Inténtalo de nuevo. |

Se reutilizan sin cambios: `DATOS_INVALIDOS`, `ARCHIVO_GRANDE`, `LIMITE_ALCANZADO`, `EN_MANTENIMIENTO`, `ESTADO_INVALIDO`, `ENVIO_EN_CURSO`, `SIN_REINTENTOS`, `TIEMPO_AGOTADO`, `CORREO_FALLO`, `ERROR_INTERNO`.

### Variables de entorno

| Variable | Obligatoria | Para qué |
|---|---|---|
| `SUSCRIPCIONES` | no | `1` activa el módulo. Sin ella: sin enlace en el inicio y rutas en 404 |
| `FOLLOWUP_SECONDS` | no | Ya existe. Aquí reemplaza «un día antes del cobro» por «dentro de N segundos» |

## 9. Eventos del tablero

Se usa `EventoCaso` **sin cambios**: mismos tipos, mismos agentes y herramientas ya existentes (`ver_imagen`, `consultar_ley`, `calcular_plazo`, `directorio`, `leer_pagina`, `escribir`, `validar`, `revisar`). El único `caso.estado` que se emite es `procesando`.

Secuencia de ejemplo (caso de demo), que reproduce el orquestador falso:

```
caso.estado      procesando
agente.inicio    lector      "Leyendo tu correo de bienvenida"
agente.inicio    escucha     "Revisando si escribiste algo más"
agente.paso      lector      "Buscando el servicio, el monto y la fecha del cobro"      ver_imagen
agente.resultado escucha     "No escribiste nada más. Uso solo la captura."
agente.resultado lector      "Correo leído"   Servicio: Butaca Play · Plan: Estándar · Cobro: $149.00 MXN · Prueba: 7 días desde el 12 dic
agente.mensaje   coordinador → derechos   "Prueba de 7 días desde el 12 de diciembre. ¿Qué día cobran y cuándo avisamos?"
agente.mensaje   coordinador → detective  "Necesito la página oficial para cancelar Butaca Play."
agente.inicio    derechos    "Calculando cuándo avisarte"
agente.inicio    detective   "Buscando dónde se cancela"
agente.paso      derechos    "Consultando la ley sobre cobros automáticos"                consultar_ley
agente.paso      detective   "Revisando nuestro directorio de servicios"                  directorio
agente.paso      derechos    "Calculando el cobro: 12 de diciembre + 7 días"              calcular_plazo
agente.paso      detective   "Abriendo la página de ayuda de Butaca Play"                 leer_pagina   enlace
agente.resultado derechos    "Te aviso el 18 de diciembre"   Cobro: 19 dic 2026 · Aviso: 18 dic · Norma: art. 76 Bis, fr. IX LFPC · Con reglas fijas
agente.resultado detective   "Encontré dónde se cancela"     Página: …/demo/butaca-play/cancelar · Pasos: 3, confirmados · Descarté: «Pausar membresía»
agente.mensaje   detective → redactor    "Se cancela en la página oficial. Hay correo de soporte."
agente.inicio    redactor    "Escribiendo tu solicitud"
agente.resultado redactor    "Solicitud lista"
agente.inicio    revisor     "Revisando el tono y los datos"
agente.paso      revisor     "Comparando servicio, monto y fecha con tu captura"          validar
agente.resultado revisor     "Solicitud aprobada"   Tono: respetuoso · Datos: coinciden con tu captura · Sin datos de pago
caso.listo
```

Las mismas reglas de `../06-api-y-contratos.md`, sección 2: ningún paso decorativo; los pasos con herramienta salen de la función que se ejecutó.
