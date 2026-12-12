# 08 · Función 3: cobros indebidos o duplicados

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

> **Modificado por la revisión:** Chile (R13), México y fecha de corte (R14). Cobros se intenta con su propio worker (§0). Ver [10-cambios-de-revision.md](10-cambios-de-revision.md), que manda sobre este documento.

Bandera: `COBROS=1`. Estimado: 10 a 13 h. Prioridad 3: **es la primera que se corta** si falta tiempo.

## 1. Qué hace

La persona sube una captura de su estado de cuenta (México) o cartola (Chile) y dice cuál cobro le parece mal. El equipo:

1. **Encuentra** el cobro y detecta si está duplicado (código, no modelo).
2. **Elige la vía**: no es lo mismo un cobro que hizo mal un comercio que una compra que la persona no reconoce. Equivocarse de vía hace perder plazos.
3. **Redacta** la carta para el comercio o la solicitud de aclaración para el banco, con el plazo que corre.

Lo que **no** hace: no se conecta al banco, no pide claves ni número de tarjeta, no presenta denuncias, no decide si hubo fraude.

## 2. Las dos vías

```mermaid
flowchart TD
  A[Cobro señalado] --> B{¿Reconoces al comercio y le compraste?}
  B -- Sí, pero me cobró dos veces o de más --> C[Vía comercio: cobro indebido]
  B -- No hice esa compra --> D[Vía banco: cargo no reconocido]
  B -- No estoy seguro --> E[Se trata como no reconocido, que tiene el plazo más corto, y se dice]
  C --> F[Carta al comercio pidiendo la devolución]
  D --> G[MX: solicitud de aclaración al banco]
  D --> H[CL: pasos urgentes y texto para el banco]
```

| Vía | A quién se escribe | Si no responde |
|---|---|---|
| **Comercio** (duplicado, monto mayor al pactado, cobro tras cancelar) | Al comercio, por su canal oficial | México: queja ante Profeco. Chile: reclamo ante el SERNAC. Texto y pasos listos |
| **Banco, México** (cargo no reconocido) | Al banco o emisor: solicitud de aclaración | Condusef. Texto y pasos listos |
| **Banco, Chile** (operación no reconocida) | Al emisor. **Primero**: avisar y bloquear por el canal oficial del banco | CMF o SERNAC. Texto y pasos listos |

## 3. Base legal

Estado: **cotejado con el texto oficial el 11-12-2026 (corte L0)**. México: igual, con un matiz en el derecho a no pagar. Chile: tres correcciones. Detalle y citas en [`L0-verificacion.md`](L0-verificacion.md); datos en `src/legal/cobros.ts`.

### México — Ley para la Transparencia y Ordenamiento de los Servicios Financieros

Fuente oficial: https://www.condusef.gob.mx/documentos/marco_legal/LTOSF.pdf (texto de la Cámara de Diputados, última reforma DOF 14-11-2025; leído el 11-12-2026). El art. 23 es idéntico en la copia de Orden Jurídico Nacional (https://www.ordenjuridico.gob.mx/Documentos/Federal/wo46.doc); su última reforma es DOF 10-01-2014

| id | Parte | Qué establece (paráfrasis fiel) |
|---|---|---|
| `mx-ltosf23-plazo` | Art. 23, fracción I | El cliente puede pedir la aclaración de un movimiento dentro de **noventa días naturales** desde la fecha de corte o desde la operación, por escrito, correo u otro medio que compruebe la recepción. **En los cargos que determine la Condusef** en sus disposiciones, mientras se resuelve tiene derecho a **no pagar** la cantidad en aclaración ni otra relacionada (✔ corregido en L0: el derecho a no pagar no es general) |
| `mx-ltosf23-dictamen` | Art. 23, fracción II | La institución tiene un máximo de **cuarenta y cinco días** para entregar su dictamen (hasta **ciento ochenta días naturales** si la operación fue en el extranjero) (✔ igual) |
| `mx-ltosf23-buro` | Art. 23, fracción V | Mientras la aclaración no se resuelva, la institución **no puede reportar como vencida** esa cantidad a las sociedades de información crediticia (✔ igual) |

