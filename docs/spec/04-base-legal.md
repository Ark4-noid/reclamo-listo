# 04 · Base legal

Verificada el 10-12-2026 contra el texto vigente. Solo incluye lo que el MVP usa: **producto nuevo, comprado a una empresa, que salió defectuoso**.

Este documento es la fuente de `src/legal/base.cl.ts` y `src/legal/base.mx.ts`. Los agentes solo pueden citar las normas con `id` de las tablas de abajo. El texto de cada norma lo pone el código, no el modelo.

## 1. Aviso obligatorio

Texto exacto, en la pantalla de aprobación y en el pie del PDF:

> Reclamo Listo no es un estudio de abogados y esto no es asesoría legal. La carta cita la ley de protección al consumidor para respaldar tu petición, pero no reemplaza la opinión de un abogado. Tú decides si la envías.

Reglas de redacción que se derivan:

- La carta dice «la ley establece» o «el artículo X dispone». No dice «usted está obligado a», «usted violó» ni «procede una multa».
- No se calculan indemnizaciones ni multas.
- No se afirma el resultado: se dice «solicito», no «tengo derecho a que me paguen hoy».
- Si el caso está fuera de plazo o fuera de alcance, se dice a la persona con claridad y la carta pide una solución sin afirmar un derecho que no consta.

## 2. Chile — Ley 19.496

**Fuente única**: DFL 3 de 2021, texto refundido de la Ley 19.496, en la Biblioteca del Congreso Nacional: https://www.bcn.cl/leychile/navegar?idNorma=1160403 (versión vigente desde el 11-07-2025).

No usar la ficha `idNorma=61438` (texto original, congelado en 2021): todavía dice «tres meses».

| id | Artículo | Qué establece (paráfrasis fiel) | Uso en el MVP |
|---|---|---|---|
| `cl-art20` | Art. 20, letras c), e) y f) | Si el producto no es apto para su uso, tiene defectos o vicios ocultos, o la falla persiste tras el servicio técnico, el consumidor puede optar, a su elección, entre reparación gratuita, reposición (cambio) o devolución del dinero. El derecho es irrenunciable | **Norma principal** |
| `cl-art21` | Art. 21, incisos 1.º, 2.º, 5.º, 8.º y 10.º | Ese derecho se ejerce dentro de los **seis meses siguientes a la recepción del producto**, ante el vendedor (la reparación, también ante fabricante o importador; la devolución del dinero, solo ante el vendedor). La elección es del consumidor: no se le puede imponer el servicio técnico primero. El plazo se suspende mientras se ejerce la garantía | **Plazo y elección** |
| `cl-art12` | Art. 12 | El proveedor debe respetar los términos, condiciones y modalidades ofrecidos o convenidos | Apoyo, si el producto es distinto de lo ofrecido |
| `cl-art23` | Art. 23, inciso 1.º | Responde el proveedor que, actuando con negligencia, causa menoscabo al consumidor por fallas en la calidad, cantidad, identidad o seguridad del producto | Apoyo. **No usar por defecto**: suena a acusación. Solo si la tienda ya se negó |
| `cl-art3e` | Art. 3.º, inciso 1.º, letra e) | Derecho a la reparación e indemnización adecuada y oportuna de los daños en caso de incumplimiento | Apoyo. Se menciona el derecho, nunca un monto |

Reglas para el agente Derechos (Chile):

- **Plazo** (`garantia_legal_cl`): fecha de recepción + 6 meses. Si no se conoce la fecha de recepción, se usa la fecha de la boleta y se dice.
- **Dentro de plazo**: la carta invoca `cl-art20` y `cl-art21` y pide lo que la persona eligió (cambio, devolución o reparación).
- **Fuera de plazo**: no se invoca la garantía legal. Se pregunta en la carta por la garantía del fabricante o de la tienda y se pide una solución. Advertencia a la persona: «Ya pasaron los 6 meses de la garantía legal».
- **La tienda ofrece solo servicio técnico**: se cita `cl-art21` («la elección corresponde al consumidor»).
- **Prueba de la compra**: boleta u otro comprobante de pago.
- **Fuera de alcance** (el agente marca `aplica: false`): productos usados, reacondicionados o de segunda selección informados como tales (art. 14); servicios; perecibles; compras entre particulares.
- **Monto**: no afecta el derecho.

