# 03 · Plan de construcción (núcleo)

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

**Regla principal: el flujo de reclamos no se rompe y no cede personas antes de estar estable.**

## 1. Condición de inicio

**No empieza ningún paquete hasta que la H2 de reclamos esté acreditada.** Acreditada significa: tres corridas reales seguidas del caso de México, de punta a punta y con correo, anotadas con hora y resultado en el estado de la construcción. No basta con «va bien».

| Momento | Regla |
|---|---|
| H2 acreditada | Se abre N0. Las horas de la sección 9 son relativas a ese momento (T0) |
| **H2 sin acreditar el viernes a las 10:30** | **El módulo no se construye.** No hay excepción: desde las 10:30 ya no cabe el plan con su ventana de integración |

Mientras tanto no se desvía a nadie: ni contratos, ni falsos, ni «adelantar» la página de ayuda.

## 2. Reglas

1. Valen las reglas de `../07-plan-construccion.md`, sección 1: carpetas con dueño, commits convencionales sin atribución de IA, nunca `--no-verify`, sin secretos, nada fuera del alcance.
2. **Carpetas nuevas.** Los únicos archivos existentes que se editan están en la sección 7.
3. El módulo vive detrás de `SUSCRIPCIONES=1`. En producción queda apagado hasta HS.
4. Ramas: `n0-contratos`, `n1-agentes`, `n2-interfaz`, `n3-servicios`, `n4-demo`. Pull requests chicos; el integrador fusiona.
5. Ninguna prueba existente se modifica. Un pull request que edite una se rechaza.
6. No se compila después de cada cambio. Una sola corrida de `npm run build` antes de la fusión que va a producción.

## 3. Paquete N0 — Contratos, falsos y bandera (integrador)

**Va primero. 1 h 30 min.**

| | |
|---|---|
| Archivos nuevos | `src/contracts/suscripcion.ts`; `src/fakes/suscripcionEjemplo.ts`, `eventosSuscripcion.ts`, `orquestadorSuscripcionFalso.ts`, `repositorioSuscripcionesMemoria.ts`; `demo/suscripcion/` (captura de ejemplo y `registro-esperado.json`); `scripts/retirar-avisos.ts`; archivos de arranque en `src/orchestrator/suscripcion/index.ts` y `src/services/suscripciones/index.ts` |
| Archivos existentes (solo adiciones) | `src/contracts/index.ts`, `errores.ts` (7 códigos), `servicios.ts`; `src/lib/env.ts` (`SUSCRIPCIONES`, `SUBS_DAILY_LIMIT`); `src/lib/container.ts` (arma `suscripciones`, con su instancia propia de límites); `src/fakes/index.ts`; `package.json` (script `retirar-avisos`); `.env.example` |

**Listo cuando**: `tsc` y lint limpios; las pruebas existentes pasan sin cambios; con `USE_FAKES=1 SUSCRIPCIONES=1` el contenedor entrega el orquestador falso y el repositorio en memoria; con la bandera apagada, `contenedor.suscripciones` es `undefined`.

**Pruebas (Vitest)**: esquemas con el registro de ejemplo; invariantes; tabla de transiciones; `textoSolicitud`; el contenedor crea los límites con prefijo `sus:`.

## 4. Paquete N1 — Agentes y orquestador (3 h 30 min)

| | |
|---|---|
| Archivos | `src/agents/suscripcion/**`, `src/orchestrator/suscripcion/**`, `src/legal/servicios.ts`, `tests/agentes/suscripcion/**` |
| Lee sin editar | `agents/comun.ts`, `agents/leerPagina.ts`, `orchestrator/filtros.ts`, `orchestrator/presupuesto.ts`, `lib/fechas.ts` |

Orden: (1) cruce, reglas de fecha, instante del aviso, saneamiento, plantilla y validadores: código puro; (2) orquestador con agentes simulados; (3) Lector; (4) Detective.

**Listo cuando**: `procesarSuscripcion` sobre `demo/suscripcion/` termina en `vigilando` con cobro el 19-12-2026 e instante real el 18-12-2026 a las 09:00 de México, tres veces seguidas, en 40 s o menos.

