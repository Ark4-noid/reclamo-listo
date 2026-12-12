# 07 · Función 2: vuelo retrasado o cancelado (México)

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

> **Modificado por la revisión:** bordes, base del porcentaje y causa no informada (R12), completar datos (R17). Ver [10-cambios-de-revision.md](10-cambios-de-revision.md), que manda sobre este documento.

Bandera: `VUELOS=1`. Estimado: 8 a 12 h. Prioridad 2. Es la mejor escena para el video: una cifra exacta en pesos, calculada desde el pase de abordar.

## 1. Alcance

| Entra | No entra |
|---|---|
| Vuelos **nacionales en México**, de pasajeros | Vuelos internacionales (otro régimen) |
| Retraso o cancelación por causa **atribuible a la aerolínea** | Clima, autoridad, seguridad: se entrega una carta que pide información y asistencia, **sin cifra** |
| El **mínimo** que fija la ley, calculado por código | Daños, gastos extra, equipaje, sobreventa |
| Carta a la aerolínea y, si no responde, queja ante Profeco lista para que la persona la presente | Chile (queda anotado para después) |

## 2. Base legal

**Ley de Aviación Civil, artículo 47 Bis.** Fuente oficial: https://www.diputados.gob.mx/LeyesBiblio/pdf/LAC.pdf (no aceptó conexiones el 11-12-2026). Texto leído: Orden Jurídico Nacional, https://www.ordenjuridico.gob.mx/Documentos/Federal/wo83106.doc

Estado: **✔ cotejado con el texto oficial el 11-12-2026 (corte L0)**. Las cuatro filas son iguales al texto oficial; solo se corrige la ubicación del plazo de pago (está dentro de la fracción X). El artículo 47 Bis se adicionó en DOF 26-06-2017 y su última reforma es DOF 03-05-2023. La reforma de la ley DOF 14-11-2025 tocó solo el artículo 4, fracción IV (homologación al Código Nacional de Procedimientos Civiles y Familiares): se leyó el decreto en dof.gob.mx. Detalle en [`L0-verificacion.md`](L0-verificacion.md); datos en `src/legal/vuelos.mx.ts`.

| id | Parte | Qué establece (paráfrasis fiel) |
|---|---|---|
| `mx-lac47bis-v-a` | Fracción V, inciso a) | Retraso atribuible a la aerolínea **mayor a una hora y menor a cuatro**: compensación conforme a las políticas de la aerolínea, que deben incluir como mínimo descuentos para vuelos posteriores al mismo destino, alimentos y bebidas, o ambos. Si la demora es **mayor a dos horas y menor a cuatro**, los **descuentos** no pueden ser menores al **7,5 % del precio del boleto** |
| `mx-lac47bis-v-b` | Fracción V, inciso b) | Retraso **mayor a cuatro horas**: además de la compensación, el pasajero accede a las opciones y a la indemnización de la cancelación |
| `mx-lac47bis-vi` | Fracción VI | Cancelación atribuible a la aerolínea. A elección del pasajero: **a)** reintegro del precio del boleto o de la parte no realizada; **b)** transporte sustituto en el primer vuelo disponible, con comunicaciones, alimentos y, si hace falta, alojamiento y traslados; **c)** transporte en una fecha posterior que le convenga. En los casos **a) y c)**, además, una **indemnización no inferior al 25 %** del precio del boleto o de la parte no realizada |
| `mx-lac47bis-pago` | Fracción X, segundo párrafo | Las indemnizaciones se pagan dentro de un máximo de **diez días naturales** desde la reclamación del pasajero. Alimentos y hospedaje se cubren en el momento |

Cuidados de redacción (obligatorios):