Verificado y **no usado** en el MVP: retracto de 10 días en compras a distancia (art. 3 bis), prescripción de 2 años (art. 26), servicios (art. 41).

### Si la empresa no responde: SERNAC

Datos fijos que el código entrega al texto de escalamiento:

| Dato | Valor | Fuente |
|---|---|---|
| Organismo | Servicio Nacional del Consumidor (SERNAC) | — |
| Portal | https://www.sernac.cl/app/consumidor/ | https://www.sernac.cl/portal/617/w3-article-9178.html |
| Cómo se entra | Con ClaveÚnica o Clave SERNAC. Lo hace la persona | ídem |
| Costo | Gratis | ídem |
| Plazos | El SERNAC informa el resultado en un máximo de 18 días hábiles | https://www.sernac.cl/portal/617/w3-article-12191.html |
| Límite | El SERNAC no puede obligar a la empresa. Si no hay acuerdo, se puede ir al Juzgado de Policía Local, sin abogado (arts. 50 A y 50 C) | https://www.sernac.cl/portal/618/w3-propertyvalue-22029.html |

Pasos que se muestran a la persona (texto fijo):

1. Entra a sernac.cl y elige «Ingresar reclamo» con tu ClaveÚnica.
2. Busca la empresa por su nombre.
3. Pega el texto que te dejamos listo.
4. Adjunta la boleta y la carta en PDF.
5. Envía. El SERNAC te avisa por correo.

## 3. México — Ley Federal de Protección al Consumidor (LFPC)

**Fuente única**: texto vigente de la Cámara de Diputados, https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf (última reforma publicada en el DOF el 12-12-2025).

No usar la copia de profeco.gob.mx: está desactualizada (reforma de 2012).

| id | Artículo | Qué establece (paráfrasis fiel) | Uso en el MVP |
|---|---|---|---|
| `mx-art82` | Art. 82 | Si el producto tiene defectos o vicios ocultos que lo hacen impropio para su uso habitual, el consumidor puede optar por la restitución del bien o de lo pagado, la rescisión o la reducción del precio, y en todo caso la bonificación del art. 92 TER | **Norma principal** cuando el producto no funciona |
| `mx-art92` | Art. 92, fracciones II a IV | Derecho a la reposición del producto o a la devolución de lo pagado, más bonificación, cuando el bien no corresponde a la calidad, marca o especificaciones ofrecidas; cuando, reparado dentro de garantía, no queda en estado adecuado; y en los demás casos previstos por la ley. La devolución se hace por la misma forma de pago | **Norma principal** junto al art. 82 |
| `mx-art93` | Art. 93 | La reclamación del art. 92 puede presentarse al vendedor, al fabricante o al importador, a elección del consumidor, **dentro de los dos meses siguientes a la recepción del producto**. El proveedor debe cumplir en un plazo de quince días | **Plazo** |
| `mx-art92ter` | Art. 92 TER | La bonificación no puede ser menor al 20 % del precio pagado | Apoyo. Se cita el artículo; **no se calcula el monto** |
| `mx-art79` | Art. 79 | Las garantías son exigibles indistintamente al productor, al importador y al distribuidor | Apoyo, si la tienda deriva al fabricante |
| `mx-art77` | Art. 77 | Cuando un bien se ofrece con garantía, esta no puede ser menor a 90 días desde la entrega | Apoyo, si pasaron más de 2 meses y menos de 90 días |
| `mx-art7` | Art. 7 | El proveedor debe respetar los precios, garantías, términos y condiciones ofrecidos | Apoyo, si el producto es distinto de lo ofrecido |

Reglas para el agente Derechos (México):

- **Plazo principal** (`reclamo_art93_mx`): fecha de recepción + 2 meses. Si no se conoce la recepción, se usa la fecha del ticket y se dice.
- **Dentro de los 2 meses**: la carta invoca `mx-art82`, `mx-art92` y `mx-art93`, y pide cambio o devolución según lo que eligió la persona. Puede mencionar `mx-art92ter` en una frase («además de la bonificación que establece el artículo 92 TER»), sin cifra.
- **Entre 2 meses y 90 días** (`garantia_minima_mx`): se invoca la garantía (`mx-art77`, `mx-art79`) y se pide que se haga efectiva. Advertencia a la persona: «Ya pasó el plazo de dos meses para pedir cambio o devolución directa; pedimos que se cumpla la garantía».
- **Más de 90 días**: no se invoca plazo legal. Se pregunta por la póliza de garantía y se pide una solución. Advertencia clara a la persona.
- **Prueba de la compra**: ticket, factura o recibo.
- **Fuera de alcance** (`aplica: false`): servicios, productos usados, compras entre particulares, vehículos, inmuebles.

