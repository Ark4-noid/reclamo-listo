# L0 · Verificación de la base legal contra el texto oficial

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Corte L0, 11-12-2026. Cada norma marcada ◐ en `06`, `07` y `08` se leyó en una **fuente oficial**; ninguna reproducción privada cuenta como verificación. Los datos quedan en `src/legal/plazos.ts`, `src/legal/vuelos.mx.ts` y `src/legal/cobros.ts`, cada uno con `fuenteUrl`, `version`, `citaTextual` y `verificadoEl`. La prueba `tests/legal/normasVerificadas.test.ts` lo exige.

## Cómo se leyó

| País | Fuente oficial | Cómo |
|---|---|---|
| México | **Orden Jurídico Nacional** (Secretaría de Gobernación), `ordenjuridico.gob.mx/Documentos/Federal/*.doc` | `www.diputados.gob.mx` no aceptó conexiones desde este equipo (tiempo agotado en los puertos 80 y 443, con curl y con navegador). OJN sí respondió |
| México | **Condusef**, `condusef.gob.mx/documentos/marco_legal/LTOSF.pdf` | Copia del texto de la Cámara de Diputados con la última reforma (DOF 14-11-2025). Se comparó palabra por palabra con OJN: el art. 23 es idéntico |
| México | **Diario Oficial de la Federación**, `dof.gob.mx` | Para confirmar qué tocó el decreto del 14-11-2025 en la Ley de Aviación Civil |
| Chile | **Biblioteca del Congreso Nacional** (LeyChile), `bcn.cl/leychile` | Página cargada en un navegador (Playwright) hasta el final del texto. La Ley 19.496 vigente es el texto refundido del **DFL 3** (idNorma 1160403); el XML antiguo de la Ley 19.496 (idNorma 61438) está desactualizado: su art. 21 todavía dice «tres meses» |

## Resultado por norma

| Norma | id | URL oficial | Fecha | Resultado |
|---|---|---|---|---|
| LFPC art. 56 | `mx-art56` | https://www.ordenjuridico.gob.mx/Documentos/Federal/wo120869.doc | 11-12-2026 | **Igual** |
| LFPC art. 77 | `mx-art77` (ya en `base.mx.ts`) | ídem | 11-12-2026 | **Igual** |
| LFPC art. 82 | `mx-art82` (ya en `base.mx.ts`) | ídem | 11-12-2026 | **Igual** |
| LFPC art. 92 | `mx-art92` (ya en `base.mx.ts`) | ídem | 11-12-2026 | **Igual** |
| LFPC art. 93 | `mx-art93` (ya en `base.mx.ts`) | ídem | 11-12-2026 | **Igual** (2 meses; respuesta en 15 días) |
| LAC art. 47 Bis, fr. V a) | `mx-lac47bis-v-a` | https://www.ordenjuridico.gob.mx/Documentos/Federal/wo83106.doc | 11-12-2026 | **Igual** |
| LAC art. 47 Bis, fr. V b) | `mx-lac47bis-v-b` | ídem | 11-12-2026 | **Igual** |
| LAC art. 47 Bis, fr. VI | `mx-lac47bis-vi` | ídem | 11-12-2026 | **Igual** |
| LAC art. 47 Bis, plazo de pago | `mx-lac47bis-pago` | ídem | 11-12-2026 | **Corregido** (ubicación: fr. X, segundo párrafo) |
| LTOSF art. 23, fr. I | `mx-ltosf23-plazo` | https://www.condusef.gob.mx/documentos/marco_legal/LTOSF.pdf | 11-12-2026 | **Corregido** (el derecho a no pagar está condicionado) |
| LTOSF art. 23, fr. II | `mx-ltosf23-dictamen` | ídem | 11-12-2026 | **Igual** |
| LTOSF art. 23, fr. V | `mx-ltosf23-buro` | ídem | 11-12-2026 | **Igual** |
| Ley 19.496 art. 3.º bis | `cl-art3bis` | https://www.bcn.cl/leychile/navegar?idNorma=1160403&idParte=10239814 | 11-12-2026 | **Corregido** (exclusiones completas, servicios antes de la prestación, deterioro imputable y devolución en 45 días) |
| Ley 19.496 art. 20 | `cl-art20` | https://www.bcn.cl/leychile/navegar?idNorma=1160403&idParte=10239857 | 11-12-2026 | **Igual** |
| Ley 19.496 art. 21 | `cl-art21` | https://www.bcn.cl/leychile/navegar?idNorma=1160403&idParte=10239858 | 11-12-2026 | **Igual** en los seis meses; **corregido** el dato: bases por remedio, perecibles y suspensión |
| Ley 20.009 art. 4 (aviso y reclamo) | `cl-ley20009-aviso` | https://www.bcn.cl/leychile/navegar?idNorma=236736&idParte=10124283 | 11-12-2026 | **Corregido** (faltaban los 30 días hábiles para reclamar) |
| Ley 20.009 art. 4 (respaldo) | `cl-ley20009-respaldo` | ídem | 11-12-2026 | **Corregido** (30 días corridos desde el reclamo; respaldo tardío: retención y 24 horas) |
| Ley 20.009 arts. 5 y 5 bis | `cl-ley20009-restitucion` | https://www.bcn.cl/leychile/navegar?idNorma=236736&idParte=10124285 | 11-12-2026 | **Corregido** (umbral por reglamento; base también desde el daño patrimonial; suspensión del 5 bis para cualquier monto) |
| Decreto 435 exento de 2024 (umbral) | — (no se cita en código) | https://www.bcn.cl/leychile/navegar?idNorma=1209403 | 11-12-2026 | Leído: 35 UF, vigente desde 17-12-2024 |
| Decreto 473 exento de 2025 (umbral, revisión anual) | — (no se cita en código) | https://www.diariooficial.interior.gob.cl/publicaciones/2026/01/30/44363/01/2757834.pdf | 11-12-2026 | Leído: 35 UF, publicado y vigente desde 30-01-2026. Es el último hallado |

