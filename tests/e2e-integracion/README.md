# Real-route v2 approval and R19

Both R19 journeys now reach saved `enviado` through the real UI: 6 automated actions with remembered identity and 8 on first visit, including two modeled camera actions in each. Both run without expected-failure or fixme annotations.

Initial baseline/approval revision: `6cdbd43`, including PRs #68, #71, #74, #77 and #81. The branch was then rebased onto `7c6ad20` (also PRs #83 and #84) and the real-route suite repeated. Claim journeys and the sent-screen accessibility checks approve through the actual UI, with no approval API shortcut or intercepted application route.

Run `npx playwright test -c playwright.integracion.config.ts --workers=1`. Only this local server enables `ENTRADA_UNICA` and `SUSCRIPCIONES`, with `USE_FAKES` for agents. The other module flags remain off. No production build or production flag change is needed.

## Verified runs

| Run | Passed | Skipped | Failed | Flaky | Duration |
| --- | ---: | ---: | ---: | ---: | --- |
| Full main e2e, five module flags off (`6cdbd43`) | 84 | 50 | 0 | 0 | 20.2 min |
| Full real-route integration (`6cdbd43`) | 19 | 0 | 0 | 0 | 6.6 min |
| Separate complete approval file (`6cdbd43`) | 22 | 0 | 0 | 0 | 9.6 min |
| Real-route before fade stabilization (`7c6ad20`) | 18 | 0 | 0 | 1 | 7.3 min |
| Final real-route integration (`7c6ad20`) | 19 | 0 | 0 | 0 | 6.5 min |

The baseline includes all 22 approval tests, which passed without retries. Twelve integration tests perform 36 axe scans at 375/1280 px in light/dark. Both clean integration runs had zero serious or critical violations; no functional product defect was observed.

One later axe attempt sampled the approval appearance fade and reported blended chip colors at 4.4 contrast; its retry passed. The unchanged palette tokens have 5.59 contrast. The scan helper now waits for screen fades to reach full opacity before measuring, preserving normal motion, the palette and all axe assertions. No product CSS was patched.

## What the R19 evidence measures

Each R19 test attaches `touches-and-approval` JSON with the observed browser event ledger, modeled camera actions, actual approval payload, HTTP status and saved `enviado` state.

| Journey | Observed browser events | Modeled native camera actions | Verified automated total |
| --- | --- | --- | ---: |
| Remembered identity | Camera button, microphone, Stop, Approve: 4 pointer presses | Shutter and Use photo: 2 | 6 |
| First visit | The same 4, name focus, keyboard Next: 5 pointer presses plus Enter | Shutter and Use photo: 2 | 8 |

The first-visit test starts with empty local storage and empty name/email fields. It clicks the name, types it, sends Enter to the real `enterkeyhint="next"` handler, verifies email focus, types email, and approves. Enter is an observed browser keydown; the native mobile keyboard is simulated. Typing and automatic focus are not additional presses.

`setFiles` supplies the image rather than operating a physical camera. The two camera actions are explicitly modeled, not measured on a device. These automated totals must not be presented as a physical-camera measurement.

Chromium supplies fake microphone audio and grants microphone permission before the test. Native first-use permission dialogs are not exercised or counted.

Both journeys verify the case initially has no identity, require the real UI to send `{ cartaVersion: 1, persona }`, receive HTTP 200, display sent, and persist the matching name/email in the real case. The remembered journey also verifies the two fields were already filled before approving.

## Other coverage and execution

The suite retains real classification/start/undo/manual-choice, subscription contact/idempotency, R17 data versioning and R18 disabled-path checks. The axe matrix scans entry, type question, countdown, undo, team, approval, sent, prepared subscription and registered reminder at 375/1280 px in light/dark.

Both configs use one worker, static readiness and no-write route warm-up. “Mis casos” warms mutation/summary routes immediately before its journey. These settings preserve test selection. Integration failures get one retry.

`USE_FAKES` classifies by filename, while browser image reduction names every image `ticket.jpg`. Browser subscription therefore uses the real manual type choice; the original-filename server classification is separately exercised through real HTTP. Uncertain classification is also tested through real HTTP. No fabricated application response bypasses these limits.

EV-35 retains its in-process source scan and explicit 30-second limit. Previous pre-C3 results and the resolved identity gap are documented in PR #81; they are not certification results for this revision.
