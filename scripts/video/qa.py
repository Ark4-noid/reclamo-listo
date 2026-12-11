"""Control de calidad del video: mide, no opina.

Uso: python -I scripts/video/qa.py [--salida DIR]

Lee el registro de cajas que dejan render.py (animaciones/<bloque>.registro.jsonl, un registro por cuadro) y
montaje.py (corte/capa.registro.json, uno por tramo de la capa) y el corte terminado. Comprueba:
- zona segura: ninguna caja visible sale del recuadro de 96 px por lado;
- la capa no tapa la app: ningún texto de la capa cruza la caja del teléfono (también con la cámara acercada);
- franja de subtítulos: las animaciones dejan libre la franja inferior (y > 805) para subtítulos y aviso;
- solapes: ningún texto visible (alfa > 0,5) toca otra caja de otro grupo, ni dentro de una animación ni entre la
  capa (subtítulos, aviso, rótulos) y la animación que está debajo en ese momento;
- lectura: tamaño de letra efectivo ≥ 24 px en 1080p;
- cifras de G: en cada cuadro en que se ven, los números dibujados son los de docs/cifras-repositorio.json;
- el corte: duración ≤ 118 s, 1920 × 1080 a 30 fps, H.264 + AAC, sonoridad integrada cerca de −14 LUFS.
Escribe <salida>/qa/qa.json, qa/hoja.jpg (un cuadro por bloque del corte, con la zona segura marcada) y
qa/hoja-animaciones.jpg (cinco cuadros por animación).
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from guion import bloques as leer_bloques  # noqa: E402
from render import ANIMACIONES, FPS, W, H, salida_base  # noqa: E402
from cifras import leer as leer_cifras, para_video as cifras_para_video  # noqa: E402

ZONA = 96
FRANJA_SUB = 805
LETRA_MIN = 24
DUR_MAX = 118
FUENTE = AQUI.parents[1] / "src" / "app" / "fuentes"


def fuente(tam):
    for f in ("C:/Windows/Fonts/arialbd.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"):
        if Path(f).exists():
            return ImageFont.truetype(f, tam)
    return ImageFont.load_default()


def fuera_de_zona(c):
    return c["x"] < ZONA - 0.5 or c["y"] < ZONA - 0.5 or c["x"] + c["w"] > W - ZONA + 0.5 or c["y"] + c["h"] > H - ZONA + 0.5


def cruce(a, b, tol=4):
    ix = min(a["x"] + a["w"], b["x"] + b["w"]) - max(a["x"], b["x"])
    iy = min(a["y"] + a["h"], b["y"] + b["h"]) - max(a["y"], b["y"])
    return ix > tol and iy > tol


def contiene(a, b):
    return a["x"] <= b["x"] + 0.5 and a["y"] <= b["y"] + 0.5 and a["x"] + a["w"] >= b["x"] + b["w"] - 0.5 and a["y"] + a["h"] >= b["y"] + b["h"] - 0.5


def propio(contenedor, caja):
    return caja["g"] == contenedor["id"] or caja["g"].startswith(contenedor["id"] + "-")


def solapes(cajas, alfa=0.5):
    out = []
    vis = [c for c in cajas if c["a"] > alfa]
    for i, a in enumerate(vis):
        for b in vis[i + 1:]:
            if a["g"] == b["g"] or not (a["texto"] or b["texto"]):
                continue
            # un contenedor (forma) que encierra un texto de su propio bloque (grupo igual a su id, o «<id>-algo») no es un solape
            if contiene(a, b) and not a["texto"] and propio(a, b) or contiene(b, a) and not b["texto"] and propio(b, a):
                continue
            if cruce(a, b):
                out.append(f"{a['id']} × {b['id']}")
    return out


def revisar(cajas, franja=False):
    r = {"zona": [], "franja": [], "solapes": solapes(cajas), "letra": []}
    for c in cajas:
        if fuera_de_zona(c):
            r["zona"].append(c["id"])
        if franja and c["y"] + c["h"] > FRANJA_SUB:
            r["franja"].append(c["id"])
        if c["texto"] and c["a"] > 0.5 and c["fs"] < LETRA_MIN:
            r["letra"].append(f"{c['id']} ({c['fs']} px)")
    return r


def acumular(total, r, etiqueta):
    for k, v in r.items():
        for x in v:
            e = total[k].setdefault(x, {"cuadros": 0, "primero": etiqueta})
            e["cuadros"] += 1


def qa_animaciones(salida):
    res = {}
    for bloque, nombre in ANIMACIONES.items():
        reg = salida / "animaciones" / f"{bloque}.registro.jsonl"
        if not reg.exists():
            res[bloque] = {"error": "sin registro: corre render.py"}
            continue
        filas = [json.loads(line) for line in reg.read_text(encoding="utf-8").splitlines() if line.strip()]
        total = {"zona": {}, "franja": {}, "solapes": {}, "letra": {}}
        for f in filas:
            acumular(total, revisar(f["cajas"], franja=True), f"{f['t']:.2f} s")
        res[bloque] = {"cuadros": len(filas), "ms_por_cuadro_max": max(f["ms"] for f in filas),
                       **{k: v for k, v in total.items()}, "ok": not any(total.values())}
    return res


def qa_cifras(salida):
    """G dibuja exactamente las cifras de docs/cifras-repositorio.json, en cada cuadro en que se ven."""
    c = leer_cifras()
    esperado = {"kn-commits": f"{c['commits_main']:,}", "kn-prs": f"{c['prs_fusionados']:,}", "kn-pruebas": f"{c['pruebas']['pasan']:,}"}
    res = {"json": {"calculado": c["calculado"], **esperado}, "distintos": {}, "cuadros_con_cifras": 0}
    info = salida / "animaciones" / "G.tiempos.json"
    reg = salida / "animaciones" / "G.registro.jsonl"
    if not reg.exists() or not info.exists():
        return dict(res, ok=False, error="sin render de G")
    if json.loads(info.read_text(encoding="utf-8")).get("cifras") != cifras_para_video(c):
        res["distintos"]["render"] = "G.tiempos.json no tiene las cifras del JSON: vuelve a correr render.py G"
    for line in reg.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        f = json.loads(line)
        vistos = {x["id"]: x.get("valor") for x in f["cajas"] if x["id"] in esperado}
        if vistos:
            res["cuadros_con_cifras"] += 1
        for k, v in vistos.items():
            if v != esperado[k]:
                e = res["distintos"].setdefault(k, {"dibujado": v, "esperado": esperado[k], "primero": f"{f['t']:.2f} s", "cuadros": 0})
                e["cuadros"] += 1
    res["ok"] = res["cuadros_con_cifras"] > 0 and not res["distintos"]
    return res


def probe(p):
    j = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                                   "format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate,bit_rate,sample_rate",
                                   "-of", "json", str(p)], capture_output=True, text=True).stdout)
    v = next(s for s in j["streams"] if s["codec_type"] == "video")
    a = next((s for s in j["streams"] if s["codec_type"] == "audio"), None)
    return {"duracion_s": round(float(j["format"]["duration"]), 3), "MB": round(int(j["format"]["size"]) / 1e6, 1),
            "video": f"{v['codec_name']} {v['width']}×{v['height']} {v['r_frame_rate']}",
            "audio": f"{a['codec_name']} {int(a.get('bit_rate', 0)) // 1000} kb/s {a['sample_rate']} Hz" if a else None}


def lufs(p):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(p), "-filter_complex", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    i = re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr)
    tp = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", r.stderr)
    return float(i[-1]) if i else None, float(tp[-1]) if tp else None


def qa_corte(salida, bloques):
    corte = salida / "corte"
    # el corte que armó el último montaje (montaje.json), no cualquier MP4 de la carpeta (conviven el respaldo y el v3)
    mj = corte / "montaje.json"
    mp4 = Path(json.loads(mj.read_text(encoding="utf-8"))["video"]) if mj.exists() else None
    if not mp4 or not mp4.exists():
        return {"error": "sin corte: corre montaje.py"}
    res = {"archivo": mp4.name, **probe(mp4)}
    res["dur_ok"] = res["duracion_s"] <= DUR_MAX
    li, tp = lufs(mp4)
    res["LUFS_integrados"], res["pico_dBFS"] = li, tp
    res["sonoridad_ok"] = li is not None and abs(li + 14) <= 1.0 and (tp is None or tp <= -1.0)
    # capa y animación debajo, tramo por tramo
    capa = json.loads((corte / "capa.registro.json").read_text(encoding="utf-8"))
    anim = {}
    for b in bloques:
        reg = salida / "animaciones" / f"{b['id']}.registro.jsonl"
        if b["id"] in ANIMACIONES and reg.exists():
            anim[b["id"]] = (b, [json.loads(line) for line in reg.read_text(encoding="utf-8").splitlines() if line.strip()])
    total = {"zona": {}, "franja": {}, "solapes": {}, "letra": {}}
    for tramo in capa:
        acumular(total, revisar(tramo["cajas"]), f"{tramo['desde']:.2f} s")
        for bid, (b, filas) in anim.items():
            a0, a1 = max(tramo["desde"], b["inicio"]), min(tramo["hasta"], b["fin"])
            if a1 <= a0:
                continue
            for f in filas:
                t = b["inicio"] + f["t"]
                if a0 <= t < a1:
                    capa_c = [dict(c, g="capa:" + c["g"]) for c in tramo["cajas"]]
                    for x in solapes(capa_c + f["cajas"]):
                        if "capa:" in x or any(c["id"] in x for c in tramo["cajas"]):
                            e = total["solapes"].setdefault(f"{bid}: {x}", {"cuadros": 0, "primero": f"{t:.2f} s"})
                            e["cuadros"] += 1
    # nada de la capa tapa la app: cajas del teléfono (con la cámara, en cada clave) que registra montaje.py
    tels = json.loads((corte / "montaje.json").read_text(encoding="utf-8")).get("telefonos", [])
    for tramo in capa:
        for tel in tels:
            if min(tramo["hasta"], tel["hasta"]) <= max(tramo["desde"], tel["desde"]):
                continue
            for c in tramo["cajas"]:
                if c["a"] > 0.5 and any(cruce(c, k) for k in tel["cajas"]):
                    e = total["solapes"].setdefault(f"{tel['bloque']}: {c['id']} tapa el teléfono", {"cuadros": 0, "primero": f"{tramo['desde']:.2f} s"})
                    e["cuadros"] += 1
    res["capa"] = {k: v for k, v in total.items()}
    res["capa_ok"] = not any(total.values())
    montaje = json.loads((corte / "montaje.json").read_text(encoding="utf-8"))
    res["tomas_pendientes"] = montaje["tomas_pendientes"]
    res["subtitulos"] = montaje["subtitulos"]
    return res, mp4


def hoja_corte(mp4, bloques, destino):
    cols, tw, th = 4, 480, 270
    filas = (len(bloques) + cols - 1) // cols
    hoja = Image.new("RGB", (cols * tw + (cols + 1) * 12, filas * (th + 44) + 12), (20, 24, 24))
    d = ImageDraw.Draw(hoja)
    f = fuente(20)
    tmp = destino.parent / "_cuadro.png"
    for k, b in enumerate(bloques):
        t = b["inicio"] + 0.6 * b["dur"]
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{t:.3f}", "-i", str(mp4), "-frames:v", "1", str(tmp)], check=True)
        im = Image.open(tmp).convert("RGB")
        dz = ImageDraw.Draw(im)
        dz.rectangle((ZONA, ZONA, W - ZONA, H - ZONA), outline=(230, 40, 40), width=4)
        x, y = 12 + (k % cols) * (tw + 12), 12 + (k // cols) * (th + 44)
        hoja.paste(im.resize((tw, th), Image.LANCZOS), (x, y))
        d.text((x, y + th + 8), f"{b['id']} · {b['nombre']} · {t:.1f} s".replace(".", ","), fill=(235, 235, 230), font=f)
    tmp.unlink(missing_ok=True)
    hoja.save(destino, quality=90)


def hoja_animaciones(salida, destino):
    tw, th = 384, 216
    filas = []
    for bloque in ANIMACIONES:
        pngs = sorted((salida / "animaciones" / f"_cuadros_{bloque}").glob("f*.png"))
        if pngs:
            filas.append((bloque, pngs[:5]))
    if not filas:
        return
    hoja = Image.new("RGB", (5 * tw + 6 * 10, len(filas) * (th + 40) + 10), (20, 24, 24))
    d = ImageDraw.Draw(hoja)
    f = fuente(18)
    for r, (bloque, pngs) in enumerate(filas):
        for c, p in enumerate(pngs):
            im = Image.open(p).convert("RGB")
            dz = ImageDraw.Draw(im)
            dz.rectangle((ZONA, ZONA, W - ZONA, H - ZONA), outline=(230, 40, 40), width=4)
            dz.line((0, FRANJA_SUB, W, FRANJA_SUB), fill=(40, 120, 230), width=3)
            x, y = 10 + c * (tw + 10), 10 + r * (th + 40)
            hoja.paste(im.resize((tw, th), Image.LANCZOS), (x, y))
            d.text((x, y + th + 6), f"{bloque} · {int(p.stem[1:]) / FPS:.2f} s".replace(".", ","), fill=(235, 235, 230), font=f)
    hoja.save(destino, quality=90)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--salida")
    a = ap.parse_args()
    salida = salida_base(a.salida)
    qa = salida / "qa"
    qa.mkdir(parents=True, exist_ok=True)
    bloques = leer_bloques()
    res = {"animaciones": qa_animaciones(salida), "cifras_g": qa_cifras(salida)}
    corte = qa_corte(salida, bloques)
    if isinstance(corte, tuple):
        res["corte"], mp4 = corte
        hoja_corte(mp4, bloques, qa / "hoja.jpg")
    else:
        res["corte"] = corte
    hoja_animaciones(salida, qa / "hoja-animaciones.jpg")
    res["ok"] = all(v.get("ok") for v in res["animaciones"].values()) and res["cifras_g"]["ok"] and res["corte"].get("dur_ok", False) \
        and res["corte"].get("capa_ok", False) and res["corte"].get("sonoridad_ok", False)
    (qa / "qa.json").write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(res, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
