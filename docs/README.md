# Documentación de Reclamo Listo

Índice de toda la documentación, ordenada por para qué sirve. Una línea por documento. Para la vista general del proyecto, parte por el [README del repositorio](../README.md).

**Regla de oro:** si un documento contradice al código, manda el código. Los documentos que ya sabemos desactualizados llevan una nota al inicio y aquí van marcados con ⚠.

## Por dónde empezar

| Si quieres… | Lee |
|---|---|
| Aprender a usarlo, como persona usuaria | La [guía de uso](https://reclamo-listo-omega.vercel.app/guia) (`/guia`): video, los caminos con ejemplos, el equipo, la aprobación y el seguimiento. Su código está en [`src/components/guia/`](../src/components/guia/) |
| Entender el producto en cinco minutos | [README del repositorio](../README.md) y [`entrega/descripcion.md`](entrega/descripcion.md) |
| Saber cómo se construyó con agentes | [`metodologia.md`](metodologia.md) |
| Ver cómo funciona por dentro | [Arquitectura en capas](#arquitectura-en-capas) y [Secuencia de un caso](#secuencia-de-un-caso), más abajo |
| Tocar el código | [`spec/06-api-y-contratos.md`](spec/06-api-y-contratos.md) y después [`spec/v2/10-cambios-de-revision.md`](spec/v2/10-cambios-de-revision.md) |

## Arquitectura en capas

Cada capa depende solo de las de abajo. Los contratos (`src/contracts/`) son la fuente de verdad de tipos, estados y eventos, y no dependen de nada.

```mermaid
flowchart TD
  subgraph Interfaz["Interfaz · src/app/(sitio), src/components"]
    UI[Páginas: inicio, app, guía, caso, plazos, suscripción, mis casos]
  end
  subgraph API["Rutas · src/app/api"]
    R1[entradas · casos · plazos · suscripciones · acciones · publico · cron]
  end
  subgraph Servicios["Servicios · src/services"]
    S1[Módulo por tipo de caso: defecto, retracto, plazos, vuelo, cobro]
    S2[Entradas y clasificador · Mensajero · seguimiento · límites]
  end
  subgraph Orquestacion["Orquestación · src/orchestrator"]
    O1[Presupuesto de tiempo · validadores · respaldos · plantillas]
  end
  subgraph Agentes["Agentes · src/agents"]
    A1[Escucha · Lector · Derechos · Detective · Redactor · Revisor]
  end
  subgraph Base["Base"]
    L[src/legal: normas verificadas y plazos]
    C[src/contracts: esquemas Zod, estados, eventos, errores]
    K[src/lib: entorno, contenedor, fechas, países]
  end
  subgraph Externos["Servicios externos"]
    X1[Anthropic vía AI SDK v5]
    X2[ElevenLabs]
    X3[Upstash Redis]
    X4[Resend]
  end
  UI --> R1
  R1 --> S1 & S2
  S1 --> O1
  S1 --> A1
  O1 --> A1
  S1 & S2 & O1 --> L
  A1 --> X1 & X2
  S2 --> X3 & X4
  S1 & S2 & O1 & A1 & R1 --> C
  R1 & S2 --> K
```

`src/fakes/` reemplaza los servicios externos y el orquestador cuando `USE_FAKES=1`, para desarrollo y pruebas.

## Secuencia de un caso

El camino con entrada única (`ENTRADA_UNICA=1`): la foto se sube y se clasifica mientras la persona cuenta qué pasó.

```mermaid
sequenceDiagram
  actor P as Persona
  participant N as Navegador
  participant API as Rutas de la API
  participant Mod as Módulo del tipo de caso
  participant Ag as Agentes
  participant DB as Upstash Redis
  participant M as Mensajero (Resend y PDF)

  P->>N: Sube una foto
  N->>API: POST /api/entradas (foto reducida)
  API->>API: Clasificador con modelo: ¿ticket, suscripción, pase o estado de cuenta?
  API-->>N: 201 { id, clasificacion }
  P->>N: Cuenta qué pasó (texto o voz)
  N->>API: POST /api/entradas/:id/iniciar
  API->>DB: Crea el caso
  API-->>N: 201 (la corrida sigue con after())
  API->>Mod: Procesar en segundo plano
  Mod->>Ag: Escucha y Lector a la vez
  Mod->>Mod: Coordinador cruza relato y foto
  Mod->>Ag: Derechos y Detective a la vez
  Mod->>Ag: Redactor y luego Revisor (máximo una devolución)
  Mod->>DB: Eventos de cada paso y estado listo_para_aprobar
  loop Mientras trabaja
    N->>API: GET /api/casos/:id?desde=n
    API-->>N: Caso y eventos nuevos
  end
  P->>N: «Aprobar y enviar»
  N->>API: POST /api/casos/:id/aprobar
  API->>M: PDF, un solo correo y recordatorio
  M->>DB: Estado enviado
  Note over N,DB: El día del recordatorio, al leer el caso pasa a toca_seguimiento
  P->>N: «¿Te respondieron?»
  N->>API: POST /api/casos/:id/seguimiento
  API-->>N: resuelto, o escalado con el texto y los pasos para Profeco o la Condusef
```

Contratos de cada ruta: [`spec/06-api-y-contratos.md`](spec/06-api-y-contratos.md) (v1) y los documentos de cada función en [`spec/v2/`](spec/v2/README.md).

## Producto

| Documento | Para qué |
|---|---|
| [`../README.md`](../README.md) | Qué es, cómo funciona, cómo correrlo y límites |
| Guía de uso, [`/guia`](https://reclamo-listo-omega.vercel.app/guia) | Manual para la persona usuaria, con el video (`public/video/`), índice por secciones y dos diagramas. Describe solo los caminos encendidos por las banderas. `/app` es la entrada sin la landing |
| [`contexto-deskathon.md`](contexto-deskathon.md) | Tema, rúbrica y reglas de la Deskathon 2026, tal como las capturó el vigía el 10-12 |
| [`spec/00-alcance.md`](spec/00-alcance.md) | Alcance del MVP: historia principal, criterios de aceptación y lo que queda fuera |
| [`spec/v2/00-decisiones.md`](spec/v2/00-decisiones.md) | Decisiones de producto de la v2 y lo que cambian del MVP |
| [`spec/suscripciones/00-alcance.md`](spec/suscripciones/00-alcance.md) | Alcance del módulo «Cancela a tiempo» |
| [`../deska-panel/LEEME.md`](../deska-panel/LEEME.md) | Los dos paneles de Deska: qué hacen, cómo cargarlos, probarlos y enviarlos |

## Diseño y marca

| Documento | Para qué |
|---|---|
| [`marca/libro-de-marca-2.html`](marca/libro-de-marca-2.html) | Libro de marca 2.0: colores, tipografía, personajes y tono |
| [`diseno/encargo-alineacion.md`](diseno/encargo-alineacion.md) | Encargo para alinear toda la app a la marca 2.0 |
| [`diseno/mapeo-componentes.md`](diseno/mapeo-componentes.md) | Cada componente de la marca y de las maquetas V3, contra lo que había en el repo |
| [`diseno/decisiones-alineacion.md`](diseno/decisiones-alineacion.md) | Las 14 dudas del mapeo, resueltas por Daniel; mandan sobre las maquetas V3 |
| [`diseno/v3/`](diseno/v3/) | Maquetas V3 en HTML (inicio, pregunta, equipo, veredicto, carta, seguimiento, en celular y escritorio) y la landing |
| [`boceto/boceto.html`](boceto/boceto.html) | Boceto navegable de la v2, aprobado el 11-12; capturas en [`boceto/capturas/`](boceto/capturas/) |
| [`spec/v2/02-ui-responsiva.md`](spec/v2/02-ui-responsiva.md) | Layout de cada pantalla en celular y escritorio |
| [`spec/v2/03-marca-en-app.md`](spec/v2/03-marca-en-app.md) | Tokens, fuentes, logo, modo oscuro y accesibilidad en la app |
| [`capturas/marca2/`](capturas/marca2/) | Capturas de la app con la marca 2.0, en escritorio y celular, claro y oscuro |

## Especificación

### MVP (v1) · [`spec/README.md`](spec/README.md)

| Documento | Para qué |
|---|---|
| [`spec/01-guion-demo.md`](spec/01-guion-demo.md) | Caso de demostración de México (§1). Su guion de video lo reemplazó [`video/guion.md`](video/guion.md) |
| [`spec/02-arquitectura.md`](spec/02-arquitectura.md) | Stack, componentes, datos, envío y seguimiento |
| [`spec/03-agentes.md`](spec/03-agentes.md) | ⚠ Agentes del MVP: esquemas, prompts y coordinación. Hoy son siete con el Coordinador y hay más lectores |
| [`spec/04-base-legal.md`](spec/04-base-legal.md) | Normas verificadas de México y aviso legal |
| [`spec/05-ui.md`](spec/05-ui.md) | ⚠ Pantallas y textos del MVP; la interfaz actual la describe la v2 |
| [`spec/06-api-y-contratos.md`](spec/06-api-y-contratos.md) | Caso, eventos, rutas, servicios, errores y variables de entorno |
| [`spec/07-plan-construccion.md`](spec/07-plan-construccion.md) | Paquetes de trabajo en paralelo y calendario |
| [`spec/08-riesgos.md`](spec/08-riesgos.md) | Riesgos y planes B |
| [`spec/09-panel-deska.md`](spec/09-panel-deska.md) | Spec del panel de Deska |
| [`spec/PREGUNTAS.md`](spec/PREGUNTAS.md) | Preguntas a Daniel y los supuestos tomados |

### v2 · [`spec/v2/README.md`](spec/v2/README.md)

| Documento | Para qué |
|---|---|
| [`spec/v2/10-cambios-de-revision.md`](spec/v2/10-cambios-de-revision.md) | **Manda sobre 00 a 09:** correcciones de la revisión y decisiones del 11-12 |
| [`spec/v2/01-flujo.md`](spec/v2/01-flujo.md) | ⚠ Entrada única, clasificación y conteo de toques. §2.1 (cómo entra la foto) está desactualizada |
| [`spec/v2/04-mis-casos.md`](spec/v2/04-mis-casos.md) | ⚠ «Mis casos» sin cuenta y «Envíame mis enlaces». EV-40 y EV-41 están desactualizados |
| [`spec/v2/05-correos-con-acciones.md`](spec/v2/05-correos-con-acciones.md) | Botones en los correos, tokens firmados y página de confirmación |
| [`spec/v2/06-garantia-retracto.md`](spec/v2/06-garantia-retracto.md) | Función 1: «Tus plazos» de garantía y retracto |
| [`spec/v2/07-vuelos-mx.md`](spec/v2/07-vuelos-mx.md) | Función 2: vuelo retrasado o cancelado |
| [`spec/v2/08-cobros-indebidos.md`](spec/v2/08-cobros-indebidos.md) | Función 3: cobros duplicados o no reconocidos |
| [`spec/v2/09-plan.md`](spec/v2/09-plan.md) | Cortes de trabajo, dependencias, banderas y reparto |
| [`spec/v2/L0-verificacion.md`](spec/v2/L0-verificacion.md) | Cada norma citada, cotejada con su fuente oficial antes de programar |
| [`spec/v2/PREGUNTAS.md`](spec/v2/PREGUNTAS.md) | Preguntas de la v2, cerradas el 11-12 |

### Módulo «Cancela a tiempo» · [`spec/suscripciones/README.md`](spec/suscripciones/README.md)

| Documento | Para qué |
|---|---|
| [`spec/suscripciones/01-flujo-y-pantallas.md`](spec/suscripciones/01-flujo-y-pantallas.md) | Flujo y pantallas del módulo |
| [`spec/suscripciones/02-agentes-y-contratos.md`](spec/suscripciones/02-agentes-y-contratos.md) | Lector y Detective propios, contratos y estados |
| [`spec/suscripciones/03-plan-construccion.md`](spec/suscripciones/03-plan-construccion.md) | Plan de construcción y retroceso |
| [`spec/suscripciones/04-riesgos.md`](spec/suscripciones/04-riesgos.md) | Riesgos y planes B |
| [`spec/suscripciones/05-video.md`](spec/suscripciones/05-video.md) | Cómo entraba el módulo al video |
| [`spec/suscripciones/PREGUNTAS.md`](spec/suscripciones/PREGUNTAS.md) | Preguntas y supuestos |

## Metodología

| Documento | Para qué |
|---|---|
| [`metodologia.md`](metodologia.md) | Cómo lo construimos: personas, orquestador, director en Orca y workers; reglas, barandas, el video y lo que falló |
| [`cifras-repositorio.json`](cifras-repositorio.json) | Commits, PR fusionados y pruebas de la CI, con fecha y fuente; lo escribe `scripts/video/cifras.py` |
| [`registro-de-cambios-del-repo.md`](registro-de-cambios-del-repo.md) | Qué se quitó del árbol y por qué, y la auditoría de secretos antes de hacer público el repo |

## Revisión y calidad

| Documento | Para qué |
|---|---|
| [`revision/01-revision-gpt-spec.md`](revision/01-revision-gpt-spec.md) | Revisión independiente de la spec del MVP, hecha por otro modelo |
| [`revision/02-respuesta-a-revision.md`](revision/02-respuesta-a-revision.md) | Nuestra respuesta: los 16 puntos aplicados |
| [`revision/03-revision-gpt-suscripciones.md`](revision/03-revision-gpt-suscripciones.md) | Revisión independiente de la spec de suscripciones |
| [`revision/04-respuesta-revision-suscripciones.md`](revision/04-respuesta-revision-suscripciones.md) | Nuestra respuesta: se acepta el veredicto y se recorta el módulo |
| [`entrega/errores.md`](entrega/errores.md) | Errores y observaciones por paquete, con su estado |
| [`entrega/recorrido-real.md`](entrega/recorrido-real.md) | Recorrido con Playwright contra producción y servicios reales; capturas en [`entrega/capturas-real/`](entrega/capturas-real/) |
| [`../tests/e2e-integracion/README.md`](../tests/e2e-integracion/README.md) | Pruebas de integración de la v2 por la interfaz real (en inglés) |

## Entrega

| Documento | Para qué |
|---|---|
| [`entrega/descripcion.md`](entrega/descripcion.md) | Borrador del texto de la entrega en la Deskathon |
| [`entrega/ensayo.md`](entrega/ensayo.md) | Lista de comprobación de los ensayos y la grabación |
| [`entrega/suscripciones.md`](entrega/suscripciones.md) | Demo y prueba de punta a punta de «Cancela a tiempo» |
| [`video/guion.md`](video/guion.md) | Guion del video v2 |
| [`video/produccion.md`](video/produccion.md) | Qué se graba, qué se anima con código y en qué orden |
| [`video/ensayo-grabacion.md`](video/ensayo-grabacion.md) | Ensayo del grabador del 11-12 |
| [`../scripts/video/README.md`](../scripts/video/README.md) | Código del video: animaciones, grabación, montaje y control de calidad |
