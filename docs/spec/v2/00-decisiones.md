# 00 · Decisiones

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

> **Modificado por la revisión:** D7 pasa a «de 10 toques a 6 (8 la primera vez)» (R19); se intentan las tres funciones (§0). Ver [10-cambios-de-revision.md](10-cambios-de-revision.md), que manda sobre este documento.

Tomadas por Daniel el 11-12-2026. No se reabren en esta etapa. Entrega: sábado 12-12 a las 15:00 de Santiago (repositorio público y video de 2 minutos o menos).

## 1. Decisiones

| # | Decisión | Dónde se detalla |
|---|---|---|
| D1 | El nombre sigue siendo **Reclamo Listo**. «Cuentas Claras» queda como posible marca paraguas futura y no aparece en la app, el repositorio ni el video | `03-marca-en-app.md` |
| D2 | Se aplica el **libro de marca**: Petróleo `#0E6B63` (oscuro `#4FC7B8`), Maíz `#F4C04E` (lo que te toca a ti), Tinta `#13201F`, Papel `#F7F5F0`. Bricolage Grotesque (títulos), Atkinson Hyperlegible Next (interfaz), Source Serif 4 (carta). Símbolo: ticket dentado con visto; campana en «Cancela a tiempo» | `03-marca-en-app.md` |
| D3 | **Modo oscuro que sigue al sistema** (`prefers-color-scheme`). Sin interruptor | `03-marca-en-app.md` §4 |
| D4 | **Sin cuenta ni inicio de sesión.** «Mis casos» se guarda en el navegador; «Envíame mis enlaces» los manda por correo | `04-mis-casos.md` |
| D5 | **Responsivo de verdad**: se diseña para 375 px y para 1024 px o más, no una columna de celular centrada | `02-ui-responsiva.md` |
| D6 | **Entrada única**: «Sube una foto» (o pega, o arrastra). El Lector clasifica el documento y elige el camino. Los módulos actuales quedan detrás | `01-flujo.md` |
| D7 | **Menos toques**: de 11 a 6 en un reclamo. País deducido de la boleta; nombre y correo en la aprobación; cámara directa en celular; parte solo con 3 s para deshacer; un solo botón «Aprobar y enviar»; correos con botones que **nunca** ejecutan una acción por GET | `01-flujo.md`, `05-correos-con-acciones.md` |
| D8 | **Tres funciones nuevas**, cada una con su bandera, en este orden: garantía y retracto, vuelo retrasado o cancelado (México), cobros indebidos o duplicados. La última es la primera que se corta | `06`, `07`, `08`, `09-plan.md` |

## 2. Qué cambia respecto del MVP

| Tema | MVP (`../00-alcance.md`, `../05-ui.md`) | v2 |
|---|---|---|
| Modo oscuro | Fuera del MVP | Entra, siguiendo al sistema |
| Historial | Fuera («se vuelve al caso con su enlace») | Entra como «Mis casos», sin cuenta |
| Editar la carta | Fuera | Entra, opcional, solo los párrafos de hechos y petición |
| Retracto | Fuera («solo producto defectuoso») | Entra con la función 1 |
| Cálculo de montos | «No se calculan indemnizaciones» | Solo en vuelos: se calcula el **mínimo que fija el artículo**, con aritmética por código, y se redacta como «podrías tener derecho a al menos…» |
| Nombre y correo | Se piden al inicio | Se piden en la aprobación |
| País | Selector al inicio | Se deduce; si no hay certeza, se confirma en la aprobación |
| Ancho | Columna de 640 px | Layout propio para 1024 px o más |
| Chile | Condicionado y no construido (`src/legal` solo tiene México) | Lo necesitan la función 1 y la 3. Ver costo en `09-plan.md` |

Lo demás del MVP no cambia: modo demostración (ningún correo llega a una empresa real), una sola aprobación obligatoria, validadores de la carta, sin datos de identificación (CURP, RFC, RUT, domicilio).

## 3. Reglas de contenido (obligatorias en la app, el repositorio, los commits y el video)

- **Nunca** «abogado», «abogado IA» ni «presentamos tu queja ante Profeco» o «ante el SERNAC». Nosotros redactamos y enviamos **a la empresa**. Ante la autoridad dejamos listos el texto y los pasos; lo envía la persona.
- México: ante Profeco se presenta una **queja**. Chile: ante el SERNAC, un **reclamo**. El trámite ante la empresa se llama «reclamo» en los dos países.
- Cada artículo de ley citado lleva su **fuente** (enlace al texto oficial) en pantalla y en la base legal.
- Sin logotipos ni colores de Profeco, SERNAC, aerolíneas, bancos ni servicios de suscripción.
- Datos de demostración ficticios. Ningún dato personal ni clave en el repositorio.
- La investigación de mercado no se cita en el repositorio. Aquí solo quedan necesidades y requisitos propios.
- Se mantiene la lista de palabras prohibidas en pantalla de `../05-ui.md` §1.

## 4. Mensaje al frente

Frase de confianza, visible en el inicio:

> **Sin cuenta, sin banco, sin contraseñas.** No se envía nada sin que tú lo apruebes.

Aviso legal, sin cambios (`../04-base-legal.md` §1).
