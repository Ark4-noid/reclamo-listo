# 03 · Plan de construcción

Un paquete S0 corto que va primero; después tres paquetes en paralelo que escriben solo en carpetas nuevas; un paquete S4 de demo y pruebas. Cabe en unas 12 horas de trabajo en paralelo y termina antes del congelamiento del viernes a las 19:30 (Santiago).

**Regla principal: el flujo de reclamos no se rompe.** Todo paquete debe dejar en verde, sin modificarlas, las 392 pruebas de Vitest y el e2e de reclamos. Un pull request que edite una prueba existente se rechaza.

## 1. Reglas

1. Valen las reglas de `../07-plan-construccion.md`, sección 1: carpetas con dueño, commits convencionales sin atribución de IA, nunca `--no-verify`, sin secretos, nada fuera del alcance.
2. **Carpetas nuevas, no archivos compartidos.** Los únicos archivos existentes que se editan están en la sección 7, con su dueño.
3. El módulo vive detrás de `SUSCRIPCIONES=1`. En producción queda apagado hasta HS2.
4. Ramas: `s0-contratos`, `s1-agentes`, `s2-interfaz`, `s3-servicios`, `s4-demo`. Pull requests chicos; el integrador fusiona.
5. En local, todo funciona con `USE_FAKES=1`.
6. No se compila después de cada cambio. Una sola corrida de `npm run build` antes de la fusión final que va a producción.

## 2. Paquete S0 — Contratos, falsos y bandera (integrador)

**Va primero. Duración objetivo: 1 h 30 min.** Puede hacerse el jueves en la noche.

| | |
|---|---|
| Archivos nuevos | `src/contracts/suscripcion.ts`; `src/fakes/suscripcionEjemplo.ts`, `src/fakes/eventosSuscripcion.ts`, `src/fakes/orquestadorSuscripcionFalso.ts`, `src/fakes/repositorioSuscripcionesMemoria.ts`; `demo/suscripcion/` (captura de ejemplo como PNG, `texto.txt`, `registro-esperado.json`); archivos de arranque que lanzan «no implementado» en `src/orchestrator/suscripcion/index.ts` y `src/services/suscripciones/index.ts` |
| Archivos existentes (solo adiciones) | `src/contracts/index.ts` (reexporta), `src/contracts/errores.ts` (5 códigos), `src/contracts/servicios.ts` (interfaces nuevas y campo opcional `suscripciones` en `Contenedor`), `src/lib/env.ts` (`SUSCRIPCIONES`), `src/lib/container.ts` (arma `suscripciones` si la bandera está encendida), `.env.example` |

**Listo cuando**: `npx tsc --noEmit` y `npm run lint` limpios; las pruebas existentes pasan sin cambios; con `USE_FAKES=1 SUSCRIPCIONES=1`, el contenedor entrega el orquestador falso y el repositorio en memoria.

**Pruebas (Vitest)**: cada esquema acepta el registro de ejemplo; invariantes (un `solicitud_enviada` sin correo `hecho` falla; un canal `pagina` sin URL falla); tabla de transiciones; `textoSolicitud`; con la bandera apagada, `contenedor.suscripciones` es `undefined`.

## 3. Paquete S1 — Agentes y orquestador

| | |
|---|---|
| Archivos | `src/agents/suscripcion/**`, `src/orchestrator/suscripcion/**`, `src/legal/servicios.ts`, `src/legal/base.suscripciones.mx.ts`, `tests/agentes/suscripcion/**` |
| Lee sin editar | `src/agents/comun.ts`, `src/agents/leerPagina.ts`, `src/orchestrator/filtros.ts`, `src/orchestrator/presupuesto.ts`, `src/lib/fechas.ts` |
| No toca | Ningún archivo existente de `agents`, `orchestrator` ni `legal` |

Orden:

1. Directorio de servicios y base legal (cotejando la fuente: `02-agentes-y-contratos.md`, sección 6).
2. Cruce, `PlanAviso`, `validarSolicitud` y `solicitudDePlantilla` (código puro). Con esto ya existe una solicitud válida sin ningún modelo.
3. Orquestador con agentes simulados.
4. Lector.
5. Detective (depende de la página de ayuda de S2 en producción; mientras tanto, con una copia local del HTML).
6. Redactor y Revisor.
7. Escucha (texto pegado).

**Listo cuando**: `npm run caso` (o un script hermano del integrador) ejecuta `procesarSuscripcion` sobre `demo/suscripcion/` con servicios en memoria y termina en `vigilando` con cobro el 19-12-2026 y aviso el 18-12-2026, en 60 s o menos, tres veces seguidas.

