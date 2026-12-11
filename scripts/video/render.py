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
- Escenas con teléfono (C1 a C4): las tomas reales que nombra tomas.json («escena» y «tomas») se pasan a cuadros JPG
  a 30 fps (con su velocidad) y la página las dibuja dentro del marco 3D (window.TOMAS). Si una toma falta, el teléfono
  muestra «Toma pendiente». La caja de la pantalla queda en el registro para el QA de la capa.
- Activos generados (seda de luz y su bucle, ticket 3D, objetos de papel): --activos, RECLAMO_ACTIVOS_DIR o
  <salida>/../reclamo-listo-diseno/activos. Lo que falte se reemplaza por el plan B en CSS de cada página.
"""
import argparse
import json
import math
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
    "C1": "c1-pedir",
    "C2": "c2-agentes",
    "C3": "c3-aprobar",
    "C4": "c4-resultado",
    "D": "d-por-dentro",
    "E": "e-cinco-caminos",
    "G": "g-como-lo-hicimos",
    "H": "h-cierre",
}
OBJETOS = {"boleta": "objeto-1-boleta.png", "pase": "objeto-2-pase.png", "estado": "objeto-3-estado-cuenta.png",
           "suscripcion": "objeto-4-suscripcion.png", "falla": "objeto-5-falla.png"}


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


def init_script(tiempos, cifras, extra=None):
    out = ("window.ANIM_T = " + json.dumps(tiempos) + ";\n"
           "window.CIFRAS = " + json.dumps(cifras, ensure_ascii=False) + ";\n")
    for k, v in (extra or {}).items():
        out += f"window.{k} = " + json.dumps(v, ensure_ascii=False) + ";\n"
    return out


def uri_dir(p):
    return Path(p).resolve().as_uri() + "/"


def ffmpeg(args):
    r = subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"] + args, capture_output=True, text=True)
    if r.returncode:
        sys.exit("ffmpeg falló: " + " ".join(map(str, args))[:600] + "\n" + r.stderr[-1500:])


def dur_media(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def activos(arg, salida):
    """Activos generados que existen (URI de archivo), con los cuadros del bucle de luz en caché. Lo que falta es None:
    cada página usa entonces su plan B en CSS."""
    d = Path(arg or os.environ.get("RECLAMO_ACTIVOS_DIR") or salida.parent / "reclamo-listo-diseno" / "activos")
    f = lambda rel: (d / rel).resolve().as_uri() if (d / rel).is_file() else None  # noqa: E731
    act = {"dir": str(d), "seda": f("1-seda-luz/seda-luz.png"), "ticket": f("2-ticket-3d/ticket.png"),
           "objetos": {k: f(f"3-objetos-papel/{v}") for k, v in OBJETOS.items()}, "seda_bucle": None}
    bucle = d / "1-seda-luz" / "seda-luz-bucle.mp4"
    if bucle.is_file():
        cache = salida / "animaciones" / "_activos" / "seda"
        marca = cache / "fuente.txt"
        firma = f"{bucle.stat().st_size}:{bucle.stat().st_mtime_ns}"
        if not marca.exists() or marca.read_text(encoding="utf-8") != firma:
            shutil.rmtree(cache, ignore_errors=True)
            cache.mkdir(parents=True)
            ffmpeg(["-i", str(bucle), "-vf", "fps=30,scale=1280:720", "-q:v", "3", str(cache / "s%05d.jpg")])
            marca.write_text(firma, encoding="utf-8")
        act["seda_bucle"] = {"base": uri_dir(cache), "n": len(list(cache.glob("s*.jpg")))}
    faltan = [k for k in ("seda", "ticket") if not act[k]] + [k for k, v in act["objetos"].items() if not v]
    print(f"activos en {d}: " + ("todos" if not faltan else "faltan " + ", ".join(faltan) + " (plan B en CSS)") +
          (", con bucle de luz" if act["seda_bucle"] else ""))
    return act


def bloque_guion(bloque):
    sys.path.insert(0, str(AQUI))
    from guion import bloques
    return next(b for b in bloques() if b["id"] == bloque)


def tomas_de_escena(bloque, tomas_dir, salida):
    """Cuadros JPG (30 fps, con su velocidad) de cada toma real que la escena pone en un teléfono (tomas.json)."""
    conf = json.loads((AQUI / "tomas.json").read_text(encoding="utf-8"))["bloques"].get(bloque, {})
    pieza = next((p for p in conf.get("piezas", []) if p.get("escena") == bloque), None)
    if not pieza:
        return {}, {}, {}
    dur = pieza.get("duracion_escena") or bloque_guion(bloque)["dur"]
    out, faltan, vels = {}, {}, {}
    for clave, tm in pieza.get("tomas", {}).items():
        src = Path(tomas_dir) / tm["archivo"]
        if not src.is_file():
            faltan[clave] = "tomas/" + tm["archivo"]
            continue
        desde = tm.get("desde", 0)
        vel = tm.get("velocidad", 1)
        if vel == "ajustar":   # la toma entera cabe en la escena, redondeado hacia arriba a 0,1
            vel = max(1.0, math.ceil((dur_media(src) - desde) / dur * 10 - 1e-6) / 10)
        d = salida / "animaciones" / f"_toma_{bloque}_{clave}"
        shutil.rmtree(d, ignore_errors=True)
        d.mkdir(parents=True)
        ffmpeg(["-ss", f"{desde:.3f}", "-i", str(src), "-vf", f"setpts=(PTS-STARTPTS)/{vel},fps={FPS}",
                "-frames:v", str(math.ceil(dur * FPS) + 1), "-q:v", "2", str(d / "t%05d.jpg")])
        out[clave] = {"base": uri_dir(d), "n": len(list(d.glob("t*.jpg"))), "archivo": tm["archivo"], "velocidad": vel,
                      "camara": tm.get("camara")}
        vels[clave] = vel
    return out, faltan, vels


def huecos_con_toma(tomas_dir):
    """Caminos de E con su toma real presente: los demás se quedan con la animación (plan B del guion)."""
    conf = json.loads((AQUI / "tomas.json").read_text(encoding="utf-8"))["bloques"].get("E", {})
    out = []
    for k, h in conf.get("huecos", {}).items():
        archivo = h if isinstance(h, str) else h["archivo"]
        if (Path(tomas_dir) / archivo).is_file():
            out.append(k)
    return out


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


def renderizar(bloque, a, cifras, act):
    nombre = ANIMACIONES[bloque]
    html = ANIM_DIR / f"{nombre}.html"
    tiempos, fuente = tiempos_anclados(bloque, a.palabras)
    salida = salida_base(a.salida)
    base = salida / "animaciones"
    base.mkdir(parents=True, exist_ok=True)
    tomas_dir = Path(a.tomas) if a.tomas else salida / "tomas"
    tomas, faltan, vels = tomas_de_escena(bloque, tomas_dir, salida)
    extra = {"ACTIVOS": act, "TOMAS": tomas, "TOMAS_FALTAN": faltan}
    if bloque == "E":
        extra["HUECOS_CON_TOMA"] = huecos_con_toma(tomas_dir)
    if bloque == "C1":   # el «prompt» de C1: la nota de voz o, en el plan B, el relato que escribe la grabación
        pieza = next(p for p in json.loads((AQUI / "tomas.json").read_text(encoding="utf-8"))["bloques"]["C1"]["piezas"]
                     if p.get("escena") == "C1")
        extra["PROMPT"] = {"modo": pieza.get("prompt", "voz"),
                           "relato": (RAIZ / "demo" / "mx" / "relato.txt").read_text(encoding="utf-8").strip()}
    if bloque == "H":
        extra["FINAL"] = json.loads((AQUI / "tomas.json").read_text(encoding="utf-8"))["final"]
    init = init_script(tiempos, cifras, extra)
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
            "huecos": huecos_de(registros), "pantallas": pantallas_de(registros),
            "tomas": {k: {"archivo": v["archivo"], "velocidad": v["velocidad"], "cuadros": v["n"]} for k, v in tomas.items()},
            "tomas_faltan": faltan, "velocidad": max(vels.values()) if vels else 1,
            "activos": {k: bool(v) for k, v in act.items() if k in ("seda", "ticket", "seda_bucle")}}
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


def pantallas_de(registros):
    """Tramos en que se ve la pantalla de un teléfono, con la caja que la cubre (unión de sus cuadros)."""
    out = []
    for r in registros:
        for i, c in enumerate(r.get("pantallas") or []):
            while len(out) <= i:
                out.append(None)
            e = out[i]
            if e is None:
                out[i] = {"desde": r["t"], "hasta": r["t"] + 1 / FPS, "x": c["x"], "y": c["y"], "x2": c["x"] + c["w"], "y2": c["y"] + c["h"]}
                continue
            e["hasta"] = r["t"] + 1 / FPS
            e["x"], e["y"] = min(e["x"], c["x"]), min(e["y"], c["y"])
            e["x2"], e["y2"] = max(e["x2"], c["x"] + c["w"]), max(e["y2"], c["y"] + c["h"])
    return [{"desde": round(e["desde"], 3), "hasta": round(e["hasta"], 3), "x": e["x"], "y": e["y"],
             "w": round(e["x2"] - e["x"], 1), "h": round(e["y2"] - e["y"], 1)} for e in out if e]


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
    ap.add_argument("--tomas", help="carpeta de las tomas reales (por defecto <salida>/tomas)")
    ap.add_argument("--activos", help="carpeta de los activos generados (seda de luz, ticket 3D, objetos de papel)")
    ap.add_argument("--cuadros", help="instantes sueltos en segundos, separados por comas: solo PNG")
    ap.add_argument("--conservar-cuadros", action="store_true")
    ap.add_argument("--cifras-guardadas", action="store_true", help="G con el último docs/cifras-repositorio.json")
    a = ap.parse_args()
    cifras = cifras_repositorio(a.cifras_guardadas) if "G" in a.bloques else {}
    act = activos(a.activos, salida_base(a.salida))
    for bloque in a.bloques:
        renderizar(bloque, a, cifras, act)


if __name__ == "__main__":
    main()
