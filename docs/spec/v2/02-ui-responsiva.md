# 02 · Interfaz responsiva

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Hoy la app es una columna de 640 px centrada. En v2 cada pantalla tiene **dos layouts diseñados**: celular (375 px) y escritorio (1024 px o más). Entre medio, el layout de celular con más aire.

Referencia visual: `../../boceto/boceto.html`. Cada pantalla aparece ahí en los dos tamaños, lado a lado.

## 1. Reglas generales

| Regla | Valor |
|---|---|
| Cortes | Base: hasta 767 px · `md`: 768 px · `lg`: 1024 px · `xl`: 1280 px |
| Ancho del contenido | Máximo 1120 px, centrado. Margen lateral: 16 px en celular, 24 px en `md`, 32 px en `lg` |
| Medida de lectura | Ningún párrafo pasa de 68 caracteres por línea. La carta: 62 |
| Área táctil | 44 px mínimo (`--ui-tap`). Botón principal: 52 px de alto |
| Acción principal | Una por pantalla. En celular va en una **barra fija abajo** cuando la pantalla es más larga que la ventana; en escritorio, en el panel derecho, fijo al hacer scroll |
| Texto | 16 px mínimo. Título de pantalla: 28 px en celular, 34 px en escritorio |
| Tablas | No hay tablas en celular: cada fila se vuelve una tarjeta |
| Teclado | Todo se puede hacer sin ratón. Orden de foco igual al orden visual. Enlace «Saltar al contenido» |

Se construye con las utilidades de Tailwind 4 (`md:`, `lg:`) sobre el HTML de celular. No se detecta el dispositivo por agente de usuario.

## 2. Marco común

Todas las páginas comparten encabezado y pie (`src/app/(sitio)/layout.tsx`, nuevo).

### Encabezado

| Elemento | Celular | Escritorio |
|---|---|---|
| Logo | Símbolo + «Reclamo Listo», enlaza a `/` | Igual |
| Navegación | Un botón: **Mis casos** con contador («Mis casos · 2») | **Nuevo** · **Mis casos · 2** · **Cómo funciona** |
| En una página de caso | Bajo el encabezado: título del caso («Reclamo a Tienda Centro») y chip de estado | Igual, en una sola línea con el encabezado |

En «Cancela a tiempo», el símbolo lleva la campana y el título dice «Tu suscripción a {servicio}». El encabezado no cambia de color.

### Pie

Tres enlaces y dos líneas, en todas las páginas:

- **Cómo funciona** (`/como-funciona`): tres pasos con ícono («Subes una foto», «El equipo prepara todo», «Tú apruebas»), qué hacemos y qué no («No leemos tu correo», «No entramos a tus cuentas», «No presentamos nada ante la autoridad: te dejamos el texto y los pasos»).
- **Privacidad** (`/privacidad`): qué guardamos y por cuánto tiempo (foto 14 días; captura de suscripción 45 días; plazos, ver `06`), qué no pedimos (CURP, RFC, RUT, domicilio, claves, datos del banco), cómo quitar un caso de este dispositivo. «Tu reclamo no se publica.»
- **Nota de demostración**: «Versión de demostración: los correos van a un buzón de prueba, no a las empresas.»
- Aviso legal corto: «Reclamo Listo no es un estudio de abogados y esto no es asesoría legal.»

En celular el pie va en una columna; en escritorio, en una fila.

## 3. Layout por pantalla

