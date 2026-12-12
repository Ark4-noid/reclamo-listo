# 10 · Cambios tras la revisión de la spec

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Fecha: 11-12-2026. Este documento recoge las correcciones de la revisión cruzada de la spec y las decisiones de Daniel de esa mañana. **Manda sobre los documentos 00 a 09 en todo lo que aquí se dice.** Cada sección nombra lo que reemplaza. Los escenarios nuevos se numeran EV-100 en adelante.

## 0. Decisiones de Daniel (11-12, 10:15)

1. El boceto está aprobado: se construye según la spec y el boceto.
2. Se intentan las **tres** funciones nuevas. Cada una va detrás de su bandera, apagada en producción hasta pasar sus pruebas de extremo a extremo. Corte duro: lo que no esté estable el **sábado a las 06:00** queda con su bandera apagada. El congelamiento sigue a las 09:00.
3. Cobros (C9) parte con su propio worker cuando C0 y C2a estén listos. No le quita workers a la base ni a C7.
4. Correos en **modo demostración**: todo va al buzón de prueba. No se verifica dominio. La interfaz y los correos dicen «buzón de prueba». Q1 queda cerrada.
5. Q3 a Q15 de `PREGUNTAS.md`: se aceptan los supuestos escritos.

## R1 · Acciones de correo: registro `pendiente → hecho` (reemplaza `05` §5, pasos 2-3 y la tabla de idempotencia)

**El dominio es la fuente de verdad.** El registro de la acción es solo un candado y una memoria del resultado. Nunca se responde éxito leyendo solo ese registro mientras esté `pendiente`.

`jti`: 16 bytes aleatorios en base64url (22 caracteres). Se valida el largo antes de tocar el almacén. El token queda ligado a `t`, `id` y al par de opciones de su tipo (`resuelto | sin_respuesta` o `cancelar | mantener`).

Registro `accion:{jti}`, con vencimiento igual al del token:

```ts
type RegistroAccion =
  | { estado: 'pendiente'; opcion: Opcion; desde: number /* epoch ms */ }
  | { estado: 'hecho'; opcion: Opcion; destino: string };
```

`POST /api/acciones { token, opcion? }`:

1. Verificar firma (comparación en tiempo constante), versión, vencimiento y largo del `jti`. Fallo: `400 TOKEN_INVALIDO` o `410 TOKEN_VENCIDO`.
2. Opción efectiva: `opcion` del cuerpo o, si falta, `a` del token. Debe pertenecer al par del tipo.
3. **Reconciliar con el dominio** (lectura pura, R2):
   - El dominio ya tiene **la misma** decisión y su efecto terminó: escribir `hecho` y responder `200 { destino }`.
   - El dominio ya tiene la misma decisión con el **efecto incompleto** (por ejemplo, cancelación congelada y correo de solicitud sin enviar): continuar ese mismo efecto con la función idempotente del dominio, escribir `hecho`, responder `200`.
   - El dominio tiene la decisión **contraria**: `409 YA_DECIDIDO { decision }`. No se cambia nada.
4. Sin decisión en el dominio: `SET accion:{jti} NX` con `pendiente`.
   - Ya existe `pendiente` con la misma opción y `desde` hace menos de 30 s: `202 EN_CURSO` (el cliente reintenta en 2 s, hasta 5 veces).
   - Ya existe `pendiente` con la misma opción y más de 30 s: **reserva abandonada**. Se toma (actualizando `desde`) y se vuelve a llamar al dominio.
   - Ya existe con otra opción: `409 YA_DECIDIDO`.
5. Llamar al dominio (`seguimiento` o `decidir`). Sus candados y la clave de idempotencia del proveedor de correo **se derivan del id y la decisión del dominio, nunca del `jti`**: dos tokens distintos para el mismo caso no duplican efectos.
6. Solo cuando el dominio confirma: escribir `hecho` y responder `200 { destino }`. Si el dominio falla, el registro queda `pendiente` y caduca por la regla de los 30 s; no se borra a mano.

La página `/a/[token]` (GET) muestra «Ya nos dijiste que…» **solo** si el dominio tiene la decisión con el efecto terminado. Con el efecto incompleto, ofrece «Terminar» con la misma opción fija.

