# Demo Polish: Design

Status: **proposal, pending verification before the video.** This is the intended design. The code session may change details as long as D1 to D5 hold.

## Principle

Each scene gets one clear identity and one job. The Hoop Game is a place you play. The Ramp Lab is a place you measure. Polish lives in the apps only. The core, its API and the simulation do not change (D4.1, steering rules).

## Emblem (D5.4, desirable, not blocking)

- Idea: a simple ball resting on an anvil. It refers to the forge in the name and to the object the user brings. Any format.
- If made, share it between the landing page and the apps. If not, nothing else in this spec depends on it.

## Hoop Game: night arcade court (D1)

| Element | Intent |
|---|---|
| Lighting | Dark ambient, one warm key light on the backboard, a soft rim light on the ball. |
| Floor | Wood-like material with court lines, lit near the hoop and fading into the dark. |
| Rim and backboard | Orange rim; backboard frame with a light strip that changes on a basket. |
| Camera | Behind and above the shooter, hoop in the upper third, ball visible at the bottom. On the phone viewport, pulled back so the HUD does not cover the rim. |
| HUD | Top bar in an arcade scoreboard style: `SHOTS n` and `SCORE n`, fixed-width digits. |

**Shot states.** `ready → flying → scored | missed → ready`.
- `scored`: a visual change near the hoop plus a text label (wording decided in code), and the HUD score updates. Driven by the existing scoring event, so it fires once (R4.7).
- `missed`: set when the shot is settled with no score (ball at rest or out of bounds, or a timeout). A label with a different color and text from `scored`. It never shows while the ball is still above the rim plane.
- Optional sound, muted by default, with a toggle.

**Default shot (D1.5).** Keep the default aim, angle and power values that score today. Add a test that launches with defaults and a generated model.

**Accessibility (D1.6).** Native `<button>` and `<input type="range">` with labels; Enter or Space on Launch; visible focus ring; one `aria-live="polite"` region that states the shot result and the score (wording decided in code).

## Ramp Lab: test bench (D2)

| Element | Intent |
|---|---|
| Surfaces | Light gray bench, matte ramp, no glow. |
| Ramp | Tick marks every 10 cm; tilt shown in degrees next to the ramp. |
| Goal | Gate with a checkered or striped finish line, visible from the default camera (D2.2). |
| Camera | Side view, ramp start and goal both in frame. |
| Controls | Tilt presets `15°` and `30°` plus the existing slider; friction unchanged. |

**Results panel (D2.4, D2.5).** A small table: `Run | Tilt | Time (s)`, last two runs, plus `Δ` with sign. Times use the app's existing simulated stopwatch with 2 decimals. Reset clears the ball, not the table.

**Same piece (D2.3, D3.2).** The loaded appearance stays across runs. The model source line stays visible during both runs.

## Flow and motion (D3)

- No new handoff mechanism. The `@realityforge/handoff` envelope and the `window.__rf` test hooks stay as they are.
- Reduced motion: one CSS media query plus a JS flag read once at startup. With the flag, the preview does not spin, there is no flash or particles, and states change by color and label only. Ball physics is untouched.
- Phone viewport: HUD compact (one line), bottom sheet from H5 kept.

## Submission evidence (D4)

- Two folders: `apps/hoop-game/` and `apps/ramp-lab/`, each with its own `package.json` importing `@realityforge/core`.
- Separate project: `examples/quickstart/`, proven by `npm run verify:quickstart`.
- One trace for the video: pick one requirement ID that already has a test citing it (for example `K1.7` or an `R4.x` test), open the spec line, the test name, and run that test for real. Use output from a real run only.
- Hook: show `.kiro/hooks/test-core-on-save.json` and the exit-code fix recorded in `docs/hook-evidence.md`. Say that automatic firing is unconfirmed unless that file says otherwise.
- Video order is our own choice: action first (photo, basket, Lab), then the code and Kiro. The InteractionKit video we studied (2:52) runs differently: problem and template first, Kiro narration from about 0:58 to 1:52, apps at about 2:02 and 2:28. We took from it the habit of explaining specs, steering and hooks through concrete actions.

## Out of scope

Knockdown visuals, new physics features, a backend, any change to the core API.
