# Real-route v2 integration QA

The real routes compose, but the current claim UI stops at **422 FALTA_PERSONA** instead of sent. Subscription contact and the accessibility matrix pass. R19 runs with `test.fail` linked to PR #68, keeping the integration run green while recording the known failure. An unexpected pass requires removing the marker when C3 is integrated.

Recorded application revision: `ee72a60` (includes PR #65), 2026-12-11. The branch was rebased onto `79b8c58`; only video files were added to main in between. No product files are changed.

Run `npx playwright test -c playwright.integracion.config.ts --workers=1`. This starts a local dev server with `USE_FAKES`, `ENTRADA_UNICA` and `SUSCRIPCIONES`; the other module flags stay off. No application route is intercepted. The default e2e config continues to cover the legacy entry form.

Both configs probe the existing static icon for readiness and warm dev routes before timing tests. “Mis casos” also warms its mutation and summary routes immediately before the journey. They use one worker and start Next directly through Node. Integration failures get one retry; no production build is needed.

## Recorded runs

| Run | Passed | Skipped | Failed | Flaky |
| --- | ---: | ---: | ---: | ---: |
| Full main e2e, five module flags off | 61 | 50 | 0 | 1 |
| Real-route functional journeys, initial six tests | 4 | 1 | 1 | 0 |
| Real subscription classification, original filename | 1 | 0 | 0 | 0 |
| Axe matrix: 375/1280 px, light/dark | 12 | 0 | 0 | 0 |
| Focused EV-40 before per-journey warm-up | 0 | 0 | 0 | 1 |
| Full Mis casos file after per-journey warm-up | 10 | 0 | 0 | 0 |
| EV-35 focused unit file | 18 | 0 | 0 | 0 |

Typecheck and lint passed for the changed tests/configuration. All Playwright runs used one worker. The final Mis casos run needed no retries; the R19 product failure reproduced on retry.

The baseline's flaky EV-40/41/42 passed on retry. Its first trace shows the public summary request still pending at the five-second assertion, with the legacy mutation taking about ten seconds. The focused check was also flaky before both routes were warmed immediately before the journey. The first managed-server launch exceeded 180 seconds before tests started; the repeated startup succeeded. These are recorded separately from the product failure.

The axe matrix attaches 36 full scan results: entry, type question, countdown, undo, team, approval, sent, prepared subscription and registered reminder, in every viewport/theme combination. There were **zero serious or critical violations**. Sent screens are reached with an explicit identity through the real approval API while the UI gap below remains open.

## Product gate: remembered R19 approval

Reproduce with the integration config: store the fictitious `Mariana Torres / mariana@example.com` identity under `reclamo-listo:persona`, upload a ticket, record and stop a voice note, wait for approval, then press “Aprobar y enviar”. The real request is `{ "cartaVersion": 1 }`; it omits `persona` and returns **422 FALTA_PERSONA**. This reproduced on both attempts. The case is not sent.

Probable integration points: `src/services/entradas/servicio.ts:92` creates `persona: null`; `src/components/PantallaAprobacion.tsx:28` substitutes a display placeholder without collecting/reading identity; `src/components/clienteApi.ts:72` sends only the letter version. PR #68 supplies the missing approval UI. The remembered-identity regression continues executing with an expected-failure annotation until the real UI reaches sent; backend approval with explicit identity already passes. The historical run table above predates this annotation.

Four app pointer presses were observed. Adding the two modeled native-camera presses yields six, but this **does not establish a successful six-touch journey**. `setFiles` cannot measure native shutter/“Use photo” actions.

The first-visit R19 test has a full executable body and remains `fixme` pending PR #68. It requires empty name/email fields, name focus, keyboard Next (Enter, matching PR #68), focused email, approval and sent, with eight total presses including the two modeled camera actions. It never preloads identity. Remove the fixme after merging C3 and run it against the real routes.

## Coverage limits

`USE_FAKES` classifies by filename, while browser image reduction currently renames every image to `ticket.jpg`. The browser subscription journey therefore uses the real “No es eso” → subscription choice. A separate test submits the original subscription filename through the real API, starts without a relato and continues through the real contact form. Uncertain confidence and disabled paths are checked directly through the real API; the browser type question is exercised through “No es eso”. No fake application response is used to bypass these limits.

The R17 test verifies real answer persistence, version advancement, stale-version rejection and an unchanged run budget. The subscription test verifies `preparada` with no identity/reminder, real contact persistence to `vigilando`, the demo inbox and same-contact idempotency.

EV-35 already used an in-process filesystem scan on this main revision. Its assertions are preserved; the test now has an accurate description and an explicit 30-second limit for shared-machine filesystem work.
