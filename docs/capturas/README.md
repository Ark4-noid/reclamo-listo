# Capturas actuales de Reclamo Listo

Capturadas el **12-12-2026** desde [producción](https://reclamo-listo-omega.vercel.app), cotejadas con `origin/main` **`b210f34` (PR #125)**. Playwright Chromium, ventana **1440 × 1000**, densidad 1, tema claro salvo el equipo oscuro que ya existía. Se esperó a las fuentes locales y al contenido de cada pantalla; movimiento reducido para evitar capturar una transición.

Son pantallas reales, sin interceptar respuestas ni alterar el DOM. Los casos usan los PNG y relatos ficticios del [kit](../../demo/kit/LEEME.md). Las imágenes son ilustraciones del estado observado; no certifican todas las rutas ni todas las banderas de producción.

## Imágenes regeneradas

| Archivo | Pantalla observada | Procedencia |
|---|---|---|
| [entrada-1440-claro.png](marca2/entrada-1440-claro.png) | Entrada de la app | `/app`, antes de cargar documentos |
| [equipo-1440-claro.png](marca2/equipo-1440-claro.png) | Equipo procesando una compra | `/app?ejemplo=compra` → «Hacer mi reclamo» |
| [equipo-1440-oscuro.png](marca2/equipo-1440-oscuro.png) | La misma corrida, tema oscuro | Preferencia de color del navegador |
| [aprobacion-1440-claro.png](marca2/aprobacion-1440-claro.png) | Carta y datos de aprobación | Compra del kit, Mariana Torres / mariana@example.com |
| [veredicto-1440-claro.png](marca2/veredicto-1440-claro.png) | Derecho, fechas y hechos de compra | Segunda compra del mismo kit, sin aprobar, desplazamiento al veredicto; sustituye la captura de 375 px |
| [enviado-1440-claro.png](marca2/enviado-1440-claro.png) | Caso enviado que ya solicita seguimiento | Misma compra después de aprobar; la demostración adelanta el seguimiento |
| [mis-casos-1440-claro.png](marca2/mis-casos-1440-claro.png) | Enlaces guardados en este navegador | `/mis-casos` después de recorrer los ejemplos |

## Imágenes nuevas

| Archivo | Pantalla observada | Procedencia |
|---|---|---|
| [landing-1440-claro.png](marca2/landing-1440-claro.png) | Héroe centrado, personajes y entrada única | `/`, ejemplos bajo la tarjeta |
| [guia-1440-claro.png](marca2/guia-1440-claro.png) | Guía sin barra lateral | `/guia` |
| [guia-kit-1440-claro.png](marca2/guia-kit-1440-claro.png) | Kit y «Probar este caso» | `/guia#kit-pruebas` |
| [como-funciona-1440-claro.png](marca2/como-funciona-1440-claro.png) | Explicación del producto sin barra lateral | `/como-funciona` |
| [privacidad-1440-claro.png](marca2/privacidad-1440-claro.png) | Información de privacidad sin barra lateral | `/privacidad` |
| [suscripcion-1440-claro.png](marca2/suscripcion-1440-claro.png) | Solicitud preparada; aún sin aviso registrado | `/app?ejemplo=suscripcion` |
| [vuelo-1440-claro.png](marca2/vuelo-1440-claro.png) | Primera pregunta de precio del boleto | `/app?ejemplo=vuelo` → «Hacer mi reclamo» |
| [cobro-1440-claro.png](marca2/cobro-1440-claro.png) | Selector de movimientos; ninguno elegido | `/app?ejemplo=cobro` → «Hacer mi reclamo» |
| [plazos-1440-claro.png](marca2/plazos-1440-claro.png) | Fechas calculadas desde el ticket | `/app?ejemplo=plazos` → «Solo guardar mis plazos» |

## Alcance del ensayo

Se clasificaron **seis entradas**: dos compras (una para registrar el equipo activo), una suscripción, un vuelo, un cobro y Plazos. Se hizo **una sola aprobación de carta**, con Mariana Torres / mariana@example.com, al buzón de prueba. La app confirmó el envío y después mostró «¿Ya te respondió Coppel?». No se comprobó la recepción desde el buzón; no se repitió el envío. No se registraron contactos para avisos, decisiones de cancelación ni respuestas de seguimiento.

En vuelo se alcanzó la primera pregunta; en cobros, el selector con los dos cargos de Tienda Centro; en suscripción, el resultado preparado; en Plazos, las fechas de febrero y marzo de 2027. Esas capturas **no prueban el envío final** de dichos caminos. La carga manual de un PNG y la grabación de voz tampoco se ensayaron de nuevo en esta revisión.

## Repetir una captura sin enviar

Con las dependencias del repo y Chromium instalados, usa `chromium.launch()` de Playwright y un contexto con:

```js
{ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1,
  colorScheme: 'light', reducedMotion: 'reduce' }
```

Abre la ruta indicada, espera `document.fonts.ready` y el encabezado de la pantalla esperada, y usa `page.screenshot({ path })`. En la landing y las páginas informativas basta navegar: no crean casos. Abrir `?ejemplo=` **sí sube un documento y consume cuota**; no automatices reintentos. Para equipo, espera «Tu equipo está en tu caso.»; no captures «Abriendo tu reclamo…». Para las demás pantallas, usa el [paso a paso](../../demo/kit/PASO-A-PASO.md), sin aprobar envíos para repetir imágenes.

## Evidencia que se conserva como historia

Las [capturas del boceto](../boceto/capturas/) acompañan una maqueta histórica. Las [capturas de ensayos](../entrega/capturas-real/) documentan el 10-12-2026 y no se sustituyen por pantallas actuales. Las capturas de [paneles Deska](../../deska-panel/LEEME.md#capturas) son paquetes separados; su verificador puede usar un host simulado y no se presentan como capturas del despliegue web.