| Escenario | Resultado esperado |
|---|---|
| EV-100 El proceso muere después del `SET NX` y antes de llamar al dominio | 31 s después, el mismo POST ejecuta la acción. Nunca responde éxito sin efecto |
| EV-101 El proceso muere después del efecto y antes de escribir `hecho` | El siguiente POST reconcilia con el dominio, escribe `hecho`, responde `200` y no repite el efecto |
| EV-102 Cancelación congelada con el correo de solicitud sin enviar | El POST con `cancelar` envía el correo una sola vez; con `mantener` responde `409` |
| EV-103 Dos tokens distintos, `cancelar` y `mantener`, a la vez | Uno gana por el candado del dominio; el otro recibe `409 YA_DECIDIDO` |
| EV-104 Dos pestañas con el mismo token | Una ejecuta; la otra recibe `202` y, al reintentar, `200` con el mismo destino |

## R2 · GET sin efectos (precisa `05` §4 y EV-50; `06` §5-6)

- El repositorio gana **`leerSinEfectos(id)`**: devuelve el registro sin la transición perezosa a `toca_seguimiento`. La página `/a/[token]` y la reconciliación de R1 usan solo esa lectura; el estado «toca seguimiento» se calcula en memoria para mostrarlo. Ni GET ni HEAD consumen el `jti` ni escriben.
- **Excepción documentada:** `GET /api/cron/avisos` envía correos. No es una superficie de usuario: la invoca el programador del proveedor de despliegue, que solo emite GET, con `Authorization: Bearer {CRON_SECRET}`. Sin la cabecera correcta responde `401` sin hacer nada. Cada aviso lleva clave de deduplicación (`aviso:{id}:{plazo}:{tipoAviso}`), así que repetir la llamada no reenvía. La prohibición de GET con efectos rige para todo enlace que reciba una persona.

| EV-105 | Seguimiento ya vencido y GET a `/a/[token]` | El registro en el almacén no cambia (se compara antes y después) |
| EV-106 | `GET /api/cron/avisos` dos veces seguidas | Cada aviso sale una vez |

## R3 · Límites de abuso (completa `04` §2 y la ruta de avisos de `06`)

`POST /api/mis-enlaces`:

- Cuerpo de 512 bytes como máximo. Se valida la forma del correo; inválido o vacío recibe el **mismo `202`**.
- La respuesta `202` sale **antes** de buscar en el índice: búsqueda y envío van juntos después de responder (`after()`), para que el tiempo no delate si hay casos.
- Cuotas atómicas (incremento y vencimiento en una sola operación): 3 por huella por hora, 10 por IP por hora, **50 envíos por hora en total** (presupuesto global). Al excederse: mismo `202`, sin envío.
- IP: la que entrega la plataforma de despliegue, no una cabecera que el cliente pueda fijar.
- Deduplicación: un correo de enlaces por huella cada 10 minutos. Máximo 20 enlaces por correo, los más recientes.
- La respuesta HTTP nunca incluye ids ni cantidades.

`POST /api/casos/:id/avisos { correo }`: 3 cambios de destinatario por caso como máximo (el nuevo reemplaza al anterior), 5 por IP por hora, y cuenta contra el presupuesto global. Un mismo aviso sale una sola vez por caso, cambie o no el destinatario.

| EV-107 | 11.ª petición desde una IP en una hora | `202` y ningún correo |
| EV-108 | Diez peticiones simultáneas con el mismo correo | Sale un solo correo |
| EV-109 | Correo con casos y correo sin casos | Misma respuesta y tiempos de respuesta sin diferencia medible (la búsqueda ocurre después) |

## R4 · Índice por correo (reemplaza `04` §2, «índice»)

- `persona:{huella}` es un conjunto ordenado: miembro `{tipo}:{id}`, puntaje `venceEn` (epoch). El índice vence cuando vence su último miembro.
- Altas en **cada** captura de correo: aprobación de un caso, contacto de una suscripción (R7) y avisos de plazos.
- Al leer: se eliminan los miembros vencidos y, antes de enviar, se relee cada registro y se comprueba que su correo normalizado produce la misma huella.
- Registros anteriores al despliegue: **no se rellenan**. La pantalla lo dice: «Encuentra los casos que hiciste desde el 12 de diciembre».

| EV-110 | Un caso de 13 días y otro de 1 día con el mismo correo; pasan 2 días | El correo trae solo el segundo |
| EV-111 | Suscripción, reclamo y plazos con el mismo correo | El correo trae los tres enlaces |

## R5 · Lectura tolerante y aprobación compatible (completa `01` §3 y los contratos de `06`-`08`)

