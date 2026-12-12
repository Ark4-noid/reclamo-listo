# Cómo lo construimos

> **Histórico:** describe el registro de construcción del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](tecnica/arquitectura.md). Las cifras y los métodos narrados son cortes fechados, no contadores ni procedimientos vigentes.

## Cómo leer las cifras

La revisión documental del **12-12-2026** separa la medición actual de las anteriores. No se volvió a renderizar el video ni se sobrescribió el JSON histórico.

| Medición | Fuente y corte |
|---|---|
| **524 commits** | `git rev-list --count 99022d3`: historia alcanzable desde el `main` auditado |
| **115 PR fusionados** | `gh pr list --state merged --limit 1000 --json number --jq length`, consulta del 12-12-2026 alrededor de las 12:00 de Santiago |
| **2.462 pruebas que pasan y 2 omitidas, en 142 archivos** | `npm test` sobre el código de `99022d3`, ejecutado el 12-12-2026. Son pruebas Vitest, no recorridos completos con proveedores reales |
| **250 pruebas enumeradas por Playwright** | `npx playwright test --list` en cada una de las siete configuraciones: base 154, entrada 30, integración 19, cobros 20, acciones 12, vuelos 10 y plazos 5. Enumerar no equivale a ejecutar ni aprobar |

Las cifras de commits y PR miden la construcción del repositorio, no el número de agentes del producto. La CI actual ejecuta tipos, lint y Vitest; Playwright y el build van aparte. Para reproducir el entorno y los comandos, consulta [la arquitectura](tecnica/arquitectura.md#ejecutar-y-probar).

## Registro del proceso

Reclamo Listo se construyó en la Deskathon 2026, del jueves 10 al sábado 12 de diciembre. El primer commit es del jueves 10 a las 17:35 (hora de Santiago). Somos dos personas del equipo Shinsekai. **Las personas decidimos qué hacer y aprobamos cada paso importante; agentes de IA hicieron casi todo el trabajo.** Este documento cuenta cómo, sin ocultar lo que falló.

<!-- cifras:inicio -->
Cifras al viernes 11 de diciembre de 2026 a las 14:49 (hora de Santiago), calculadas por `scripts/video/cifras.py` y guardadas en [`cifras-repositorio.json`](cifras-repositorio.json): 213 commits en `main`, 76 pull requests fusionados y 1,664 pruebas automáticas que pasan en la CI de `main` ([corrida 48838959111](https://github.com/Ark4-noid/reclamo-listo/actions/runs/48838959111)). Es una captura histórica; no representa el total actual ni certifica las cifras del video final.
<!-- cifras:fin -->

Medición anterior del sábado 12 sobre `43838f0`, antes de ordenar el repositorio: se registraron 2,418 pruebas que pasan y 2 omitidas en 134 archivos. En ese corte Playwright enumeraba 227: 137 en `playwright.config.ts`, 26 en `entrada`, 19 en `integracion`, 18 en `cobros`, 12 en `acciones`, 10 en `vuelos` y 5 en `plazos`. Se conserva como referencia fechada; la tabla de arriba corresponde al código auditado ahora.

## 1. El flujo

```mermaid
flowchart TD
  P[Personas: qué construir y qué aprobar] --> O[Orquestador: Claude Code en el escritorio]
  V[Vigía: revisa las bases y las preguntas de la hackathon] -->|novedades| O
  O -->|spec y plan por cortes| D[Director en Orca]
  D --> W1[Worker Codex: lógica y pruebas]
  D --> W2[Worker Claude: diseño e interfaz]
  D --> W3[Worker: revisión de otro PR]
  W1 --> PR[Pull request + CI: tipos, lint y pruebas]
  W2 --> PR
  W3 --> PR
  PR -->|checks en verde| M[Fusión a main → despliegue en Vercel]
  O -->|uso del computador, con aprobación| K[Deska: cargar, probar y enviar los paneles]
  R[Revisor independiente: otro modelo lee la spec] --> O
```

| Rol | Quién | Qué hace |
|---|---|---|
| **Personas** | Daniel (dirección) y David | Eligen la idea, toman las decisiones de producto y aprueban lo irreversible: publicar, enviar a revisión o gastar |
| **Orquestador** | Claude Code en la app de escritorio | Convierte cada pedido en una spec, la divide en cortes, la entrega al director, revisa lo que vuelve y responde lo que puede sin molestar a las personas |
| **Vigía** | Un agente con navegador | Desde el arranque capturó el tema, la rúbrica y las reglas, y revisó cada cierto tiempo las páginas «En vivo» y «Preguntas» para avisar de cambios. Así quedaron por escrito, desde el primer día, dos reglas que cambiaban el plan: el video es de hasta 2 minutos (antes decía 3) y el código debe empezar en el evento |
| **Director** | Un agente en Orca | Lanza un worker por corte, cada uno en su propio worktree de git; ordena la cola, revisa los PR, pide cambios y fusiona |
| **Workers** | Codex y Claude | Codex para lógica, cálculos legales y pruebas; Claude para todo lo de diseño e interfaz. Cada uno abre su PR |
| **Revisor independiente** | Otro modelo (GPT) | Lee la spec sin el contexto de quien la escribió y busca errores. Sus revisiones y nuestras respuestas están en `docs/revision/` |
| **Uso del computador** | El orquestador, con permiso explícito | Manejó la app de Deska: actualizarla, cargar los paneles, probar sus acciones con un agente real, tomar las capturas y enviarlos a revisión |

## 2. Spec antes que código

Ninguna función se programó sin spec. Las specs están en el repositorio y se pueden leer en orden:

1. `docs/contexto-deskathon.md`: el tema, la rúbrica y las reglas, tal como las capturó el vigía.
2. `docs/spec/`: el producto mínimo (v1), con su guion de demostración.
3. `docs/spec/v2/`: la versión ampliada (entrada única, tres funciones nuevas, «Mis casos» y correos con acciones). `00-decisiones.md` lista lo que decidieron las personas; `10-cambios-de-revision.md` lo que cambió tras la revisión independiente.
4. `docs/spec/v2/L0-verificacion.md`: cada artículo de ley citado, cotejado con el texto oficial antes de escribir código.

## 3. Reglas que se aprendieron en el camino

El viernes medimos el método y cambiamos cuatro cosas:

1. **Enrutar por tamaño.** Un arreglo chico lo hace un solo agente con un encargo corto. Solo lo grande pasa por el director: tres capas de agentes para cambiar una línea es lento y caro.
2. **Fusionar solo con la CI en verde.** Cada PR corre tipos, lint y pruebas, y antes de fusionar se actualiza con `main`. Lo aprendimos a la mala: dos PR que pasaban por separado rompieron `main` al juntarse.
3. **Avisos por evento.** El director avisa al orquestador cuando cierra una ola, cuando algo se bloquea o cuando se atrasa, en vez de que el orquestador le pregunte cada pocos minutos.
4. **Costo medido por parte.** Un worktree por corte permite medir cuántos tokens costó cada uno con las transcripciones locales.

## 4. Barandas

- **Nada irreversible sin una persona.** Los agentes no publican, no envían a revisión, no crean cuentas, no aceptan términos y no gastan dinero sin que una persona lo apruebe en el chat.
- **Los agentes nunca inician sesión por nosotros.** Cuando una herramienta pidió iniciar sesión, el agente se detuvo y probó otro camino.
- **Sin secretos en el repositorio.** Las claves viven en las variables de entorno de Vercel; el repositorio solo dice cómo se llaman.
- **Modo demostración.** Los correos solo llegan a buzones de prueba autorizados. Ninguna empresa real recibe nada.
- **El modelo no hace las cuentas.** Plazos, montos y artículos se calculan con código y pruebas; el modelo solo redacta, y otro agente lo coteja.

## 5. El video también lo hicieron agentes

El video de la entrega se hizo con el mismo método que la app: un guion escrito como spec, workers en paralelo, PR con CI y una persona que aprueba. El guion está en [`video/guion.md`](video/guion.md) y el plan técnico en [`video/produccion.md`](video/produccion.md).

| Pieza | Quién | Cómo |
|---|---|---|
| Guion | Orquestador; lo aprobó Daniel | Se escribió a partir de la rúbrica: cada bloque dice qué criterio prueba y tiene un plan B si una función no está lista el día de la grabación |
| Animaciones | Worker Claude | Cada animación es una página HTML determinista (la imagen depende solo del tiempo) que se renderiza cuadro a cuadro a video. Es el mismo método que Daniel usa en sus videos de divulgación, con los tiempos anclados a las palabras de la voz y un control automático de solapes y zonas seguras |
| Grabación de la app | Worker Codex | Un script de Playwright usa la app real en producción, en tamaño de teléfono, y la graba. No intercepta la red ni edita resultados: lo que se ve es lo que la app hizo. Además marca en qué segundo empieza cada bloque |
| Montaje | Worker Claude | Un script de ffmpeg versionado en el repositorio, no un editor manual: si cambia el guion, el video se vuelve a armar en minutos. Mientras falte una toma, pone una tarjeta de «toma pendiente», así que siempre hay un corte completo de respaldo |
| Cámara y voz | Daniel | Lo único que no se delega: la cara y la voz de quien presenta |
| Control de calidad | Orquestador y una revisión independiente | Un cuadro por bloque, la duración, los subtítulos y que cada afirmación de la voz se vea en una grabación real |

La voz de Mariana en la nota de voz es sintética (ElevenLabs) y su caso es ficticio: la persona, el ticket y la compra son datos de demostración.

La regla de honestidad del video: **las animaciones explican, pero nunca reemplazan una pantalla de la app.** Todo lo que el video dice que Reclamo Listo hace aparece también en una grabación real.

**Herramienta de animación.** Se intentó primero HyperFrames, pero su CLI pide Node 22.19 o más y la máquina tenía 22.12. Se usó el render mínimo del motor de los videos de divulgación: HTML determinista, Chromium sin interfaz en varios procesos y 1920 × 1080 a 30 cuadros por segundo. Medido en esa máquina: unos 0,3 s por cuadro y proceso; con 12 procesos, 20 s de animación (600 cuadros) salen en unos 14 s. Detalle en [`scripts/video/README.md`](../scripts/video/README.md).

**No registrado en este informe histórico:** número de tomas grabadas y qué cambió entre el corte de respaldo y el final. Las tomas y los cortes viven fuera de git, así que no se pueden medir desde el repositorio. El video de entrega está enlazado en el [README](../README.md).

## 6. Qué falló (y qué hicimos)

| Problema | Qué hicimos |
|---|---|
| `main` quedó en rojo tras fusionar dos PR que pasaban cada uno por separado | Un PR de arreglo y una regla nueva: actualizar con `main` y esperar la CI antes de fusionar |
| El panel de Deska exigía una versión de su SDK que la app instalada no tenía | Actualizamos Deska con aprobación de la persona y lo volvimos a cargar |
| El asistente de la barra de Deska no ejecuta acciones de solo lectura | Probamos la acción con una tarea de Codex dentro de Deska: la llamó y el panel registró la consulta |
| Mensajes de los workers que llegaban al orquestador y no al director | El orquestador los reenvía, y quedó como parte del procedimiento |
