# 06 · Función 1: garantía y retracto («Tus plazos»)

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

> **Modificado por la revisión:** avisos y cron (R2, R3), plazos durables (R8), certeza de los plazos de México (R10), Chile apagado (R11). Ver [10-cambios-de-revision.md](10-cambios-de-revision.md), que manda sobre este documento.

Bandera: `PLAZOS=1`. Estimado: 5 a 7 h. Prioridad 1: se construye sí o sí.

## 1. Qué hace

De la **misma boleta** que ya lee el Lector salen los plazos que la persona puede perder sin darse cuenta:

- **Arrepentirte de la compra** (retracto en Chile; revocación en México), si compraste a distancia.
- **Reclamar si falla** (garantía legal en Chile; reclamación directa y garantía ofrecida en México).

La app muestra cada plazo con su fecha, **avisa antes de que venza** y, si la persona quiere actuar, arma la carta con la ley correcta. Una foto, sin relato, basta para guardar los plazos.

Nunca se dice «perdiste tu derecho» ni «fuera de plazo» (regla D7 del MVP). Un plazo vencido se muestra como «Este plazo ya pasó. Puede que tu garantía te cubra por más tiempo.»

## 2. Base legal

Estado de la verificación: **cotejado con el texto oficial el 11-12-2026 (corte L0)**. Detalle, citas textuales y diferencias en [`L0-verificacion.md`](L0-verificacion.md). Los datos viven en `src/legal/plazos.ts`.

### México — Ley Federal de Protección al Consumidor

Fuente oficial: https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf (no aceptó conexiones el 11-12-2026). Texto leído: Orden Jurídico Nacional, https://www.ordenjuridico.gob.mx/Documentos/Federal/wo120869.doc

| id | Artículo | Qué establece (paráfrasis fiel) | Estado |
|---|---|---|---|
| `mx-art56` (nuevo) | Art. 56 | En ventas a domicilio, mediatas o indirectas, el contrato se perfecciona a los **cinco días hábiles** desde la entrega del bien o la firma del contrato, lo último que ocurra. En ese lapso el consumidor puede **revocar su consentimiento sin responsabilidad**, con aviso por un medio fehaciente. El proveedor reintegra el precio; **el flete y el seguro corren por cuenta del consumidor**. En servicios no aplica si la prestación está a diez días hábiles o menos de la orden de compra | ✔ Igual al texto oficial (art. reformado DOF 04-02-2004 y 11-01-2018). https://www.ordenjuridico.gob.mx/Documentos/Federal/wo120869.doc · 11-12-2026 |
| `mx-art93` (existe) | Art. 93 | La reclamación del art. 92 se presenta dentro de los **dos meses** siguientes a la recepción del producto | ✔ En la base actual; recotejado en L0, igual |
| `mx-art77` (existe) | Art. 77 | Cuando un bien se ofrece con garantía, esta no puede ser menor a **noventa días** desde la entrega | ✔ En la base actual; recotejado en L0, igual |

Cuidados de redacción:

- El art. 56 habla de ventas a domicilio, mediatas o indirectas. La pantalla dice **«Si compraste a distancia»**, no «toda compra por internet». La carta dice «con fundamento en el artículo 56… revoco mi consentimiento», sin afirmar el resultado.
- En México no hay una «garantía legal» general: hay dos relojes distintos. **Reclamación directa** (2 meses, art. 93) y **garantía ofrecida** (mínimo 90 días, art. 77, solo si consta que se ofreció). La garantía real puede ser mayor: el texto lo dice.
- Se avisa que el flete de devolución lo paga la persona.
- El capítulo no se aplica a bienes perecederos recibidos y pagados de contado (art. 51 de la LFPC, verificado en L0).

### Chile — Ley 19.496

Fuente oficial: https://www.bcn.cl/leychile/navegar?idNorma=1160403 (texto refundido por el DFL 3; última versión desde 11-07-2025)