- **`decodificarCaso(json)`** es el único camino de lectura del almacén. Aplica el esquema con valores por defecto: `tipo = 'defecto'`, `plazos = []`, `clasificacion`, `vuelo` y `cobro` ausentes pasan a `null`. Conserva `persona` y `pais` existentes. Un campo **ausente** se trata igual que uno `null`. Lo mismo para suscripciones (`decodificarSuscripcion`).
- `AprobarPeticion.persona` es **opcional**. Si el caso ya tiene persona, se usa esa y el cuerpo `{ cartaVersion }` de hoy sigue funcionando. Si el caso no tiene persona y el cuerpo no la trae: `422 FALTA_PERSONA`.
- Al iniciar el envío se **congelan** identidad, versión de la carta y PDF dentro del registro del efecto. Un reintento reutiliza lo congelado: no puede cambiar el PDF de un envío pendiente.
- C0 lo demuestra con fixtures del almacén anteriores a la v2 (lectura y mutación) y con las pruebas de extremo a extremo actuales, con todas las banderas apagadas.

| EV-112 | Caso guardado antes de la v2 (sin `tipo`) | Se lee con `tipo = 'defecto'` y se puede aprobar con `{ cartaVersion }` |
| EV-113 | Caso sin persona y aprobación sin persona | `422 FALTA_PERSONA`; nada se envía |
| EV-114 | Reintento de un envío pendiente con otro nombre | Sale el PDF congelado en el primer intento |

## R6 · Resumen público (completa `04` §1 y Q14)

- `ResumenCaso.pais` pasa a `'MX' | 'CL' | null`. `plazos_guardados` gana su `estadoTexto`: «Plazos guardados». Los resúmenes de casos anteriores conservan forma y significado. C0 revisa el panel de Deska (`deska-panel/mis-reclamos`) y lo adapta si rechaza `pais: null`.
- `ResumenSuscripcion` es un esquema **estricto** con esta lista cerrada: `id`, `tipo: 'suscripcion'`, `servicio`, `estado`, `estadoTexto`, `fechaCobro`, `montoTexto`, `actualizadoEn`. Prueba negativa: no contiene persona, correo, relato, carta, movimientos, reservación ni tokens.
- Se mantienen los límites y el CORS del resumen actual.

## R7 · Suscripción en la primera visita (reemplaza `01` §2.3-2.4 y EV-04 en lo que toca a suscripciones)

- `Suscripcion.persona` pasa a ser anulable. Estado nuevo **`preparada`**: el equipo ya leyó la captura, calculó la fecha y dejó lista la solicitud, pero **no hay destinatario y no hay aviso programado**.
- La entrada única crea la suscripción sin persona. La pantalla muestra lo entendido y la tarjeta «Te toca a ti» con **nombre y correo** (rellenados si el navegador los recuerda) y el botón «Avísame aquí».
- **`POST /api/suscripciones/:id/contacto { nombre, correo }`**: guarda la persona, programa el aviso y pasa a `vigilando`. Es idempotente con los mismos datos; con datos distintos después del primer éxito responde `409`. Da de alta el índice de R4.
- «Decidir ahora» exige contacto: sin él, el botón enfoca el formulario.
- El registro anterior (`POST /api/suscripciones` con persona) sigue funcionando igual. No se usa identidad ficticia para cumplir el esquema.
- `useSuscripcion` y `motorSuscripcion` sí se tocan, solo para el estado `preparada` y el paso de contacto.
- Si pasan 24 h sin contacto, la suscripción `preparada` vence.

| EV-115 | Primera visita, captura de suscripción, sin datos recordados | Queda `preparada`; no hay aviso programado; la pantalla pide nombre y correo |
| EV-116 | «Avísame aquí» con nombre y correo | Pasa a `vigilando`, el aviso queda programado y el caso aparece en el índice |
| EV-117 | Registro por el formulario anterior con persona | Comportamiento de hoy, sin pasar por `preparada` |

## R8 · Plazos que duran más que el caso (reemplaza `06` §5 «Guardado» y precisa §6, EV-67; `05` §3)

- El agregado `plazos:{id}` guarda lo necesario para mostrar y avisar: país, tienda, producto, monto y moneda, fechas de compra y de entrega, los plazos calculados y el correo del aviso. **No** guarda foto, relato ni carta. Vence 7 días después del último plazo.
- `/caso/:id`, su API y el resumen leen el agregado cuando el caso ya venció: muestran «Tus plazos» con un aviso («Guardamos solo tus plazos. La foto y el relato ya se borraron.»).
- Reclamar después: «Hacer el reclamo» abre la entrada única con tienda y producto ya escritos y **pide otra foto** explícitamente. No se resucita nada borrado.
- Vida de los tokens: nunca más larga que el registro que los respalda. Seguimiento: hasta el vencimiento del caso. Avisos de plazos: hasta el vencimiento del agregado. Un token cuyo registro ya no existe muestra «Este caso ya venció» y ofrece empezar uno nuevo.

