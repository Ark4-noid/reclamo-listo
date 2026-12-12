# 07 · Plan de construcción

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Un paquete 0 que va primero y solo; después, cuatro paquetes en paralelo que no comparten archivos; un paquete 5 opcional. Cada paquete lo construye un orquestador distinto.

**Orden de valor**: primero el caso de México completo con relato escrito. Todo lo demás (voz, Chile, panel) entra después, y solo si eso ya funciona.

## 1. Reglas para todos los paquetes

1. **Cada paquete escribe solo en sus carpetas.** Si necesita algo de otra, lo pide; no lo edita.
2. **El integrador es dueño de**: `src/contracts/**`, `src/lib/**` (incluido `container.ts`), `src/fakes/**`, `scripts/**`, `package.json`, el lockfile y toda la configuración de la raíz (TypeScript, Next, Tailwind, Vitest, Playwright). Nadie más los toca después del paquete 0.
3. **Una rama por paquete** (`p1-agentes`, `p2-interfaz`, `p3-servicios`, `p4-demo`, `p5-deska`), desde `main` después del paquete 0. Pull requests chicos y frecuentes; el integrador los fusiona. El repositorio bloquea commits directos en `main`.
4. **Commits convencionales**, sin atribución de IA. No se usa `--no-verify`.
5. **Sin secretos en el repositorio** ni en el historial: el sábado se hace público.
6. **No se agregan funciones fuera de `00-alcance.md`.** Las ideas van a una lista en el pull request.
7. En local, todo paquete debe funcionar con `USE_FAKES=1` para lo que no es suyo.
8. Dudas que no bloquean: se anota el supuesto en el pull request y se sigue.

Integrador: la sesión principal (Daniel). Fusiona, resuelve cambios de contrato y decide recortes.

## 2. Paquete 0 — Esqueleto compartido y prueba real

**Va primero. Nadie más empieza hasta que esté en `main`.** Duración objetivo: 2 h 30 min.

| | |
|---|---|
| Archivos | Raíz y configuración; `src/contracts/**`; `src/lib/**`; `src/fakes/**`; `scripts/humo.ts`; `src/app/api/**` (rutas delgadas); `src/app/layout.tsx`, `src/app/globals.css`; **un marcador de posición en `src/app/(sitio)/page.tsx`** (la ruta que después es del paquete 2; no se crea `src/app/page.tsx`); archivos de arranque en `src/orchestrator/index.ts`, `src/services/index.ts` y `src/legal/index.ts`; fixtures en `demo/mx/` |
| Depende de | `03-agentes.md` (esquemas y firmas), `06-api-y-contratos.md` (todo) |

Detalle:

- `vercel.json` con `"framework": "nextjs"` (configuración de la raíz, del integrador): declara el marco para la compilación en Vercel.
- **Versiones exactas** en `package.json` (sin `^`) y `package-lock.json` en el repositorio: `next` 15.x, `react` 19.x, `typescript`, `tailwindcss` 4.x, `zod` 4.x, `ai` 5.x, `@ai-sdk/anthropic` 2.x, `@upstash/redis`, `resend`, `pdf-lib`, `nanoid`, `lucide-react`, `vitest`, `@playwright/test`, `tsx`.
- `src/contracts/`: todos los esquemas, firmas, `TRANSICIONES`, invariantes con `superRefine`, `textoCarta`, códigos de error con sus textos.
- `src/lib/`: `env.ts`, `container.ts`, `ids.ts`, `paises.ts` (`PAISES_ACTIVOS = ['MX']`), `fechas.ts` (`sumarDiasHabiles`, `sumarMeses`, `diasEntre`, `fechaLarga`, `monto`).
- `src/fakes/`: caso de ejemplo de México completo, la secuencia de eventos de `06` con pausas, repositorio en memoria con los mismos candados, correo en consola, transcripción fija.
- Rutas: validan con Zod, llaman al contenedor, devuelven la forma de error acordada. `procesar` usa `iniciarCorrida` + `after()` y responde `202`.
- Archivos de arranque de `orchestrator`, `services` y `legal`: exportan funciones que lanzan «no implementado», para que todo compile.
- **Fixtures** en `demo/mx/`: `relato.txt` (el texto de la nota de voz), `ticket-coppel.png` (el ticket de `01-guion-demo.md` renderizado como imagen) y `caso-esperado.json`. Los paquetes 1 y 3 parten con esto; el paquete 4 los reemplaza por la foto real.
- `README.md` mínimo: cómo correr con `USE_FAKES=1`.

