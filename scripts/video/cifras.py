"""Cifras del repositorio, calculadas en el momento: una sola fuente para el video (G) y para docs/metodologia.md.

Uso: python -I scripts/video/cifras.py            (calcula, guarda y actualiza la metodología)
     python -I scripts/video/cifras.py --leer     (solo muestra el JSON guardado)

- Commits: git rev-list --count origin/main (después de git fetch origin main).
- Pull requests fusionados: gh pr list --state merged --limit 500.
- Pruebas: las que pasan en Vitest (npx vitest run --reporter=json), sin las omitidas.
Se guarda en docs/cifras-repositorio.json con la fecha y hora del cálculo (hora de Santiago), y la línea de cifras
de docs/metodologia.md (entre los marcadores <!-- cifras:inicio --> y <!-- cifras:fin -->) se reescribe desde ese JSON.
"""
import argparse
import datetime
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from zoneinfo import ZoneInfo

RAIZ = Path(__file__).resolve().parents[2]
JSON = RAIZ / "docs" / "cifras-repositorio.json"
METODOLOGIA = RAIZ / "docs" / "metodologia.md"
ZONA = "America/Santiago"
LIMITE_PR = 500
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]


def correr(cmd, **kw):
    exe = shutil.which(cmd[0]) or cmd[0]   # en Windows, npx y gh son .cmd
    r = subprocess.run([exe] + cmd[1:], cwd=RAIZ, capture_output=True, text=True, encoding="utf-8", errors="replace", **kw)
    if r.returncode:
        sys.exit(f"falló {' '.join(cmd)}:\n{r.stderr[-1500:]}")
    return r.stdout


def commits():
    correr(["git", "fetch", "--quiet", "origin", "main"])
    return int(correr(["git", "rev-list", "--count", "origin/main"]).strip())


def prs_fusionados():
    lista = json.loads(correr(["gh", "pr", "list", "--state", "merged", "--limit", str(LIMITE_PR), "--json", "number"]))
    if len(lista) >= LIMITE_PR:
        sys.exit(f"hay {LIMITE_PR} o más PR fusionados: sube LIMITE_PR")
    return len(lista)


def pruebas():
    with tempfile.TemporaryDirectory() as d:
        salida = Path(d) / "vitest.json"
        exe = shutil.which("npx") or "npx"
        subprocess.run([exe, "vitest", "run", "--reporter=json", f"--outputFile={salida}"], cwd=RAIZ,
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
        if not salida.exists():
            sys.exit("Vitest no dejó su informe JSON")
        r = json.loads(salida.read_text(encoding="utf-8"))
    if r.get("numFailedTests"):
        print(f"aviso: {r['numFailedTests']} pruebas fallan; se cuentan solo las que pasan")
    return {"pasan": r["numPassedTests"], "total": r["numTotalTests"], "omitidas": r.get("numPendingTests", 0) + r.get("numTodoTests", 0)}


def texto_fecha(iso):
    t = datetime.datetime.fromisoformat(iso)
    return f"{DIAS[t.weekday()]} {t.day} de {MESES[t.month - 1]} de {t.year} a las {t:%H:%M}"


def miles(n):
    return f"{n:,}"


def linea_metodologia(c):
    return (f"Cifras al {texto_fecha(c['calculado'])} (hora de Santiago), calculadas por `scripts/video/cifras.py` y guardadas en "
            f"[`cifras-repositorio.json`](cifras-repositorio.json): {miles(c['commits_main'])} commits en `main`, "
            f"{miles(c['prs_fusionados'])} pull requests fusionados y {miles(c['pruebas']['pasan'])} pruebas automáticas que pasan "
            f"(Vitest). Se recalculan con cada render del video.")


def actualizar_metodologia(c):
    md = METODOLOGIA.read_text(encoding="utf-8")
    nueva = f"<!-- cifras:inicio -->\n{linea_metodologia(c)}\n<!-- cifras:fin -->"
    if "<!-- cifras:inicio -->" in md:
        md = re.sub(r"<!-- cifras:inicio -->.*?<!-- cifras:fin -->", lambda _: nueva, md, flags=re.S)
    else:
        md, n = re.subn(r"^Cifras al .*$", lambda _: nueva, md, count=1, flags=re.M)
        if not n:
            sys.exit("no encuentro la línea de cifras en docs/metodologia.md")
    METODOLOGIA.write_text(md, encoding="utf-8", newline="\n")


def calcular():
    ahora = datetime.datetime.now(ZoneInfo(ZONA)).replace(microsecond=0)
    c = {
        "calculado": ahora.isoformat(),
        "zona": ZONA,
        "commits_main": commits(),
        "prs_fusionados": prs_fusionados(),
        "pruebas": pruebas(),
        "fuentes": {
            "commits_main": "git rev-list --count origin/main",
            "prs_fusionados": f"gh pr list --state merged --limit {LIMITE_PR}",
            "pruebas": "npx vitest run --reporter=json (numPassedTests)",
        },
    }
    JSON.write_text(json.dumps(c, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    actualizar_metodologia(c)
    return c


def leer():
    if not JSON.exists():
        sys.exit("no existe docs/cifras-repositorio.json: corre scripts/video/cifras.py")
    return json.loads(JSON.read_text(encoding="utf-8"))


def para_video(c):
    """Lo que muestra G (window.CIFRAS)."""
    t = datetime.datetime.fromisoformat(c["calculado"])
    texto = re.search(r"del (\w+ \d+) al (\w+ \d+) de (\w+)", METODOLOGIA.read_text(encoding="utf-8"))
    return {
        "commits": c["commits_main"], "prs": c["prs_fusionados"], "pruebas": c["pruebas"]["pasan"],
        "fecha": f"{t.day} de {MESES[t.month - 1]}, {t:%H:%M} (hora de Santiago)",
        "evento": f"{texto.group(1)} al {texto.group(2)} de {texto.group(3)}" if texto else "",
    }


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--leer", action="store_true")
    a = ap.parse_args()
    print(json.dumps(leer() if a.leer else calcular(), ensure_ascii=False, indent=2))