**Pruebas (Vitest)**:

- **Fechas en `America/Mexico_City`**: a las 00:30 UTC (todavía «ayer» en México) el día se calcula con la fecha de México; cobro hoy y mañana → instante = cierre, también antes de las 09:00; cobro en 2 días → 09:00 del día anterior; en 30 días → admitido; en 31 → `COBRO_MUY_LEJOS`; ayer → `COBRO_YA_PASO`; inicio + 7 y + 30 días cruzando fin de mes; la fecha manual manda.
- **Instante único**: con `segundosAviso = 60`, `instante = cierre + 60 s`, `adelantado = true` e `instanteReal` intacto; sin él, `instante = instanteReal`.
- Saneamiento: un plan con 16 dígitos queda `null`; un servicio con URL → `CAPTURA_ILEGIBLE`.
- Detective, validación: URL literal → `pagina`; URL ausente → respaldo o `no_encontrado`; un paso inventado → pasos generales; el enlace de pausa nunca queda como cancelación.
- `validarSolicitud`: una buena pasa; fallan con otro monto, otra fecha, un número de tarjeta, «contraseña» y un segundo correo.
- La plantilla pasa los validadores con y sin monto, con y sin plan, y con la fecha del cobro ya pasada.
- Orquestador simulado: orden de eventos; el aviso queda en `pendiente` en el mismo cierre; nunca más de 100 s; escritura tardía rechazada.

## 5. Paquete N2 — Interfaz (4 h)

| | |
|---|---|
| Archivos | `src/app/(sitio)/suscripcion/**`, `src/app/(demo)/demo/cine-demo/**`, `src/components/suscripcion/**`, `tests/componentes/suscripcion/**` |
| Único archivo existente | `src/app/(sitio)/page.tsx` (la tarjeta enlace, tras la bandera) |

Orden: (1) página de ayuda de Cine Demo, que se fusiona sola y primero; (2) `useSuscripcion`, `despertarAviso` y el tablero; (3) decisión y solicitud enviada; (4) registro, vigilando y fecha; (5) mantenida, error y enlace del inicio.

**Listo cuando**: con falsos, en 390 px, se recorre todo `01-flujo-y-pantallas.md`; con la bandera apagada el inicio se ve idéntico al de hoy.

**Pruebas (Vitest)**:

- **`despertarAviso`**, con temporizadores simulados: sin recargar ni cambiar el foco, la lectura ocurre al llegar el instante; con el reloj del navegador desviado 3 horas hacia adelante y hacia atrás, ocurre igual (usa la hora del servidor); con una espera de 2 días, se rearma en tramos de 30 minutos.
- Título de la decisión: hoy, mañana, «El {fecha}», ya pasó; con y sin monto.
- El reductor con la secuencia de eventos de este trámite deja las cuatro tarjetas en `listo`.
- El rótulo «Tiempo adelantado para demo» aparece solo con `aviso.adelantado`.

## 6. Paquete N3 — Servicios y rutas (5 h)

Es el camino crítico.

| | |
|---|---|
| Archivos | `src/services/suscripciones/**`, `src/app/api/suscripciones/**`, `tests/servicios/suscripciones/**` |
| Lee sin editar | `services/redis/almacen.ts` y sus guiones, `services/correo.ts`, `services/limites.ts`, `lib/http.ts` |
| No toca | `repositorioRedis.ts`, `mensajero.ts`, `seguimiento.ts`, `/api/casos/**` |

Orden: (1) repositorio con claves `sus:` y vencimiento absoluto de 45 días; (2) rutas `crear`, `procesar` y `GET` con la transición perezosa; (3) `asegurarAviso`; (4) `decidirSuscripcion`; (5) índice de avisos y `retirarAvisos`; (6) bandera.

**Listo cuando**: en una vista previa, con servicios reales y el orquestador falso, con `FOLLOWUP_SECONDS=60`: a los 60 s llega el aviso y el registro pasa a `toca_decidir`; «Cancelar» hace llegar **un** correo a `DEMO_INBOX`.

