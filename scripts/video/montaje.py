"""Montaje reproducible del corte completo (guion de 1:55) con ffmpeg.

Uso: python -I scripts/video/montaje.py [--salida DIR] [--tomas DIR] [--voz DIR] [--musica archivo] [--nombre reclamo-listo-respaldo]

Entradas (todas dentro de <salida>, que es --salida, RECLAMO_VIDEO_DIR o video-salida/):
- docs/video/guion.md: bloques, tiempos y el texto de la voz (subtítulos).
- scripts/video/tomas.json: qué toma va en cada bloque. Las tomas se buscan en --tomas (por defecto <salida>/tomas).
  Si falta una, entra una tarjeta «TOMA PENDIENTE: <bloque>» con la duración correcta.
- animaciones/<bloque>-*.mp4 y <bloque>.tiempos.json (de render.py), con los huecos de E.
- voz/voz_<bloque>.mp3 y .palabras.json (de voz.py o la narración final con el mismo nombre). Sin voz, el corte va
  sin narración y con subtítulos repartidos en el bloque.
Capas: video base por bloque → animaciones y tomas en los huecos → aviso fijo, rótulos, subtítulos y tarjeta final
(capa.html, transparente) → audio (voz a −14 LUFS integrados, sonido de las tomas, música opcional 18 dB debajo).
Salida en <salida>/corte/: <nombre>.mp4 (H.264 + AAC 192 kb/s), reclamo-listo.srt, montaje.json y capa.registro.json.
"""
import argparse
import json
import math
import re
import shutil
import subprocess
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from guion import bloques as leer_bloques  # noqa: E402
from render import ANIM_DIR, FPS, W, H, abrir, salida_base  # noqa: E402
from cifras import leer as leer_cifras, para_video as cifras_para_video  # noqa: E402

PAPEL = "0xF7F5F0"
SUPERFICIE_2 = "0xEFECE4"
ZONA = 96
# Teléfono a la izquierda, al 92 % del alto del cuadro (994 px, y 43–1037, x ≈ 190–650). La columna derecha
# (x 780–1824) queda para la tarjeta de C2, la toma del buzón en C4 y los subtítulos; el aviso va abajo a la derecha.
TEL = {"cx": 420, "alto": 994}
COLUMNA = {"x": 780, "w": 1044}
DERECHA = {"x": COLUMNA["x"], "y": 190, "w": COLUMNA["w"], "h": 600}
CHARS = {"abajo": 80, "derecha": 70}       # caracteres por subtítulo (dos renglones)
VOZ_LUFS, APP_LUFS, MUSICA_LUFS = -14, -24, -32


def ff(args, **kw):
    r = subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"] + args, capture_output=True, text=True, **kw)
    if r.returncode:
        sys.exit("ffmpeg falló:\n" + " ".join(map(str, args))[:2000] + "\n" + r.stderr[-3000:])
    return r


