# Decisiones para alinear la app a la marca 2.0

> **Histórico:** describe el encargo o la decisión de diseño del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Las rutas y los componentes pueden haber cambiado después.

Daniel aprobó estas respuestas a las 14 dudas abiertas de `mapeo-componentes.md` (§5) el 11-12-2026. Mandan sobre las maquetas V3 cuando chocan.

1. **Libro contra maquetas:** manda el libro. La palabra en cursiva de los títulos va en `--ui-brand-text`, no en coral. Las etiquetas de agente van en `--ui-text` con peso 800, no en el color del agente. Todo par de colores cumple AA.
2. **Landing y entrada:** una sola página en `/`. Arriba, el inicio de la app («¿Qué te *pasó* hoy?», con la entrada de foto, voz y texto); debajo, las secciones de la landing V3. El jurado entra y prueba sin clics extra.
3. **Navegación:** se adoptan la barra de pestañas abajo en celular y la barra lateral en escritorio, con tres destinos: Inicio, Mis casos y Equipo. «Equipo» lleva a «Cómo funciona», rehecha con los personajes. «Privacidad» va al pie.
4. **Saludo, avatar y nombre:** se omiten. La app no tiene cuentas.
5. **Carta:** hoja blanca (`--ui-paper`) con Source Serif 4, como dice el libro. Sin giro mientras se lee o se edita.
6. **Títulos:** se adoptan los títulos de las maquetas, con la palabra destacada que proponga la evaluación. Ningún texto legal cambia.
7. **Agentes:** siguen los siete con sus oficios reales (los plazos son de Derechos; el Detective busca el canal). El Mensajero no lleva personaje.
8. **Lógica nueva:** quedan fuera el selector de tono, «¿Qué quieres pedir?» y las respuestas rápidas de fecha. El veredicto entra solo como presentación de datos que ya existen (ley y plazos del caso).
9. **Qué se elimina:** se retiran la luz, el vidrio y las secciones de código, Deska y seguimiento de la landing v2, y las fotos `public/marca/camino-*` si ya no se usan. El formulario clásico (`ENTRADA_UNICA` apagada) queda tal cual.
10. **Bordes:** controles con el borde `--ui-control` de 2 px del libro; tarjetas con `--ui-line`.
11. **Radios:** se agrega un token de 28 px solo para las tarjetas protagonistas (entrada y veredicto). El resto queda en 20.
12. **Tarjeta activa del agente:** anillo del color del agente, como en las maquetas.
13. **Modo oscuro:** se resuelve con los pares oscuros del libro y se revisa en capturas antes de darlo por bueno.
14. **Grano de papel:** solo en la landing.
