# 04 · Base legal

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Verificada el 10-12-2026 contra el texto vigente. Solo incluye lo que el MVP usa: **producto nuevo, comprado a una empresa, que salió defectuoso**.

**México es el caso obligatorio.** Chile se construye en una segunda etapa, solo si el flujo de México está estable (`07-plan-construccion.md`).

Este documento es la fuente de `src/legal/base.mx.ts` y `src/legal/base.cl.ts`. Los agentes solo pueden citar las normas con `id` de las tablas. El texto de cada norma lo pone el código, no el modelo.

## 1. Aviso obligatorio

Texto exacto, en la pantalla de aprobación y en el pie del PDF:

> Reclamo Listo no es un estudio de abogados y esto no es asesoría legal. La carta cita la ley de protección al consumidor para respaldar tu petición, pero no reemplaza la opinión de un abogado. Tú decides si la envías.

Reglas de redacción:

- La carta dice «la ley establece» o «el artículo X dispone». No dice «ustedes están obligados», «ustedes violaron» ni «procede una multa».
- No se calculan indemnizaciones, bonificaciones ni multas.
- No se afirma el resultado: se dice «solicito».
- **Nunca se le dice a la persona que perdió sus derechos.** Cuando el plazo que calculamos venció, el mensaje es: «No podemos determinarlo sin revisar tu garantía».
- No se atribuye negligencia ni incumplimiento a la empresa.
- El plazo de respuesta que pide la carta (5 días hábiles) es una **solicitud de la persona**, no un plazo legal, y la carta lo redacta así: «Agradeceré su respuesta por escrito dentro de 5 días hábiles».

## 2. México — Ley Federal de Protección al Consumidor (LFPC)

**Fuente única**: texto vigente de la Cámara de Diputados, https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf (última reforma publicada en el DOF el 12-12-2025).

No usar la copia de profeco.gob.mx: está desactualizada (reforma de 2012).

| id | Artículo | Qué establece (paráfrasis fiel) | Cuándo se usa |
|---|---|---|---|
| `mx-art82` | Art. 82 | Si el producto tiene defectos o vicios ocultos que lo hacen impropio para su uso habitual, el consumidor puede optar por la restitución del bien o de lo pagado, la rescisión o la reducción del precio, y en todo caso la bonificación del art. 92 TER | Principal, cuando el producto no funciona |
| `mx-art92` | Art. 92, fracciones II a IV | Derecho a la reposición del producto o a la devolución de lo pagado, más bonificación, cuando el bien no corresponde a la calidad, marca o especificaciones ofrecidas; cuando, reparado dentro de garantía, no queda en estado adecuado; y en los demás casos previstos por la ley | Principal, junto al art. 82, **dentro de los dos meses** |
| `mx-art93` | Art. 93 | La reclamación del **art. 92** puede presentarse al vendedor, al fabricante o al importador, a elección del consumidor, dentro de los dos meses siguientes a la recepción del producto. El proveedor debe atenderla en un plazo de quince días | Plazo de la reclamación del art. 92. **No regula las garantías ni el art. 82** |
| `mx-art92ter` | Art. 92 TER | La bonificación no puede ser menor al 20 % del precio pagado | Apoyo. Se cita el artículo; **no se calcula el monto** |
| `mx-art79` | Art. 79 | Las garantías son exigibles indistintamente al productor, al importador y al distribuidor | Apoyo, cuando se pide hacer efectiva una garantía |
| `mx-art77` | Art. 77 | **Cuando un bien se ofrece con garantía**, esta no puede ser menor a 90 días desde la entrega | Apoyo, **solo si consta que el producto se ofreció con garantía** (`ofrecidoConGarantia` o `mencionaGarantia`) |
| `mx-art7` | Art. 7 | El proveedor debe respetar los precios, garantías, términos y condiciones ofrecidos | Apoyo, si el producto es distinto de lo ofrecido |

### Escenarios (México)

Un solo cálculo: `reclamo_art93_mx` = fecha de recepción + 2 meses. Si no se conoce la recepción, se usa la fecha del ticket y se dice.

| Escenario | Condición | Normas que la carta puede citar | Qué pide la carta | Qué se le dice a la persona |
|---|---|---|---|---|
| `dentro_de_plazo` | No han pasado 2 meses desde la recepción | `mx-art82`, `mx-art92`, `mx-art93`; apoyo opcional `mx-art92ter` (sin cifra) | Cambio o devolución, según eligió | «Estás dentro de los dos meses que da la ley para pedir cambio o devolución directamente.» |
| `revisar_garantia` | Pasaron los 2 meses | `mx-art82` y `mx-art79`; `mx-art77` solo si consta la garantía. **No** `mx-art92` ni `mx-art93` | Que se haga efectiva la garantía y se informe su cobertura | «Ya pasaron los dos meses para la reclamación directa del artículo 92. No podemos determinar tu situación sin revisar tu garantía: la tienda o el fabricante pueden cubrirte por más tiempo. La carta pide que la hagan efectiva.» |
| `fuera_de_alcance` | Servicio, producto usado, compra entre particulares, vehículo, inmueble | Ninguna | Una solución | «Este caso no es el que sabemos resolver bien. Te dejamos una carta simple.» |

