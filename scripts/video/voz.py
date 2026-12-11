"""Narración provisoria con ElevenLabs: un archivo por bloque del guion, con su alineación por palabra.

Uso: python -I scripts/video/voz.py [--salida DIR] [--bloques B,D] [--rehacer]

- El texto es solo el de la columna «Voz» del guion, sin lo que va entre corchetes (guion.py).
- La clave se lee solo de ELEVENLABS_API_KEY; nunca se imprime ni se escribe. Sin clave, el script avisa y
  termina sin error: el montaje sigue sin voz y con subtítulos.
- Voz «Antonio» (la de los otros videos) con el endpoint with-timestamps. Si la toma no cabe en su bloque
  (deja menos de MARGEN s libres), se repite una vez a mayor velocidad (máximo 1,2).
- Salida en <salida>/voz/: voz_<bloque>.mp3, voz_<bloque>.alineacion.json (por carácter, la de ElevenLabs) y
  voz_<bloque>.palabras.json ({"bloque", "duracion", "inicio_en_bloque", "velocidad", "palabras": [{"w", "start", "end"}]}).
  Los tiempos de palabras son relativos al archivo; el montaje lo coloca en inicio_en_bloque.
"""
import argparse
import base64
import json
import os
import subprocess
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from guion import bloques  # noqa: E402
from render import salida_base  # noqa: E402

VOZ_ID = "htFfPSZGJwjBv1CL0aMD"   # «Antonio», biblioteca de ElevenLabs
MODELO = "eleven_v4"
AJUSTES = {"stability": 0.5, "similarity_boost": 0.85, "style": 0.15, "use_speaker_boost": True}
INICIO_EN_BLOQUE = 0.25   # s de aire antes de la voz en cada bloque (menos si la toma es justa)
MARGEN = 0.45             # s que deberían quedar libres al final del bloque; si no, se pide más velocidad


def inicio_en_bloque(dur_voz, dur_bloque):
    """Aire antes de la voz: 0,25 s, o la mitad de lo que sobra si la toma es justa (mínimo 0,05 s)."""
    return round(max(0.05, min(INICIO_EN_BLOQUE, (dur_bloque - dur_voz) / 2)), 3)


def tts(texto, velocidad, clave):
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{VOZ_ID}/with-timestamps?output_format=mp3_44100_128"
    cuerpo = {"text": texto, "model_id": MODELO, "language_code": "es",
              "voice_settings": dict(AJUSTES, speed=velocidad)}
    req = urllib.request.Request(url, data=json.dumps(cuerpo).encode(), headers={"xi-api-key": clave, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.loads(r.read())


def palabras(al):
    """Cada palabra va del primer al último carácter alfanumérico (la puntuación queda pegada al texto)."""
    out, cur = [], None
    for c, a, b in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        if c.isspace():
            if cur:
                out.append(cur)
            cur = None
            continue
        if cur is None:
            cur = {"w": "", "start": None, "end": None}
        cur["w"] += c
        if c.isalnum():
            if cur["start"] is None:
                cur["start"] = a
            cur["end"] = b
    if cur:
        out.append(cur)
    return [{"w": w["w"], "start": round(w["start"], 3), "end": round(w["end"], 3)} for w in out if w["start"] is not None]


def duracion(mp3):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp3)],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--salida")
    ap.add_argument("--bloques", help="ids separados por comas (por defecto, todos)")
    ap.add_argument("--rehacer", action="store_true")
    a = ap.parse_args()
    clave = os.environ.get("ELEVENLABS_API_KEY")
    if not clave:
        print("sin ELEVENLABS_API_KEY: no hay narración provisoria; el montaje va sin voz y con subtítulos")
        return
    dest = salida_base(a.salida) / "voz"
    dest.mkdir(parents=True, exist_ok=True)
    elegidos = set(a.bloques.split(",")) if a.bloques else None
    resumen = []
    for b in bloques():
        if elegidos and b["id"] not in elegidos or not b["voz"]:
            continue
        mp3 = dest / f"voz_{b['id']}.mp3"
        pal = dest / f"voz_{b['id']}.palabras.json"
        if pal.exists() and mp3.exists() and not a.rehacer:
            info = json.loads(pal.read_text(encoding="utf-8"))
            info["inicio_en_bloque"] = inicio_en_bloque(info["duracion"], b["dur"])
            pal.write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8")
            resumen.append((b["id"], info["duracion"], b["dur"], info["velocidad"], "guardada"))
            continue
        cabe = b["dur"] - INICIO_EN_BLOQUE - MARGEN
        velocidad = 1.0
        for _ in range(2):
            data = tts(b["voz"], velocidad, clave)
            mp3.write_bytes(base64.b64decode(data["audio_base64"]))
            d = duracion(mp3)
            if d <= cabe or velocidad >= 1.2:
                break
            velocidad = round(min(1.2, velocidad * d / cabe + 0.02), 2)
        al = data.get("alignment")
        (dest / f"voz_{b['id']}.alineacion.json").write_text(json.dumps(al, ensure_ascii=False), encoding="utf-8")
        info = {"bloque": b["id"], "texto": b["voz"], "duracion": round(d, 3), "inicio_en_bloque": inicio_en_bloque(d, b["dur"]),
                "velocidad": velocidad, "voz": f"ElevenLabs {MODELO}, Antonio", "palabras": palabras(al)}
        pal.write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8")
        resumen.append((b["id"], round(d, 2), b["dur"], velocidad, "nueva"))
    for bid, d, slot, v, estado in resumen:
        aviso = "" if d <= slot - INICIO_EN_BLOQUE - MARGEN else ("  ← justa" if d <= slot - 0.1 else "  ← NO CABE")
        print(f"{bid:3} voz {d:5.2f} s en un bloque de {slot} s (velocidad {v}, {estado}){aviso}")


if __name__ == "__main__":
    main()