def dur_media(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def tiene_audio(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", str(p)],
                       capture_output=True, text=True)
    return bool(r.stdout.strip())


# ---------- PNG con Chromium (tarjetas y capa) ----------
def pngs(html, init, instantes, destino, transparente=False):
    from playwright.sync_api import sync_playwright
    regs = []
    with sync_playwright() as p:
        b, pg, errores = abrir(p, ANIM_DIR / html, init)
        for k, t in enumerate(instantes):
            r = pg.evaluate(f"window.__frame({t!r})")
            png = destino(k)
            pg.screenshot(path=str(png), omit_background=transparente)
            r["k"] = k
            regs.append(r)
        b.close()
        if errores:
            sys.exit(f"errores JS en {html}: {errores}")
    return regs


def tarjeta_pendiente(bloque, archivo, tmp):
    png = tmp / f"pendiente_{bloque['id']}_{Path(archivo).stem}.png"
    imagen = re.sub(r"[*`«»]", "", bloque["imagen"])
    init = "window.TARJETA = " + json.dumps({"bloque": f"{bloque['id']} · {bloque['nombre']}", "archivo": archivo,
                                              "imagen": imagen}, ensure_ascii=False) + ";"
    pngs("tarjeta.html", init, [0], lambda k: png)
    return png


# ---------- video por bloque ----------
def filtro_encaje(encaje, ancho=W, alto=H):
    if encaje == "llenar":
        return f"scale={ancho}:{alto}:force_original_aspect_ratio=increase,crop={ancho}:{alto},setsar=1"
    if encaje == "telefono":
        return (f"scale=800:{TEL['alto']}:force_original_aspect_ratio=decrease,setsar=1,"
                f"pad={W}:{H}:{TEL['cx']}-iw/2:({H}-{TEL['alto']})/2+({TEL['alto']}-ih)/2:color={PAPEL}")
    if encaje == "telefono_solo":   # solo el teléfono escalado, para ponerlo sobre un fondo animado
        return f"scale=800:{TEL['alto']}:force_original_aspect_ratio=decrease,setsar=1"
    if encaje == "derecha":
        return (f"scale={DERECHA['w']}:{DERECHA['h']}:force_original_aspect_ratio=decrease,setsar=1,"
                f"pad={DERECHA['w']}:{DERECHA['h']}:(ow-iw)/2:(oh-ih)/2:color={PAPEL}")
    # contener
    return (f"scale={W - 2 * ZONA}:{H - 2 * ZONA}:force_original_aspect_ratio=decrease,setsar=1,"
            f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color={PAPEL}")


def rect_telefono(archivo):
    """Caja del teléfono en el cuadro (x, y, w, h), según el tamaño de la toma (o 780 × 1688 si falta)."""
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                            "-of", "csv=p=0", str(archivo)], capture_output=True, text=True)
        w0, h0 = (int(x) for x in r.stdout.strip().split(","))
    except (ValueError, OSError):
        w0, h0 = 780, 1688
    esc = min(800 / w0, TEL["alto"] / h0)
    w, h = round(w0 * esc), round(h0 * esc)
    return {"x": TEL["cx"] - w // 2, "y": (H - TEL["alto"]) // 2 + (TEL["alto"] - h) // 2, "w": w, "h": h}


def expr_camara(claves, eje):
    """Expresión de ffmpeg (variable `on`, cuadro de salida) que interpola con suavidad el eje de las claves de cámara."""
    t = f"(on/{FPS})"
    ks = sorted(claves, key=lambda k: k["t"])
    e = f"{ks[-1][eje]}"
    for a, b in reversed(list(zip(ks, ks[1:]))):
        d = max(b["t"] - a["t"], 1e-3)
        p = f"min(max(({t}-{a['t']})/{d},0),1)"
        tramo = f"({a[eje]}+({b[eje]}-{a[eje]})*{p}*{p}*(3-2*{p}))"
        e = f"if(lt({t},{b['t']}),{tramo},{e})"
    return f"if(lt({t},{ks[0]['t']}),{ks[0][eje]},{e})"


def filtro_camara(claves, ancho=W, alto=H):
    """Acercamiento de cámara sobre el cuadro ya compuesto: cada clave da el rectángulo visible {t, x, y, w} (16:9).

    perspective (sense=source, eval=frame) lleva ese rectángulo a las esquinas del cuadro con interpolación subpíxel,
    así el movimiento no tiembla como zoompan. El contenido de la app no se toca: solo se ve más grande."""
    for k in claves:
        k["h"] = round(k["w"] * alto / ancho, 3)
    x, y, w, h = (expr_camara(claves, e) for e in ("x", "y", "w", "h"))
    pts = [(x, y), (f"{x}+{w}", y), (x, f"{y}+{h}"), (f"{x}+{w}", f"{y}+{h}")]
    return "perspective=" + ":".join(f"x{i}='{px}':y{i}='{py}'" for i, (px, py) in enumerate(pts)) + ":interpolation=cubic:eval=frame"


def caja_vista(caja, k, ancho=W):
    """Dónde queda una caja del lienzo (de `ancho` px, en el origen del cuadro) con la cámara en la clave k."""
    z = ancho / k["w"]
    return {"x": round((caja["x"] - k["x"]) * z, 1), "y": round((caja["y"] - k["y"]) * z, 1),
            "w": round(caja["w"] * z, 1), "h": round(caja["h"] * z, 1)}


def entrada_pieza(archivo, tomas, desde, dur, vel, encaje, bloque, tmp, pendientes):
    """Devuelve (args de entrada, cadena de filtro sin etiquetas) para una pieza de dur segundos ya encajada."""
    src = tomas / archivo
    if not src.exists():
        pendientes.append({"bloque": bloque["id"], "archivo": archivo, "duracion": round(dur, 2)})
        png = tarjeta_pendiente(bloque, archivo, tmp)
        return (["-loop", "1", "-framerate", str(FPS), "-t", f"{dur:.3f}", "-i", str(png)],
                f"fps={FPS},{filtro_encaje(encaje)},trim=duration={dur:.3f},format=yuv420p")
    f = (f"setpts=(PTS-STARTPTS)/{vel},fps={FPS},{filtro_encaje(encaje)},"
         f"tpad=stop_mode=clone:stop_duration={dur:.3f},trim=duration={dur:.3f},format=yuv420p")
    return ["-ss", f"{desde:.3f}", "-i", str(src)], f


def segmento(bloque, conf, ctx):
    """Video sin audio de un bloque, con su duración exacta. Registra el audio de sus tomas en ctx['audio']."""
    tmp, tomas = ctx["tmp"], ctx["tomas"]
    tmp_seg = tmp / f"seg_{bloque['id']}.mp4"
    n = round(bloque["dur"] * FPS)
    args, filtros, etiquetas = [], [], []
    if "animacion" in conf:
        mp4 = next((ctx["salida"] / "animaciones").glob(f"{conf['animacion']}-*.mp4"), None)
        if not mp4:
            sys.exit(f"falta la animación {conf['animacion']}: corre render.py primero")
        args += ["-i", str(mp4)]
        base = "[0:v]"
        info = json.loads((ctx["salida"] / "animaciones" / f"{conf['animacion']}.tiempos.json").read_text(encoding="utf-8"))
        if conf["animacion"] == "G" and info.get("cifras") != cifras_para_video(leer_cifras()):
            sys.exit("G se renderizó con otras cifras que docs/cifras-repositorio.json: vuelve a correr render.py G")
        k = 1
        for h in info.get("huecos", []):
            hc = conf.get("huecos", {}).get(h["id"])
            if not hc:
                continue
            archivo, desde_h = (hc, 0) if isinstance(hc, str) else (hc["archivo"], hc.get("desde", 0))
            if not (tomas / archivo).exists():
                ctx["pendientes"].append({"bloque": bloque["id"], "archivo": archivo, "duracion": round(h["hasta"] - h["desde"], 2),
                                          "nota": "hueco de la animación: queda el marcador «Pantalla real»"})
                continue
            d = h["hasta"] - h["desde"]
            args += ["-ss", f"{desde_h:.3f}", "-i", str(tomas / archivo)]
            filtros.append(f"[{k}:v]trim=duration={d:.3f},setpts=PTS-STARTPTS+{h['desde']:.3f}/TB,"
                           f"scale={h['w']}:{h['h']}:force_original_aspect_ratio=decrease,setsar=1,"
                           f"pad={h['w']}:{h['h']}:(ow-iw)/2:(oh-ih)/2:color={SUPERFICIE_2}[h{k}]")
            filtros.append(f"{base}[h{k}]overlay={h['x']}:{h['y']}:enable='between(t,{h['desde']:.3f},{h['hasta']:.3f})':eof_action=pass[b{k}]")
            base = f"[b{k}]"
            ctx["presentes"].append(archivo)
            k += 1
        filtros.append(f"{base}fps={FPS},format=yuv420p[v]")
    else:
        t = 0.0
        piezas = conf["piezas"]
        for i, p in enumerate(piezas):
            resto = bloque["dur"] - t
            dur = min(p.get("duracion", resto), resto) if i < len(piezas) - 1 else resto
            vel = p.get("velocidad", 1)
            if vel == "ajustar":
                src = tomas / p.get("archivo", "")
                largo = dur_media(src) - p.get("desde", 0) if src.is_file() else dur
                vel = max(1.0, math.ceil(largo / dur * 10 - 1e-6) / 10)
            if vel != 1:
                ctx["velocidades"][bloque["id"]] = vel
            if "dividida" in p:
                izq, der = p["dividida"]
                ii = sum(1 for x in args if x == "-i")
                ai, fi = entrada_pieza(izq, tomas, p.get("desde", 0), dur, vel, "telefono", bloque, tmp, ctx["pendientes"])
                ad, fd = entrada_pieza(der, tomas, p.get("desde_derecha", 0), dur, vel, "derecha", bloque, tmp, ctx["pendientes"])
                args += ai + ad
                filtros.append(f"[{ii}:v]{fi}[p{i}a]")
                filtros.append(f"[{ii + 1}:v]{fd}[p{i}b]")
                filtros.append(f"[p{i}a][p{i}b]overlay={DERECHA['x']}:{DERECHA['y']}[p{i}]")
                ctx["presentes"] += [x for x in (izq, der) if (tomas / x).exists()]
                if (tomas / izq).exists():
                    ctx["telefonos"].append({"bloque": bloque["id"], "desde": round(bloque["inicio"] + t, 3),
                                             "hasta": round(bloque["inicio"] + t + dur, 3), "cajas": [rect_telefono(tomas / izq)]})
            else:
                ii = sum(1 for x in args if x == "-i")
                src = tomas / p["archivo"]
                encaje = p.get("encaje", "llenar")
                fondo = p.get("fondo") if src.exists() else None
                if fondo:   # una animación (render.py) como fondo, con el teléfono encima a la izquierda
                    mp4 = next((ctx["salida"] / "animaciones").glob(f"{fondo}-*.mp4"), None)
                    if not mp4:
                        sys.exit(f"falta la animación {fondo}: corre render.py primero")
                    encaje = "telefono_solo"
                a, f = entrada_pieza(p["archivo"], tomas, p.get("desde", 0), dur, vel, encaje, bloque, tmp, ctx["pendientes"])
                args += a
                camara = [dict(k) for k in p.get("camara", [])]
                cam = ("," + filtro_camara(camara)) if camara else ""
                if fondo:
                    r = rect_telefono(src)
                    args += ["-i", str(mp4)]
                    filtros.append(f"[{ii + 1}:v]trim=start={t:.3f}:duration={dur:.3f},setpts=PTS-STARTPTS,fps={FPS}[f{i}]")
                    if camara:
                        # la cámara se mueve solo sobre el lienzo del teléfono (la mitad izquierda, x < COLUMNA): el fondo
                        # animado de la derecha no se agranda y el teléfono acercado queda centrado en su mitad
                        lienzo = COLUMNA["x"]
                        filtros.append(f"[{ii}:v]{f},pad={lienzo}:{H}:{r['x']}:{r['y']}:color={PAPEL},"
                                       f"{filtro_camara(camara, lienzo, H)}[t{i}]")
                        filtros.append(f"[f{i}][t{i}]overlay=0:0:shortest=1[p{i}]")
                    else:
                        filtros.append(f"[{ii}:v]{f}[t{i}]")
                        filtros.append(f"[f{i}][t{i}]overlay={r['x']}:{r['y']}:shortest=1[p{i}]")
                else:
                    filtros.append(f"[{ii}:v]{f}{cam}[p{i}]")
                if encaje.startswith("telefono") and src.exists():
                    r = rect_telefono(src)
                    lienzo = COLUMNA["x"] if fondo else W
                    vistas = [caja_vista(r, k, lienzo) for k in camara] if camara else [r]
                    ctx["telefonos"].append({"bloque": bloque["id"], "desde": round(bloque["inicio"] + t, 3),
                                             "hasta": round(bloque["inicio"] + t + dur, 3), "cajas": vistas})
                if src.exists():
                    ctx["presentes"].append(p["archivo"])
                    if p.get("audio") and tiene_audio(src):
                        pista = "voz" if conf.get("voz_en_toma") else "app"
                        ctx["audio"].append({"archivo": str(src), "desde": p.get("desde", 0), "en": bloque["inicio"] + t,
                                             "dur": dur, "vel": vel, "pista": pista})
                        if pista == "voz":
                            ctx["voz_en_toma"].add(bloque["id"])
            etiquetas.append(f"[p{i}]")
            t += dur
        filtros.append("".join(etiquetas) + f"concat=n={len(etiquetas)}:v=1:a=0,fps={FPS},format=yuv420p[v]")
    ff(args + ["-filter_complex", ";".join(filtros), "-map", "[v]", "-frames:v", str(n), "-r", str(FPS),
               "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-an", str(tmp_seg)])
    return tmp_seg


# ---------- subtítulos ----------
def trozos(palabras, limite):
    """Agrupa palabras [(texto, t0, t1)] en subtítulos de hasta `limite` caracteres.

    Primero corta en cláusulas (tras , ; : . ? !); luego junta cláusulas mientras quepan, cierra siempre al final
    de una oración y reparte en partes parejas la cláusula que no cabe sola.
    """
    largo = lambda ws: len(" ".join(w[0] for w in ws))  # noqa: E731
    clausulas, cur = [], []
    for w in palabras:
        cur.append(w)
        if re.search(r"[,;:.?!]$", w[0]):
            clausulas.append(cur)
            cur = []
    if cur:
        clausulas.append(cur)
    out, cur = [], []
    for c in clausulas:
        if cur and largo(cur + c) > limite:
            if largo(cur) < 0.35 * limite:   # un trozo muy corto no queda solo: se reparte con la cláusula siguiente
                c, cur = cur + c, []
            else:
                out.append(cur)
                cur = []
        if largo(c) > limite:
            n = math.ceil(largo(c) / limite)
            partes, resto = [], list(c)
            for k in range(n, 1, -1):   # cortes por caracteres, en el borde de palabra más parejo
                meta = largo(resto) / k
                corte = min(range(1, len(resto)), key=lambda j: abs(largo(resto[:j]) - meta))
                partes.append(resto[:corte])
                resto = resto[corte:]
            partes.append(resto)
            out += partes[:-1]
            cur = partes[-1]
        else:
            cur = cur + c
        if re.search(r"[.?!]$", cur[-1][0]):
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return out


def subtitulos(bloques, conf, voz_dir, voz_en_toma):
    subs, fuentes = [], {}
    for b in bloques:
        if not b["voz"]:
            continue
        pos = conf["bloques"].get(b["id"], {}).get("subtitulos", "abajo")
        pal = voz_dir / f"voz_{b['id']}.palabras.json" if voz_dir else None
        if pal and pal.exists() and b["id"] not in voz_en_toma:
            info = json.loads(pal.read_text(encoding="utf-8"))
            base = b["inicio"] + info["inicio_en_bloque"]
            ws = [(w["w"], base + w["start"], base + w["end"]) for w in info["palabras"]]
            fuentes[b["id"]] = "alineación por palabra"
        else:
            # sin alineación: el texto del guion repartido por caracteres en el bloque
            ws_txt = b["voz"].split()
            t0, t1 = b["inicio"] + 0.25, b["fin"] - 0.3
            total = sum(len(x) + 1 for x in ws_txt)
            acc, ws = 0, []
            for x in ws_txt:
                a = t0 + (t1 - t0) * acc / total
                acc += len(x) + 1
                ws.append((x, a, t0 + (t1 - t0) * acc / total))
            fuentes[b["id"]] = "repartidos (sin alineación)"
        grupos = trozos(ws, CHARS[pos])
        for i, g in enumerate(grupos):
            desde = g[0][1]
            sig = grupos[i + 1][0][1] if i + 1 < len(grupos) else b["fin"] - 0.05
            hasta = min(max(g[-1][2] + 0.4, desde + 1.2), sig, b["fin"] - 0.05)
            subs.append({"desde": round(desde, 3), "hasta": round(hasta, 3), "texto": " ".join(x[0] for x in g), "pos": pos, "bloque": b["id"]})
    return subs, fuentes


def srt(subs, destino):
    def ts(x):
        ms = int(round(x * 1000))
        h, ms = divmod(ms, 3600000)
        m, ms = divmod(ms, 60000)
        s, ms = divmod(ms, 1000)
        return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"
    destino.write_text("\n".join(f"{k}\n{ts(s['desde'])} --> {ts(s['hasta'])}\n{s['texto']}\n" for k, s in enumerate(subs, 1)),
                       encoding="utf-8")


# ---------- capa (aviso, rótulos, subtítulos, tarjeta final) ----------
def capa(bloques, conf, subs, total, tmp, velocidades):
    rotulos = []
    final = None
    for b in bloques:
        c = conf["bloques"].get(b["id"], {})
        for r in c.get("rotulos", []):
            vel = velocidades.get(b["id"], 1)
            texto = r["texto"].replace("{velocidad}", "×" + f"{vel:g}".replace(".", ","))
            rotulos.append({"desde": b["inicio"] + r["desde"], "hasta": min(b["fin"], b["inicio"] + r["hasta"]), "texto": texto})
        if c.get("tarjeta_final"):
            final = dict(conf["final"], desde=b["inicio"], hasta=b["fin"])
    datos = {"dur": total, "subtitulos": subs, "rotulos": rotulos, "final": final}
    cortes = {0.0, total}
    for x in subs + rotulos + ([final] if final else []):
        cortes |= {x["desde"], x["hasta"]}
    cortes = sorted(c for c in cortes if 0 <= c <= total)
    # cada tramo entre cortes tiene un estado constante: un PNG por tramo, tomado en su punto medio
    tramos = [(a, b) for a, b in zip(cortes, cortes[1:]) if b - a > 1e-3]
    d = tmp / "capa"
    shutil.rmtree(d, ignore_errors=True)
    d.mkdir(parents=True)
    init = "window.CAPA = " + json.dumps(datos, ensure_ascii=False) + ";"
    regs = pngs("capa.html", init, [(a + b) / 2 for a, b in tramos], lambda k: d / f"c{k:04d}.png", transparente=True)
    lineas = []
    for k, (a, b) in enumerate(tramos):
        lineas += [f"file '{(d / f'c{k:04d}.png').as_posix()}'", f"duration {b - a:.4f}"]
    lineas.append(f"file '{(d / f'c{len(tramos) - 1:04d}.png').as_posix()}'")
    lista = d / "lista.txt"
    lista.write_text("\n".join(lineas) + "\n", encoding="utf-8")
    for r, (a, b) in zip(regs, tramos):
        r["desde"], r["hasta"] = round(a, 3), round(b, 3)
    return lista, regs


# ---------- audio ----------
def lufs(p):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(p), "-filter_complex", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    i = re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr)
    tp = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", r.stderr)
    return (float(i[-1]) if i else None, float(tp[-1]) if tp else None)