**Pruebas (Vitest, Redis y Resend simulados)**:

- **Instante único**: el `programarPara` enviado a Resend, la transición en `leer` y el valor que devuelve el `GET` son el mismo instante.
- **Recuperación**: caída entre el cierre y `asegurarAviso` → el siguiente `GET` programa el aviso, una sola vez; caída tras guardar `correo.en` y antes de Resend → el reintento usa la misma clave y el mismo contenido; el registro ya en `toca_decidir` con aviso `pendiente` → igual se envía; pasadas 23 horas → `fallo`, sin envío; dos `asegurarAviso` a la vez → una llamada.
- **Exclusión**: «Cancelar» → falla al guardar tras enviar → «Mantener» responde `409 DECISION_YA_TOMADA` → repetir «Cancelar» termina sin segundo envío; doble «Cancelar» simultáneo → un envío; `asegurarAviso` y `decidir` a la vez → o sale el aviso y luego se cancela, o no sale; nunca queda un aviso vivo tras decidir.
- **Aviso `hecho` futuro**: «Mantener» y «Cancelar» lo cancelan en Resend; un aviso ya pasado no se toca; falla transitoria al cancelar → `502` y nada guardado.
- **Vencimiento**: registro, captura y eventos comparten el vencimiento fijado al crear; ninguna escritura lo cambia.
- **Límites**: agotar `crear` de suscripciones (por IP y el tope diario) no impide `crear` de reclamos, y al revés.
- `fechaCobroManual` fuera de rango → 400. Con la bandera apagada, las cuatro rutas responden 404.
- `retirarAvisos` cancela los `hecho` futuros del índice y los marca `cancelado`.

## 7. Paquete N4 — Demo y prueba de punta a punta (2 h)

| | |
|---|---|
| Archivos | `demo/suscripcion/**` (captura final), `tests/e2e/suscripcion.spec.ts`, `docs/entrega/**` |

1. Captura del correo de bienvenida de Cine Demo (`05-video.md`), sin logotipos, revisada a la vista.
2. **Un e2e de Playwright** con `USE_FAKES=1 SUSCRIPCIONES=1 FOLLOWUP_SECONDS=3`, a 390 px: registrar → tablero → vigilando con el rótulo de tiempo adelantado → **la página cambia sola, sin recargar ni tocar nada** → **Cancelar** con doble toque → «Solicitud enviada. Falta cancelar en tu cuenta.» Segundo caso corto: **Mantener**.
3. El e2e de reclamos se corre con la bandera encendida y apagada.
4. En la ventana de integración: tres corridas reales y la regresión real de reclamos.

### Archivos existentes que se tocan (lista cerrada)

| Archivo | Cambio | Dueño |
|---|---|---|
| `src/contracts/index.ts`, `errores.ts`, `servicios.ts` | Solo adiciones | N0 |
| `src/lib/env.ts`, `src/lib/container.ts`, `src/fakes/index.ts`, `package.json`, `.env.example` | Bandera, campo opcional, script | N0 |
| `src/app/(sitio)/page.tsx` | Tarjeta enlace tras la bandera | N2 |

## 8. Puntos de abandono y retroceso

### Puntos de abandono

| Punto | Cuándo | Condición para seguir | Si no se cumple |
|---|---|---|---|
| **A0** | Viernes 10:30 | H2 de reclamos acreditada | No se construye |
| **A1** | T0 + 4 h 30, y nunca después de las 15:00 | **Recorrido integrado con falsos**: el e2e pasa de registrar a «Solicitud enviada» en `main`, y N1 corre Lector y Detective reales sobre el fixture | **Se abandona.** Bandera apagada; las personas vuelven a reclamos, video y ensayos |
| **A2 (HS)** | Fin de la ventana de integración, y nunca después de las 19:00 | Tres corridas reales seguidas del módulo, **y** regresión real de reclamos (una corrida completa con correo), **y** pruebas de reclamos sin cambios | Bandera apagada en producción; el módulo no entra al video |
| En cualquier momento | — | Reclamos pierde estabilidad (una corrida real falla) | Todos los paquetes N se detienen |