- El 7,5 % es un **descuento** dentro de la política de compensación, **no dinero en efectivo**. La pantalla dice «un descuento de al menos $131.18 para un vuelo posterior», nunca «te deben $131.18».
- Todo depende de que la causa sea **atribuible a la aerolínea**. La pantalla y la carta dicen **«podrías tener derecho a al menos…»** y «la ley establece».
- La app no decide si la causa es atribuible: registra lo que la aerolínea informó y lo que la persona cuenta.
- La cifra es el **piso legal**. La carta lo dice: «no inferior a».
- Esto cambia la regla del MVP «no se calculan indemnizaciones» solo para este caso: aritmética fija sobre un porcentaje que está en el artículo. El aviso legal se mantiene.

## 3. Cálculo (código, no modelo)

Herramienta `calcular_compensacion_vuelo`, pura, en `src/legal/vuelos.mx.ts`.

```ts
export const SituacionVuelo = z.object({
  tipo: z.enum(['retraso', 'cancelacion']),
  minutosRetraso: z.number().int().nonnegative().nullable(),   // solo en retraso
  causa: z.enum(['tecnica', 'operacion', 'no_informada', 'clima', 'autoridad']),
  eleccion: z.enum(['reembolso', 'vuelo_sustituto', 'fecha_posterior', 'no_eligio']),
  precioBoleto: z.number().positive(),      // en pesos, del documento o confirmado por la persona
  parteNoRealizada: z.number().positive().nullable(),          // si solo falló un tramo
});

export const CompensacionVuelo = z.object({
  tramo: z.enum(['menos_de_1h', 'de_1_a_2h', 'de_2_a_4h', 'mas_de_4h', 'cancelacion', 'causa_no_atribuible']),
  normas: z.array(NormaId).min(1).max(3),
  conceptos: z.array(z.object({
    tipo: z.enum(['descuento_minimo', 'indemnizacion_minima', 'reintegro', 'asistencia']),
    porcentaje: z.number().nullable(),      // 7.5 | 25 | null
    monto: z.number().nullable(),           // redondeado a centavos
    texto: z.string().max(200),
  })).max(4),
  formula: z.string().max(120),             // «25 % × $1,749.00 = $437.25»
  avisos: z.array(z.string().max(200)).max(3),
});
```

| Situación | Tramo | Qué se muestra |
|---|---|---|
| Causa `clima` o `autoridad` | `causa_no_atribuible` | Sin cifra. «La ley fija compensaciones cuando la causa es de la aerolínea. Tu carta pide que te informen la causa por escrito y la asistencia que corresponda.» |
| Retraso de menos de 1 h | `menos_de_1h` | Sin cifra. «La ley fija compensaciones desde una hora de retraso.» Se ofrece guardar el caso |
| Retraso de 1 a 2 h | `de_1_a_2h` | Compensación según la política de la aerolínea (descuentos, alimentos). Sin cifra |
| Retraso de más de 2 y menos de 4 h | `de_2_a_4h` | **Descuento mínimo: 7,5 % × precio** |
| Retraso de más de 4 h | `mas_de_4h` | Opciones de la cancelación. Con `reembolso` o `fecha_posterior`: **indemnización mínima: 25 % × precio**. Con `vuelo_sustituto`: asistencia, sin el 25 % |
| Cancelación | `cancelacion` | Igual que la fila anterior |

- Base del porcentaje: `parteNoRealizada` si existe; si no, `precioBoleto`.
- Bordes exactos: 120 min cae en `de_1_a_2h`; 121, en `de_2_a_4h`; 240, en `de_2_a_4h`; 241, en `mas_de_4h` (la ley dice «mayor a»).
  Nota de L0: el inciso a) dice «inferior a cuatro» y «menor a cuatro», y el b) «mayor a cuatro horas»; la demora de **exactamente 240 min** no cae en ninguno de los dos. El texto oficial confirma el vacío que anota R12: con 240 min exactos no se calcula cifra y la carta cita el artículo (EV-123). Con 60 min, el inciso a) exige «superior a una hora»: no hay compensación legal. Con 120 min, el 7.5 % exige «mayor a dos horas»: no aplica.
