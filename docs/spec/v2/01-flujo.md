# 01 · Flujo: entrada única y menos toques

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

> **Nota del 12-12-2026: §2.1 está desactualizada.** El código (`src/components/entrada/ZonaFoto.tsx`) muestra un solo botón: «Tomar o subir una foto» en pantallas táctiles y «Subir una foto» con puntero fino, más la pista de arrastrar o pegar con Ctrl+V. No hay botón con `capture="environment"` ni enlace «Elegir de mis fotos», y la diferencia entre celular y escritorio se hace con CSS (`@media (pointer: coarse) and (not (any-pointer: fine))`), no con `matchMedia`. Manda el código.

> **Modificado por la revisión:** conteo de toques (R19), suscripción en la primera visita (R7), lectura tolerante y aprobación (R5), completar datos y editar (R17), «parte solo» (R18). Ver [10-cambios-de-revision.md](10-cambios-de-revision.md), que manda sobre este documento.

## 1. Conteo de toques

Caso medido: reclamo por producto defectuoso, en celular, relato con nota de voz, primera visita. Un **toque** es una pulsación en un control de la app o en un diálogo del sistema. Escribir no cuenta; enfocar un campo sí.

### Antes (flujo actual en producción)

| # | Toque | Dónde |
|---|---|---|
| 1 | Micrófono (empezar a grabar) | App |
| 2 | Detener | App |
| 3 | «Tomar o elegir foto» | App |
| 4 | Elegir «Cámara» en la hoja del sistema | Sistema |
| 5 | Disparador | Sistema |
| 6 | «Usar foto» | Sistema |
| 7 | Campo «Tu nombre» | App |
| 8 | Campo «Tu correo» | App |
| 9 | Selector de país (con dos países activos) | App |
| 10 | «Hacer mi reclamo» | App |
| 11 | «Aprobar y enviar» | App |

**11 toques hasta enviar** (8 en la app, 3 del sistema). El seguimiento suma 2: abrir el enlace del correo y responder.

### Después (v2)

| # | Toque | Dónde | Qué cambió |
|---|---|---|---|
| 1 | «Tomar foto» | App | Abre la cámara directo (`capture="environment"`): desaparece la hoja «Cámara o archivos» |
| 2 | Disparador | Sistema | — |
| 3 | «Usar foto» | Sistema | — |
| 4 | Micrófono | App | — |
| 5 | Detener | App | Al detener, **parte solo**; 3 s para deshacer. Desaparece «Hacer mi reclamo» |
| 6 | «Aprobar y enviar» | App | Nombre y correo se piden aquí. País deducido |

**6 toques hasta enviar** (4 en la app, 2 del sistema). El seguimiento baja a 2 sin abrir la app: botón «Sí» o «No» en el correo y «Confirmar» en la página.

| Variante | Toques |
|---|---|
| Celular, voz, primera visita | 6, más 1 por enfocar «Tu nombre» en la aprobación (el teclado pasa a «Tu correo» con «Siguiente») = **7** |
| Celular, voz, segunda visita (nombre y correo recordados) | **6** |
| Celular, relato escrito | **6**: foto (3), enfocar el cuadro (1), «Hacer mi reclamo» (1), «Aprobar y enviar» (1) |
| Escritorio, pegar con Ctrl+V, relato escrito | **3**: enfocar el cuadro, «Hacer mi reclamo», «Aprobar y enviar» |
| Suscripción (no necesita relato) | **4**: foto (3) y parte sola; «Avísame a tiempo» ya no existe |

Resumen: **de 11 a 6** hasta enviar. En la app, de 8 a 4.

## 2. Entrada única

La página de inicio tiene una sola puerta: **«Sube una foto»**.

```mermaid
flowchart TD
  A[Inicio: foto + relato] -->|foto elegida| B[POST /api/entradas: el Lector clasifica]
  B -->|boleta o ticket| C[Pide el relato · ofrece «Solo guardar mis plazos»]
  B -->|correo o captura de suscripción| S[Parte sola en 3 s]
  B -->|pase de abordar o itinerario| V[Pide el relato del vuelo]
  B -->|estado de cuenta o cartola| K[Pide «¿Cuál cobro?»]
  B -->|no se pudo clasificar| Q[«¿Qué es esta foto?» · una opción por camino activo]
  C -->|relato listo| D[Parte sola en 3 s · Deshacer]
  V --> D
  K --> D
  Q --> C
  D --> E[POST /api/entradas/:id/iniciar]
  S --> E
  E -->|reclamo, retracto, vuelo, cobro| F[/caso/:id · El equipo trabaja/]
  E -->|plazos| P[/caso/:id · Tus plazos/]
  E -->|suscripción| G[/suscripcion/:id/]
  F --> H[Aprobación: nombre, correo, un botón]
  H --> I[Enviado]
```

### 2.1 Cómo entra la foto