| id | Artículo | Qué establece (paráfrasis fiel) | Estado |
|---|---|---|---|
| `cl-art3bis` (nuevo) | Art. 3.º bis | En compras a distancia (y presenciales sin acceso directo al bien), el consumidor puede poner término al contrato dentro de **10 días** desde que recibe el producto o, en servicios, desde que los contrata y **antes de que se presten**. Si el proveedor no envió la confirmación escrita del contrato, el plazo se extiende a **90 días**. **No procede si el bien se deterioró por hecho imputable al consumidor.** El proveedor devuelve lo pagado **antes de 45 días** desde la comunicación del retracto; en servicios, **solo lo que no corresponda a servicios ya prestados** | ✔ Corregido en L0 y en la revisión del PR #53 (exclusiones, servicios, deterioro y devolución). https://www.bcn.cl/leychile/navegar?idNorma=1160403&idParte=10239814 · 11-12-2026 |
| `cl-art21` (existe en la spec, no en el código) | Art. 21 | Reparación y cambio: **seis meses** desde la recepción, si el producto no se deterioró por hecho imputable al consumidor (prevalece una garantía mayor). **Devolución del dinero:** desde la fecha de la boleta o factura y **no se suspende en caso alguno**. **Perecibles:** el plazo impreso en el producto o, a falta de él, **siete días**. El plazo legal y el de la póliza **se suspenden mientras se ejerce cualquiera de las garantías**. El consumidor elige libremente entre la garantía del proveedor y la legal | ✔ Seis meses igual; corregido en la revisión del PR #53 (bases por remedio, perecibles, suspensión). https://www.bcn.cl/leychile/navegar?idNorma=1160403&idParte=10239858 · 11-12-2026 |
| `cl-art20` (ídem) | Art. 20 | Triple opción, a elección del consumidor: reparación gratuita, cambio o devolución | ✔ Igual. https://www.bcn.cl/leychile/navegar?idNorma=1160403&idParte=10239857 · 11-12-2026 |

Cuidados:

- Exclusiones del retracto según el texto oficial: bienes que por su naturaleza no se pueden devolver, que se deterioran o caducan con rapidez, confeccionados según las especificaciones del consumidor, **o de uso personal**; y servicios que el proveedor excluyó de forma inequívoca antes de contratar. No se resuelven por código. La pantalla pregunta **«¿Es un producto hecho a medida o un servicio?»** solo cuando la persona pide el retracto; si responde que sí, la carta se redacta como solicitud y lleva la advertencia «Puede que este producto esté excluido del retracto». Nota de L0: como el texto oficial excluye también los bienes de uso personal, la pregunta debería nombrarlos; lo decide C7.
- En `src/legal/plazos.ts` ya están los datos verificados de `cl-art3bis`, `cl-art20` y `cl-art21` (L0). **`base.cl.ts` sigue sin existir** (solo `base.mx.ts`). Construir la parte chilena de esta función incluye crear `base.cl.ts` con los ids de arriba. Costo en `09-plan.md`.

## 3. Cálculo de plazos (código, no modelo)

Herramienta `calcular_plazos`, pura y determinista, en `src/legal/plazos.ts`. El agente Derechos la invoca; no calcula fechas por su cuenta.

```ts
export const PlazoId = z.enum(['retracto', 'reclamo_directo', 'garantia_legal', 'garantia_ofrecida']);

export const Plazo = z.object({
  id: PlazoId,
  titulo: z.string().max(60),               // «Arrepentirte de la compra»
  vence: z.iso.date().nullable(),           // null: no se puede calcular
  desde: z.iso.date().nullable(),           // fecha base usada
  baseUsada: z.enum(['entrega', 'compra']),
  estado: z.enum(['vigente', 'por_vencer', 'vencido', 'no_aplica', 'falta_dato']),
  diasRestantes: z.number().int().nullable(),
  norma: NormaId,
  supuestos: z.array(z.string().max(160)).max(3),
  avisoEl: z.iso.datetime().nullable(),     // cuándo sale el aviso
});
```

| País | Plazo | Regla | Aplica si |
|---|---|---|---|
| MX | `retracto` | Entrega + 5 días hábiles | `canalCompra = 'a_distancia'` |
| MX | `reclamo_directo` | Recepción + 2 meses | Siempre |
| MX | `garantia_ofrecida` | Entrega + 90 días (mínimo) | Consta que se ofreció garantía (`ofrecidoConGarantia` o `mencionaGarantia`) |
| CL | `retracto` | Recepción + 10 días corridos. Con `sinConfirmacionEscrita`, + 90 días | `canalCompra = 'a_distancia'` |
| CL | `garantia_legal` | Recepción + 6 meses (devolución del dinero: desde la fecha de la boleta, como hoy) | Siempre |