**Pruebas (Vitest)**:

- Cruce: fecha explícita; fecha calculada (inicio + 7 y + 30 días, cruzando fin de mes); la fecha de la persona manda; sin fecha → `FALTA_FECHA_COBRO`; fecha pasada → `COBRO_YA_PASO`.
- `PlanAviso`: un día antes a las 09:00 de Ciudad de México; cobro mañana → aviso inmediato.
- Detective, validación: URL literal en la página → `pagina`; URL que no aparece → respaldo o `no_encontrado`; un paso inventado → pasos generales; enlace de pausa elegido como cancelación → rechazado por la prueba del prompt con la página de demo.
- `validarSolicitud`: una buena pasa; fallan una con otro monto, una con otra fecha, una con «estafa», una con un número de tarjeta y una con «contraseña».
- Plantilla: pasa los validadores con y sin monto, con y sin base legal.
- Orquestador simulado: orden de eventos; devolución única; caída a plantilla; `CAPTURA_ILEGIBLE`; nunca más de 100 s; escritura tardía rechazada.

## 4. Paquete S2 — Interfaz

| | |
|---|---|
| Archivos | `src/app/(sitio)/suscripcion/**`, `src/app/(demo)/demo/butaca-play/**`, `src/components/suscripcion/**`, `tests/componentes/suscripcion/**` |
| Ediciones mínimas en existentes | `src/app/(sitio)/page.tsx` (la tarjeta enlace, tras la bandera); propiedades opcionales en `TableroEquipo`, `EtapaEquipo`, `TarjetaAgente` y `BarraPasos` (`01-flujo-y-pantallas.md`, sección 5) |

Trabaja con `USE_FAKES=1 SUSCRIPCIONES=1`.

Orden:

1. **Página de ayuda de Butaca Play** (`/demo/butaca-play/ayuda`, `/cancelar`, `/pausar`). Va primero y se fusiona sola: S1 la necesita en producción.
2. `useSuscripcion` y el tablero con los oficios de este trámite.
3. Pantalla de decisión (la del video) y solicitud enviada.
4. Registro (`/suscripcion`) y vigilando.
5. Falta la fecha, mantenida, error, enlace del inicio.
6. Conversión a reclamo (borrador precargado).

**Listo cuando**: con falsos, en 390 px, se recorre todo `01-flujo-y-pantallas.md` sin tocar la consola; el cambio a «Tú decides» aparece sin recargar; con la bandera apagada, el inicio se ve idéntico al de hoy.

**Pruebas (Vitest)**: el reductor existente con la secuencia de eventos de suscripción (todas las tarjetas terminan en `listo`); textos de la pantalla de decisión según el día (mañana, hoy, ya pasó); el borrador del reclamo.

## 5. Paquete S3 — Servicios y rutas

| | |
|---|---|
| Archivos | `src/services/suscripciones/**`, `src/app/api/suscripciones/**`, `tests/servicios/suscripciones/**` |
| Lee sin editar | `src/services/redis/almacen.ts`, `src/services/correo.ts`, `src/services/limites.ts`, `src/lib/http.ts` |
| No toca | `repositorioRedis.ts`, `mensajero.ts`, `seguimiento.ts`, `/api/casos/**` |

Orden:

1. Repositorio en Redis (claves `sus:`), con los mismos candados y `cerrarCorrida`. Se parte copiando la estructura de `repositorioRedis.ts`; no se refactoriza el original.
2. Rutas `crear`, `procesar` y `GET`.
3. `programarAviso` y la transición perezosa.
4. `decidirSuscripcion` (envío idempotente y cancelación del aviso).
5. Bandera: rutas en 404 con `SUSCRIPCIONES` apagada.

**Listo cuando**: en una vista previa de Vercel, con servicios reales y el orquestador falso, «Cancelar» hace llegar **un** correo a `DEMO_INBOX`; con `FOLLOWUP_SECONDS=60` llega el aviso y el registro pasa a `toca_decidir`.

**Pruebas (Vitest, Redis y Resend simulados)**:

- `iniciarCorrida` concurrente → una sola corrida; con `fechaCobroManual`, queda guardada.
- Transición perezosa una sola vez.
- Doble «Cancelar» simultáneo → un solo envío; falla tras enviar → reintento con la misma clave.
- «Mantener» no llama al correo y cancela el aviso pendiente.
- Decisión contraria en estado final → 409.
- `programarAviso` dos veces → un solo correo programado; correo no permitido → `correo: null`.
- Vencimiento de las claves según la fecha del cobro.
- Con la bandera apagada, las cuatro rutas responden 404.