| Dispositivo | Comportamiento |
|---|---|
| Celular (puntero grueso) | Botón principal **«Tomar foto»** con `capture="environment"`: abre la cámara trasera directo. Enlace secundario **«Elegir de mis fotos»** (sin `capture`) |
| Escritorio | Zona de arrastre: **«Arrastra tu foto aquí, pégala con Ctrl+V o elige un archivo»**. Escucha `paste` en el documento y `drop` en toda la página |
| Ambos | Formatos: JPG, PNG, WebP. Se reduce en el navegador como hoy (`reducirFoto`). HEIC: el navegador lo convierte al tomar la foto; si llega un archivo HEIC, error «Ese formato no lo podemos leer. Toma una captura de pantalla de la foto» |

La detección usa `matchMedia('(pointer: coarse)')`, no el ancho. En una tableta con teclado se ven las dos opciones.

### 2.2 Clasificación

Al elegir la foto, el navegador la envía de inmediato. La persona graba o escribe mientras tanto: la clasificación no agrega espera.

`POST /api/entradas` (multipart: `foto`) → `201 { id, clasificacion }`

```ts
export const TipoDocumento = z.enum(['boleta', 'suscripcion', 'pase_abordar', 'estado_cuenta', 'otro']);

export const Clasificacion = z.object({
  tipo: TipoDocumento,
  confianza: z.number().min(0).max(1),
  pais: Pais.nullable(),                    // MX | CL | null
  paisOrigen: z.enum(['documento', 'zona_horaria', 'supuesto']),
  senales: z.array(z.string().max(80)).max(4),   // «Moneda MXN», «RFC del emisor», «Dice "prueba gratis"»
  resumen: z.string().max(120),             // «Ticket de Tienda Centro por $8,999.00»
});
```

Reglas:

- Lo hace el **Lector** con el modelo rápido y visión, en una sola llamada con salida estructurada. Tope: 8 s. Si falla o tarda más: `tipo: 'otro'`.
- **País**: primero el documento (moneda, RFC o RUT del emisor, IVA de 16 % o 19 %, dominio `.mx` o `.cl`). Si no alcanza, la zona horaria del navegador (`America/Santiago` y `America/Punta_Arenas` → CL; zonas de México → MX). Si tampoco: MX, con `paisOrigen: 'supuesto'`.
- `confianza < 0.7` o `tipo: 'otro'`: la pantalla pregunta **«¿Qué es esta foto?»** con una opción por camino activo. Cuesta un toque más.
- Un tipo cuyo camino tiene la bandera apagada se trata como `otro` y no se ofrece.
- La foto queda guardada con vencimiento de **1 hora** (`entrada:{id}`). Si la persona no inicia, se borra sola. Al iniciar, pasa al caso con el vencimiento de siempre.
- Límite: 20 clasificaciones por IP por hora. Cuenta dentro del límite diario existente.
- La clasificación es una **propuesta**: la pantalla la muestra («Leímos: ticket de Tienda Centro») con el enlace **«No es eso»**, que abre la pregunta manual.

### 2.3 Qué pide la pantalla según el documento

| Documento | Título que aparece | Relato | Camino |
|---|---|---|---|
| Boleta o ticket | **¿Qué pasó con tu compra?** | Obligatorio para reclamar. Enlace: **«Solo guardar mis plazos»** (con `PLAZOS`) | Reclamo, retracto o plazos (`06`) |
| Suscripción | **Te avisamos antes de que te cobren** | No se pide | «Cancela a tiempo» |
| Pase de abordar | **¿Qué pasó con tu vuelo?** | Obligatorio | Vuelo (`07`) |
| Estado de cuenta | **¿Cuál cobro no reconoces?** | Obligatorio | Cobro (`08`) |

El relato puede darse antes que la foto: se conserva en el navegador y se envía al iniciar.

### 2.4 Parte solo, con 3 s para deshacer

- **Cuándo**: hay foto clasificada y, si el camino lo pide, relato. El disparador es **terminar de grabar** (toque en «Detener») o, en suscripciones, la clasificación.
- Con relato **escrito** no hay disparador automático: aparece el botón **«Hacer mi reclamo»**. Escribir no debe disparar nada por sorpresa.
- Durante 3 s se ve una barra: **«Empezamos en 3…»** con el botón **«Deshacer»**. «Deshacer» cancela y deja todo como estaba; no se envió nada.
- Si la clasificación todavía no llega cuando termina la cuenta, la barra dice «Leyendo tu foto…» y parte al recibirla.
- Con `prefers-reduced-motion`, la barra no se anima: muestra el número.
- Lectores de pantalla: la barra es `role="status"` y «Deshacer» recibe el foco.

`POST /api/entradas/:id/iniciar` (multipart: `relato?`, `audio?`, `tipoElegido?`, `modo?`) → `201 { tipo, id, url }`