| Pantalla | Celular (375 px) | Escritorio (1024 px o más) |
|---|---|---|
| **Inicio** | Título, frase de confianza, tarjeta de foto («Tomar foto»), relato (micrófono grande y cuadro de texto). Debajo: «Qué puedes traer» en una lista | Dos columnas 5/7. Izquierda: título grande, bajada, frase de confianza y «Qué puedes traer» (cuatro tipos con ícono). Derecha: tarjeta única con la zona de arrastre arriba y el relato abajo |
| **Parte solo** | Barra fija abajo: «Empezamos en 3…» y «Deshacer» | La barra ocupa el pie de la tarjeta derecha |
| **El equipo trabaja** | Etapas apiladas; la etapa activa con sus tarjetas abiertas (como hoy) | Dos columnas 4/8. Izquierda, fija: «Lo que nos diste» (miniatura y relato) y las tres etapas como línea vertical. Derecha: tarjetas de los agentes en rejilla de dos columnas e historial de traspasos |
| **Aprobación** | En este orden: resumen de una línea, carta, sello, «Lo que dice la ley» y «A dónde va» plegados, campos de nombre y correo. Barra fija abajo con **Aprobar y enviar** | Dos columnas 7/5. Izquierda: la carta como hoja, con «Editar la carta» y «Ver PDF». Derecha, fija: «Lo que entendimos», «Lo que dice la ley», «A dónde va», nombre y correo, **Aprobar y enviar**, aviso legal |
| **Enviado** | Título, línea de tiempo, tarjeta del correo, PDF, «Si no te responden» plegado, enlace para guardar | Dos columnas 7/5. Izquierda: título, línea de tiempo y «Tus plazos» (con `PLAZOS`). Derecha: tarjeta del correo, PDF y el bloque de la autoridad |
| **Seguimiento** | Pregunta y dos botones a todo el ancho | Tarjeta centrada de 560 px con los dos botones lado a lado |
| **Escalado** | Texto para copiar, documentos, pasos, botón al portal | Dos columnas 7/5. Izquierda: el texto. Derecha: documentos, pasos y botón |
| **Mis casos** | Tarjetas apiladas; «Envíame mis enlaces» al final | Lista en filas con columnas (empresa, tipo, estado, próxima fecha, acción) y panel derecho con «Envíame mis enlaces» |
| **Suscripción: vigilando y decidir** | Como hoy, con la marca nueva | Dos columnas 7/5: decisión a la izquierda, «Dónde se cancela» y la solicitud a la derecha |
| **Tus plazos** | Dos tarjetas-reloj apiladas | Las dos tarjetas lado a lado; acciones a la derecha |
| **Vuelo** | Cifra grande arriba, tramo de la ley, carta | Dos columnas 7/5: carta a la izquierda; cifra y cálculo a la derecha |
| **Cobro** | Lista de movimientos con la fila marcada, vía elegida, carta | Dos columnas 7/5: movimientos y carta a la izquierda; vía, plazo y pasos a la derecha |
| **Confirmación de un correo** | Tarjeta única, opción marcada, botón Confirmar | Tarjeta centrada de 480 px |
| **Error** | Título, motivo, lo que se alcanzó a hacer, un botón | Tarjeta centrada de 560 px |

Panel fijo en escritorio: `position: sticky; top: 24px`. Si el panel es más alto que la ventana, deja de ser fijo (`max-height` no se fuerza: se usa `align-self: start` y scroll normal).

## 4. Barra de pasos

La barra de cuatro pasos (**Contar · El equipo trabaja · Tú apruebas · Enviado**) se mantiene. En celular muestra solo el paso actual con su número («Paso 3 de 4 · Tú apruebas»); en escritorio, los cuatro nombres.

## 5. Componentes nuevos o que cambian

| Componente | Cambio |
|---|---|
| `MarcoSitio`, `Encabezado`, `Pie` | Nuevos |
| `EntradaUnica`, `ZonaFoto`, `BarraDeshacer`, `PreguntaTipo` | Nuevos. Reemplazan a `FormularioRelato` en el inicio cuando `ENTRADA_UNICA=1` |
| `GrabadorVoz`, `reducirFoto`, `validarInicio` | Se reutilizan sin editar |
| `PantallaAprobacion` | Layout de dos columnas, campos de persona, edición opcional |
| `PantallaEquipo`, `PantallaEnviado`, `PantallaEscalado`, `PantallaSeguimiento`, `PantallaError` | Solo layout y clases de marca |
| `MisCasos`, `FilaCaso`, `EnviarEnlaces` | Nuevos (`04`) |
| `TarjetaPlazo`, `CifraVuelo`, `ListaMovimientos` | Nuevos (`06`, `07`, `08`) |

Regla del módulo de suscripciones que se relaja: sus componentes ahora **sí** reciben el marco común y las clases de marca. Su lógica (`useSuscripcion`, `motorSuscripcion`) no se toca.

## 6. Escenarios verificables

- **EV-20** A 375 px ninguna pantalla tiene scroll horizontal (`scrollWidth <= clientWidth`).
- **EV-21** A 1280 px, la aprobación muestra carta y panel lado a lado, y «Aprobar y enviar» es visible sin scroll con la carta de demostración.
- **EV-22** A 1280 px, el inicio usa dos columnas y la zona de arrastre mide al menos 420 px de ancho.
- **EV-23** En todas las páginas existen el encabezado con «Mis casos» y el pie con «Cómo funciona», «Privacidad» y la nota de demostración.
- **EV-24** Todos los controles interactivos miden al menos 44 × 44 px a 375 px.
- **EV-25** El recorrido de un reclamo se completa solo con teclado.
- **EV-26** Capturas a 375, 768, 1024 y 1440 px, en claro y en oscuro, de las pantallas de la tabla: sin texto cortado ni elementos encimados.
