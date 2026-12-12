# Respuesta a la revisión de «Cancela a tiempo» (PR #33)

> **Histórico:** describe la revisión de diseño del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Los hallazgos y respuestas se conservan como evidencia de esa etapa, no como una lista de defectos vigentes.

Responde a `03-revision-gpt-suscripciones.md`. Veredicto recibido: «construir con cambios», solo el núcleo recortado y después de acreditar la estabilidad de reclamos. **Se acepta el veredicto.**

De los 11 puntos: **9 aceptados, 2 matizados, ninguno rechazado.** Los documentos citados son los de `docs/spec/suscripciones/`.

## 1. Tabla de puntos

| # | Punto | Resultado | Motivo y dónde quedó |
|---|---|---|---|
| 1 | El reloj de la demo no gobierna la transición; la página no despierta si faltan más de diez minutos | **Aceptado** | Era un error: el correo usaba `FOLLOWUP_SECONDS` y la transición no. Ahora hay un único `aviso.instante`, fijado al cerrar la corrida con el ajuste de demo ya aplicado, que usan Resend, el `GET`, la página y las pantallas; la fecha comercial queda aparte en `instanteReal`. El despertar se arma siempre, con la hora del servidor. `02` §5, `01` §4.0, pruebas en `03` §§4 a 6 |
| 2 | Se puede perder el aviso tras una interrupción | **Aceptado** | El aviso nace `pendiente` en el mismo cierre atómico que deja el registro en `vigilando`. `asegurarAviso` ya no depende del estado ni se salta por existir: se repite desde `procesar` (también «ya lista») y desde cada `GET`, con candado, mensaje congelado y la misma clave dentro de 23 horas. Sin cron; los límites quedan escritos. `02` §5 |
| 3 | El aviso `hecho` no se cancela y hay carrera entre decisiones | **Aceptado** | `decidir` cancela el aviso `pendiente` y el `hecho` con instante futuro, bajo el mismo candado que `asegurarAviso`. La opción se congela antes del primer efecto y la contraria responde `409 DECISION_YA_TOMADA` aunque el estado no sea final. `02` §6; pruebas pedidas en `03` §6 |
| 4 | Copiar el repositorio no permite extender el vencimiento; fechas sin cota | **Aceptado** | Cobros acotados a 30 días (`COBRO_MUY_LEJOS`), `diasPrueba` hasta 31, y vencimiento **absoluto de 45 días fijado al crear**, que nunca se extiende. Así el repositorio usa el almacén y los guiones actuales sin modificarlos, y no hay `GET`/`SET` sueltos. El máximo de 30 días de Resend deja de ser una incógnita. `02` §§3, 5 y 8 |
| 5 | La bandera no aísla el presupuesto de reclamos | **Aceptado** | Instancia propia de límites con prefijo `sus:` (la opción ya existe) y tope diario propio de 30 registros, con el presupuesto de correos y modelos escrito. Redis separado en vistas previas, si se puede. El retroceso incluye retirar los correos programados antes de apagar la bandera. `02` §8, `03` §8 |
| 6 | Las fechas borde no tienen una regla única | **Aceptado** | Una tabla única con `hoyEn('MX')`: pasado → `COBRO_YA_PASO`; hoy o mañana → decisión inmediata, sea la hora que sea; 2 a 30 días → 09:00 del día anterior. Selector con límites calculados con la hora del servidor. Título «Hoy / Mañana / El {fecha} / iba a cobrarte». La solicitud ya no dice «próximo» ni «antes de», así que sigue siendo válida si la persona vuelve tarde. `02` §3, `01` §§4.2 y 4.4 |
| 7 | Se pierde la identidad de la cuenta; servicio y plan sin proteger | **Aceptado** | La solicitud ya no afirma con qué correo está registrada la cuenta: dice «Pueden responderme a…». El Lector no extrae correos. Servicio y plan se sanean antes de armar los bloques y los validadores revisan el texto completo. `02` §4 |
| 8 | La paráfrasis de la fracción IX amplía su alcance | **Aceptado** (por la vía del recorte) | La observación es correcta: faltaba «sin contravenir a las disposiciones contractuales». Se eligió la segunda salida que ofrece la revisión: **se eliminan los artículos de esta entrega**. No queda base legal, `NormaSuscripcionId` ni `bloqueLey`. Queda anotado, para después: si se cita, se incluye el matiz contractual, y nuestro aviso de un día es una decisión de producto, no el preaviso legal de cinco días del proveedor |
| 9 | Las doce horas no son defendibles; el plan consume al equipo antes de H2 | **Aceptado** | No se empieza hasta acreditar H2 con evidencia, y nunca después del viernes a las 10:30. Núcleo recortado antes de N0. Puntos de abandono A0, A1 (recorrido integrado a las 15:00 como tope) y A2 (19:00), ventana de integración protegida de dos horas y retroceso completo. Nueva estimación: 16 horas de trabajo, 8 h 30 min de reloj. `03` |
| 10 | El video compra amplitud sacrificando evidencia | **Matizado** | Se acepta lo principal: el video principal queda intacto, sin recortes; el bloque es opcional, de 6 a 9 segundos, solo decisión y resultado, con «Solicitud enviada. Falta cancelar en tu cuenta» y «Tiempo adelantado para demo: 60 segundos»; se corrige Deska (7 por el panel, 3 por las acciones). **Matiz**: la revisión prefiere dejarlo solo en la descripción; se conserva la opción del bloque porque el máximo es 2:00 y el guion dura 1:50, de modo que agregarlo no le quita nada al principal. Si el montaje pasa de 1:51, no entra. `05` |
| 11 | Nombre ficticio y largo del botón | **Matizado** | El servicio pasa a llamarse **«Cine Demo»**, con dominio `.example` y encabezado «no existe» en sus páginas; la captura final se revisa a la vista. **Matiz**: en vez de tratar el botón de cuatro palabras como excepción, se acortó a «Avísame a tiempo», que cumple la regla. `01` §§3 y 6, `05` §2 |