Lo que **no** se afirma:

- Que a los dos meses se extinguen los derechos. El art. 93 fija el plazo de la reclamación del art. 92; no dice nada de las garantías ni de los vicios ocultos.
- Que a los 90 días no hay garantía. El art. 77 fija un **mínimo** y solo para bienes ofrecidos con garantía; la garantía real puede ser mayor.
- Que los «quince días» del art. 93 son hábiles o naturales. El `resumen` dice «quince días», sin adjetivo.
- Que los quince días del art. 93 son el plazo de respuesta de la carta. Son cosas distintas: la carta **solicita** respuesta en 5 días hábiles y, cuando cita el art. 93, el bloque de ley reproduce los quince días como lo que la ley dispone.

Verificado y **no usado**: art. 56 (revocación en ventas a domicilio o indirectas). El art. 76 BIS (comercio electrónico) no da derecho de retracto.

Prueba de la compra: ticket, factura o recibo.

### Si la empresa no responde: Profeco

| Dato | Valor | Fuente |
|---|---|---|
| Organismo | Procuraduría Federal del Consumidor (Profeco) | — |
| Concilianet | https://concilianet.profeco.gob.mx/Concilianet/inicio.jsp. Conciliación en línea, gratuita. **Solo con empresas que tienen convenio** | https://concilianet.profeco.gob.mx/Concilianet/faq.jsp |
| Requisitos | Cuenta con correo y contraseña, identificación oficial, comprobante de compra y documento de la garantía o del contrato | ídem |
| Empresas con convenio (muestra verificada el 10-12-2026) | Walmart, Sam's Club, Bodega Aurrera, **Coppel**, Elektra, Mercado Libre, Amazon, Home Depot, Whirlpool, Xiaomi, Huawei, Telcel | https://concilianet.profeco.gob.mx/Concilianet/proveedores_que_concilian.jsp |
| Si la empresa no tiene convenio | Teléfono del Consumidor: 55 5568 8722 y 800 468 8722. Correo: asesoria@profeco.gob.mx. Queja presencial en la oficina de Profeco (ODECO) | https://www.gob.mx/profeco/documentos/tuviste-algun-problema-de-consumo |
| Plazo para acudir a Profeco | Un año (art. 105 LFPC) | LFPC |
| Qué debe llevar la queja | Nombre y domicilio de quien reclama, descripción del bien y relato de los hechos, nombre y domicilio del proveedor (art. 99 LFPC) | LFPC |

Regla: si la tienda tiene `concilianet: true` en el directorio, el escalamiento apunta a Concilianet; si no, al Teléfono del Consumidor. No se afirma que una empresa «no está» en Concilianet: se dice «no la encontramos en la lista».

El texto de la queja incluye `[TU DOMICILIO]` para que la persona lo complete: el MVP no pide ni guarda el domicilio.

Pasos fijos (variante Concilianet):

1. Entra a Concilianet y crea tu cuenta.
2. Elige la empresa.
3. Pega el texto que te dejamos listo y completa tu domicilio.
4. Adjunta tu identificación, el ticket y la carta en PDF.
5. Envía. Profeco te cita a una audiencia en línea.

## 3. Chile — Ley 19.496 (segunda etapa)

**Fuente única**: DFL 3 de 2021, texto refundido de la Ley 19.496, en la Biblioteca del Congreso Nacional: https://www.bcn.cl/leychile/navegar?idNorma=1160403 (versión vigente desde el 11-07-2025).

No usar la ficha `idNorma=61438` (texto original, congelado en 2021): todavía dice «tres meses».

| id | Artículo | Qué establece (paráfrasis fiel) | Cuándo se usa |
|---|---|---|---|
| `cl-art20` | Art. 20, letras c), e) y f) | Si el producto no es apto para su uso, tiene defectos o vicios ocultos, o la falla persiste tras el servicio técnico, el consumidor puede optar, a su elección, entre reparación gratuita, reposición o devolución de lo pagado. El derecho es irrenunciable | Principal |
| `cl-art21` | Art. 21 | Ese derecho se ejerce dentro de los seis meses siguientes a la recepción del producto, ante el vendedor (la reparación, también ante fabricante o importador). Si el producto tiene una garantía del proveedor por un plazo mayor, rige ese plazo. La elección entre las tres opciones es del consumidor | Plazo y elección |
| `cl-art12` | Art. 12 | El proveedor debe respetar los términos, condiciones y modalidades ofrecidos o convenidos | Apoyo, si el producto es distinto de lo ofrecido |
| `cl-art3e` | Art. 3.º, inciso 1.º, letra e) | Derecho a la reparación e indemnización adecuada y oportuna de los daños en caso de incumplimiento | Apoyo. Se menciona el derecho, nunca un monto |