- Causa `no_informada`: se calcula como atribuible y se agrega el aviso «La aerolínea no te informó la causa. Si alega clima u otra causa ajena, la compensación puede no aplicar.»
- `eleccion = 'no_eligio'` en más de 4 h o cancelación: se muestran las tres opciones con su consecuencia y la persona elige antes de la carta.

Ejemplo del video: boleto de $1,749.00, cancelación por falla técnica, la persona pidió reembolso → «25 % × $1,749.00 = **$437.25**», además del reintegro de $1,749.00.

## 4. Agentes

| Agente | Qué hace | Herramienta visible |
|---|---|---|
| **Lector** | Lee el pase de abordar o el itinerario: aerolínea, número de vuelo, fecha, origen, destino y precio (si aparece). **No guarda** el nombre del pasajero ni la clave de reservación: los reemplaza por `[oculto]` antes de armar cualquier texto | `ver_imagen` |
| **Escucha** | Del relato: retraso o cancelación, cuántas horas, qué causa le dieron, qué eligió | — |
| **Coordinador** | Cruza los dos. Si falta el precio, las horas o la causa, pide el dato (una pregunta por pantalla) | — |
| **Derechos** | Llama a `calcular_compensacion_vuelo` y elige las normas | `consultar_ley`, `calcular_compensacion` (nueva en `Herramienta`) |
| **Detective** | Busca el canal oficial de reclamos de la aerolínea. Para la demostración, «Aero Demo» tiene una página de ayuda ficticia publicada por nosotros (como «Cine Demo») | `buscar_web`, `leer_pagina`, `directorio` |
| **Redactor** | Escribe el párrafo de hechos y la petición. La cifra, la fórmula y la cita son bloques por código | `escribir` |
| **Revisor** | Comprueba que la cifra de la carta sea exactamente la calculada, que el vuelo y la fecha coincidan con el documento y que la carta diga «no inferior a» | `validar` |
| **Mensajero** | Igual que en un reclamo: PDF, correo, recordatorio | — |

El recordatorio de seguimiento se programa a **10 días naturales** del envío (el plazo de pago que fija el artículo), en lugar de los 5 días hábiles del reclamo común.

## 5. Contratos, estados y errores

Se reutiliza `Caso` con `tipo: 'vuelo'` y los mismos estados. Campos nuevos, anulables:

```ts
vuelo: z.object({
  aerolinea: z.string().max(80),
  numero: z.string().max(10),               // «AD 214»
  fecha: z.iso.date(),
  origen: z.string().max(60), destino: z.string().max(60),
  precioBoleto: z.number().positive().nullable(),
  precioOrigen: z.enum(['documento', 'persona']).nullable(),
  situacion: SituacionVuelo.nullable(),
  compensacion: CompensacionVuelo.nullable(),
}).nullable()
```

Datos faltantes: mismo patrón que la fecha en «Cancela a tiempo». El caso queda en `error` con un código recuperable, la pantalla hace **una** pregunta y vuelve a `procesar` con el dato.

| Código | Pregunta | Control |
|---|---|---|
| `FALTA_PRECIO_BOLETO` | **¿Cuánto pagaste por el boleto?** «No aparece en tu pase de abordar. Está en el correo de tu compra.» | Campo de monto |
| `FALTA_DURACION_RETRASO` | **¿Cuánto se retrasó tu vuelo?** | Cuatro opciones: menos de 1 h · de 1 a 2 h · de 2 a 4 h · más de 4 h |
| `FALTA_CAUSA` | **¿Qué causa te dio la aerolínea?** | Falla técnica · Tripulación u operación · Clima · No me dijeron |
| `FALTA_ELECCION` | **¿Qué prefieres?** | Mi dinero de vuelta · Otro vuelo lo antes posible · Viajar otro día |
| `VUELO_FUERA_DE_ALCANCE` | No es pregunta: «Por ahora solo vemos vuelos nacionales en México. Te dejamos una carta simple.» | — |