**Prueba de humo real** (`npm run humo`, con las claves ya cargadas): cada línea imprime ✓ o ✗ con el motivo.

1. `generateObject` con `MODEL_MAIN` y con `MODEL_FAST` (esquema de dos campos).
2. `generateObject` con `MODEL_MAIN` y la imagen `ticket-coppel.png`.
3. `generateText` con `web_search` acotada a `coppel.com`.
4. Redis: escribir, leer y `SET NX` de una clave de prueba.
5. Resend: un correo a `DEMO_INBOX` con un PDF generado con `pdf-lib` y la imagen del ticket adjuntos, y `replyTo`.
6. Resend: un correo programado a 60 s, y su cancelación.
7. ElevenLabs: transcribir un audio corto de prueba; confirma el `model_id`.

**Listo cuando**:

- Local con `USE_FAKES=1`: crear → procesar (202) → el sondeo ve la secuencia → `listo_para_aprobar` → aprobar → `enviado` → seguimiento → `escalado`. Aprobar dos veces devuelve lo mismo.
- `npx tsc --noEmit` y `npm run lint` sin errores.
- **`npm run humo` con los siete puntos en ✓**, o cada ✗ reportado al integrador con su plan B (`08-riesgos.md`). No se cierra el paquete 0 sin correr la prueba.
- Desplegado en Vercel; las rutas responden (con servicios reales cuando existan; no se exige que los falsos persistan en Vercel).

**Pruebas mínimas** (Vitest): cada esquema acepta el caso de ejemplo; invariantes (un `CanalReclamo` de tipo correo sin correo falla; una norma de otro país falla); `fechas.ts` (días hábiles cruzando fin de semana, +2 meses, fin de mes); tabla de transiciones; `textoCarta`; flujo completo de rutas con servicios falsos; doble `procesar` devuelve el mismo `runId`.

## 3. Paquete 1 — Agentes y orquestador

| | |
|---|---|
| Archivos | `src/agents/**`, `src/orchestrator/**`, `src/legal/**`, `tests/agentes/**` |
| Depende de | `contracts` (agentes, eventos, servicios), `lib/fechas.ts`. Documentos `03` y `04` |
| No toca | `services`, `app`, `components`, `lib`, `contracts`, `scripts` |

Orden:

1. `src/legal/`: base de **México**, `plazo()`, directorio (confirmando el respaldo de Coppel en su fuente), datos de escalamiento.
2. Validadores, plantillas y escalamiento (código puro, con sus pruebas). Con esto ya existe una carta válida sin ningún modelo.
3. Presupuesto y orquestador, con agentes simulados.
4. Lector y Escucha (relato escrito).
5. Derechos, con análisis por reglas de respaldo.
6. Redactor y Revisor.
7. Detective.
8. Chile (`base.cl.ts` y su regla de plazo): **solo después del hito H2**.

**Listo cuando**: `npm run caso -- demo/mx` ejecuta `procesarCaso` con servicios en memoria sobre los fixtures e imprime eventos, duración por etapa y caso final, con el resultado de `01-guion-demo.md`, **en 80 s o menos** en tres corridas seguidas.

**Pruebas mínimas** (Vitest):

- Base legal: once normas, todas con fuente; `mx-art77` exige garantía ofrecida; `mx-art92` y `mx-art93` no se admiten en `revisar_garantia`.
- `plazo()`: caso de demo (límite 23-01-2027); un caso con más de dos meses → `revisar_garantia`, sin fecha límite.
- Validadores: una carta buena pasa; fallan una con «estafa», una que menciona «92 TER» sin tenerlo en la lista, una con otro monto en el texto, una con una fecha ajena y una con un RUT.
- **Plantillas**: pasan los validadores en los tres escenarios; con `problemaDetalle` insultante o con instrucciones, usan el texto fijo y pasan; un caso construido para fallar termina en `CARTA_NO_VALIDA`.
- Orquestador con agentes simulados: orden de eventos; aprobación a la primera; devolución única; sin devolución cuando quedan menos de 30 s; caída a plantilla; `BOLETA_ILEGIBLE`; **un agente lento no supera los 100 s totales** (el trabajo se corta a los 98 s y el cierre cabe en el resto); **una escritura tardía con `runId` viejo se rechaza**.
- `leerPaginaSegura` rechaza `http://`, IP privadas y dominios fuera de la lista, también tras redirección.

## 4. Paquete 2 — Interfaz