| EV-118 | Reloj adelantado 20 días; se abre el aviso de garantía | La página muestra los plazos desde el agregado, no un 404 |
| EV-119 | Desde esa página, «Hacer el reclamo» | Abre la entrada con tienda y producto escritos y pide una foto nueva |

## R9 · Secretos ausentes: una sola política (reemplaza EV-59 y alinea `05` §3, `04` §4 y `09` §3)

La app **arranca** sin secretos. Cada capacidad se apaga sola si falta el suyo:

| Falta | Efecto |
|---|---|
| `ACTION_TOKEN_SECRET` | Los correos salen sin botones de acción (solo «Abrir mi caso»). `/a/*` y `POST /api/acciones` responden `404` |
| `CORREO_PEPPER` | «Envíame mis enlaces» no se muestra y su ruta responde `404`. No se escribe el índice |
| `CRON_SECRET` | `GET /api/cron/avisos` responde `503`. Los avisos de plazos no salen |

Un secreto presente con menos de 32 caracteres es un error de configuración: ahí sí falla el arranque. Se prueban las dos configuraciones (con y sin cada secreto).

## R10 · Plazos de México: confirmado, estimado o mínimo (reemplaza `06` §3 para México y EV-68)

- `Plazo` gana `certeza: 'confirmada' | 'estimada' | 'minimo_legal'` y `base` (qué fecha se usó).
- Revocación (art. 56): la fecha base es la **posterior** entre la entrega y la firma del contrato. Con fecha de entrega o firma leída del documento o confirmada por la persona: `confirmada`. Si solo hay fecha de compra: `estimada`.
- Garantía (art. 77): si el documento o la persona indican la duración, se usa su vencimiento real. Si no: `minimo_legal`, con el texto «al menos hasta el…» (90 días), nunca «vence el…».
- Días hábiles sin feriados: siempre se muestra «estimación: no contamos feriados».
- Una fecha `estimada` o `minimo_legal` **nunca** oculta una acción ni dice «venció». El texto es «según nuestra estimación, este plazo pudo terminar el…» y el botón sigue disponible.

| EV-120 | Ticket con fecha de compra y sin fecha de entrega | Plazo de revocación `estimada`; la pantalla pide confirmar la fecha de entrega |
| EV-121 | Garantía de 12 meses escrita en el ticket | El plazo de garantía es de 12 meses, no de 90 días |
| EV-122 | Plazo estimado ya pasado | «Arrepentirme» sigue visible, con el texto de estimación |

## R11 · Chile en plazos queda apagado hasta modelar sus condiciones (precisa `06` §2-3 y C7-CL)

`PLAZOS_PAISES` (por defecto `MX`). Chile solo se enciende cuando el módulo cubra: elegibilidad (compra a distancia **o** presencial sin acceso directo al bien), todas las exclusiones del artículo como preguntas, y plazos separados por remedio (reparación, cambio, devolución) con su fecha base y la suspensión por reparación. Con Chile apagado, un documento chileno recibe los pasos generales sin fechas calculadas.

## R12 · Vuelos: bordes, base y causa (reemplaza `07` §3 y EV-76 en lo que difiera)

- Tramos por minutos de demora: más de 120 y menos de 240, descuento. Más de 240, opciones de cancelación. **Exactamente 240**: no se calcula cifra; la carta pide «la compensación que corresponda conforme al artículo 47 Bis» hasta que L0 fije la lectura del borde.
- Base de cada concepto: el descuento de 7,5 % se calcula sobre el **precio del boleto**. La indemnización de 25 % se calcula sobre el precio del boleto o, solo en cancelación con viaje parcialmente realizado, sobre la parte no realizada.
- Causa `no_informada`: **no** se trata como atribuible. La pantalla muestra una **simulación condicionada** («Si la causa es de la aerolínea, al menos $437.25») y la carta pide la causa por escrito y la compensación «si la causa le es atribuible». No hay cifra incondicional.
- L0 coteja los tres cortes (60, 120 y 240 minutos) con el texto oficial antes de encender `VUELOS`.

