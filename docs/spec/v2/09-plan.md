# 09 · Plan de construcción

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

> **Modificado por la revisión:** hitos por ruta crítica y corte duro del sábado 06:00 (R15), corte C0b e integrador (R16), política de secretos (R9). Las olas de §2 y la línea de corte de §4 quedan reemplazadas. Ver [10-cambios-de-revision.md](10-cambios-de-revision.md), que manda sobre este documento.

Entrega oficial: sábado 12-12 a las 15:00 de Santiago. Entrega interna: 13:00. **Congelamiento del código: sábado a las 09:00**; desde ahí solo ensayo, video y correcciones de una línea.

Las horas son de trabajo de un worker, no de reloj. Cada corte va en su rama y su PR, con pruebas, y pasa por una revisión cruzada (lo que escribe Claude lo revisa Codex y al revés).

**Regla de reparto:** todo lo de **diseño, interfaz y experiencia** lo hacen workers **Claude**. Backend, pruebas y revisiones pueden ir a Claude o a Codex.

## 1. Cortes

| Corte | Qué incluye | Horas | Depende de | Quién |
|---|---|---|---|---|
| **L0** Base legal | Cotejar con el texto oficial los artículos marcados ◐ en `06`, `07` y `08`. Corregir las tablas si difieren. Salida: `src/legal` con `verificadoEl` | 1 | — | Claude (con navegador) o Daniel |
| **C0** Contratos | `Caso.tipo`, `persona` y `pais` anulables, `Clasificacion`, `Plazo`, `CargaAccion`; banderas y secretos en `env.ts`; firma y verificación de tokens (`src/lib/accion.ts`); servicios falsos al día. Sin interfaz | 2-3 | — | Backend (Claude o Codex) |
| **C1** Marca y marco | `tokens.css`, `@theme`, alias de colores, fuentes con `next/font`, `Simbolo`, `Logo`, favicon, componentes `.rl-*`, modo oscuro, `MarcoSitio` (encabezado y pie), `/como-funciona`, `/privacidad` | 3-4 | — | **Claude (UI)** |
| **C2a** Entrada única, servidor | `POST /api/entradas`, clasificación con el Lector, `iniciar`, vencimiento de 1 h, límites; `aprobar` recibe `persona` | 3-4 | C0 | Backend |
| **C2b** Entrada única, interfaz | `EntradaUnica`, `ZonaFoto` (cámara directa, arrastrar, pegar), `BarraDeshacer`, `PreguntaTipo`. Contra servicios falsos mientras llega C2a | 3 | C1 | **Claude (UI)** |
| **C3** Aprobación | Dos columnas, nombre y correo, país sin certeza, «Editar la carta», barra fija en celular | 3 | C1, C0 | **Claude (UI)** |
| **C4** Responsivo del resto | Equipo, enviado, seguimiento, escalado, error y las pantallas de suscripción. Se puede partir en dos workers (reclamos / suscripciones) | 4-5 | C1 | **Claude (UI)** |
| **C5** Mis casos | Lista local, contador, `/mis-casos`, resumen público de suscripciones, `POST /api/mis-enlaces`, índice por huella | 3 (1,5 UI + 1,5 servidor) | C1, C0 | **Claude (UI)** + backend |
| **C6** Correos con acciones | `GET /a/[token]`, `POST /api/acciones`, `jti`, plantillas de los dos correos con la marca | 4-5 (1 UI + 3,5 servidor) | C0, C1 | Backend + **Claude (UI)** para la página y las plantillas |
| **C7** Garantía y retracto | `calcular_plazos`, normas nuevas de México, estado `plazos_guardados`, avisos y tarea diaria, `TarjetaPlazo`, plantilla de retracto | 5-7 (4 servidor + 2 UI) | C0, C2a; UI: C1 | Backend + **Claude (UI)** |
| **C7-CL** Chile en plazos | `base.cl.ts` (no existe hoy), textos «boleta» y SERNAC, retracto de 10 y 90 días | 2-3 | C7, L0 | Backend |
| **C8** Vuelos México | `calcular_compensacion_vuelo`, normas, preguntas de datos faltantes, `CifraVuelo`, escalamiento, pase de abordar y página de ayuda ficticios | 8-12 (6 servidor + 3 UI + 1 materiales) | C0, C2a; UI: C1 | Backend + **Claude (UI)** |
| **C9** Cobros | `detectar_anomalias`, vías, normas, saneamiento, borrado de la imagen, `ListaMovimientos`, estado de cuenta ficticio | 10-13 | C0, C2a; UI: C1 | Backend + **Claude (UI)** |
| **C10** Calidad y entrega | Pruebas de extremo a extremo del flujo nuevo (conteo de toques, EV-14), `axe` en claro y oscuro, capturas a cuatro anchos, **build de producción una vez antes del push**, encendido de banderas, ensayo | 4-5 | Todo lo que entre | Claude o Codex |

