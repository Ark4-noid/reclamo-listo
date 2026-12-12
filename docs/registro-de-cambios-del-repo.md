# Registro de cambios del repositorio

> **Histórico:** describe la revisión del repositorio del día 12-12-2026; el comportamiento actual está en [la arquitectura técnica](tecnica/arquitectura.md). La auditoría documentada corresponde a ese corte; no certifica cambios posteriores.

Qué se quitó del árbol, qué se dejó de versionar y por qué. La historia de git no se reescribió: todo lo que aparece aquí se puede recuperar con `git log -- <ruta>` y `git show <commit>:<ruta>`.

## 12-12-2026 · Orden antes de hacer público el repositorio (rama `docs/repo-v2`)

### Archivos quitados del árbol

| Archivo | Motivo | Cómo se comprobó |
|---|---|---|
| `docs/capturas/v2-c8/sin-fecha-aprobacion-1280.png` | Duplicado exacto de `docs/capturas/v2-c8/aprobacion-1280-claro.png` (mismo blob de git) | `git ls-files -s` agrupado por hash; `rg` no encuentra referencias al nombre |
| `docs/capturas/v2-c8/sin-fecha-aprobacion-375.png` | Duplicado exacto de `docs/capturas/v2-c8/aprobacion-375-claro.png` (mismo blob de git) | Igual que el anterior |
| `tests/e2e/.gitkeep` | Archivo suelto: la carpeta `tests/e2e/` ya tiene nueve pruebas versionadas | `rg` no encuentra referencias |

Las dos capturas de `sin-fecha-aprobacion` (y luego toda `docs/capturas/v2-*`, ver abajo) las vuelven a escribir `tests/e2e-vuelos/fecha.spec.ts` y `escritorio-fecha.spec.ts` al correr. Si salen iguales a las de `aprobacion-*-claro`, no hace falta volver a subirlas.

### Capturas reemplazadas por las de la marca 2.0

| Qué | Motivo |
|---|---|
| `docs/capturas/v2-c1/`, `v2-c2b/`, `v2-c3/`, `v2-c4a/`, `v2-c4b/`, `v2-c5/`, `v2-c7/`, `v2-c8/` y `v2-c9/` (116 archivos, unos 39 MB) | Eran de la app antes de aplicar el libro de marca 2.0 y ya no las usa ningún documento: el README muestra las nuevas de `docs/capturas/marca2/`. `rg` solo las encuentra como salida de las pruebas de Playwright, que las escriben y no las leen |

Siete capturas nuevas en `docs/capturas/marca2/` (entrada, equipo en claro y en oscuro, veredicto, carta y aprobación, enviado y mis casos), copiadas de la carpeta de diseño y optimizadas con `sharp` a PNG con paleta: entre 23 y 152 KB cada una. La de la entrada y la del veredicto son recortes de la parte de arriba de la página completa.

Las pruebas de `tests/e2e*/` escribían sus capturas en `docs/capturas/v2-*/` al correr. Desde el 12-12 las escriben en `test-results/capturas/<corte>/` (`tests/apoyo/capturas.ts`), que git ya ignora. La regla `docs/capturas/v2-*/` sigue en `.gitignore` por las carpetas que dejaron corridas anteriores.

### Rutas locales reemplazadas

| Archivo | Cambio |
|---|---|
| `scripts/video/grabar-recorrido.ts` | La carpeta de salida tenía por defecto una ruta de la máquina de Daniel. Ahora sale de `VIDEO_OUTPUT_DIR`; si falta, una grabación se detiene antes de tocar la app con «Missing VIDEO_OUTPUT_DIR» y un ejemplo. `--probe` sigue corriendo sin ella, porque no escribe nada |
| `scripts/video/README.md` | Las rutas de ejemplo usan `$CARPETA_TRABAJO` y se documenta que `VIDEO_OUTPUT_DIR` es obligatoria para grabar |
| `docs/video/ensayo-grabacion.md` | La carpeta de las tomas se nombra como `$CARPETA_TRABAJO/reclamo-listo-video/tomas/` |