- **Fecha de entrega**: si el documento no la trae, se usa la fecha de compra y el plazo lleva el supuesto «Contamos desde la fecha de tu boleta. Si lo recibiste después, tienes más días.» Usar la compra nunca alarga el plazo: es el cálculo prudente.
- **Canal de compra**: el Lector lo deduce del documento (`a_distancia` si es confirmación de pedido, guía de despacho o trae dirección de envío; `tienda` si es ticket de caja). Con `desconocido`, el retracto queda en `falta_dato` y la tarjeta pregunta **«¿Lo compraste por internet o por teléfono?»** (Sí / No).
- **Días hábiles de México**: lunes a viernes, sin feriados (misma simplificación de `../04-base-legal.md` §5). El supuesto se muestra: «No contamos feriados».
- `por_vencer`: quedan 3 días o menos (retracto) o 15 o menos (los demás).
- Zona horaria: la del país del caso. Un plazo vence al final de su día.

## 4. Agentes

| Agente | Cambio |
|---|---|
| **Lector** | Agrega a la salida `canalCompra`, `fechaEntrega` y `ofrecidoConGarantia` (este último ya existe) |
| **Escucha** | Agrega `intencion: 'reclamar_falla' \| 'arrepentirse' \| 'sin_relato'` |
| **Derechos** | Llama a `calcular_plazos` y agrega `plazos` al análisis. Escenario nuevo `retracto` cuando `intencion = 'arrepentirse'` y el plazo está `vigente` o `por_vencer` |
| **Detective** | Con `retracto`, busca el canal de **devoluciones** de la tienda (mismo directorio) |
| **Redactor** | Con `retracto`, **no escribe**: la carta es una plantilla por código (dato de compra, artículo, petición de reintegro). Se etiqueta «Carta estándar» |
| **Revisor** | Con `retracto`, validación por reglas: fechas y montos contra el documento, y que el plazo citado sea el calculado |
| **Mensajero** | Programa los avisos de plazo (§6) |

Tablero: en la etapa ② Investigar, la tarjeta de Derechos muestra el paso **«Calculando tus plazos»** con la herramienta `calcular_plazo` (ya existe en `Herramienta`) y, como resultado, las fechas.

## 5. Contratos y estados

- `Caso.tipo: 'defecto' | 'retracto' | 'plazos' | 'vuelo' | 'cobro'` (por defecto `defecto`).
- `Caso.plazos: Plazo[]` (máximo 4).
- Estado nuevo **`plazos_guardados`**: la corrida terminó tras Derechos, sin carta. Transiciones: `procesando → plazos_guardados`; `plazos_guardados → procesando` cuando la persona agrega un relato («Hacer el reclamo» o «Arrepentirme»).
- En `plazos_guardados` no se exige carta, canal ni persona. Para recibir avisos, la persona deja su correo en la misma pantalla (un campo, opcional).
- Códigos nuevos recuperables: `FALTA_CANAL_COMPRA` (pregunta Sí/No).

### Rutas

| Ruta | Cambio |
|---|---|
| `POST /api/entradas/:id/iniciar` | Acepta `modo: 'plazos'` |
| `POST /api/casos/:id/procesar` | Acepta `datos: { canalCompra?, fechaEntrega?, sinConfirmacionEscrita?, relato?, audio? }` para completar o pasar de plazos a carta |
| `POST /api/casos/:id/avisos` | Nueva. `{ correo }`: guarda a dónde avisar y programa los avisos |
| `GET /api/cron/avisos` | Nueva. Envía los avisos que vencen hoy (§6) |

### Guardado

Un plazo de garantía dura meses; el caso hoy vence a los 14 días. En `plazos_guardados` y en los casos con plazos vigentes se conserva un **registro mínimo** (`plazos:{id}`: tienda, producto, fechas, plazos, correo para avisos) hasta 30 días después del último vencimiento. La foto y el relato se borran a los 14 días como hoy. Se explica en «Privacidad». Ver `PREGUNTAS.md` Q4.

## 6. Avisos