## 2. Recorte al núcleo

Se aplicó el recorte recomendado, completo:

| Recomendación | Cómo quedó |
|---|---|
| Solo México | `Pais` desaparece de los contratos del módulo; moneda fija `MXN` |
| Captura y fecha manual | La captura es obligatoria; la fecha manual cubre la falta de fecha y las fechas mal leídas |
| Quitar texto y Escucha con modelo | Fuera. No hay entrada por texto ni tarjeta de Escucha |
| Quitar la conversión con borrador | Queda un enlace simple al inicio de reclamos |
| Quitar artículos legales | Fuera de esta entrega |
| Redactor por plantilla, Revisor por validadores | Desde el comienzo, rotulados «Solicitud estándar» y «Por reglas» |
| Lector real y Detective sobre la ayuda ficticia | Se conservan, con verificación literal y rótulo «Servicio de demostración» |
| Tablero con adaptadores, sin generalizar el motor | `TableroSuscripcion` y `useSuscripcion` propios; ningún componente de reclamos se edita |
| Correo de aviso y correo de solicitud en el núcleo | Se conservan y no se pueden soltar: sin el aviso, el módulo se retira |
| Proteger video, ensayo y panel | Ventana protegida; los ensayos y la toma de respaldo no se mueven |

También sale Derechos: sin artículos no tenía nada que mostrar. El cálculo del cobro y del aviso lo hace el Coordinador por código y se ve en el historial de traspasos.

## 3. Lo que la revisión confirmó y se mantiene

- `Suscripcion` separada de `Caso`.
- `EventoCaso` sin cambios: solo `caso.estado = procesando` y `caso.listo` al cerrar. No se amplían `EstadoCaso` ni `NormaId`.
- No se afirma que la cancelación deba hacerse «por el mismo medio de contratación».

## 4. Lo que sigue sin verificar

- Qué hace Resend con un `scheduledAt` ya pasado en un reintento: N3 lo comprueba en la prueba de humo; mientras tanto la spec lo trata como `fallo`.
- Que los componentes que se usan «tal cual» (`HojaCarta`, `HistorialTraspasos`, `SelectorFoto`) acepten las propiedades que necesita el módulo; si no, se escribe el propio.
- La captura final del correo de Cine Demo no existe todavía: se audita cuando N4 la entregue.
- La estimación de horas es un cálculo, no una medición.