Ninguna norma quedó **no verificable**.

Las condiciones que limitan un resumen viven en el campo `salvedades` del dato (no solo en este informe), para que el producto las modele o las muestre antes de presentar un plazo como cierto.

## Versiones leídas

| Ley | Versión |
|---|---|
| LFPC | Copia OJN: «última reforma publicada DOF 12 de abril de 2019» y actualización de montos DOF 21-12-2023. Art. 56 reformado DOF 04-02-2004 y 11-01-2018; art. 77 ídem; art. 93 DOF 04-02-2004 |
| LAC | Copia OJN: última reforma DOF 03-05-2023. El art. 47 Bis se adicionó DOF 26-06-2017 y se reformó DOF 03-05-2023. La reforma posterior, **DOF 14-11-2025** («homologación normativa relativa al Código Nacional de Procedimientos Civiles y Familiares», nota 5773097 del DOF), toca solo el art. 4, fr. IV de esta ley: «Se reforma la fracción IV del artículo 4 de la Ley de Aviación Civil» |
| LTOSF | Condusef: última reforma DOF 14-11-2025. Art. 23 reformado DOF 25-06-2009 y 10-01-2014 |
| Ley 19.496 | DFL 3 (2019), «Última versión» vigente desde 11-07-2025 (Ley 21.755). Tiene un texto diferido que rige desde el 15-10-2027 |
| Ley 20.009 | Última versión vigente desde 30-05-2024 (Ley 21.673) |

Riesgo residual: la copia de OJN de la LFPC y de la LAC no se pudo contrastar con el PDF de la Cámara de Diputados. Para la LAC se confirmó en el DOF que la única reforma posterior no toca el 47 Bis. Para la LFPC, las notas de reforma de cada artículo citado terminan en 2018 o antes; una reforma posterior a 2023 de los arts. 56, 77 o 93 no se puede descartar sin el PDF de Diputados.

## Diferencias encontradas

1. **`mx-lac47bis-pago`, ubicación.** La spec decía «párrafo posterior a la fracción X»; el plazo está **dentro** de la fracción X, segundo párrafo: «dentro de un periodo máximo de diez días naturales posteriores a su reclamación».
2. **`mx-ltosf23-plazo`, derecho a no pagar.** No es general. Aplica a las «cantidades a cargo del Cliente dispuestas mediante cualquier mecanismo determinado al efecto por la Comisión Nacional…» en sus disposiciones de carácter general. R14 ya lo trata así.
3. **`cl-art3bis`, exclusiones.** Además de lo que decía la spec, el texto excluye los bienes «de uso personal». Y fija la devolución: «antes de cuarenta y cinco días siguientes a la comunicación del retracto».
4. **`cl-ley20009-aviso`.** Falta un plazo: el reclamo se hace «en el plazo de treinta días hábiles siguientes al aviso».
5. **`cl-ley20009-respaldo`.** La spec decía 30 días hábiles desde el aviso. El texto: «Si transcurridos treinta días corridos desde el reclamo del usuario este no hubiere presentado respaldo…».
6. **`cl-ley20009-restitucion`.** La ley no fija 35 UF. Dice que el umbral lo define un reglamento y que «no podrán ser inferiores a 15 unidades de fomento, ni superiores a 35». El reglamento vigente (Decreto 435 exento de 2024) lo fija en 35 UF.
7. **Revisión cruzada del PR #53 (los seis hallazgos se recotejaron y son correctos):**
   - `cl-ley20009-restitucion` (art. 5 bis): «el emisor podrá suspender la cancelación de cargos y/o la restitución de los fondos, cualquiera sea el monto reclamado». Va en el resumen y en `salvedades`.
   - Excedente sobre el umbral (art. 5): «siete días adicionales para cancelarlos, restituirlos al usuario o ejercer las acciones del inciso siguiente». No hay devolución prometida en plazo fijo.
   - Base del plazo (art. 5): «dentro de diez días hábiles contados desde la fecha del reclamo o desde que se hubiere producido el daño patrimonial».
   - Respaldo tardío (art. 4): «el emisor retendrá los fondos hasta la presentación del referido respaldo… y dispondrá de veinticuatro horas desde su presentación».
   - `cl-art3bis`: servicios «antes de la prestación del mismo»; la devolución «sólo comprenderá aquellas sumas abonadas que no correspondan a servicios ya prestados»; «No podrá ejercerse el derecho de retracto cuando el bien… se haya deteriorado por un hecho imputable al consumidor».
   - `cl-art21`: perecibles, «el término máximo de siete días»; suspensión mientras «esté siendo ejercida cualquiera de las garantías»; la devolución del dinero «no se suspenderá en caso alguno».
   - Umbral: falta la revisión anual del Decreto 473 exento (abajo).