Puntos **no confirmados** que el MVP evita afirmar:

- La ley dice «quince días» en el art. 93 sin precisar si son hábiles o naturales. La carta dice «quince días», sin adjetivo.
- El art. 76 BIS (comercio electrónico) no da derecho de retracto. El MVP no ofrece retracto en México.
- Art. 56 (revocación en 5 días hábiles en ventas a domicilio o indirectas): verificado, **no usado**.

### Si la empresa no responde: Profeco

| Dato | Valor | Fuente |
|---|---|---|
| Organismo | Procuraduría Federal del Consumidor (Profeco) | — |
| Concilianet | https://concilianet.profeco.gob.mx/Concilianet/inicio.jsp. Conciliación en línea, gratuita. **Solo con empresas que tienen convenio** | https://concilianet.profeco.gob.mx/Concilianet/faq.jsp |
| Requisitos de Concilianet | Cuenta con correo y contraseña, identificación oficial, comprobante de compra y documento de la garantía o del contrato | ídem |
| Empresas con convenio (muestra verificada el 10-12-2026) | Walmart, Sam's Club, Bodega Aurrera, Coppel, Elektra, Mercado Libre, Amazon, Home Depot, Whirlpool, Xiaomi, Huawei, Telcel | Lista enlazada en `proveedores_que_concilian.jsp` |
| Si la empresa no tiene convenio | Teléfono del Consumidor: 55 5568 8722 y 800 468 8722. Correo: asesoria@profeco.gob.mx. Queja presencial en la oficina de Profeco (ODECO) | https://www.gob.mx/profeco/documentos/tuviste-algun-problema-de-consumo |
| Plazo para acudir a Profeco | Un año (art. 105 LFPC) | LFPC |
| Qué debe llevar la queja | Nombre y domicilio de quien reclama, descripción del bien y relato de los hechos, nombre y domicilio del proveedor (art. 99 LFPC) | LFPC |

Regla para el código: si el nombre de la tienda coincide con la lista de empresas con convenio, el escalamiento apunta a Concilianet; si no, al Teléfono del Consumidor y al correo de asesoría. La lista vive en `src/legal/base.mx.ts` con su fecha de verificación. No se afirma que una empresa «no está» en Concilianet: se dice «no la encontramos en la lista; llama al Teléfono del Consumidor».

El texto de la queja incluye un campo `[TU DOMICILIO]` para que la persona lo complete: el MVP no pide ni guarda el domicilio.

Pasos que se muestran a la persona (texto fijo, variante Concilianet):

1. Entra a Concilianet y crea tu cuenta.
2. Elige la empresa.
3. Pega el texto que te dejamos listo y completa tu domicilio.
4. Adjunta tu identificación, el ticket y la carta en PDF.
5. Envía. Profeco te cita a una audiencia en línea.

## 4. Formato de la base en el código

```ts
export type Norma = {
  id: NormaId;                 // 'cl-art20', 'mx-art93', ...
  pais: 'CL' | 'MX';
  ley: string;                 // 'Ley N.º 19.496' | 'Ley Federal de Protección al Consumidor'
  articulo: string;            // 'artículo 21' | 'artículo 92 TER'
  cita: string;                // cómo se nombra en la carta: 'artículo 21 de la Ley N.º 19.496'
  resumen: string;             // la paráfrasis de las tablas de arriba
  uso: 'principal' | 'plazo' | 'apoyo';
  cuandoUsar: string;          // regla en una frase para el agente
  fuenteUrl: string;
  verificadoEl: '2026-12-10';
};
```

`NormaId` es un `z.enum` con exactamente los doce ids de este documento. Cualquier otro valor hace fallar la validación de la salida del agente.

## 5. Días hábiles

Para el plazo de respuesta pedido a la empresa y la fecha de seguimiento se cuentan de lunes a viernes. No se consideran feriados (simplificación del MVP, anotada en `08-riesgos.md`).
