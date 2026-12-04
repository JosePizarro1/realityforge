# Demo Polish: Tasks

All tasks are **pending**. Mark a task done only after its verification ran and passed. This file was written in a docs-only session; no task here was implemented or verified by that session. Tasks 2 to 13 SHALL be verified before the video is recorded. Task 1 is optional.

- [ ] 1 Optional, not blocking: simple emblem tied to the forge or the object, any format, shared by the landing page and the apps. (D5.4)
- [ ] 2 Hoop Game scene: dark background, floor with court lines or texture, hoop and backboard in frame at both viewports. (D1.1, D5.1) Verify: screenshots at 390×844 and 1280×720.
- [ ] 3 Hoop Game HUD with shots and score. (D1.2, D5.2) Verify: Playwright reads both values; contrast at least 4.5:1 measured.
- [ ] 4 Scored and missed states, scored fired once per shot, miss never while the ball can still score. (D1.3, D1.4) Verify: Playwright on a scoring and a missing shot; existing R4.6 and R4.7 tests unchanged.
- [ ] 5 Default first shot scores with the sample ball and a generated model. (D1.5) Verify: new test plus smoke check.
- [ ] 6 Keyboard, labels, focus ring, `aria-live` results. (D1.6) Verify: Playwright keyboard launch and live-region text.
- [ ] 7 Ramp Lab scene: ramp marks, tilt readout matching the setting, ramp start and goal in frame. (D2.1, D2.2, D5.1) Verify: screenshots at both viewports, goal in frame before the first run.
- [ ] 8 Tilt presets 15° and 30°; results table with both times and the difference; kept after Reset. (D2.3 to D2.5) Verify: Playwright runs 15° then 30° with the same piece and reads both times.
- [ ] 9 Flow end to end in the suite: photo, Generate 3D, basket, Open in Ramp Lab, two runs with the same fingerprint. (D3.1, D3.2, D3.5) Verify: smoke at `/` and under a subdirectory.
- [ ] 10 Phone viewport and reduced motion. (D3.3, D3.4) Verify: Playwright at 390×844 and with `reducedMotion: 'reduce'`.
- [ ] 11 No multi-color CSS background gradients; every overlay element shows a control, a value, a state or the emblem. (D5.3) Verify: CSS search for `gradient`; screenshots checked element by element.
- [ ] 12 Physics and API unchanged. (D1.7, D2.6, D4.1) Verify: `npm test`, `npm run build`, `npm run smoke`, `git diff --check` all exit 0; no diff under `packages/core/src/` from this work.
- [ ] 13 Submission evidence: quickstart run, one real requirement → existing test citing that ID → real output, hook described per `docs/hook-evidence.md`, prototype credited. (D4.2 to D4.5) Verify: `npm run verify:quickstart` passes; the chosen test is run for real before recording.

## Not verified

Everything above. Real phones and a public host are also untested.