| Bloque | Horas |
|---|---|
| Base (L0, C0 a C6) | 26-31 |
| Función 1 (C7; con Chile, +2-3) | 5-7 |
| Función 2 (C8) | 8-12 |
| Función 3 (C9) | 10-13 |
| Calidad (C10) | 4-5 |
| **Total** | **53-68** (con Chile en plazos: 55-71) |

## 2. Qué va en paralelo

```mermaid
flowchart LR
  L0[L0 Base legal] --> C7
  L0 --> C8
  C0[C0 Contratos] --> C2a[C2a Entrada, servidor]
  C0 --> C5[C5 Mis casos]
  C0 --> C6[C6 Correos]
  C0 --> C3
  C1[C1 Marca y marco] --> C2b[C2b Entrada, interfaz]
  C1 --> C3[C3 Aprobación]
  C1 --> C4[C4 Responsivo]
  C1 --> C5
  C1 --> C6
  C2a --> C7[C7 Plazos]
  C2a --> C8[C8 Vuelos]
  C2a --> C9[C9 Cobros]
  C7 --> C10[C10 Calidad]
  C8 --> C10
  C2b --> C10
  C3 --> C10
  C4 --> C10
  C5 --> C10
  C6 --> C10
```

| Ola | Ventana (Santiago) | En paralelo | Workers |
|---|---|---|---|
| Revisión | Viernes, hasta las 14:30 | Daniel revisa el boceto; la spec pasa por revisión; se responden `PREGUNTAS.md` | — |
| **0** | Viernes 14:30-17:00 | L0 · C0 · C1 | 3 |
| **1** | Viernes 17:00-22:00 | C2a · C2b · C3 · C4 (dos mitades) · C6 servidor · el núcleo puro de C7 y C8 (`calcular_plazos` y `calcular_compensacion_vuelo` con sus pruebas no dependen de nada) | 6-7 |
| **2** | Viernes 22:00 - sábado 03:00 | C5 · C6 interfaz · C7 completo · C8 completo · integración de C2a con C2b | 5-6 |
| **3** | Sábado 06:00-09:00 | C10: pruebas, build, despliegue, banderas | 2 |
| Entrega | Sábado 09:00-13:00 | Ensayo y video | Daniel y David |

Para no pisarse:

| Archivo o zona | Dueño único |
|---|---|
| `src/contracts/*` | C0. Los demás piden cambios al dueño con un PR pequeño |
| `globals.css`, `tokens.css`, `layout.tsx` | C1 |
| `src/app/(sitio)/page.tsx` y componentes de entrada | C2b |
| `PantallaAprobacion` y sus hijos | C3 |
| Resto de pantallas de reclamos y de suscripciones | C4 |
| Plantillas de correo y `mensajero` | C6 |
| `src/legal/*` | L0, y después cada función en su archivo propio (`plazos.ts`, `vuelos.mx.ts`, `cobros.ts`) |

Cada función nueva vive en archivos propios y no edita los de otra.

## 3. Banderas y secretos

| Variable | Qué enciende | Apagada |
|---|---|---|
| `ENTRADA_UNICA` | Inicio con una sola puerta y clasificación | Formulario actual. Es la vuelta atrás |
| `SUSCRIPCIONES` (existe) | «Cancela a tiempo» | Sin cambios |
| `PLAZOS` | Función 1 | No aparece «Tus plazos» |
| `VUELOS` | Función 2 | Un pase de abordar se trata como documento desconocido |
| `COBROS` | Función 3 | Un estado de cuenta se trata como documento desconocido |
| `ACTION_TOKEN_SECRET` | Secreto de los tokens de correo. Sin él, los correos salen sin botones de acción (solo «Abrir mi caso») | — |
| `CORREO_PEPPER` | Secreto de la huella para «Envíame mis enlaces». Sin él, esa función no se muestra | — |
| `CRON_SECRET` | Protege la tarea diaria de avisos | — |
| `PLAZOS_DEMO_SECONDS` | Adelanta el aviso de retracto en la demostración | Fecha real |