## Respuesta a los puntos de la revisión (R10 a R14)

### 1. LAC art. 47 Bis (R12)

- **60 min:** el inciso a) exige una demora «superior a una hora e inferior a cuatro». 60 min exactos no generan compensación legal.
- **120 min:** el 7.5 % exige que la demora sea «mayor a dos horas pero menor a cuatro». 120 min exactos quedan en la política de la aerolínea, sin el 7.5 %.
- **240 min:** el inciso a) dice «inferior a cuatro» y «menor a cuatro»; el b), «Si la demora es mayor a cuatro horas». **Cuatro horas exactas no caen en ninguno de los dos incisos.** El texto confirma la regla de R12: con 240 min no se calcula cifra y la carta cita el artículo.
- **Base del 7.5 %:** «no podrán ser menores al 7.5% del precio del boleto». Solo el precio del boleto.
- **Base del 25 %:** «no inferior al veinticinco por ciento del precio del boleto o de la parte no realizada del viaje». La parte no realizada sirve cuando una parte del viaje sí se hizo, en línea con el inciso a) de la fr. VI («la proporción que corresponda a la parte no realizada del viaje»). La regla de R12 es compatible con el texto.
- **Causa atribuible:** fr. V, «y la causa sea atribuible a la persona concesionaria, asignataria o permisionaria»; fr. VI, «por responsabilidad atribuible a la persona concesionaria». El texto no presume la causa: R12 (causa no informada, cifra condicionada) es compatible.
- Solo en el 25 %: aplica en los incisos a) (reintegro) y c) (fecha posterior), no en b) (vuelo sustituto): «En los casos de los incisos a) y c) anteriores».

### 2. LFPC arts. 56 y 77 (R10)

- **Art. 56, fecha base:** «a los cinco días hábiles contados a partir de la entrega del bien o de la firma del contrato, lo último que suceda». La base es la fecha posterior. Coincide con R10.
- El capítulo (art. 51) no se aplica a «la compraventa de bienes perecederos recibidos por el consumidor y pagados de contado».
- **Art. 77, mínimo:** «la garantía no podrá ser inferior a noventa días contados a partir de la entrega del bien». Los 90 días son un piso; coincide con R10 (`minimo_legal`).

### 3. LTOSF art. 23 (R14)

- **Desde cuándo:** «dentro del plazo de noventa días naturales contados a partir de la fecha de corte o, en su caso, de la realización de la operación o del servicio». Coincide con R14.
- **Suspensión del pago:** condicionada a los cargos que la Condusef determine: «Tratándose de cantidades a cargo del Cliente dispuestas mediante cualquier mecanismo determinado al efecto por la Comisión Nacional…, el Cliente tendrá el derecho de no realizar el pago cuya aclaración solicita». El texto de R14 («la ley prevé que no te exija ese pago. Confírmalo…») es compatible.
- El dictamen: «un plazo máximo de cuarenta y cinco días» (la ley no dice «naturales» aquí); en operaciones en el extranjero, «hasta de ciento ochenta días naturales».

### 4. Ley 19.496 arts. 3.º bis y 21 (R11)

