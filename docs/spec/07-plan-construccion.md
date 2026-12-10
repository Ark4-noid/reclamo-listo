# 07 · Plan de construcción

Un paquete 0 que va primero y solo; después, cuatro paquetes en paralelo que no comparten archivos; un paquete 5 opcional. Cada paquete lo construye un orquestador distinto.

## 1. Reglas para todos los paquetes

1. **Cada paquete escribe solo en sus carpetas.** Si necesita algo de otra, lo pide; no lo edita.
2. **Los contratos (`src/contracts/`) están congelados** al terminar el paquete 0. Ver sección 9, «Cambios de contrato».
3. **Nadie toca `package.json` después del paquete 0.** El paquete 0 instala todas las dependencias. Si falta una, se pide al integrador.
4. **Una rama por paquete** (`p1-agentes`, `p2-interfaz`, `p3-servicios`, `p4-demo`, `p5-deska`), desde `main` después del paquete 0. Pull requests chicos y frecuentes hacia `main`; el integrador los fusiona.
5. **Commits convencionales**, sin atribución de IA. No se usa `--no-verify`.
6. **Sin secretos en el repositorio**, ni en el historial: el sábado se hace público.
7. **No se agregan funciones fuera de `00-alcance.md`.** Las ideas van a una lista en el pull request, no al código.
8. Todo paquete debe funcionar con `USE_FAKES=1` para lo que no es suyo.
9. Dudas que no bloquean: se anota el supuesto en el pull request y se sigue.

Integrador: la sesión principal (Daniel). Es quien fusiona, resuelve cambios de contrato y decide recortes.

## 2. Paquete 0 — Esqueleto compartido

**Va primero. Nadie más empieza hasta que esté en `main`.** Duración objetivo: 2 h 30 min.

| | |
|---|---|
| Archivos | Todo el andamiaje: `package.json`, `tsconfig.json`, configuración de Next, Tailwind, Vitest y Playwright; `src/contracts/**`; `src/lib/**`; `src/fakes/**`; `src/app/api/**` (rutas delgadas); `src/app/layout.tsx`, `src/app/globals.css` y una página `/` provisional; **archivos vacíos de arranque** en `src/orchestrator/index.ts`, `src/services/index.ts` y `src/legal/index.ts` |
| Depende de | `03-agentes.md` (esquemas), `06-api-y-contratos.md` (todo) |
| Entrega | Proyecto Next.js 15 que compila; contratos completos; orquestador y servicios falsos; las siete rutas de la API funcionando contra `lib/container.ts`; despliegue en Vercel con `USE_FAKES=1` |

Detalle:

- Dependencias que instala: `next@15`, `react@19`, `typescript`, `tailwindcss@4`, `zod@4`, `ai@^5`, `@ai-sdk/anthropic` y `@ai-sdk/openai` (línea v5), `@upstash/redis`, `resend`, `pdf-lib`, `nanoid`, `lucide-react`, `vitest`, `@playwright/test`.
- `src/lib/container.ts`: si `USE_FAKES=1`, devuelve lo de `src/fakes/`; si no, importa `procesarCaso` de `src/orchestrator`, `crearServicios` y `aprobarYEnviar` de `src/services`. Los archivos de arranque de esas carpetas exportan funciones que lanzan «no implementado», para que todo compile desde el primer día.
- `src/lib/fechas.ts`: `sumarDiasHabiles`, `sumarMeses`, `diasEntre`, `fechaLarga(pais)`, `monto(pais)`.
- `src/fakes/`: caso de ejemplo de México completo (todos los campos de `Caso`), la secuencia de eventos de `06-api-y-contratos.md` con pausas, repositorio en memoria, correo que escribe en consola, transcripción fija. El PDF falso devuelve un PDF mínimo válido.
- Rutas: validan con Zod, llaman al contenedor y devuelven errores con la forma acordada. La ruta `procesar` implementa el flujo de eventos, el guardado de cada evento y `after()`.
- `README.md` mínimo: cómo correr con `USE_FAKES=1`.