La marca nueva, el modo oscuro y el layout responsivo **no llevan bandera**: son el aspecto de la app.

Encendido en producción: todo apagado al desplegar. El sábado en la mañana se encienden de a una en este orden, probando el recorrido cada vez: `ENTRADA_UNICA`, `PLAZOS`, `VUELOS`. Si una falla, se apaga y se sigue.

## 4. Línea de corte

| | Corte | Motivo |
|---|---|---|
| **Se entrega** | L0, C0, C1, C2a, C2b, C3, C4, C5, C6 | Son las decisiones D2 a D7: marca, oscuro, responsivo, entrada única, menos toques, Mis casos, correos con acciones |
| **Se entrega** | C7 (México) | Prioridad 1, la más barata, reutiliza todo |
| **Se entrega** | C10 | Sin esto no hay entrega |
| **En la línea** | C8 Vuelos | Su núcleo parte en la ola 1 con un worker dedicado. **Punto de decisión: viernes a las 23:00.** Si el cálculo, la carta y la aprobación no están en verde con el caso de demostración, la bandera queda apagada y el video no lo muestra |
| **En la línea** | C7-CL Chile en plazos | Solo si L0 confirmó los artículos y C7 está integrado antes de las 23:00 |
| ─── **línea de corte** ─── | | |
| **Bajo la línea** | C9 Cobros | 10 a 13 h, datos sensibles y bifurcación legal. No cabe junto con C8. Queda la spec y la pantalla del boceto |
| **Bajo la línea** | PDF con Source Serif 4 | Exige otra dependencia; el PDF actual sirve |
| **Bajo la línea** | Tapar zonas de la captura en el navegador | Depende de C9 |

Cuenta: lo que se entrega suma **35-43 h**. Con seis o siete workers en las olas 1 y 2 cabe en la ventana. Con C8, **43-55 h**: cabe solo si la ola 0 termina a tiempo. Con C9, 53-68 h: no cabe sin sacrificar la calidad del sábado.

Orden de sacrificio si algo se atrasa: primero C9, después C7-CL, después C8, después «Editar la carta» (dentro de C3), después «Envíame mis enlaces» (dentro de C5). **Nunca** se sacrifican C10 ni el congelamiento de las 09:00.

## 5. Definición de hecho por corte

1. Los escenarios verificables (EV) del corte tienen prueba y pasan.
2. `tsc`, lint y pruebas en verde. El build no se corre por corte: se corre **una vez** en C10, antes del push a producción.
3. Capturas de la pantalla a 375 px y 1280 px, en claro y en oscuro, pegadas en el PR (solo cortes con interfaz).
4. Ningún texto con palabras prohibidas (`00-decisiones.md` §3): se comprueba con una búsqueda en el PR.
5. Con la bandera apagada, el comportamiento es el de producción hoy.

## 6. Riesgos

| Riesgo | Señal | Respuesta |
|---|---|---|
| El correo no llega al jurado (remitente sin dominio verificado) | Los correos con botones solo llegan al dueño de la cuenta | Verificar el dominio hoy (`PREGUNTAS.md` Q1). Sin dominio: el video muestra el correo en el buzón propio y la página de confirmación se prueba con el enlace |
| El modo oscuro queda a medias y el jurado tiene el teléfono en oscuro | Texto ilegible en alguna pantalla | EV-33 y capturas en oscuro en cada PR con interfaz. No hay excepciones «solo claro» |
| La marca nueva rompe pantallas que ya funcionaban | Diferencias en las capturas | Alias de colores en C1 antes de tocar componentes; pruebas de navegador existentes en verde |
| La clasificación se equivoca en vivo | Un ticket termina en otro camino | La propuesta siempre es visible, con «No es eso»; bajo 0,7 de confianza se pregunta |
| El texto oficial de una ley difiere de la paráfrasis | L0 encuentra diferencias | Manda el texto oficial; si no se puede leer, esa norma no se cita y la función entrega pasos y texto |
| Se acaba el tiempo | Ola 1 sin terminar a las 22:00 | Orden de sacrificio de §4 |