El art. 23 (negligencia del proveedor) **no está en la base**: que una tienda ofrezca solo servicio técnico o se niegue no prueba negligencia, y citarlo es una acusación.

### Cálculo del plazo (Chile): `garantia_legal_cl`

El art. 21 no tiene una sola regla. La función `plazo()` aplica esta:

| Petición | Desde cuándo se cuentan los 6 meses | Suspensión |
|---|---|---|
| Cambio o reparación | Desde la **recepción** del producto | El plazo se suspende mientras el producto está en reparación por garantía. El MVP **no calcula** la suspensión: si la persona menciona un paso previo por servicio técnico, se agrega la advertencia «El tiempo que estuvo en servicio técnico puede extender tu plazo» |
| Devolución del dinero | Desde la **fecha de la boleta o factura** | No se suspende |

### Escenarios (Chile)

| Escenario | Condición | Normas | Qué se le dice a la persona |
|---|---|---|---|
| `dentro_de_plazo` | No han pasado los 6 meses según la tabla anterior | `cl-art20`, `cl-art21`; apoyo `cl-art12` o `cl-art3e` | «Estás dentro de los 6 meses de la garantía legal. Tú eliges entre cambio, reparación o devolución.» |
| `revisar_garantia` | Pasaron los 6 meses | Ninguna de plazo. La carta pregunta por la garantía del proveedor y pide una solución | «Ya pasaron los 6 meses de la garantía legal. No podemos determinar tu situación sin revisar la garantía de la tienda o del fabricante, que puede ser más larga.» |
| `fuera_de_alcance` | Usados, reacondicionados o segunda selección informados como tales (art. 14); servicios; perecibles; compras entre particulares | Ninguna | Igual que en México |

Verificado y **no usado**: retracto de 10 días (art. 3 bis), prescripción de 2 años (art. 26), servicios (art. 41), negligencia (art. 23).

### Si la empresa no responde: SERNAC

| Dato | Valor | Fuente |
|---|---|---|
| Portal | https://www.sernac.cl/app/consumidor/ | https://www.sernac.cl/portal/617/w3-article-9178.html |
| Cómo se entra | Con ClaveÚnica o Clave SERNAC. Lo hace la persona. Gratis | ídem |
| Plazos | El SERNAC informa el resultado en un máximo de 18 días hábiles | https://www.sernac.cl/portal/617/w3-article-12191.html |
| Límite | El SERNAC no puede obligar a la empresa. Si no hay acuerdo, se puede ir al Juzgado de Policía Local, sin abogado (arts. 50 A y 50 C) | https://www.sernac.cl/portal/618/w3-propertyvalue-22029.html |

Pasos fijos:

1. Entra a sernac.cl y elige «Ingresar reclamo» con tu ClaveÚnica.
2. Busca la empresa por su nombre.
3. Pega el texto que te dejamos listo.
4. Adjunta la boleta y la carta en PDF.
5. Envía. El SERNAC te avisa por correo.

## 4. Formato de la base en el código

```ts
export type Norma = {
  id: NormaId;
  pais: 'MX' | 'CL';
  ley: string;                 // 'Ley Federal de Protección al Consumidor' | 'Ley N.º 19.496'
  articulo: string;            // 'artículo 92 TER'
  cita: string;                // 'artículo 92 TER de la Ley Federal de Protección al Consumidor'
  resumen: string;             // la paráfrasis de las tablas
  escenarios: ('dentro_de_plazo' | 'revisar_garantia')[];   // dónde se puede citar
  cuandoUsar: string;          // condición en una frase
  requiere: 'garantia_ofrecida' | null;                     // mx-art77
  fuenteUrl: string;
  verificadoEl: '2026-12-10';
};
```

`NormaId` es un `z.enum` con exactamente los **once** ids de este documento (siete de México, cuatro de Chile).

El código valida, además de la pertenencia al país: que cada norma citada admita el escenario del análisis, y que `mx-art77` solo aparezca cuando `ofrecidoConGarantia` o `mencionaGarantia` es verdadero.

## 5. Días hábiles

El plazo de respuesta solicitado y la fecha de seguimiento se cuentan de lunes a viernes, sin feriados (simplificación del MVP). Los plazos legales de esta base son en meses y no dependen de eso.