**Listo cuando**:

- `npm run dev` con `USE_FAKES=1`: `POST /api/casos` → `procesar` transmite la secuencia → `GET` devuelve el caso `listo_para_aprobar` → `aprobar` → `enviado` → `seguimiento` → `escalado`.
- `npx tsc --noEmit` y `npm run lint` sin errores.
- Desplegado en Vercel (vista previa) y el flujo falso responde ahí.

**Pruebas mínimas**: Vitest — cada esquema acepta el caso de ejemplo; `fechas.ts` (días hábiles cruzando fin de semana, +2 meses, +6 meses, fin de mes); la tabla de transiciones de estado. Una prueba de las rutas con servicios falsos recorriendo el flujo completo.

## 3. Paquete 1 — Agentes y orquestador

| | |
|---|---|
| Archivos | `src/agents/**`, `src/orchestrator/**`, `src/legal/**`, `tests/agentes/**` |
| Depende de | `contracts/agentes.ts`, `contracts/eventos.ts`, `contracts/servicios.ts` (interfaz `Servicios`, tipo `ProcesarCaso`), `lib/fechas.ts`. Documentos `03` y `04` |
| No toca | `services`, `app`, `components` |

Orden:

1. Prueba de humo: `generateObject` con `MODEL_MAIN` y `MODEL_FAST`; `web_search` activa. Si algo falla, avisar de inmediato.
2. `src/legal/`: base de Chile y México tal como está en `04-base-legal.md`, `consultarBaseLegal`, `calcularPlazo`, `directorio.ts`, datos de escalamiento.
3. Lector y Escucha (con el servicio de transcripción falso al principio).
4. Cruce de datos y Derechos, con su análisis determinista de respaldo.
5. Redactor, validadores, Revisor, plantillas.
6. Detective con `leerPaginaSegura`.
7. Orquestador completo con eventos, topes de tiempo y errores.
8. Texto de escalamiento.

**Listo cuando**: un script (`npm run caso -- demo/mx`) ejecuta `procesarCaso` con servicios en memoria sobre los archivos de demo e imprime los eventos y el caso final, para México y para Chile, en menos de 90 s, con el resultado esperado de `01-guion-demo.md`.

**Pruebas mínimas** (Vitest):

- Base legal: doce normas, todas con fuente; ningún id fuera de `NormaId`.
- `calcularPlazo`: los dos casos de demo y un caso vencido por país.
- Validadores: una carta buena pasa; fallan una con «estafa», una con un artículo fuera de la lista, una con monto distinto y una con un RUT.
- Plantillas: pasan los validadores en los cuatro escenarios.
- Análisis determinista: escenario correcto para fechas dentro, entre 2 meses y 90 días (México), y fuera.
- Orquestador con agentes simulados: orden de eventos, devolución única del Revisor, caída a plantilla, `BOLETA_ILEGIBLE`, tope de tiempo.
- `leerPaginaSegura` rechaza `http://`, `localhost` e IP privadas.
- Las pruebas con modelos reales no corren en cada commit: se ejecutan a mano con el script.

## 4. Paquete 2 — Interfaz

| | |
|---|---|
| Archivos | `src/app/(sitio)/**` (páginas `/` y `/caso/[id]`), `src/components/**`, `public/**`. Desde que el paquete 0 termina, también `src/app/layout.tsx` y `src/app/globals.css` |
| Depende de | La API por HTTP (`06`, sección 3), los tipos de `contracts`, los textos de `05-ui.md` |
| No toca | `app/api`, `agents`, `services` |

Trabaja siempre con `USE_FAKES=1`. No necesita ninguna clave.

Orden:

1. `useCaso` (flujo de eventos, reconexión, sondeo) y `TableroEquipo` con las seis tarjetas: es lo que vale 25 puntos.
2. Pantalla de aprobación y envío.
3. Inicio: grabación de voz, foto con reducción en el navegador, formulario.
4. Enviado, seguimiento, escalado, resuelto, error.
5. «Tus reclamos» y pulido visual.