- `tipo`: `'reclamo' | 'retracto' | 'plazos' | 'vuelo' | 'cobro' | 'suscripcion'`.
- `modo: 'plazos'`: la persona eligió «Solo guardar mis plazos».
- Idempotente: una entrada inicia un solo caso. Un segundo `iniciar` devuelve `200` con el mismo `{ tipo, id, url }`.
- Errores: `410 ENTRADA_VENCIDA` («Tu foto ya no está. Súbela otra vez.»), `422 RELATO_VACIO`, `429`.

Las rutas actuales `POST /api/casos` y `POST /api/suscripciones` siguen funcionando: son el respaldo si `ENTRADA_UNICA` está apagada.

## 3. Nombre, correo y país en la aprobación

- `Caso.persona` y `Caso.pais` pasan a ser **anulables** hasta la aprobación. Invariante nuevo: en los estados enviados, ninguno es nulo.
- La carta se muestra con **«[Tu nombre]»** en la firma; al escribir, se actualiza en vivo. La firma y los datos de compra son bloques armados por código (regla D8 del MVP), así que el modelo no interviene.
- `AprobarPeticion` agrega `persona: { nombre, correo }`. El PDF se genera con esos datos al aprobar.
- Los campos llevan `autocomplete="name"` y `autocomplete="email"`, y el teclado de correo. Si el navegador los recuerda (`localStorage`, como hoy), llegan llenos y la aprobación es un toque.
- **País sin certeza** (`paisOrigen` distinto de `documento`): la aprobación muestra «Preparamos tu reclamo con la ley de **México**. ¿Compraste en Chile?» con el enlace **«Cambiar a Chile»**. Cambiar vuelve a correr Derechos, Redactor y Revisor (cuenta como una corrida).
- El botón dice **«Aprobar y enviar»** y está apagado mientras falte un dato; debajo: «Te falta: tu correo».

## 4. Editar la carta (opcional)

- Enlace **«Editar la carta»** bajo la hoja. Abre los dos párrafos que escribe el Redactor (falla y petición). Los datos de compra, la ley y la firma no se editan.
- Al aprobar una carta editada corren los mismos validadores (montos, fechas y normas). Si no pasa: «Tu cambio menciona un monto que no está en tu ticket» y no se envía.
- La versión de la carta sube en uno. Se registra `carta.editadaPorLaPersona: true` y el sello cambia a «Editada por ti · datos iguales a tu ticket · ley verificada».

## 5. Estados y rutas

No hay estados nuevos por la entrada única. Los que agregan las funciones están en `06`, `07` y `08`.

| Ruta nueva | Para qué |
|---|---|
| `POST /api/entradas` | Subir la foto y clasificarla |
| `POST /api/entradas/:id/iniciar` | Crear el caso o la suscripción |
| `GET /a/[token]` y `POST /api/acciones` | Correos con acciones (`05`) |
| `POST /api/mis-enlaces` | «Envíame mis enlaces» (`04`) |

Bandera: `ENTRADA_UNICA=1`. Apagada, el inicio muestra el formulario actual. Es la vuelta atrás si algo falla el sábado.

## 6. Escenarios verificables

- **EV-01** En un celular, «Tomar foto» abre la cámara sin pasar por una hoja de opciones (el `input` tiene `capture="environment"`).
- **EV-02** En escritorio, pegar una imagen con Ctrl+V en cualquier parte del inicio la carga; arrastrarla también.
- **EV-03** Con el ticket de demostración, la clasificación devuelve `boleta`, `pais: 'MX'`, `paisOrigen: 'documento'` en menos de 8 s.
- **EV-04** Con la captura de «Cine Demo», devuelve `suscripcion` y el registro parte solo: ningún toque después de la foto.
- **EV-05** Al tocar «Detener» con foto ya clasificada, aparece «Empezamos en 3…». Sin tocar nada, a los 3 s navega a `/caso/{id}`.
- **EV-06** «Deshacer» dentro de los 3 s: no se llama a `iniciar` y la foto y la nota de voz siguen en pantalla.
- **EV-07** Con relato escrito no hay cuenta regresiva: nada parte hasta tocar «Hacer mi reclamo».
- **EV-08** Una foto que no es un documento (un paisaje) lleva a «¿Qué es esta foto?»; ninguna opción con bandera apagada aparece.
- **EV-09** Dos llamadas a `iniciar` con la misma entrada crean un solo caso.
- **EV-10** Una entrada sin iniciar desaparece a la hora (`410` al intentar iniciarla).
- **EV-11** En la aprobación, con nombre y correo vacíos, el botón está apagado y dice qué falta. Con los dos recordados, un toque envía.
- **EV-12** Un caso no llega a `enviado` con `persona` o `pais` nulos (lo rechaza el invariante).
- **EV-13** Editar la carta agregando un monto que no está en el ticket: el envío se rechaza con mensaje claro y la carta original se conserva.
- **EV-14** Recorrido completo en celular con voz, segunda visita: 6 toques contados por la prueba de extremo a extremo.
- **EV-15** Con `ENTRADA_UNICA` apagada, el inicio muestra el formulario actual y las rutas `/api/entradas` responden 404.