No se usa: «te abonan en 48 horas». No está en el artículo.

Vía comercio en México: `mx-art7` (el proveedor debe respetar precios y condiciones ofrecidos), que ya está en la base.

### Chile — Ley 20.009 (modificada por la Ley 21.673)

Fuente oficial: https://www.bcn.cl/leychile/navegar?idNorma=236736 (última versión desde 30-05-2024, Ley 21.673). Texto leído en LeyChile el 11-12-2026

| id | Artículo | Qué establece (texto oficial) | Estado |
|---|---|---|---|
| `cl-ley20009-aviso` | Art. 4, incisos 1.º y 2.º | Tras el aviso al emisor, el usuario tiene **30 días hábiles** para reclamar las operaciones que no autorizó; el reclamo puede incluir las de los **60 días corridos** anteriores al aviso. Los días hábiles son los bancarios (art. 1) | ✔ Corregido: se agrega el plazo de 30 días hábiles para reclamar |
| `cl-ley20009-respaldo` | Art. 4, incisos 3.º y 4.º | El emisor puede pedir una declaración jurada simple. Para la restitución, la persona debe hacer una **denuncia** (Ministerio Público, Carabineros, PDI o tribunal con competencia criminal) y entregar el respaldo. Tres casos: **a tiempo** (antes de que venza el plazo de restitución del art. 5), corre ese plazo; **tardío**, el emisor retiene los fondos y tiene **24 horas** desde que lo recibe; **sin respaldo durante 30 días corridos desde el reclamo**, se entiende que se retracta | ✔ Corregido (revisión del PR #53): se agregan la retención y las 24 horas |
| `cl-ley20009-restitucion` | Arts. 5 y 5 bis | Hasta un **umbral que fija un reglamento, entre 15 y 35 UF**: cancelación o restitución en **10 días hábiles** desde el reclamo **o desde que se produjo el daño patrimonial** (15 si es avance en efectivo o giro en cajero). Sobre el umbral, el emisor tiene **7 días adicionales para restituir o demandar** ante el juez de policía local si tiene antecedentes de dolo o culpa grave: no hay devolución prometida en plazo fijo. **Salvedad del art. 5 bis:** con antecedentes suficientes de dolo o culpa grave, el emisor puede **suspender la restitución de cualquier monto**; informa la suspensión en el mismo plazo y pide autorización al juez dentro de 3 días hábiles. La pantalla nunca presenta los 10 o 15 días como incondicionales | ✔ Corregido (L0 y revisión del PR #53). Reglamento vigente: **Decreto 473 exento de 2025**, Ministerio de Hacienda, **35 UF**, publicado y vigente desde el **30-01-2026** (https://www.diariooficial.interior.gob.cl/publicaciones/2026/01/30/44363/01/2757834.pdf), que mantiene lo del Decreto 435 exento de 2024 (https://www.bcn.cl/leychile/navegar?idNorma=1209403). Se revisa al menos una vez al año: **no se escribe en código** (R13) |

Enlaces por artículo: art. 4 https://www.bcn.cl/leychile/navegar?idNorma=236736&idParte=10124283 · art. 5 https://www.bcn.cl/leychile/navegar?idNorma=236736&idParte=10124285. Los ids se mantienen; ahora llevan su artículo.

Vía comercio en Chile: `cl-art12` (respetar lo ofrecido o convenido), de la spec del MVP.

Cuidados de redacción:

- La app **no califica** el hecho como fraude: dice «cargo que no reconoces».
- En Chile, la pantalla pone primero lo urgente: **«Avisa a tu banco ahora y bloquea la tarjeta»**, con el canal oficial del banco que encuentre el Detective. Después, el texto.
- Se dice que la denuncia la hace la persona.
- Los plazos se muestran con fecha: «Tienes hasta el 3 de marzo para pedir la aclaración».

## 4. Detección (código, no modelo)

Herramienta `detectar_anomalias`, pura, en `src/legal/cobros.ts`. Trabaja sobre las filas que extrae el Lector.

```ts
export const Movimiento = z.object({
  n: z.number().int(),                      // posición en la captura
  fecha: z.iso.date(),
  comercio: z.string().max(80),             // como aparece
  comercioNormalizado: z.string().max(80),  // sin sufijos, mayúsculas, sin sucursal
  monto: z.number(),
  moneda: z.enum(['MXN', 'CLP']),
});

export const Anomalia = z.object({
  tipo: z.enum(['duplicado', 'recurrente', 'senalado']),
  movimientos: z.array(z.number().int()).min(1),   // los `n` involucrados
  texto: z.string().max(160),               // «Dos cobros de $1,299.00 de Tienda Centro el 2 de diciembre»
  confianza: z.enum(['alta', 'media']),
});
```

| Regla | Condición | Confianza |
|---|---|---|
| **Duplicado** | Mismo `comercioNormalizado`, mismo monto, fechas a 72 h o menos | Alta si es el mismo día; media si no |
| **Recurrente** | Mismo comercio y monto en dos o más meses, a 27-33 días | Media. Se ofrece «¿Es una suscripción? Mira Cancela a tiempo» |
| **Señalado** | El relato nombra un comercio o un monto que coincide con una fila | Alta si coincide el monto exacto |

- Si la persona señala un cobro que la herramienta no marcó, **manda la persona**: el cobro señalado siempre se incluye.
- Si no se encuentra ninguna fila que coincida con el relato: código `COBRO_NO_ENCONTRADO`, pregunta «¿Cuál de estos es?» con la lista de filas.
- Máximo 40 filas por captura. Montos negativos (abonos) se ignoran.

## 5. Datos sensibles

Una captura bancaria trae más de lo que hace falta. Reglas:

| Dato | Tratamiento |
|---|---|
| Número de cuenta o de tarjeta | El Lector **no lo extrae** (su esquema no tiene ese campo). Un saneamiento por código borra de cualquier texto las secuencias de 8 dígitos o más |
| Saldo, límite de crédito | No se extraen |
| Nombre del titular, RUT, CURP, RFC | No se extraen. El nombre de la carta es el que la persona escribe en la aprobación |
| La imagen | Se borra al terminar la corrida (no a los 14 días). **No se adjunta** al correo: la carta lista las filas en texto |
| Aviso antes de subir | «Tapa tu número de cuenta y tu saldo antes de la captura. No pedimos claves ni datos de tu tarjeta.» |
| Demostración | Siempre un estado de cuenta **ficticio** hecho por el equipo («Banco Demo») |

La imagen sí viaja al modelo de visión para leer las filas. Tapar zonas en el navegador antes de subir queda fuera de esta entrega (ver `PREGUNTAS.md` Q7).

## 6. Agentes

| Agente | Qué hace | Herramienta visible |
|---|---|---|
| **Lector** | Extrae los movimientos (fecha, comercio, monto). Nada más | `ver_imagen` |
| **Escucha** | Del relato: qué cobro, si reconoce al comercio, si ya habló con alguien | — |
| **Coordinador** | Llama a `detectar_anomalias`, cruza con el relato y fija la vía. Si no sabe si la persona reconoce al comercio, lo pregunta | `detectar_anomalias` (nueva en `Herramienta`) |
| **Derechos** | Según vía y país, elige normas y calcula la fecha límite (`calcular_plazo`) | `consultar_ley`, `calcular_plazo` |
| **Detective** | Vía comercio: canal de reclamos del comercio. Vía banco: canal oficial de aclaraciones del banco (nunca un teléfono sacado de un buscador sin verificar el dominio) | `buscar_web`, `leer_pagina`, `directorio` |
| **Redactor** | Párrafo de hechos y petición. Las filas, los montos y las citas son bloques por código | `escribir` |
| **Revisor** | Montos y fechas de la carta iguales a las filas; ninguna secuencia de 8 dígitos o más; que no diga «fraude» ni «robo» | `validar` |
| **Mensajero** | Como en un reclamo. Recordatorio: México, vía banco, a 45 días; Chile, vía banco, a 10 días hábiles; vía comercio, a 5 días hábiles | — |

## 7. Contratos, estados y errores

`Caso` con `tipo: 'cobro'` y los mismos estados. Campos nuevos, anulables:

```ts
cobro: z.object({
  movimientos: z.array(Movimiento).max(40),
  anomalias: z.array(Anomalia).max(5),
  senalados: z.array(z.number().int()).min(1).max(5),   // filas que entran a la carta
  via: z.enum(['comercio', 'banco']),
  viaOrigen: z.enum(['relato', 'persona', 'por_defecto']),
  montoReclamado: z.number().positive(),
  limite: z.iso.date().nullable(),          // fecha límite para pedir la aclaración
}).nullable()
```

| Código recuperable | Pregunta | Control |
|---|---|---|
| `FALTA_RECONOCE_COMERCIO` | **¿Le compraste algo a {comercio}?** | Sí, pero me cobró mal · No hice esa compra · No estoy seguro |
| `COBRO_NO_ENCONTRADO` | **¿Cuál de estos cobros es?** | Lista de filas |
| `CAPTURA_SIN_MOVIMIENTOS` | No es pregunta: «No encontramos cobros en tu captura. Sube una donde se vean la fecha, el comercio y el monto.» | Subir otra |

Invariantes: `montoReclamado` es la suma de los `senalados` (en un duplicado, solo el cobro repetido); un caso `cobro` con `via: 'banco'` cita solo normas `mx-ltosf*` o `cl-ley20009*`.

Variante Chile, vía banco: el botón principal de la aprobación sigue siendo **Aprobar y enviar**, pero la pantalla muestra antes una lista de pasos urgentes y el texto se puede copiar aunque no se envíe.

## 8. Pantallas

Boceto: «Cobro: aprobación». Layout en `02-ui-responsiva.md`.

| Elemento | Texto |
|---|---|
| Título | **Encontramos el cobro repetido** |
| Movimientos | Lista de filas. Las señaladas llevan borde maíz, el rótulo **«Repetido»** con ícono y el monto destacado. Las demás, en gris |
| Lo que vimos | «Dos cobros de $1,299.00 de Tienda Centro el 2 de diciembre. Reclamamos uno.» |
| La vía | Tarjeta: **Va al comercio** · «Le compraste a Tienda Centro y te cobró dos veces. Le pedimos que devuelva $1,299.00.» · enlace **«No hice esa compra»** (cambia de vía) |
| Tu plazo | «Si prefieres pedir la aclaración a tu banco, tienes hasta el **2 de marzo**.» · artículo y fuente |
| Carta, sello, nombre y correo, botón | Como en un reclamo |

Tablero: la tarjeta del Coordinador muestra **«Comparando 14 cobros»** y el resultado **«Encontré 1 repetido»**.

## 9. Escenarios verificables

- **EV-84** Estado de cuenta de demostración con dos cobros de $1,299.00 del mismo comercio el mismo día: una anomalía `duplicado` de confianza alta con esas dos filas.
- **EV-85** Dos cobros iguales separados por 30 días: `recurrente`, no `duplicado`.
- **EV-86** Mismo monto, comercios distintos: sin anomalía.
- **EV-87** Relato «me cobraron dos veces en Tienda Centro» sin más datos: vía `comercio`, `montoReclamado` de $1,299.00 (uno solo).
- **EV-88** Relato «yo no compré eso», México: vía `banco`, normas `mx-ltosf23-*`, fecha límite = fecha de la operación + 90 días naturales.
- **EV-89** «No estoy seguro»: vía `banco` con `viaOrigen: 'por_defecto'` y la pantalla lo explica.
- **EV-90** Ningún campo guardado, texto de carta ni correo contiene una secuencia de 8 dígitos o más.
- **EV-91** La imagen deja de existir en el almacenamiento al terminar la corrida, también si la corrida falla.
- **EV-92** El correo de la carta no lleva la captura adjunta.
- **EV-93** La carta nunca contiene «fraude», «robo» ni «estafa» (validador).
- **EV-94** Chile, vía banco: la aprobación muestra primero «Avisa a tu banco ahora y bloquea la tarjeta».
- **EV-95** Con `COBROS` apagada, un estado de cuenta se clasifica como `otro` y el camino no se ofrece.
