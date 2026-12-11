"""Lee los bloques del guion (docs/video/guion.md, tabla de la sección 3): una sola fuente para la voz y los subtítulos.

Como módulo: bloques() → [{"id", "nombre", "inicio", "fin", "dur", "imagen", "voz"}], con los tiempos en segundos.
Como script: imprime la tabla con las palabras por bloque y su ritmo.
"""
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
GUION = RAIZ / "docs" / "video" / "guion.md"


def _seg(mmss):
    m, s = mmss.strip().split(":")
    return int(m) * 60 + int(s)


def texto_voz(celda):
    """Solo lo que se dice: lo que va entre «», sin lo que va entre corchetes."""
    sin_corchetes = re.sub(r"\[[^\]]*\]", "", celda)
    partes = re.findall(r"«([^»]*)»", sin_corchetes)
    return " ".join(p.strip() for p in partes).strip()


def bloques(ruta=GUION):
    out = []
    for linea in Path(ruta).read_text(encoding="utf-8").splitlines():
        m = re.match(r"^\|\s*(\d+:\d\d)[–-](\d+:\d\d)\s*\|\s*\*\*([A-Z]\d?)\s*·\s*([^*]+)\*\*\s*\|(.*)\|(.*)\|\s*$", linea)
        if not m:
            continue
        ini, fin = _seg(m.group(1)), _seg(m.group(2))
        out.append({"id": m.group(3), "nombre": m.group(4).strip(), "inicio": ini, "fin": fin, "dur": fin - ini,
                    "imagen": m.group(5).strip(), "voz": texto_voz(m.group(6))})
    if not out:
        sys.exit(f"no encontré bloques en {ruta}")
    for a, b in zip(out, out[1:]):
        if a["fin"] != b["inicio"]:
            sys.exit(f"el guion tiene un hueco o un solape entre {a['id']} y {b['id']}")
    return out


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    total = 0
    for b in bloques():
        n = len(b["voz"].split())
        total += n
        print(f"{b['id']:3} {b['inicio']:4}–{b['fin']:4} s  {b['dur']:3} s  {n:3} palabras  {n / b['dur']:.2f} p/s  {b['voz']}")
    print("total", total, "palabras")
