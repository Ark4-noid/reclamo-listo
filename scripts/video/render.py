"""Renderiza una animación del video (HTML determinista) a MP4 de 1920 × 1080 a 30 fps.

Uso:
  python -I scripts/video/render.py B D E G [--workers 12] [--palabras DIR] [--salida DIR]
  python -I scripts/video/render.py D --cuadros 3.5,11,18      (solo PNG de esos instantes, para revisar)

- Cada animación es una página de scripts/video/animaciones/ que expone window.__frame(t) (ver comun.js).
- Los tiempos internos se anclan a la voz: si en --palabras hay un voz_<bloque>.palabras.json (lo escribe
  voz.py), cada ancla de anclas.json toma el inicio de su palabra más su desfase. Sin alineación se usan
  los valores por defecto de cada HTML. Los tiempos usados quedan en animaciones/<bloque>.tiempos.json.
- Las cifras de G se calculan al renderizar (cifras.py: git, gh y Vitest) y se guardan en docs/cifras-repositorio.json,
  que también alimenta docs/metodologia.md. --cifras-guardadas usa el último cálculo sin recalcular.
- N procesos de Chromium sin interfaz; el proceso k dibuja los cuadros n ≡ k (mód N). Cada cuadro deja su
  registro de cajas (QA de solapes, zona segura y tamaño de letra) en animaciones/<bloque>.registro.jsonl.
- Salida: <salida>/animaciones/<bloque>-<nombre>.mp4. La carpeta de salida es --salida, o la variable
  RECLAMO_VIDEO_DIR, o video-salida/ en la raíz del repositorio (ignorada por git).
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
import unicodedata
from multiprocessing import Process
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[1]
ANIM_DIR = AQUI / "animaciones"
FPS = 30
W, H = 1920, 1080
ANIMACIONES = {
    "B": "b-promesa",
    "C2": "c2-agentes",
    "C3": "c3-ley",
    "D": "d-por-dentro",
    "E": "e-cinco-caminos",
    "G": "g-como-lo-hicimos",
}


def salida_base(arg):
    return Path(arg or os.environ.get("RECLAMO_VIDEO_DIR") or RAIZ / "video-salida")


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]", "", s)


def cifras_repositorio(guardadas=False):
    """Cifras que cuenta G: se calculan en el momento (cifras.py) y quedan en docs/cifras-repositorio.json,
    la misma fuente que reescribe la línea de cifras de docs/metodologia.md."""
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import cifras
    c = cifras.leer() if guardadas else cifras.calcular()
    print(f"cifras al {c['calculado']}: {c['commits_main']} commits, {c['prs_fusionados']} PR, {c['pruebas']['pasan']} pruebas")
    return cifras.para_video(c)

def tiempos_anclados(bloque, palabras_dir):
    """Tiempos de la animación anclados a las palabras de la voz del bloque (relativos al inicio del bloque)."""
    anclas = json.loads((AQUI / "anclas.json").read_text(encoding="utf-8")).get(bloque, {})
    if not palabras_dir:
        return {}, "por defecto (sin alineación)"
    f = Path(palabras_dir) / f"voz_{bloque}.palabras.json"
    if not f.exists():
        return {}, f"por defecto (no existe {f.name})"
    pal = json.loads(f.read_text(encoding="utf-8"))
    offset = pal.get("inicio_en_bloque", 0.0)
    ws = pal["palabras"]
    out = {}
    for clave, a in anclas.items():
        if clave.startswith("_"):
            continue
        hits = [w for w in ws if norm(w["w"]) == norm(a["palabra"])]
        k = a.get("vez", 1) - 1
        if len(hits) <= k:
            print(f"  aviso: {bloque}.{clave}: no está la palabra «{a['palabra']}»; queda el valor por defecto")
            continue
        out[clave] = round(offset + hits[k]["start"] + a.get("desfase", 0.0), 3)
    return out, f"alineación de {f.name}"


def init_script(tiempos, cifras):
    return ("window.ANIM_T = " + json.dumps(tiempos) + ";\n"
            "window.CIFRAS = " + json.dumps(cifras, ensure_ascii=False) + ";\n")


def abrir(p, html, init):
    exe = os.environ.get("CHROMIUM_EXE")
    b = p.chromium.launch(**({"executable_path": exe} if exe else {}))
    pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
    errores = []
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.set_default_timeout(120000)
    pg.add_init_script(init)
    pg.goto(html.as_uri())
    pg.wait_for_function("window.__ready === true", polling=100)
    return b, pg, errores


def worker(k, idx, html, init, cuadros):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p, open(cuadros / f"log_{k:02d}.jsonl", "w", encoding="utf-8") as log:
        b, pg, errores = abrir(p, html, init)
        for i in idx:
            r = pg.evaluate(f"window.__frame({i / FPS!r})")
            pg.screenshot(path=str(cuadros / f"f{i:05d}.png"))
            r["n"] = i
            log.write(json.dumps(r, ensure_ascii=False) + "\n")
        b.close()
        if errores:
            raise SystemExit(f"errores JS: {errores}")


def cuadros_sueltos(html, init, instantes, destino):
    from playwright.sync_api import sync_playwright
    destino.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b, pg, errores = abrir(p, html, init)
        for t in instantes:
            r = pg.evaluate(f"window.__frame({t!r})")
            png = destino / f"{html.stem}_{t:06.2f}.png"
            pg.screenshot(path=str(png))
            print(png, json.dumps(r["cajas"], ensure_ascii=False)[:400])
        b.close()
        if errores:
            sys.exit(f"errores JS: {errores}")


def renderizar(bloque, a, cifras):
    nombre = ANIMACIONES[bloque]
    html = ANIM_DIR / f"{nombre}.html"
    tiempos, fuente = tiempos_anclados(bloque, a.palabras)
    init = init_script(tiempos, cifras)
    base = salida_base(a.salida) / "animaciones"
    base.mkdir(parents=True, exist_ok=True)
    if a.cuadros:
        cuadros_sueltos(html, init, [float(x) for x in a.cuadros.split(",")], base / "revision")
        return None
    # la duración la declara la propia página
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b, pg, _ = abrir(p, html, init)
        dur = pg.evaluate("window.ANIM_DUR")
        b.close()
    n = round(dur * FPS)
    # lo anterior se borra antes de empezar: si este render falla, montaje.py y qa.py no usan un video o un registro viejos
    for viejo in [*base.glob(f"{bloque}-*.mp4"), base / f"{bloque}.registro.jsonl", base / f"{bloque}.tiempos.json"]:
        viejo.unlink(missing_ok=True)
    cuadros = base / f"_cuadros_{bloque}"
    shutil.rmtree(cuadros, ignore_errors=True)
    cuadros.mkdir()
    t0 = time.time()
    todos = list(range(n))
    ps = [Process(target=worker, args=(k, todos[k::a.workers], html, init, cuadros)) for k in range(a.workers)]
    for pr in ps:
        pr.start()
    for pr in ps:
        pr.join()
    if any(pr.exitcode for pr in ps):
        sys.exit(f"{bloque}: falló un worker")
    seg = time.time() - t0
    mp4 = base / f"{bloque}-{nombre}.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", str(cuadros / "f%05d.png"),
                    "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-pix_fmt", "yuv420p", "-r", str(FPS),
                    "-movflags", "+faststart", str(mp4)], check=True)
    registros = []
    for f in sorted(cuadros.glob("log_*.jsonl")):
        registros += [json.loads(line) for line in f.read_text(encoding="utf-8").splitlines() if line.strip()]
    registros.sort(key=lambda r: r["n"])
    (base / f"{bloque}.registro.jsonl").write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in registros) + "\n",
                                                  encoding="utf-8")
    info = {"bloque": bloque, "html": html.name, "dur": dur, "cuadros": n, "tiempos": tiempos, "fuente_tiempos": fuente,
            "render_s": round(seg, 1), "workers": a.workers, "s_por_cuadro_por_worker": round(seg * a.workers / n, 3),
            "huecos": huecos_de(registros)}
    if bloque == "G":   # con qué cifras se dibujó G: montaje.py y qa.py lo comparan con docs/cifras-repositorio.json
        info["cifras"] = cifras
    (base / f"{bloque}.tiempos.json").write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8")
    # se conservan algunos cuadros para la hoja de QA; el resto se borra
    if not a.conservar_cuadros:
        guardar = {round(dur * FPS * f) for f in (0.15, 0.35, 0.55, 0.75, 0.95)}
        for png in cuadros.glob("f*.png"):
            if int(png.stem[1:]) not in guardar:
                png.unlink()
    print(f"{bloque}: {n} cuadros en {seg:.1f} s con {a.workers} workers "
          f"({info['s_por_cuadro_por_worker']} s por cuadro y worker) → {mp4}")
    return info


def huecos_de(registros):
    """Ventana y rectángulo de cada hueco (lo usa montaje.py para poner la toma real encima)."""
    out = {}
    for r in registros:
        for h in r.get("huecos") or []:
            if not h.get("activo"):
                continue
            e = out.setdefault(h["id"], {"id": h["id"], "x": h["x"], "y": h["y"], "w": h["w"], "h": h["h"],
                                         "desde": r["t"], "hasta": r["t"]})
            e["hasta"] = r["t"] + 1 / FPS
    return sorted(out.values(), key=lambda h: h["desde"])


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("bloques", nargs="+", choices=sorted(ANIMACIONES))
    ap.add_argument("--workers", type=int, default=min(12, os.cpu_count() or 4))
    ap.add_argument("--palabras", help="carpeta con voz_<bloque>.palabras.json (de voz.py)")
    ap.add_argument("--salida")
    ap.add_argument("--cuadros", help="instantes sueltos en segundos, separados por comas: solo PNG")
    ap.add_argument("--conservar-cuadros", action="store_true")
    ap.add_argument("--cifras-guardadas", action="store_true", help="G con el último docs/cifras-repositorio.json")
    a = ap.parse_args()
    cifras = cifras_repositorio(a.cifras_guardadas) if "G" in a.bloques else {}
    for bloque in a.bloques:
        renderizar(bloque, a, cifras)


if __name__ == "__main__":
    main()