**Listo cuando**: con `USE_FAKES=1`, en 390 px de ancho, se recorre todo el flujo de `05-ui.md` sin tocar la consola; los textos coinciden con el documento; todos los estados de error tienen pantalla.

**Pruebas mínimas**: Vitest para el reductor de eventos de `useCaso` (secuencia de ejemplo → estado de cada tarjeta; eventos repetidos o fuera de orden no rompen) y para la función que reduce la foto. Revisión manual en Chrome y Safari de iPhone de la grabación de voz.

## 5. Paquete 3 — Servicios y entrega

| | |
|---|---|
| Archivos | `src/services/**`, `tests/servicios/**`. Desde que el paquete 0 termina, también `src/app/api/**` |
| Depende de | `contracts/servicios.ts`, `contracts/caso.ts`, `contracts/api.ts`, `lib/env.ts`, `lib/fechas.ts`. Documentos `02` (secciones 4, 7, 8 y 9) y `05` (sección 4, correos) |
| No toca | `agents`, `orchestrator`, `legal`, `components` |

Orden:

1. Repositorio de casos en Redis (claves y vencimientos de `02`, transiciones).
2. PDF de la carta.
3. Correo con Resend, con la regla del modo demostración.
4. `aprobarYEnviar` (Mensajero): PDF, correo, fecha de seguimiento, aviso programado.
5. Transcripción.
6. Transición perezosa a `toca_seguimiento`, límites por IP y por día.
7. Ruta pública para el panel de Deska (`/api/publico/casos/:id`, con CORS).

**Listo cuando**: con claves reales y el orquestador falso, al aprobar llega al buzón de demostración un correo con la carta, `reclamo.pdf` y la boleta; con `FOLLOWUP_SECONDS=60` llega el aviso y el caso pasa a `toca_seguimiento`; un audio de `demo/` se transcribe bien.

**Pruebas mínimas** (Vitest):

- Correo: un destinatario fuera de la lista lanza `DESTINO_NO_PERMITIDO`; con `EMAIL_MODE` distinto de `demo` no arranca.
- PDF: se genera para el caso de ejemplo, pesa menos de 200 KB, no falla con emojis ni comillas tipográficas en el texto, corta bien un párrafo largo.
- Mensajero con servicios simulados: orden de pasos; aprobar dos veces envía un solo correo; si el correo falla, el estado no cambia.
- Repositorio: rechaza transiciones inválidas; la transición perezosa ocurre una sola vez.
- Límites: la sexta petición de la misma IP en una hora se rechaza.

## 6. Paquete 4 — Demo, pruebas de punta a punta y entrega

| | |
|---|---|
| Archivos | `demo/**`, `tests/e2e/**`, `README.md`, `docs/entrega/**` |
| Depende de | `01-guion-demo.md`, la aplicación desplegada |
| No toca | `src/**` (los errores que encuentre se reportan al paquete dueño) |

Orden:

1. Viernes temprano: materiales de demo — ticket de México y boleta de Chile (impresos y fotografiados), las dos notas de voz en `webm` y `m4a`, y los relatos escritos. Los paquetes 1 y 3 los necesitan para probar: **es lo primero**.
2. Prueba de Playwright del flujo completo con `USE_FAKES=1` (relato escrito, foto de demo, aprobar, seguimiento, escalado).
3. Desde el hito H2: ensayos con claves reales, lista de errores por paquete.
4. Viernes en la noche: toma de respaldo del video.
5. Sábado: video final, `README.md` completo, texto de la descripción, revisión de secretos en el historial antes de hacer público el repositorio.

**Listo cuando**: video de 2:00 o menos subido y visible sin cuenta; `README.md` con qué es, cómo se usa, cómo funcionan los agentes (con el diagrama) y cómo correrlo; descripción lista; repositorio público sin secretos.