No se descubren recortes a última hora: el núcleo ya es el recorte. Lo único que puede soltarse sin abandonar está en la sección 10.

### Ventana de integración protegida

**Las dos horas anteriores a A2 (como máximo, de 17:00 a 19:00).** En esa ventana:

- No se fusiona nada nuevo del módulo: solo correcciones de integración.
- No se fusiona nada en `main` que toque reclamos, salvo errores que bloqueen el video.
- El integrador y N4 solo ensayan y miden. Nadie más pide revisiones.
- Los ensayos del video y la toma de respaldo (19:30) no se mueven por el módulo.

### Retroceso

En este orden:

1. **Retirar los correos programados**: `npm run retirar-avisos` contra el entorno afectado. Cancela en Resend todo aviso `hecho` con instante futuro y lo marca `cancelado`. **Se ejecuta antes de apagar la bandera**: con las rutas en 404, un aviso que llegara después llevaría a una página que no existe.
2. Comprobar en el panel de Resend que no quedan correos programados con asunto «… te cobra …».
3. **Apagar `SUSCRIPCIONES`** y redesplegar. El inicio vuelve a ser el de hoy; las rutas responden 404.
4. Si el daño está en código compartido: revertir en orden inverso de dependencia. Primero N3, N2 y N1 (dependen de N0); después N0. **Nunca N0 solo**: dejaría `main` sin compilar.
5. Correr las pruebas de reclamos y una corrida real.

Los registros en Redis no se borran: vencen solos a los 45 días y nadie los lee con la bandera apagada.

## 9. Calendario

Relativo a T0 (H2 acreditada). Entre paréntesis, el caso más tardío admitido (T0 = viernes 10:30).

| Hora | Qué |
|---|---|
| T0 (10:30) | Parte **N0** |
| T0 + 1 h 30 (12:00) | N0 en `main`. Parten N1, N2, N3 y N4. N2 entrega primero la página de ayuda |
| T0 + 3 h (13:30) | Página de ayuda en producción. N1: solicitud válida por código. N3: repositorio y rutas de lectura |
| **T0 + 4 h 30 (15:00)** | **A1**: recorrido integrado con falsos, o se abandona |
| T0 + 6 h 30 (17:00) | N1, N2 y N3 cerrados. Empieza la **ventana de integración protegida** |
| **T0 + 8 h 30 (19:00)** | **A2 (HS)**: decisión. Si pasa: `npm run build` una vez, fusión y bandera en producción |
| 19:30 | Congelamiento general. Ensayos y toma de respaldo |

Si H2 se acredita antes, todo se adelanta y el margen crece; los topes de las 15:00 y las 19:00 no se mueven.

### Estimación

| Paquete | Horas |
|---|---|
| N0 contratos, falsos, bandera | 1,5 |
| N1 agentes y orquestador | 3,5 |
| N2 interfaz | 4 |
| N3 servicios y rutas | 5 |
| N4 demo y e2e | 2 |
| **Suma de trabajo** | **16** |

En reloj: **8 h 30 min** (1,5 de N0 + 5 en paralelo + 2 de integración protegida). Es una estimación, no una medición: N3 concentra la concurrencia (aviso, decisión, límites) y es donde puede fallar.

## 10. Qué se puede soltar sin abandonar

Solo dos cosas, en este orden:

1. El enlace «¿Te cobraron igual? Haz un reclamo».
2. El Detective con modelo: queda la lectura de la página con verificación por código, dicha como «De nuestro directorio».

**No se suelta**: el Lector real, la fecha manual, el instante único, el **correo de aviso**, la exclusión entre decisiones, el **correo de solicitud** y los límites propios. Sin el correo de aviso la promesa «te avisamos antes de que te cobren» no se sostiene para quien cerró la pestaña: en ese caso el módulo se retira, no se rebautiza.
