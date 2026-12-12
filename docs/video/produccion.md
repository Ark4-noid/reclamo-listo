# Producción del video

> **Histórico:** describe el plan o ensayo de video del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). El video de entrega está enlazado en el README; este archivo no certifica el montaje final.

Cómo se hace el video de `guion.md`: qué se graba, qué se anima con código, quién lo hace y en qué orden.

## 1. Especificación técnica

| Parámetro | Valor |
|---|---|
| Cuadro | 1920 × 1080, 30 fps, 16:9 |
| Archivo | MP4, H.264 y audio AAC a 192 kb/s |
| Duración | 1:55 (máximo 2:00) |
| Audio | Voz en −14 LUFS integrados; música de fondo unos 18 dB por debajo de la voz |
| Subtítulos | Quemados en el video, más un `.srt` aparte para la plataforma |
| Marca | Libro de marca de `../spec/v2/03-marca-en-app.md`: Petróleo `#0E6B63`, Maíz `#F4C04E` (lo que le toca a la persona), Tinta `#13201F` y Papel `#F7F5F0`; Bricolage Grotesque para títulos y Atkinson Hyperlegible Next para textos |
| Zona segura | 96 px por lado. Subtítulos en el tercio inferior, sin tapar los botones de la app |

## 2. Las piezas

| Pieza | Tipo | Bloques | Cómo se hace |
|---|---|---|---|
| Daniel a cámara | Grabación real | A, H | Celular en horizontal a la altura de los ojos, luz de ventana de frente, fondo simple y micrófono cerca. Tres tomas de cada frase, leídas desde un apuntador en pantalla |
| Narración | Grabación real | B–G | La voz de Daniel en una pieza silenciosa, frase por frase, con el texto del guion. Plan B: la voz sintética de ElevenLabs que ya usamos en otros videos, pero solo si falla la grabación (mezclar la cara de Daniel con otra voz suena raro) |
| La foto del ticket | Grabación real | C1 | 3 s con el celular: la mano fotografía el ticket impreso. Es lo único que se ve hacer con las manos |
| Recorrido de la app | Grabación real automatizada | C1–C4, E | Playwright con el navegador visible, contra **producción**, en tamaño de teléfono y a doble resolución. La nota de voz entra como micrófono simulado con un archivo grabado por Daniel. Es la app real haciendo su trabajo real: no es una maqueta ni una edición. Se graban tres corridas y se usa la mejor sin tocar los resultados |
| Deska | Grabación real de pantalla | F | La tarea de Codex llamando a `calcular_plazos` y el panel registrando la consulta (ya probado el 11-12) |
| Animaciones | Código renderizado a video | B, D, E, G | Ver §3 |
| Música | Biblioteca libre de derechos | Todo | Una base suave, sin voz, que baja durante la narración |

## 3. Animaciones hechas con código

Las cuatro animaciones (promesa, por dentro, cinco caminos y cómo lo hicimos) se escriben como páginas HTML y se renderizan cuadro a cuadro a video. Es la misma técnica del motor de los videos de divulgación de Daniel:

- **Qué se reutiliza del motor:** el método. La imagen es una función pura del tiempo (`window.__frame(t)`); se renderiza con Chromium sin interfaz en varios procesos, y los tiempos se anclan a las palabras de la voz con su alineación. También se reutiliza el control de calidad que registra, cuadro a cuadro, la caja de cada texto para detectar solapes y salidas de la zona segura.
- **Qué no se reutiliza:** las escenas. Ese motor está hecho para visualización científica vertical (zoom de escala, campos de color), y este video es horizontal, de interfaz y de marca.
- **Herramienta:** HyperFrames, que aplica la misma idea (HTML → video) e incluye transiciones, subtítulos y su propio control de calidad, o un `render.py` mínimo copiado del motor si HyperFrames no se instala a tiempo. Antes de empezar se mide el tiempo de render de un cuadro con cada opción y se elige la más rápida.
- **Regla de honestidad:** las animaciones explican; **nunca reemplazan una pantalla de la app**. Todo lo que el video afirma que la app hace aparece también en una grabación real.

| Animación | Duración | Qué se ve |
|---|---|---|
| Promesa (B) | 5 s | El ticket dentado con el visto se arma; entra la frase en tres golpes |
| Por dentro (D) | 20 s | Cuatro parejas de agentes. Un bloque de «código» entrega plazos, montos y artículos; el Revisor detecta una cifra distinta, la marca en rojo y la devuelve; se cierra con el candado de la aprobación |
| Cinco caminos (E) | 14 s | La foto cae y se abre un abanico de cinco caminos; cada uno se ilumina cuando llega su toma real |
| Cómo lo hicimos (G) | 8 s | Personas → orquestador → agentes en paralelo (y el vigía de la hackathon) → pruebas → producción, con las cifras reales del repositorio contándose |

## 4. Montaje

El montaje se arma con un script de ffmpeg versionado en `scripts/video/`, no a mano en un editor, para que cualquier cambio del guion se vuelva a renderizar en minutos. Orden de las capas: video base, animaciones, rótulos, subtítulos y audio (voz, sonido de la app y música con atenuación bajo la voz).

## 5. Quién hace qué

| Parte | Quién | Por qué |
|---|---|---|
| Aprobar el guion | Daniel | Es su voz y su cara |
| Animaciones y montaje | Un worker Claude en Orca, en su propio worktree | Es trabajo de diseño |
| Script de grabación con Playwright | Un worker en Orca | Es independiente de las animaciones y corre en paralelo |
| Grabación a cámara y narración | Daniel, con el apuntador que se le prepara | Nadie más puede hacerlo |
| Control de calidad final contra la rúbrica | El orquestador, con una revisión independiente | La misma regla de las dos puertas que usamos en los otros videos |

## 6. Calendario (hora de Santiago)

| Cuándo | Qué |
|---|---|
| Vie 11, tarde | Daniel aprueba el guion. Empiezan las animaciones y el script de Playwright |
| Vie 11, noche | **Toma de respaldo completa**: grabación de la app con lo que funcione a esa hora, narración provisoria y primer montaje. Si el sábado algo falla, se entrega esta |
| Sáb 12, 09:00–10:00 | Daniel graba lo de cámara y la narración final |
| Sáb 12, 10:00 | Se cierran las banderas que salen en el video y se graban las tres corridas finales de la app |
| Sáb 12, 10:30–12:30 | Montaje final, control de calidad y ajustes |
| Sáb 12, 13:00 | Se sube como «no listado» y se prueba en una ventana privada |
| Sáb 12, 14:30 | Entrega guardada en «Mi equipo» (cierre: 15:00) |

## 7. Lista de control antes de subir

- [ ] Dura 1:58 o menos.
- [ ] Se entiende sin sonido gracias a los subtítulos.
- [ ] Cada cosa que la voz afirma se ve en una grabación real.
- [ ] No aparecen datos personales reales, claves, correos reales ni logotipos de empresas.
- [ ] Está el aviso de caso de demostración.
- [ ] El enlace abre sin iniciar sesión, en una ventana privada.