**Pruebas mínimas**: la de Playwright pasa en local y contra la vista previa de Vercel.

## 7. Paquete 5 — Panel de Deska (opcional, última prioridad)

| | |
|---|---|
| Archivos | `deska-panel/**` |
| Depende de | `GET /api/publico/casos/:id` (paquete 3, paso 7). Documento `09-panel-deska.md` |
| Empieza | Solo si el hito H2 se cumplió |

Por la revisión de Deska, si se hace, **se envía el viernes antes de las 22:00**. Detalle y criterio de listo en `09-panel-deska.md`.

## 8. Calendario (hora de Santiago)

### Jueves 10

| Hora | Qué |
|---|---|
| 19:30–20:30 | Revisión de la spec. Daniel resuelve `PREGUNTAS.md`: cuentas, claves, dominio de correo, proyecto en Vercel |
| 21:00–23:30 | **Paquete 0** |
| 23:30 | **H0**: esqueleto en `main` y desplegado con `USE_FAKES=1`. Si no se alcanza, se termina el viernes antes de las 09:00 |

### Viernes 11

| Hora | Qué |
|---|---|
| 09:00 | Arrancan los paquetes 1, 2, 3 y 4 en paralelo. El paquete 4 entrega los materiales de demo antes de las 10:30 |
| 13:00 | **H1**: P1 — Lector, Escucha y Derechos funcionan por script. P2 — tablero y aprobación con datos falsos. P3 — Redis, PDF y correo reales |
| 17:00 | **H2**: integración. Vista previa de Vercel sin `USE_FAKES`; el caso de México llega de punta a punta |
| 17:00–20:00 | Correcciones. Caso de Chile. Paquete 5 si H2 se cumplió |
| 20:00 | **H3**: se congelan las funciones. Desde aquí, solo errores |
| 20:00–21:30 | Tres ensayos completos y **toma de respaldo del video** |
| 22:00 | Tope para enviar el panel a revisión de Deska |

### Sábado 12

| Hora | Qué |
|---|---|
| 09:00–10:30 | Solo errores que afecten al video. Tres ensayos seguidos sin fallas |
| 10:30–12:00 | Grabación y edición del video |
| 12:00–13:00 | `README.md`, descripción, repositorio público, enlace de prueba |
| **13:00** | **Entrega interna**: aplicación, video, repositorio y descripción listos |
| 13:00–14:30 | Colchón. Carga en «Mi equipo» y verificación del video sin cuenta |
| 14:30 | Tope para guardar la entrega |
| 15:00 | Cierre oficial |

## 9. Cambios de contrato

Si un paquete descubre que un contrato no sirve:

1. Escribe el cambio propuesto (qué campo, por qué) y se lo manda al integrador.
2. El integrador decide en el momento, hace el cambio en `src/contracts/` directo en `main` y avisa a todos los paquetes.
3. Cambios que **agregan** un campo opcional: se aceptan casi siempre. Cambios que renombran o quitan: solo si algo no puede funcionar sin eso.

## 10. Qué se recorta si hay atraso

En este orden, de lo primero que se suelta a lo último:

1. Acciones MCP del panel de Deska.
2. Panel de Deska completo.
3. Caso de Chile en el video (la base legal de Chile se queda).
4. Edición de la carta por la persona.
5. Listado «Tus reclamos».
6. Aviso de seguimiento por correo programado (queda la transición en la página, con `FOLLOWUP_SECONDS`).
7. Detective por búsqueda web (queda el directorio de respaldo, y se dice en el video).
8. Nota de voz (queda el relato escrito).

**No se recorta nunca**: relato + foto → agentes visibles → una aprobación → correo real con PDF → texto para el organismo.

## 11. Si sobra tiempo (sábado antes de las 10:30, solo con todo lo anterior estable)

1. Segundo aviso automático a la empresa al marcar «No me han respondido».
2. Animación de la carta escribiéndose.
3. Panel MCP de Deska.