| EV-123 | Demora de 240 minutos exactos | Sin cifra; la carta cita el artículo |
| EV-124 | Cancelación con causa «No me dijeron» | Cifra presentada como condicionada; la carta pide la causa |

## R13 · Cobros en Chile: cuatro plazos distintos (reemplaza `08` §3, tabla de la Ley 20.009)

`COBROS_PAISES` (por defecto `MX`). Para encender Chile, el módulo separa: aviso al emisor, reclamo (30 días **hábiles** desde el aviso), respaldo de la denuncia (30 días **corridos** desde el reclamo) y restitución, cada uno con su fecha base. El umbral en UF no se escribe en código: se cita «el monto que fija el reglamento vigente» y L0 verifica el reglamento. Sobre ese umbral el texto dice que el emisor puede acudir a tribunales; no promete devolución en un plazo fijo. *Precisión de L0 (texto oficial, art. 5 y 5 bis): sobre el umbral el emisor tiene siete días adicionales para restituir o, si tiene antecedentes de dolo o culpa grave del usuario, demandar ante el juez de policía local. Con antecedentes suficientes de dolo o culpa grave, puede suspender la restitución de cualquier monto (art. 5 bis). Reglamento vigente: Decreto 473 exento de 2025, 35 UF desde el 30-01-2026 (revisión anual del Decreto 435 exento de 2024). Ver [L0-verificacion.md](L0-verificacion.md).*

## R14 · Cobros en México: condiciones del art. 23 (reemplaza `08` §3 México y EV-88)

- `Movimiento` y el caso de cobro ganan `fechaCorte` (opcional). Los 90 días se cuentan desde la **fecha de corte** si se leyó; si no, desde la operación, presentada como «estimación conservadora» que no cierra ninguna vía.
- La suspensión del pago no se presenta como universal. Texto: «Mientras tu banco resuelve la aclaración, la ley prevé que no te exija ese pago. Confírmalo al presentar tu solicitud.» Nunca «deja de pagar».

| EV-125 | Estado de cuenta con fecha de corte | El plazo se cuenta desde el corte |
| EV-126 | Sin fecha de corte | El plazo se cuenta desde la operación y dice «estimación» |

## R15 · Plan por ruta crítica (reemplaza `09` §2 «olas» y §4)

Hora real de partida: viernes 10:30. Horas de Santiago.

| Hito | Límite | Qué debe estar fusionado y en verde |
|---|---|---|
| Ola 0 | Viernes 14:00 | L0, C0, C0b (R16), C1 |
| Ola 1 | Viernes 19:00 | C2a, C2b, C3, C4, C6 servidor; núcleos puros de C7, C8 y C9 |
| Base integrada | Viernes 22:00 | C5, C6 interfaz, entrada única de punta a punta con `ENTRADA_UNICA` |
| C7 | Sábado 01:00 | Garantía y retracto (México) integrada y con sus pruebas de extremo a extremo |
| C8 | Sábado 03:00 | Vuelos, igual |
| C9 | Sábado 05:00 | Cobros (México), igual |
| **Corte duro** | **Sábado 06:00** | Lo que no esté estable queda con la bandera apagada |
| C10 secuencial | Sábado 06:00-09:00 | 06:00 suite completa y `axe` · 07:15 build de producción · 07:45 despliegue con todo apagado · 08:00-09:00 banderas de a una, con su recorrido |
| Congelamiento | Sábado 09:00 | — |

- **Calidad continua:** desde la ola 1 hay un worker de pruebas que mantiene la suite de extremo a extremo del flujo nuevo al ritmo de las fusiones. C10 no parte de cero el sábado.
- Cada PR tiene revisión cruzada; se reserva media hora por corte para correcciones.
- Si la base no está integrada a las 22:00, pasan a opcionales, en este orden: «Editar la carta», «Envíame mis enlaces». Orden de sacrificio de funciones: C9, C7-CL y cobros de Chile, C8. Nunca C10 ni el congelamiento.

## R16 · Dueño de integración y puntos de extensión (completa `09` §1-2)

