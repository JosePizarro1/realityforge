# Photo Capture: Tasks

Mark a task done only after its verification passes. Order follows the acceptance order in `requirements.md`.

## Phase 1: Capture package (P1, P2, P3)
- [x] 1.1 Create `packages/capture` (package, tsconfig, Vitest). Write tests first for valid conversion, invalid silhouettes, bad buffers, GLB structure and round trip through the core. Verify: tests fail before the implementation. (P1.1, P2, P3) (Observed: 14 of 14 failed with `extractSilhouette is not a function`.)
- [x] 1.2 Implement `extractSilhouette`, `revolveSilhouette`, `encodeGlb`, `photoToGlb`, `CaptureError`. Verify: `npm test -w @realityforge/capture` passes. (P2.1 to P2.5, P3.1, P3.2)
- [x] 1.3 Implement `fileToRgba` (browser) with type, size and decode checks and downscale. Verify: type-check; exercised by the smoke test. (P4.1, P4.2) (Smoke covers the non-image rejection, a uniform PNG and the example photo. The 15 MB limit and the 512 px downscale are in the code but no test exercises them.)
- [x] 1.4 Sample photo generator and asset. Verify: the PNG converts in a Node test. (P5.5 demo) (`test/samplePhoto.test.ts`.)
- [x] 1.5 Root wiring: build capture in `prepare`, `test` and `build`; core does not import capture. Verify: `grep` check and `npm run build`. (P1.2) (`grep` finds no capture import in the core, Ramp Lab or Knockdown; only the Hoop Game depends on it.)

## Phase 2: Hoop Game (P4, P5)
- [x] 2.1 Photo input, example photo, Generate 3D, status messages, previous model kept on failure. (P4.3, P5.1, P5.2)
- [x] 2.2 Preview canvas and Export GLB. (P5.1, P5.4)
- [x] 2.3 Smoke: generate, preview, export, re-import, score 1; invalid file and uniform photo keep the model. Verify: `npm run smoke`. (P5.3)

## Phase 3: Ramp Lab (P6)
- [x] 3.1 GLB input with error message and fallback. (P6.1, P6.2, P6.4)
- [x] 3.2 Smoke: load the GLB exported by the Hoop Game, two runs with different tilts, comparison shown. Verify: `npm run smoke`. (P6.3)

## Phase 4: Delivery
- [x] 4.1 Core hook: remove the pipe to `tail`, record whether automatic execution was observed. Verify: hook file and `docs/hook-evidence.md`. (Pipe removed; forced failure now exits 1 instead of 0. Automatic firing was not observed and is recorded as unconfirmed.)
- [x] 4.2 `NOTICE-prototype.md`, README (English, real Kiro evidence, demo script), steering update.
- [x] 4.3 Final: `npm test`, `npm run build`, `npm run smoke` exit 0. (2026-12-03: tests 33 core + 15 capture + 22 hoop + 10 lab + 20 knockdown pass; build exit 0; smoke 38/38.)

## Open (not blocking local delivery)
- [ ] 5.1 Confirm the core hook fires automatically on an editor save in a new Kiro session and record it in `docs/hook-evidence.md`.