Ningún archivo versionado conserva rutas absolutas de la máquina (`git ls-files` más `rg` sin resultados).

### Ya fuera del árbol, sigue en la historia

| Archivo | Estado |
|---|---|
| `docs/investigacion-ideas.md` | Daniel autorizó quitarlo. Ya no estaba en `main`: salió en el commit `0ebf996`, fusionado con el PR #73 (`3ecb78a`). Sigue en la historia desde `d750423` (primer commit) y se puede leer con `git show d750423:docs/investigacion-ideas.md`. No se reescribe la historia |

### Ahora ignorados (`.gitignore`)

| Patrón | Motivo |
|---|---|
| `.worktreeinclude` | Archivo de la herramienta Orca: dice qué archivos locales se copian a cada worktree. Es configuración de la máquina, no del proyecto |

El `.gitignore` se ordenó por secciones y se quitaron dos reglas repetidas (`.vercel` y `.env*`). Ningún archivo versionado queda cubierto por las reglas nuevas (`git ls-files -ci --exclude-standard` no devuelve nada). Los artefactos de compilación y de pruebas (`test-results/`, `playwright-report/`, `*.tsbuildinfo`, `next-env.d.ts`) ya estaban ignorados y no había ninguno versionado.

### Revisado y se mantiene

| Qué | Por qué se queda |
|---|---|
| `deska-panel/capturas/*.png` y `deska-panel/*/screenshots/*.png` (tres pares idénticos) | Los dos sitios son necesarios: `screenshots/` va dentro del paquete del panel (lo exigen `tests/panel/paquete.test.ts` y `tests/panel-plazos/paquete.test.ts`) y `capturas/` es donde `tests/panel/verificar.ts` deja la evidencia de cada estado |
| `docs/boceto/`, `docs/diseno/v3/`, `docs/entrega/capturas-real/` | Material de diseño y evidencia citado desde la spec, el código de la landing y `docs/entrega/recorrido-real.md` |
| `scripts/caso-esperado.ts`, `scripts/evaluar-jev.ts`, `scripts/generar-estado-cuenta-demo.ts` | Herramientas de desarrollo que no están en `package.json` pero sirven: generan materiales de demo o miden el clasificador. No se borra código sin una razón más fuerte |

### Auditoría de secretos

Se revisaron el árbol y toda la historia (`git log -p --all`, 390 commits con cambios) con `gitleaks` 8.30.1 y con `rg` sobre patrones de claves de OpenAI, Anthropic, Google, AWS, Vercel, Resend, Upstash, GitHub, Slack, Stripe, JWT y llaves privadas, más asignaciones a variables `*_API_KEY`, `*_TOKEN`, `*_SECRET` y `*_PEPPER`. Este registro anota solo ubicaciones, nunca valores.

| Hallazgo | Ubicación | Veredicto |
|---|---|---|
| `generic-api-key` (gitleaks) | `tests/servicios/acciones/banco.ts`, constantes `SECRETO` y `OTRO_SECRETO`; entraron en el commit `8506626` | Falso positivo: secretos de prueba de 40 caracteres para firmar tokens en Vitest |
| Asignaciones a `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `KV_REST_API_TOKEN`, `CRON_SECRET`, `CORREO_PEPPER` | Pruebas de `tests/` (entorno simulado) | Falsos positivos: valores de relleno para validar el entorno |
| Cadenas con forma de token de Upstash | `package-lock.json` | Falso positivo: son hashes de integridad `sha512` |
| Correos | Pruebas y spec | Todos ficticios (`example.com`, `.test`, `.example`) o de canales públicos de empresas (Coppel, Profeco, Walmart); el único de `gmail.com` es el genérico «alguien» de `tests/video/privacidad.test.ts` |
| Archivos `.env` | Historia completa | Nunca se versionó ninguno; solo `.env.example`, sin valores |

No hay claves reales en el árbol ni en la historia: no hace falta rotar nada por este repositorio.