| Plazo | Cuándo sale | Asunto |
|---|---|---|
| Retracto | 2 días antes del vencimiento (1 si quedan menos de 3) | «Te quedan 2 días para arrepentirte de tu compra en {tienda}» |
| Reclamo directo, garantía legal, garantía ofrecida | 15 días antes | «La garantía de tu {producto} vence el {fecha}» |

- El correo dice qué plazo vence, cuándo, qué ley lo respalda (con enlace a la fuente) y trae un botón **Abrir mis plazos**. No trae acciones con token: arrepentirse o reclamar exige el relato y la aprobación.
- **Cómo se programan**: el proveedor de correo solo agenda con pocos días de anticipación, así que no sirve para un aviso a seis meses. Una tarea diaria (`GET /api/cron/avisos`, protegida con `CRON_SECRET`) envía los que tocan ese día. Cada aviso es un `Efecto` con clave `aviso-plazo:{casoId}:{plazoId}`: no se envía dos veces.
- **Demostración**: `PLAZOS_DEMO_SECONDS` adelanta el aviso de retracto, con el rótulo «Tiempo adelantado para la demostración», igual que en «Cancela a tiempo».
- Solo a correos de `ALLOWED_RECIPIENTS` en modo demostración.

## 7. Pantallas

Boceto: pantalla «Tus plazos». Layout en `02-ui-responsiva.md`.

| Elemento | Texto |
|---|---|
| Título | **Tus plazos para {producto}** |
| Bajada | Los calculamos con tu boleta. Te avisamos antes de que venzan. |
| Tarjeta 1 | Ícono reloj · **Arrepentirte de la compra** · «Hasta el **19 de diciembre**» · chip «Quedan 8 días» · «Ley 19.496, artículo 3.º bis» · **Ver la ley** · botón **Arrepentirme** |
| Tarjeta 2 | Ícono escudo · **Reclamar si falla** · «Hasta el **9 de junio de 2027**» · chip «Quedan 180 días» · artículo y fuente · botón **Hacer el reclamo** |
| Supuestos | En gris bajo cada tarjeta: «Contamos desde la fecha de tu boleta…» |
| Avisos | Campo **Tu correo** · botón **Avísame** · «Te escribimos 2 días antes del primero y 15 días antes del segundo.» |
| En reclamos normales | El bloque «Tus plazos» aparece compacto en la aprobación y en «Enviado» |

Plazo vencido: tarjeta en gris, sin chip rojo, con «Este plazo ya pasó. Puede que tu garantía te cubra por más tiempo.»

## 8. Escenarios verificables

- **EV-61** Boleta chilena a distancia, recibida el 9 de diciembre de 2026: retracto hasta el 19 de diciembre de 2026; garantía legal hasta el 9 de junio de 2027.
- **EV-62** Ticket mexicano a distancia entregado el viernes 11 de diciembre de 2026: revocación hasta el viernes 18 de diciembre (5 días hábiles); reclamación directa hasta el 11 de febrero de 2027.
- **EV-63** Ticket mexicano de caja (compra en tienda): el retracto queda `no_aplica` y no se muestra; `garantia_ofrecida` solo aparece si el ticket o el relato mencionan garantía.
- **EV-64** Sin fecha de entrega, el plazo usa la fecha de compra y muestra el supuesto.
- **EV-65** Chile con `sinConfirmacionEscrita`: el retracto vence a los 90 días.
- **EV-66** «Solo guardar mis plazos»: el caso termina en `plazos_guardados` sin carta y sin pedir nombre.
- **EV-67** Desde `plazos_guardados`, «Arrepentirme» con plazo vigente produce una carta estándar que cita `cl-art3bis` o `mx-art56` según el país, y nada más.
- **EV-68** Con el retracto vencido, «Arrepentirme» no se ofrece y ningún texto dice «perdiste» ni «fuera de plazo».
- **EV-69** La tarea de avisos ejecutada dos veces el mismo día envía un solo correo por plazo.
- **EV-70** Toda norma mostrada tiene enlace a su fuente; el código rechaza una carta de retracto que cite una norma de otro país.
- **EV-71** Con `PLAZOS` apagada no aparece «Tus plazos», no existe «Solo guardar mis plazos» y `calcular_plazos` no se invoca.
- **EV-72** `calcular_plazos` tiene pruebas de borde: fin de mes (31 de agosto + 6 meses), año bisiesto, viernes + 5 días hábiles.