def normalizar(entrada, salida, objetivo, tp=-1.5):
    """loudnorm en dos pasadas (medición y corrección lineal)."""
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(entrada), "-af", f"loudnorm=I={objetivo}:TP={tp}:LRA=11:print_format=json",
                        "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8", errors="replace")
    m = json.loads(r.stderr[r.stderr.rindex("{"):r.stderr.rindex("}") + 1])
    ff(["-i", str(entrada), "-af", f"loudnorm=I={objetivo}:TP={tp}:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
        f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true",
        "-ar", "48000", "-ac", "2", str(salida)])


def pista(clips, total, destino):
    """Mezcla clips [{archivo, desde, en, dur, vel}] en una pista de `total` s (silencio donde no hay nada)."""
    if not clips:
        return None
    args, fs = ["-f", "lavfi", "-t", f"{total:.3f}", "-i", "anullsrc=r=48000:cl=stereo"], []
    for k, c in enumerate(clips, 1):
        args += ["-i", c["archivo"]]
        tempo = f",atempo={c['vel']}" if c.get("vel", 1) != 1 else ""
        fs.append(f"[{k}:a]atrim=start={c.get('desde', 0):.3f},asetpts=PTS-STARTPTS{tempo},atrim=duration={c['dur']:.3f},"
                  f"aresample=48000,aformat=channel_layouts=stereo,adelay={int(c['en'] * 1000)}:all=1[a{k}]")
    fs.append("[0:a]" + "".join(f"[a{k}]" for k in range(1, len(clips) + 1)) + f"amix=inputs={len(clips) + 1}:normalize=0:duration=first[m]")
    ff(args + ["-filter_complex", ";".join(fs), "-map", "[m]", "-t", f"{total:.3f}", "-ar", "48000", str(destino)])
    return destino


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--salida")
    ap.add_argument("--tomas")
    ap.add_argument("--voz", help="carpeta con voz_<bloque>.mp3 (por defecto <salida>/voz)")
    ap.add_argument("--musica", help="pista de música libre de derechos (opcional)")
    ap.add_argument("--nombre", default="reclamo-listo-respaldo")
    a = ap.parse_args()
    salida = salida_base(a.salida)
    tomas = Path(a.tomas) if a.tomas else salida / "tomas"
    voz_dir = Path(a.voz) if a.voz else salida / "voz"
    if not voz_dir.exists():
        voz_dir = None
    conf = json.loads((AQUI / "tomas.json").read_text(encoding="utf-8"))
    bloques = leer_bloques()
    total = bloques[-1]["fin"]
    corte = salida / "corte"
    tmp = corte / "_tmp"
    tmp.mkdir(parents=True, exist_ok=True)
    ctx = {"tmp": tmp, "tomas": tomas, "salida": salida, "pendientes": [], "presentes": [], "audio": [], "voz_en_toma": set(), "velocidades": {},
           "telefonos": []}

    segs = []
    for b in bloques:
        c = conf["bloques"].get(b["id"])
        if not c:
            sys.exit(f"tomas.json no tiene el bloque {b['id']}")
        segs.append(segmento(b, c, ctx))
        print(f"  {b['id']}: segmento listo")
    lista = tmp / "segmentos.txt"
    lista.write_text("".join(f"file '{s.as_posix()}'\n" for s in segs), encoding="utf-8")
    base = tmp / "base.mp4"
    ff(["-f", "concat", "-safe", "0", "-i", str(lista), "-c", "copy", str(base)])

    subs, fuentes_sub = subtitulos(bloques, conf, voz_dir, ctx["voz_en_toma"])
    lista_capa, regs_capa = capa(bloques, conf, subs, total, tmp, ctx["velocidades"])

    # audio: voz (sintética o de la toma) a −14 LUFS; sonido de las tomas y música por debajo
    voz_clips = [dict(c, vel=c["vel"]) for c in ctx["audio"] if c["pista"] == "voz"]
    usadas = {}
    for b in bloques:
        if not voz_dir or b["id"] in ctx["voz_en_toma"]:
            continue
        mp3 = voz_dir / f"voz_{b['id']}.mp3"
        pal = voz_dir / f"voz_{b['id']}.palabras.json"
        if mp3.exists():
            ini = json.loads(pal.read_text(encoding="utf-8"))["inicio_en_bloque"] if pal.exists() else 0.25
            d = dur_media(mp3)
            voz_clips.append({"archivo": str(mp3), "desde": 0, "en": b["inicio"] + ini, "dur": d, "vel": 1})
            usadas[b["id"]] = round(d, 2)
    partes = []
    if pista(voz_clips, total, tmp / "voz_cruda.wav"):
        normalizar(tmp / "voz_cruda.wav", tmp / "voz.wav", VOZ_LUFS)
        partes.append(tmp / "voz.wav")
    app_clips = [c for c in ctx["audio"] if c["pista"] == "app"]
    if pista(app_clips, total, tmp / "app_cruda.wav"):
        normalizar(tmp / "app_cruda.wav", tmp / "app.wav", APP_LUFS)
        partes.append(tmp / "app.wav")
    if a.musica:
        ff(["-stream_loop", "-1", "-i", a.musica, "-t", f"{total:.3f}", "-af", f"afade=t=in:d=1.5,afade=t=out:st={total - 3:.3f}:d=3",
            "-ar", "48000", "-ac", "2", str(tmp / "musica_cruda.wav")])
        normalizar(tmp / "musica_cruda.wav", tmp / "musica.wav", MUSICA_LUFS)
        partes.append(tmp / "musica.wav")
    mezcla = tmp / "mezcla.wav"
    if partes:
        args = sum((["-i", str(p)] for p in partes), [])
        ff(args + ["-filter_complex", "".join(f"[{k}:a]" for k in range(len(partes))) +
                   f"amix=inputs={len(partes)}:normalize=0:duration=longest,alimiter=limit=0.89:level=false[m]",
                   "-map", "[m]", "-t", f"{total:.3f}", "-ar", "48000", "-ac", "2", str(mezcla)])
    else:
        ff(["-f", "lavfi", "-t", f"{total:.3f}", "-i", "anullsrc=r=48000:cl=stereo", str(mezcla)])

    mp4 = corte / f"{a.nombre}.mp4"
    ff(["-i", str(base), "-f", "concat", "-safe", "0", "-i", str(lista_capa), "-i", str(mezcla),
        "-filter_complex", "[1:v]fps=30,format=rgba[c];[0:v][c]overlay=0:0:format=auto:shortest=0:eof_action=repeat,format=yuv420p[v]",
        "-map", "[v]", "-map", "2:a", "-t", f"{total:.3f}", "-r", str(FPS),
        "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", str(mp4)])
    srt(subs, corte / "reclamo-listo.srt")
    (corte / "capa.registro.json").write_text(json.dumps(regs_capa, ensure_ascii=False), encoding="utf-8")
    li, tp = lufs(mp4)
    resumen = {"video": str(mp4), "duracion_s": round(dur_media(mp4), 3), "bloques": [b["id"] for b in bloques],
               "tomas_presentes": sorted(set(ctx["presentes"])), "tomas_pendientes": ctx["pendientes"],
               "voz": {"carpeta": str(voz_dir) if voz_dir else None, "sintetica_por_bloque_s": usadas,
                       "en_la_toma": sorted(ctx["voz_en_toma"])},
               "subtitulos": {"n": len(subs), "fuente_por_bloque": fuentes_sub}, "musica": a.musica,
               "audio_final": {"LUFS_integrados": li, "pico_dBFS": tp},
               "telefonos": ctx["telefonos"]}
    (corte / "montaje.json").write_text(json.dumps(resumen, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(resumen, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