## 6. Paquete S4 — Demo y prueba de punta a punta

| | |
|---|---|
| Archivos | `demo/suscripcion/**` (captura final), `tests/e2e/suscripcion.spec.ts`, `docs/entrega/**` |
| No toca | `src/**` |

1. Captura del correo de bienvenida de Butaca Play (`05-video.md`, sección 2): imagen sin logotipos.
2. **Un e2e de Playwright** con `USE_FAKES=1 SUSCRIPCIONES=1 FOLLOWUP_SECONDS=3`, a 390 px: registrar con la captura → tablero → vigilando → la página cambia sola a «Tú decides» → **Cancelar** (doble toque) → solicitud enviada con enlace y pasos. Un segundo caso corto: **Mantener**.
3. El e2e de reclamos existente se corre igual, con la bandera encendida y apagada.
4. Desde HS1: tres corridas reales y lista de errores por paquete.
5. Toma de respaldo del bloque del video junto con la del viernes en la noche.

## 7. Archivos existentes que se tocan

Lista cerrada. Cualquier otro requiere permiso del integrador.

| Archivo | Cambio | Dueño |
|---|---|---|
| `src/contracts/index.ts`, `errores.ts`, `servicios.ts` | Solo adiciones | S0 |
| `src/lib/env.ts`, `src/lib/container.ts`, `.env.example` | Bandera y campo opcional | S0 |
| `src/fakes/index.ts` | Reexporta los falsos nuevos | S0 |
| `src/app/(sitio)/page.tsx` | Tarjeta enlace tras la bandera | S2 |
| `TableroEquipo.tsx`, `EtapaEquipo.tsx`, `TarjetaAgente.tsx`, `BarraPasos.tsx` | Propiedades opcionales con el valor actual por defecto | S2 |
| `docs/spec/01-guion-demo.md` | Solo si se aprueba `05-video.md` | S4 |

## 8. Calendario (viernes 11, hora de Santiago)

| Hora | Qué |
|---|---|
| Jueves 23:30–01:00 o viernes 08:00–09:30 | **S0** en `main` |
| 09:30 | S1, S2 y S3 parten. S2 entrega primero la página de ayuda de Butaca Play |
| 11:00 | Página de ayuda en producción. S1: solicitud válida sin modelos. S3: repositorio y rutas de lectura |
| 13:30 | S1: orquestador con Lector y Detective reales. S2: decisión y solicitud enviada. S3: `decidir` |
| **15:30** | **HS1 — integración real** en una vista previa con `SUSCRIPCIONES=1` y `FOLLOWUP_SECONDS=60`: captura → `vigilando` → aviso → «Cancelar» → correo en el buzón |
| 15:30–18:00 | Correcciones. e2e en verde |
| **18:00** | **HS2 — decisión**: tres corridas reales seguidas sin fallas **y** el flujo de reclamos intacto (pruebas y una corrida real). Si se cumple: `npm run build` una vez, fusión y `SUSCRIPCIONES=1` en producción. **Si no se cumple: la bandera queda apagada, el módulo no entra al video y no se discute** |
| 18:00–19:30 | Solo errores |
| 19:30 | Congelamiento. Ensayos y toma de respaldo (calendario general) |

Reclamos tiene su propio hito H2 a las 16:00. Si H2 de reclamos falla, **todos los paquetes S se detienen** y sus personas pasan a corregir reclamos.

## 9. Orden de recorte

Si hay atraso, se suelta en este orden:

1. Conversión a reclamo con borrador precargado (queda un enlace simple a `/`).
2. Entrada por texto y Escucha con modelo (queda solo la captura; Escucha emite su línea fija).
3. Base legal en la solicitud (`bloqueLey = null`; la solicitud funciona sin artículos).
4. Revisor con modelo (deciden solo los validadores de código).
5. Redactor con modelo (queda la solicitud de plantilla, con su sello).
6. Aviso por correo (queda el cambio de estado en la página).
7. Detective con modelo (queda la lectura de la página con verificación por código, dicha como «De nuestro directorio»).

**No se recorta nunca**: captura → fecha del cobro leída o escrita → aviso un día antes (cambio visible en la página) → «Cancelar» o «Mantener» → al cancelar, un correo real al buzón de demostración con la solicitud, más el enlace y los pasos.

Si lo que no se recorta no está estable a las 18:00, el módulo completo queda fuera (bandera apagada).
