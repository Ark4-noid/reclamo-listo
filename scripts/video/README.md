# Video: animaciones y montaje

Código del video de `docs/video/guion.md`, según la especificación de `docs/video/produccion.md`. Los renders, los cuadros, la voz y las tomas **no van a git**: viven en la carpeta de salida (`--salida`, la variable `RECLAMO_VIDEO_DIR` o `video-salida/` en la raíz).

## Piezas

| Archivo | Qué hace |
|---|---|
| `animaciones/b-promesa.html`, `d-por-dentro.html`, `e-cinco-caminos.html`, `g-como-lo-hicimos.html` | Las cuatro animaciones (5, 20, 14 y 8 s). Cada una es una página determinista: la imagen es una función pura de `t` (`window.__frame(t)`) |
| `animaciones/comun.js`, `comun.css`, `iconos.js` | Motor común (tiempos, curvas, registro de cajas para el QA), tokens de marca, fuentes del repo e íconos de lucide |
| `animaciones/capa.html`, `tarjeta.html` | Capa transparente del montaje (aviso fijo, rótulos, subtítulos y tarjeta final) y tarjeta «TOMA PENDIENTE» |
| `guion.py` | Lee los bloques del guion (tiempos y texto de la voz, sin lo que va entre corchetes) |
| `voz.py` | Narración provisoria con ElevenLabs, un archivo por bloque con alineación por palabra (clave solo desde `ELEVENLABS_API_KEY`) |
| `render.py` | Renderiza las animaciones a MP4 1920 × 1080 a 30 fps con Chromium sin interfaz en N procesos. Ancla los tiempos internos a la voz (`anclas.json`) y lee las cifras de G de `docs/metodologia.md` |
| `tomas.json` | Contrato con la grabación: qué archivo va en cada bloque, cómo encaja y su velocidad |
| `montaje.py` | Arma el corte completo con ffmpeg: bloques, tomas en los huecos de E, capa, subtítulos quemados, `.srt`, voz a −14 LUFS y música opcional |
| `qa.py` | Control de calidad: zona segura de 96 px, franja de subtítulos, solapes (también entre la capa y la animación de debajo), tamaño de letra, duración, formato y sonoridad. Hojas de contacto |

## Uso

```sh
export RECLAMO_VIDEO_DIR="D:/work/New folder (2)/trabajo/reclamo-listo-video"   # o --salida en cada paso
python -I scripts/video/voz.py                                  # opcional: narración provisoria
python -I scripts/video/render.py B D E G --palabras "$RECLAMO_VIDEO_DIR/voz"
python -I scripts/video/montaje.py [--musica pista.mp3]
python -I scripts/video/qa.py
python -I scripts/video/render.py D --cuadros 4,12.5,19    # PNG sueltos para revisar una animación
```

Requisitos: Python 3.11 con `playwright` (Chromium), `Pillow` y `numpy`; ffmpeg con libx264. La narración final de Daniel entra con el mismo nombre (`voz/voz_<bloque>.mp3`); con su `.palabras.json` las animaciones y los subtítulos se reajustan solos al volver a correr `render.py` y `montaje.py`.

## Por qué no HyperFrames

Se intentó primero: su CLI exige Node ≥ 22.19 y la máquina tiene 22.12, así que no instala sin cambiar el Node del sistema. Se usó el render mínimo del motor de los videos de divulgación (mismo método: HTML determinista, Chromium sin interfaz en paralelo, registro de cajas para el QA). Medido en esta máquina: unos 0,3 s por cuadro y proceso; con 12 procesos, 20 s de animación (600 cuadros) se renderizan en unos 14 s.
