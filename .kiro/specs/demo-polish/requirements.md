# Demo Polish: Requirements

Status: **pending verification.** Nothing in this spec is implemented or verified yet. This spec was written in a docs-only session; the code is done in a separate session. Every D requirement SHALL be verified before the video is recorded; the video SHALL show only what passed.

Why: real user feedback on the current demos was that they feel basic, lifeless and generic. This spec turns that feedback into checkable criteria for the Hoop Game, the Ramp Lab, the handoff flow and the developer story. IDs D1 to D5.

## Glossary

- **Same piece**: the ball appearance currently loaded (sample ball or the GLB generated from a photo), used unchanged across runs.
- **Measured time**: simulated time from release to goal, as defined in R5.2. Never wall-clock time.
- **Reduced motion**: the user agent reports `prefers-reduced-motion: reduce`.
- **Phone viewport**: 390×844 with touch, as in H5. **Desktop viewport**: 1280×720.

## Requirements

### D1. Hoop Game: night arcade court

- D1.1 The scene SHALL use a dark background, and the floor SHALL show court lines or a texture (not a single flat color). The hoop and backboard SHALL be fully in frame from the default camera at both viewports.
- D1.2 A HUD SHALL show shots taken and points scored at all times, readable at both viewports (minimum 14 px text, contrast ratio at least 4.5:1 against what is behind it).
- D1.3 WHEN a shot scores (R4.5) THEN the game SHALL show a scored state: a visual change on screen plus a text label at least 18 px tall. The scored state SHALL appear once per scoring shot.
- D1.4 WHEN a shot ends without scoring THEN the game SHALL show a distinct miss state (its color and text SHALL differ from the scored state in D1.3). A miss SHALL NOT be shown while a shot can still score.
- D1.5 WHEN the user presses Launch without touching any control THEN the first shot SHALL score, with the sample ball and with a photo-generated model.
- D1.6 Controls SHALL be usable by keyboard (focus visible, Launch reachable with Enter or Space), have accessible names, and keep the 36 px minimum target from H5.1. Score and shot results SHALL be announced through an `aria-live` region.
- D1.7 Visual changes SHALL NOT change physics: R3.3, R4.5 to R4.7 and the existing Hoop Game tests SHALL pass unchanged.

### D2. Ramp Lab: test bench

- D2.1 The scene SHALL show measurement marks along the ramp and a tilt readout in degrees that matches the current tilt setting.
- D2.2 The goal SHALL be visible from the default camera before the first run, at both viewports.
- D2.3 The user SHALL be able to set exactly 15° and exactly 30° (for example with presets) and run both with the same piece, without reloading.
- D2.4 WHEN two runs have finished THEN the app SHALL show both measured times side by side, labeled with their tilt, plus the difference. Values SHALL come from the app's existing stopwatch (R5.2, R5.4).
- D2.5 The comparison SHALL stay visible after Reset until a new run finishes.
- D2.6 Visual changes SHALL NOT change measured times: the existing Ramp Lab tests SHALL pass unchanged.

### D3. Demo flow: photo to Lab

- D3.1 In a suite build, the flow round-object photo, Generate 3D, basket, Open in Ramp Lab SHALL complete with no reload or manual import.
- D3.2 WHEN the Ramp Lab opens from the handoff THEN the same model SHALL be shown (same size and FNV-1a as `window.__rf.generated`, per the H3 test hooks) and SHALL be used for both D2.3 runs.
- D3.3 The flow SHALL complete at the phone viewport with every control reachable (H5.1) and without the HUD covering the hoop or the goal.
- D3.4 WHEN reduced motion is set THEN no non-physics animation (for example a spinning preview, camera shake or a flash) SHALL run; states SHALL be shown by color and text only. The physics motion of the ball SHALL stay unchanged.
- D3.5 Failure paths from H2.2 and H3.2 SHALL keep working and keep the new styling.

### D4. Developer story

- D4.1 Both apps SHALL keep importing only `@realityforge/core` (and the optional packages) and SHALL NOT add physics code or change the core public API or simulation.
- D4.2 The submission SHALL show the quickstart running as a separate project, using `npm run verify:quickstart` or an equivalent clean folder.
- D4.3 The submission SHALL show one real, traceable piece of Kiro evidence: one requirement ID in a spec, one existing test whose name cites that ID, and that test's real output (or the real Kiro response that produced it). No staged or reconstructed output.
- D4.4 The hook SHALL be described only as far as `docs/hook-evidence.md` supports. Automatic firing SHALL NOT be claimed unless it is recorded there.
- D4.5 The HTML prototype SHALL be credited as made outside Kiro (`NOTICE-prototype.md`). Only the TypeScript adaptation and integration may be attributed to Kiro.

### D5. Visual dignity (all apps and landing page)

- D5.1 Each scene's default camera SHALL show its whole subject at both viewports: hoop and backboard in the Hoop Game; ramp start and goal in the Ramp Lab.
- D5.2 Text SHALL meet the D1.2 size and contrast rules on every screen.
- D5.3 Page and panel backgrounds SHALL NOT use multi-color CSS gradients. Every overlay element outside the 3D scene SHALL show a control, a value, a state or the emblem (D5.4).

Desirable, not blocking:
- D5.4 A simple, original emblem tied to the forge or to the object (for example a ball resting on an anvil), in any format, shared by the landing page and the apps. Its absence does not block the spec or the video.

## Verification (planned, not run)

- Existing `npm test` suites pass unchanged (D1.7, D2.6, D4.1).
- Playwright additions: default first shot scores (D1.5); score and miss states (D1.3, D1.4); keyboard launch and `aria-live` text (D1.6); 15° and 30° runs with the same piece and both times shown (D2.3, D2.4); handoff fingerprint match (D3.2); phone viewport (D3.3); reduced-motion emulation (D3.4).
- Screenshots at both viewports checked against D1.1, D2.1, D2.2, D5.1 and D5.3; CSS checked for gradients (D5.3).
- Contrast checked with a tool on the HUD and the Lab results.