Normas: `NormaId` suma los cuatro ids de §2. Invariante: un caso `vuelo` solo cita normas `mx-lac*`.

Rutas: ninguna nueva. `procesar` acepta `datos: { precioBoleto?, minutosRetraso?, causa?, eleccion? }`.

Escalamiento: plantilla nueva `escalamiento.vuelo.mx.ts`. La autoridad es Profeco (**queja**). Texto: «Te dejamos la queja escrita y los pasos; la presentas tú.» Documentos: pase de abordar, comprobante de pago, carta en PDF, identificación.

## 6. Pantallas

Boceto: «Vuelo: aprobación». Layout en `02-ui-responsiva.md`.

| Elemento | Texto |
|---|---|
| Título | **Tu reclamo a {aerolínea} está listo** |
| Cifra | Etiqueta «Podrías tener derecho a al menos» · **$437.25** · «de indemnización, además del reintegro de tu boleto» |
| Cómo lo calculamos | «25 % × $1,749.00 = $437.25» · «Artículo 47 Bis, fracción VI, Ley de Aviación Civil» · **Ver la ley** |
| Condición | Recuadro ámbar: «Aplica si la causa es de la aerolínea. Nos dijiste: falla técnica.» |
| Lo que entendimos | Vuelo AD 214 · 5 de diciembre · Ciudad de México → Guadalajara · Cancelado · Pediste: tu dinero de vuelta |
| Carta, sello, nombre y correo, botón | Como en un reclamo |
| Con descuento (2 a 4 h) | Cifra: «un descuento de al menos **$131.18** para un vuelo posterior» |
| Sin cifra | No hay bloque de cifra; el título es «Tu carta a {aerolínea} está lista» |

Tablero: la tarjeta de Derechos muestra el paso **«Calculando: 25 % de $1,749.00»** con su resultado.

## 7. Demostración

- Pase de abordar **ficticio** hecho por el equipo: aerolínea «Aero Demo», vuelo AD 214, sin logotipos ni colores de aerolíneas reales, con la leyenda «Documento de demostración».
- Página de ayuda ficticia `/demo/aero-demo/ayuda` con el canal de reclamos, para que el Detective use sus herramientas de verdad.
- Como en todo el producto: el correo va al buzón de prueba.

## 8. Escenarios verificables

- **EV-73** Cancelación, causa técnica, reembolso, boleto de $1,749.00: indemnización mínima $437.25 y reintegro $1,749.00; normas `mx-lac47bis-vi` y `mx-lac47bis-pago`.
- **EV-74** Retraso de 3 h, causa técnica: descuento mínimo $131.18 (7,5 % de $1,749.00, redondeado a centavos); el texto dice «descuento» y no «pago».
- **EV-75** Retraso de 5 h con vuelo sustituto: asistencia, sin el 25 %.
- **EV-76** Bordes: 60, 61, 120, 121, 240 y 241 minutos caen en el tramo que indica §3.
- **EV-77** Causa «clima»: carta sin cifra; ninguna pantalla muestra un monto.
- **EV-78** Pase sin precio: el caso pide «¿Cuánto pagaste por el boleto?» y continúa con el dato; `precioOrigen = 'persona'`.
- **EV-79** Una carta cuya cifra difiere en un centavo de la calculada es rechazada por el validador.
- **EV-80** Ningún texto guardado ni enviado contiene el nombre del pasajero leído del pase ni la clave de reservación.
- **EV-81** Vuelo con origen o destino fuera de México: `VUELO_FUERA_DE_ALCANCE`, carta simple, sin cifra.
- **EV-82** Todas las pantallas con cifra incluyen «podrías tener derecho» y «si la causa es de la aerolínea».
- **EV-83** Con `VUELOS` apagada, un pase de abordar se clasifica como `otro` y el camino no se ofrece.
