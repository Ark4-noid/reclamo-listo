# Reclamo Listo

**Sube una foto. Revisa tu carta. Aprueba el envío.**

Reclamo Listo te ayuda a preparar reclamos de consumo en México. Subes una foto y cuentas qué pasó, con texto o voz. La app lee el documento, calcula con código, busca las normas y el canal de la empresa, y prepara el reclamo. Tú lo revisas y apruebas. Después puedes seguir el caso y recibir los pasos para escalarlo.

> **Demostración:** el correo sale de verdad, pero la carta va a un buzón de prueba. Las copias y los avisos solo llegan a destinatarios permitidos. No es asesoría legal. La queja ante Profeco o Condusef la presentas tú.

- **[Probar la app](https://reclamo-listo-omega.vercel.app/app)** · [Inicio](https://reclamo-listo-omega.vercel.app)
- **[Guía de uso con video](https://reclamo-listo-omega.vercel.app/guia)** · [Video](https://youtu.be/ikdZcMwqHCc) · [MP4 en el repositorio](public/video/reclamo-listo.mp4)
- **[Arquitectura técnica](docs/tecnica/arquitectura.md)** · [Descripción de la entrega](docs/entrega/descripcion.md) · [Inventario de documentación](docs/README.md)

Deskathon 2026, «Agentes para todos». Equipo **SHINSEKAI**: Daniel Suares.

## Probar en 5 minutos

Sin documentos propios: descarga los PNG y copia los relatos del **[kit para el jurado](demo/kit/LEEME.md)**,
o hazlo desde la **[guía de la app](https://reclamo-listo-omega.vercel.app/guia#kit-pruebas)**. Todo junto, con el **[paso a paso](demo/kit/PASO-A-PASO.md)**: **[kit-reclamo-listo.zip](https://reclamo-listo-omega.vercel.app/demo/kit/kit-reclamo-listo.zip)**.
Incluye compra con falla, suscripción, vuelo (con y sin fecha), cobro repetido y Plazos. Todos los datos son ficticios;
puedes llegar a las preguntas o revisar el trabajo del equipo sin aprobar ningún envío.

En la guía, **«Probar este caso»** abre la app con el documento y el relato cargados. También puedes usar los enlaces **Ticket · Suscripción · Vuelo · Cobro** bajo la entrada de la [landing](https://reclamo-listo-omega.vercel.app) o de `/app`. Para Plazos, elige **«Solo guardar mis plazos»** después de cargar el ticket. No necesitas descomprimir el kit para usar estos ejemplos.

## Qué puedes hacer

| Tu documento | Qué recibes |
|---|---|
| Ticket de una compra con falla | Análisis, carta y PDF para reclamar a la tienda; aprobación, envío de demo y seguimiento |
| Captura de una suscripción o prueba gratis | Fecha de cobro, página de cancelación y solicitud preparada. Con contacto, un aviso para decidir si cancelas o mantienes |
| Pase de abordar | Carta y, cuando los datos y la ruta nacional en México lo permiten, cálculo condicionado de compensación |
| Estado de cuenta | Posibles anomalías para que **tú elijas los cargos**. Carta al comercio o solicitud de aclaración para presentar al banco |
| Ticket para guardar solo **Plazos** | Fechas de garantía y revocación, con su certeza y supuestos. Puedes registrar avisos o preparar después la carta de revocación |

Son cuatro tipos de documento; Plazos es una opción de la compra. Cada módulo tiene una bandera de entorno. El repositorio implementa estos caminos, pero el entorno del despliegue decide cuáles muestra. México es el único país en `PAISES_ACTIVOS`; Chile tiene piezas preparadas y sigue apagado.

## Cómo funciona

El diagrama resume el envío de un reclamo. Suscripciones y Plazos tienen las salidas propias descritas arriba.

```mermaid
flowchart LR
  A[Foto y relato o voz] --> B[Clasificar y confirmar]
  B --> C[Equipo por tipo de caso]
  C --> D[Carta y datos para revisar]
  D --> E[Aprobación humana]
  E --> F[PDF y correo de demo]
  F --> G[Seguimiento]
  G --> H[Resuelto o pasos para escalar]
```

El clasificador propone ticket, suscripción, pase de abordar o estado de cuenta. Si duda, te pide confirmar; puedes corregir el tipo antes de iniciar. La entrada conserva la primera selección para evitar crear dos casos con un reintento.

El equipo tiene **siete roles**, definidos en [`AgenteId`](src/contracts/agentes.ts):

| Rol | Trabajo |
|---|---|
| Escucha | Ordena el relato; si hay audio, primero lo transcribe con ElevenLabs |
| Lector | Extrae los datos de la foto con el lector del documento correspondiente |
| Coordinador | Cruza los datos y registra discrepancias con reglas de código |
| Derechos | Selecciona normas disponibles y calcula plazos con herramientas y reglas |
| Detective | Busca y comprueba el canal oficial; usa un directorio como respaldo |
| Redactor | Prepara la carta con bloques fijos y, en el reclamo por falla, párrafos del modelo |
| Revisor | Comprueba datos y citas; en el reclamo por falla también revisa con un modelo y puede devolver la carta una vez |

Los siete roles **no son siete llamadas a modelos en cada camino**. En productos con falla, Lector/Escucha y después Derechos/Detective trabajan en paralelo; Redactor/Revisor van en serie. Vuelos, cobros, Plazos y suscripciones usan cálculos y plantillas propios. La [arquitectura](docs/tecnica/arquitectura.md) muestra la secuencia y las diferencias.

El código valida los resultados y los respaldos. La corrida común tiene un presupuesto de 100 segundos; puede terminar con una pregunta, un respaldo o un error. El Mensajero vuelve a validar antes del envío, congela el PDF y registra los efectos para evitar correos duplicados.

## Qué hay por dentro

Una aplicación Next.js **15.5.29**, React **19.3.1**, TypeScript **5.9.3** en modo estricto, Tailwind **4.3.5** y Zod **4.6.7**. Versiones de [`package.json`](package.json).

| Servicio | Uso |
|---|---|
| AI SDK v5 y Anthropic | Lectura, clasificación, análisis y redacción según el camino. Modelos configurables con `MODEL_MAIN` y `MODEL_FAST` |
| ElevenLabs | Voz a texto |
| Upstash Redis | Casos, archivos temporales, eventos, candados y avisos |
| Resend y `pdf-lib` | Correo de demostración, PDF y recordatorios programados |
| Vercel | Despliegue y Cron diario para avisos de Plazos |

El servidor inicia el trabajo con `after()` y la pantalla consulta estado y eventos. No hay una cola independiente. Los contratos están en `src/contracts/`; los agentes, en `src/agents/`; la coordinación, en `src/orchestrator/`; las diferencias de caso, en `src/services/tipos/`.

## Correrlo en local

Requisito declarado: **Node.js 20.11 o superior**. Instala las dependencias y usa servicios falsos para probar sin claves:

```sh
npm ci
USE_FAKES=1 npm run dev
```

En PowerShell, configura `USE_FAKES` antes de arrancar:

```powershell
$env:USE_FAKES = '1'
npm run dev
```

Abre <http://localhost:3000/app>. Los casos viven en memoria y el correo va a consola. Para explorar los módulos configura sus banderas según [`.env.example`](.env.example). Las variables se leen en el servidor al arrancar.

Para usar servicios reales, copia `.env.example` a `.env.local` y completa las variables de Anthropic, ElevenLabs, Upstash, Resend y la URL del despliegue. La [tabla de entorno](docs/tecnica/arquitectura.md#entorno-nombres-y-propósito) explica cada nombre y las funciones que requieren secretos opcionales. Nunca subas `.env.local`. `USE_FAKE_EMAIL` permite ensayos con correo a consola fuera de producción.

## Probarlo

```sh
npx tsc --noEmit
npm run lint
npm test
npx playwright install chromium
npm run e2e
```

La [CI](.github/workflows/ci.yml) corre tipos, lint y Vitest en los PR a `main`. Playwright y el build se ejecutan aparte. Hay siete configuraciones de Playwright; la [guía técnica](docs/tecnica/arquitectura.md#ejecutar-y-probar) detalla módulos, puertos y scripts. Las [cifras de metodología](docs/metodologia.md) tienen fecha y fuente, no son contadores en tiempo real.

Los scripts `humo`, `caso` y `evaluar-movimientos` usan servicios reales; `retirar-avisos` cancela avisos de suscripción pendientes. Revisa sus requisitos antes de ejecutarlos. En [`demo/`](demo/) hay materiales ficticios para cada camino.

## Paneles de Deska

| Panel | Qué hace |
|---|---|
| [Mis reclamos](deska-panel/mis-reclamos/) | Consulta el resumen público de tus casos, sin persona ni carta. Guarda los enlaces en Deska |
| [Plazos del consumidor](deska-panel/plazos/) | Calcula localmente, sin red. Ofrece `calcular_plazos` y `armar_borrador_reclamo` a los agentes de Deska |

[Cómo cargarlos y probarlos](deska-panel/LEEME.md). Su publicación o aprobación en el Marketplace se comprueba en Deska, no se deduce del repositorio.

## Datos y límites

No hay cuentas: **quien tiene el enlace puede ver el caso y su carta**. El resumen del panel es reducido, pero el caso completo también es accesible por su identificador. Usa datos ficticios para la demostración.

Los casos duran 14 días; las suscripciones, 45. El audio dura como máximo una hora y se intenta borrar tras procesarlo. Los plazos guardados duran hasta siete días después de su última fecha. La [tabla de Redis](docs/tecnica/arquitectura.md#qué-guarda-redis) describe las excepciones y los archivos temporales.

La app no lee tu correo, no confirma por sí sola la respuesta de la empresa y no entra a tus cuentas para cancelar servicios. Tú respondes el seguimiento y presentas la queja ante el organismo correspondiente. Las estimaciones y condiciones se muestran en el resultado.

## Capturas y documentación

![Entrada de Reclamo Listo](docs/capturas/marca2/entrada-1440-claro.png)

![Landing con entrada única y ejemplos](docs/capturas/marca2/landing-1440-claro.png)

La landing, la guía, Cómo funciona y Privacidad usan encabezado y pie sin barra lateral. La app y los casos conservan su navegación propia. Títulos Instrument Serif, tinta, papel y coral de acento: [tokens y rutas implementados](docs/tecnica/arquitectura.md#interfaz-marca-y-rutas).

Más capturas y su procedencia: [registro de capturas](docs/capturas/README.md). Para entender la implementación empieza por la [arquitectura vigente](docs/tecnica/arquitectura.md). Para conocer cómo trabajó el equipo, lee [metodología](docs/metodologia.md). El [inventario por archivo](docs/README.md) conserva y fecha las especificaciones y revisiones del hackathon como documentos históricos.

Para verificar los enlaces relativos y las imágenes de todos los Markdown versionados, sin instalar dependencias:

```sh
node scripts/verificar-enlaces-docs.mjs
```