- **Compras presenciales:** letra c), «las compras presenciales en que el consumidor no tuvo acceso directo al bien». El retracto aplica también ahí.
- **Exclusiones, lista completa** (letra b): en servicios, el proveedor puede excluir el retracto si lo informa «de manera inequívoca, destacada y fácilmente accesible» antes de contratar; en bienes, no procede con «bienes que, por su naturaleza, no puedan ser devueltos o puedan deteriorarse o caducar con rapidez, o hubiesen sido confeccionados conforme a las especificaciones del consumidor, o se trate de bienes de uso personal». Tampoco procede si el bien se deterioró por hecho imputable al consumidor. Un reglamento del Ministerio de Economía regula la forma de informar la exclusión (no leído en L0).
- **Otras condiciones del 3.º bis:** el plazo se cuenta desde la recepción del bien o la celebración del contrato si el proveedor envió la confirmación escrita del art. 12 A; si no, «se extenderá a noventa días». Se devuelven en buen estado los elementos del embalaje.
- **Art. 21, plazos por remedio:** reparación, cambio y devolución se ejercen dentro de los **seis meses** desde la recepción. Para la **devolución del dinero**, «el plazo para ejercer la acción se contará desde la fecha de la correspondiente factura o boleta y no se suspenderá en caso alguno». En productos perecibles, el plazo es el impreso o, en su defecto, «el término máximo de siete días».
- **Art. 21, suspensión por reparación:** «El plazo que contemple la póliza de garantía otorgada por el proveedor y aquel a que se refiere el inciso primero de este artículo se suspenderán durante el tiempo en que esté siendo ejercida cualquiera de las garantías». El consumidor puede ejercer la garantía legal o la del proveedor «a libre elección».

### 5. Ley 20.009 arts. 4, 5 y 5 bis (R13)

| Plazo | Texto oficial | Base |
|---|---|---|
| **Aviso** | Art. 4, inciso final: «Tan pronto el usuario tome conocimiento de la existencia de operaciones no autorizadas, deberá dar aviso». Sin número de días. El emisor bloquea «de inmediato» y entrega un código de recepción (art. 2) | Conocimiento del hecho |
| **Reclamo** | Art. 4: «en el plazo de treinta días hábiles siguientes al aviso»; puede incluir operaciones de los «sesenta días corridos anteriores a la fecha del aviso». Días hábiles bancarios (art. 1) | Aviso |
| **Respaldo de la denuncia** | Art. 4. A tiempo: antes del vencimiento del plazo de restitución. Tardío: «el emisor retendrá los fondos hasta la presentación del referido respaldo… y dispondrá de veinticuatro horas desde su presentación». Sin respaldo: «Si transcurridos treinta días corridos desde el reclamo del usuario este no hubiere presentado respaldo…, se entenderá que se retracta del reclamo» | Plazo de restitución; presentación del respaldo; reclamo |
| **Restitución** | Art. 5: hasta el umbral, «dentro de diez días hábiles contados desde la fecha del reclamo o desde que se hubiere producido el daño patrimonial» (quince en avances o giros en cajeros). Siempre sujeta a la suspensión del art. 5 bis. Sobre el umbral, «siete días adicionales para cancelarlos, restituirlos al usuario o ejercer las acciones del inciso siguiente» | Reclamo o daño patrimonial |

- **Sobre el umbral (precisión a R13):** no es que el emisor pueda ir a tribunales sin más. En esos siete días adicionales puede restituir o, si «recopilare antecedentes que acrediten la existencia de dolo o culpa grave por parte del usuario», demandar ante el juez de policía local (art. 5). El art. 5 bis le permite **suspender** la restitución de cualquier monto con esos antecedentes, pero debe pedir autorización al juez dentro de los tres días hábiles siguientes. R13 acierta en no prometer devolución en un plazo fijo sobre el umbral.
- **Umbral vigente:** Decreto 473 exento, Ministerio de Hacienda, 31-12-2025, publicado en el Diario Oficial y vigente desde el **30-01-2026** (https://www.diariooficial.interior.gob.cl/publicaciones/2026/01/30/44363/01/2757834.pdf): «en un monto equivalente a treinta y cinco unidades de fomento (35 UF)». Es la revisión anual del Decreto 435 exento de 2024 (35 UF; según el Decreto 473, publicado el 16-12-2024; LeyChile registra vigencia desde el 17-12-2024). La ley obliga a revisarlo «al menos anualmente»: puede haber una revisión posterior que L0 no encontró. No se escribe en código; se cita «el monto que fija el reglamento vigente».

## Lo que R10 a R14 decían y el texto oficial confirma o corrige

| Regla | Resultado |
|---|---|
| R10 (fecha base del art. 56, mínimo del art. 77) | Confirmado |
| R11 (elegibilidad, exclusiones, plazos por remedio, suspensión) | Confirmado. Precisión: la devolución del dinero corre desde la boleta y **no** se suspende. Las condiciones ya están en `salvedades` de `cl-art3bis` y `cl-art21` |
| R12 (bordes, base, causa) | Confirmado. El vacío en 240 min es real |
| R13 (cuatro plazos, umbral por reglamento) | Confirmado, con la precisión sobre el umbral, la suspensión del art. 5 bis y los tres casos del respaldo. Reglamento vigente: Decreto 473 exento (30-01-2026) |
| R14 (fecha de corte, suspensión condicionada) | Confirmado |