- Corte nuevo **C0b**, a continuación de C0 y con el mismo worker (el **integrador**): un registro por `Caso.tipo` en `src/services/tipos/`. Cada tipo implementa `ModuloTipo` (datos que necesita, validaciones, plantilla de carta, avisos, resumen, escalamiento). Orquestador, validadores, PDF, mensajero y aprobación consultan el registro. El tipo `defecto` se mueve a su módulo sin cambiar comportamiento.
- Cada función (C7, C8, C9) entrega **su módulo y una línea de registro**. No edita orquestador, repositorio, aprobación, validadores, PDF, contenedor ni mensajeros: esos archivos son del integrador y sus cambios pasan por él, en PR pequeños y en serie.
- Cambios de esquema: se piden al integrador antes de que salgan los workers de cada ola.
- Dependencias corregidas: C7, C8 y C9 dependen de **L0, C0b y C2a**. C3 depende de C1, C0 y C2a (país editable y carta editada, R17). C5 y C6 dependen de C0 y C1.

## R17 · Completar datos, cambiar país y editar (completa `01` §3-4, `07` §5 y C3)

- **Completar datos no es reintentar.** `POST /api/casos/:id/datos { respuestas, versionEsperada }` acumula respuestas (precio, duración, causa, elección, país, fecha de entrega…). No consume corridas. El trabajo caro del equipo parte solo cuando el módulo del tipo declara los datos completos. Presupuestos separados: 3 reintentos de corridas fallidas (como hoy) y 8 envíos de datos por caso.
- La interfaz pregunta de una vez todo lo que falta cuando ya lo sabe, una pregunta por pantalla.
- Cambiar país usa la misma ruta (`respuestas.pais`).
- Editar la carta: `PUT /api/casos/:id/carta { hechos, peticion, cartaVersion }`. Revalida con los validadores, sube la versión y responde `409` si la versión no coincide o si el envío ya empezó. Es **opcional** en la entrega (R15).

| EV-127 | Vuelo sin precio, duración, causa ni elección | Cuatro respuestas y una sola corrida del equipo |
| EV-128 | Cambio de país después de responder preguntas | Las respuestas se conservan; se recalcula lo legal |
| EV-129 | Editar con una versión vieja | `409`; la carta no cambia |

## R18 · «Parte solo» espera certeza (precisa `01` §2.2-2.4 y el diagrama)

- `iniciar` exige: tipo confirmado (confianza de 0,7 o más, o elección manual), camino habilitado (bandera y país) y relato cuando el tipo lo pide. La cuenta de 3 s **no empieza** hasta cumplir las tres; una clasificación tardía con duda muestra «¿Qué es esta foto?» y cancela la cuenta.
- El servidor valida `tipoElegido` contra las banderas: camino apagado, `409 CAMINO_NO_DISPONIBLE`.
- Destinos de la elección manual: ticket o boleta lleva al reclamo; suscripción, a su pantalla; pase de abordar, al vuelo; estado de cuenta, al cobro; ninguno, a «No reconocemos este documento» con «Subir otra foto».
- País no habilitado (`PAISES_HABILITADOS`, por defecto `MX`): la pantalla dice «Por ahora atendemos compras hechas en México» y deja cambiar el país si la detección falló.

| EV-130 | La nota termina antes de que llegue una clasificación de confianza 0,5 | No hay cuenta regresiva; aparece la pregunta |
| EV-131 | «No es eso» durante la cuenta | La cuenta se cancela y nada se inicia |
| EV-132 | Elección «pase de abordar» con `VUELOS` apagada | La opción no se ofrece; forzada por API, `409` |
| EV-133 | Documento chileno | Mensaje de país no habilitado; nada se inicia |

## R19 · Conteo de toques (reemplaza el resumen de `01` §1, D7 y las notas de `PREGUNTAS.md`)

Se cuentan las pulsaciones de la app, del sistema y la tecla «Siguiente» del teclado.

| Recorrido en celular | Antes | Después |
|---|---|---|
| Reclamo con voz, **datos recordados** | 10 | **6** |
| Reclamo con voz, **primera visita** | 10 | **8** (los 6, más enfocar «Tu nombre» y «Siguiente») |
| Reclamo escrito, primera visita | 10 | **8** |
| Suscripción, datos recordados | 7 | **4** (foto, 3; «Avísame aquí», 1) |
| Suscripción, primera visita | 7 | **6** |
| Responder el seguimiento desde el correo | 2 | **2**, sin abrir la app (botón del correo y «Confirmar») |

«Antes» usa la producción de hoy, con un solo país. El mensaje público es **«de 10 toques a 6»**, con la nota «8 la primera vez». Seis toques solo se acredita con la variante de datos recordados; la prueba de la primera visita no usa datos precargados. Los textos «con un toque» sobre los correos pasan a «desde el correo». En el boceto, cada botón de correo abre la confirmación con su propia opción marcada.
