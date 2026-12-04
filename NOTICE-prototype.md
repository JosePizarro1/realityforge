# Prototype provenance

RealityForge started from a single-file HTML prototype. The prototype turns the silhouette of a round object into an approximate GLB mesh. It is an approximation, not a faithful reconstruction.

## The prototype

- File: `RealityForge_Demo.html` (16,322 bytes, SHA-256 `c7d29bee4212f5e686884a4f366fde66d41a868c44c1f7defdbbb54171854f94`).
- Origin: created on 2026-12-02 in a ChatGPT/Codex conversation with the user, outside this repository and not in Kiro. The TypeScript adaptation (`packages/capture`) and its integration into the apps were done in this repository with Kiro. The prototype was kept outside the repository in `/tmp/realityforge-demo/`, with file times 2026-12-02 18:43 to 18:51 -05. The first commit of this repository (`e4e4807`) is from 2026-12-02 19:48 -05.
- The same folder held `Generar_con_TripoSR.py`, `test-demo.cjs`, `prueba.png`, `prueba-raw.rgba` and `smoke.glb`. None of them are in this repository.
- The first delivery (core, Hoop Game, Ramp Lab, Knockdown) used nothing from the prototype. The prototype was reused only for the photo-to-3D feature described below.

## What was reused, and where

`packages/capture` (`@realityforge/capture`) is a TypeScript rewrite of the prototype's conversion algorithm. These parts come from the prototype:

| Prototype (`reconstruct`, `exportGLB`) | Now in | Kept as in the prototype |
|---|---|---|
| Background from the four corner pixels at (2, 2) | `src/silhouette.ts` | Same corners, average color |
| Foreground test: RGB distance > 58 | `src/silhouette.ts` | Same default threshold (now an option) |
| Row rule: at least 8 pixels filling at least half the span; keep the longest run of rows; at least 18 rows | `src/silhouette.ts` | Same numbers |
| Revolution: 40 sides × 41 rings plus two flat caps; color sampled 2 px inside the edge; triangle order | `src/revolve.ts` | Same defaults and winding |
| sRGB to linear conversion of vertex colors | `src/revolve.ts` | Same formula |
| GLB layout: 12-byte header, JSON chunk padded with spaces, BIN chunk, 4-byte aligned buffer views, POSITION `min`/`max` | `src/glb.ts` | Same layout |

## What changed from the prototype

- **Typed and testable.** The code is pure TypeScript with no DOM, so it runs in Node tests and in the browser. Errors are a typed `CaptureError` with a code and an English message (the prototype threw a plain Spanish error).
- **Stricter validation.**
  - Buffer size and image dimensions are checked (32 to 4096 px).
  - An object touching any border is rejected as `touches-edge`. The prototype only rejected spans wider than 94 % of the image.
  - Separate codes for no silhouette and too small.
- **Mesh.** The mesh is recentered on its bounding box and scaled so its largest side is 2. It has area-weighted normals, and it switches to 32-bit indices when needed.
- **Material.** The prototype used an unlit material (`KHR_materials_unlit`). The material is now double-sided PBR, so the model is lit like the rest of the scene.
- **Browser input** (`src/browser.ts`, new): checks the file type, a 15 MB limit and decoding, then downscales to 512 px.
- **Not reused:**
  - camera capture;
  - the 2D canvas renderer and drag-to-rotate;
  - the Spanish UI and the synthetic example drawing;
  - the TripoSR script.

## Developed in this repository with Kiro

Everything else:

- the specs in `.kiro/specs/`, the steering and the hook;
- `packages/core`, and the `packages/capture` API and tests;
- the apps `apps/hoop-game` and `apps/ramp-lab` (and Knockdown, since retired; it remains in git history at commit `bfc583b`);
- the sample GLB generator (`scripts/generate-sample-ball.mjs`);
- the pumpkin example photo generator (`scripts/generate-sample-photo.mjs`, which draws its own image and does not use `prueba.png`);
- the tests and the browser smoke test.

## Third-party dependencies

Three.js, Rapier 3D (`@dimforge/rapier3d-compat`), Vite, Vitest, TypeScript and Playwright (development only, for the smoke test). Each keeps its own license. `@realityforge/capture` has no runtime dependencies.