| | |
|---|---|
| Archivos | `src/app/(sitio)/**` (reemplaza el marcador de posición), `src/components/**`, `public/**`. Desde el cierre del paquete 0, también `src/app/layout.tsx` y `src/app/globals.css` |
| Depende de | La API por HTTP (`06`, sección 3), los tipos de `contracts`, los textos de `05-ui.md` |
| No toca | `app/api`, `agents`, `services`, `lib`, `contracts` |

Trabaja con `USE_FAKES=1`. No necesita claves.

Orden:

1. `useCaso` (sondeo, reparto de eventos, lectura programada del seguimiento) y `TableroEquipo`.
2. Pantalla de aprobación y envío.
3. Inicio con **relato escrito** y foto con reducción en el navegador.
4. Enviado, seguimiento, escalado, resuelto, error.
5. Nota de voz.
6. Pulido visual.

**Listo cuando**: con `USE_FAKES=1`, en 390 px, se recorre todo el flujo de `05-ui.md` sin tocar la consola; los textos coinciden con el documento; todos los estados de error tienen pantalla; el cambio a «toca seguimiento» aparece sin recargar.

**Pruebas mínimas**: Vitest para el reductor de eventos de `useCaso` (secuencia de ejemplo → estado de cada tarjeta; eventos repetidos o con otro `runId` no rompen) y para la reducción de la foto. Revisión manual de la grabación de voz en Chrome y en Safari de iPhone.

## 5. Paquete 3 — Servicios y entrega

| | |
|---|---|
| Archivos | `src/services/**`, `tests/servicios/**`. Desde el cierre del paquete 0, también `src/app/api/**` |
| Depende de | `contracts` (servicios, caso, api), `lib/env.ts`, `lib/fechas.ts`. Documentos `02` (secciones 4, 6, 7, 8 y 9) y `05` (correos) |
| No toca | `agents`, `orchestrator`, `legal`, `components`, `lib`, `contracts` |

Orden:

1. Repositorio en Redis: claves, vencimientos, transiciones, `iniciarCorrida` atómico, escrituras con `runId`, candado de envío.
2. PDF.
3. Correo con Resend: regla del modo demostración, clave de idempotencia, cancelación.
4. `aprobarYEnviar` con el registro de efectos de `02`, sección 7.
5. `responderSeguimiento`, transición perezosa, límites por acción, `MAINTENANCE`.
6. Transcripción con ElevenLabs.
7. Ruta pública para Deska.

**Listo cuando**: en Vercel, con servicios reales y el orquestador falso, al aprobar llega **un** correo a `DEMO_INBOX` con la carta, `reclamo.pdf` y el ticket; con `FOLLOWUP_SECONDS=60` llega el aviso y el caso pasa a `toca_seguimiento`; un audio de prueba se transcribe.

**Pruebas mínimas** (Vitest, con Resend y Redis simulados):

- **Doble aprobación simultánea**: dos llamadas a la vez producen una sola llamada de envío.
- **Falla después del envío**: si se interrumpe tras enviar y antes de guardar `hecho`, el reintento usa la misma clave y el mismo destinatario; si ya estaba `hecho`, no llama a Resend.
- **Aprobar en cualquier estado posterior** devuelve el resultado existente.
- `cartaVersion` distinta → 409. Carta inválida → 422 con `problemas`.
- Correo: destinatario fuera de la lista lanza `DESTINO_NO_PERMITIDO`; `EMAIL_MODE` distinto de `demo` no arranca.
- PDF: caso de ejemplo; **texto máximo** (todos los campos en su tope) pagina sin cortar líneas; **tildes, ñ, ¿ y ¡** presentes en el texto extraído; emojis y comillas tipográficas no lo rompen; dos generaciones dan la misma huella.
- Repositorio: `iniciarCorrida` concurrente entrega una sola corrida; escritura con `runId` viejo lanza `CorridaObsoleta`; la transición perezosa ocurre una sola vez; transiciones inválidas se rechazan.
- Seguimiento: marcar resuelto cancela el aviso pendiente.
- Límites: la creación número 21 de la misma IP en una hora se rechaza; la cuarta corrida de un caso se rechaza.

## 6. Paquete 4 — Demo, pruebas de punta a punta y entrega

| | |
|---|---|
| Archivos | `demo/**` (desde el cierre del paquete 0), `tests/e2e/**`, `README.md`, `docs/entrega/**` |
| Depende de | `01-guion-demo.md`, la aplicación desplegada |
| No toca | `src/**`. Los errores que encuentre se reportan al paquete dueño |

Orden:

1. Foto real del ticket (impreso y fotografiado) y nota de voz en `webm` y `m4a`.
2. Prueba de Playwright con `USE_FAKES=1`: relato escrito, foto, aprobar, seguimiento, escalado; **recarga a mitad de la corrida**; **doble toque en «Aprobar y enviar»**.
3. Desde H1: ensayos con servicios reales y lista de errores por paquete.
4. Viernes en la noche: toma de respaldo del video.
5. Sábado: video final, `README.md`, descripción, revisión de secretos en el historial.

**Listo cuando**: video de 1:50 (máximo 2:00) subido y visible sin cuenta; `README.md` con qué es, cómo se usa, cómo funcionan los agentes y cómo correrlo; descripción lista; repositorio público sin secretos.

## 7. Paquete 5 — Panel de Deska (opcional, última prioridad)

| | |
|---|---|
| Archivos | `deska-panel/**` |
| Depende de | `GET /api/publico/casos/:id` (paquete 3, paso 7). Documento `09-panel-deska.md` |
| Empieza | Solo si el hito H2 se cumplió |

Solo el panel «Mis reclamos». Por la revisión de Deska, **se envía el viernes antes de las 20:00**.

## 8. Calendario (hora de Santiago)

### Jueves 10

| Hora | Qué |
|---|---|
| 18:15 | Spec revisada en `main`. Daniel: integración de Upstash en el proyecto de Vercel, claves en Vercel y en `.env.local`, búsqueda web activa en Anthropic, remitente de Resend |
| 18:30–21:00 | **Paquete 0**, incluida la prueba de humo real |
| 21:00 | **H0**: esqueleto en `main`, desplegado, `npm run humo` corrido. Los paquetes 1, 2 y 3 **parten en cuanto H0 esté**, esta misma noche |

### Viernes 11

| Hora | Qué |
|---|---|
| 09:00 | Todos los paquetes corriendo. El paquete 4 entrega la foto real del ticket antes de las 10:30 |
| **12:00** | **H1 — integración real**: en Vercel, con servicios reales, el caso de México con **relato escrito** llega de punta a punta: agentes reales → aprobar → correo con PDF en el buzón. Puede verse feo; tiene que funcionar |
| 12:00–16:00 | Correcciones de la integración. Nota de voz. Tiempos (80 s). Pulido de la interfaz |
| 16:00 | **H2 — flujo estable**: tres corridas seguidas sin fallas. Aquí se decide: ¿Chile?, ¿panel de Deska? Si H2 no se cumple, no se abre ninguno de los dos |
| 16:00–19:30 | Correcciones. Opcionales, solo con H2 cumplido |
| 19:30 | **H3**: se congelan las funciones. Desde aquí, solo errores |
| 19:30–21:00 | Tres ensayos completos y **toma de respaldo del video** |
| 20:00 | Tope para enviar el panel a revisión de Deska |

### Sábado 12

| Hora | Qué |
|---|---|
| 09:00–10:30 | Solo errores que afecten al video. Tres ensayos seguidos sin fallas |
| 10:30–12:00 | Grabación y edición |
| 12:00–13:00 | `README.md`, descripción, repositorio público, enlace de prueba |
| **13:00** | **Entrega interna** |
| 13:00–14:30 | Colchón. Carga en «Mi equipo» y verificación del video sin cuenta |
| 14:30 | Tope para guardar la entrega |
| 15:00 | Cierre oficial |

## 9. Cambios de contrato

1. El paquete escribe el cambio propuesto (qué campo, por qué) y se lo manda al integrador.
2. El integrador decide en el momento, hace el cambio en `src/contracts/` por un pull request propio y avisa a todos.
3. Agregar un campo opcional: casi siempre sí. Renombrar o quitar: solo si algo no puede funcionar sin eso.

## 10. Recortes

**Ya recortado antes de construir** (no está en el MVP): edición de la carta, historial «Tus reclamos», segundo aviso a la empresa, acciones MCP en Deska, generación del texto de escalamiento con modelo.

**Condicionado al hito H2** (se construye solo si el flujo de México está estable): Chile, panel de Deska.

Si aun así hay atraso, se suelta en este orden:

1. Panel de Deska.
2. Chile.
3. Aviso de seguimiento por correo (queda el cambio de estado en la página).
4. Búsqueda web del Detective (queda el directorio, identificado como tal en pantalla).
5. Nota de voz (queda el relato escrito).

**No se recorta nunca**: relato + foto → agentes visibles con herramientas reales → una aprobación → un correo real con PDF → texto para Profeco.
