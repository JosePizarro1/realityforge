# Photo Capture: Requirements

A user photographs a round object (ball, fruit, bottle) on a plain, contrasting background. RealityForge turns the silhouette into an approximate 3D mesh by revolving it around its vertical axis, exports it as GLB, and uses it as the ball appearance in the Hoop Game and the Ramp Lab. The result is an **approximation**, not a faithful reconstruction.

Feature spec, requirements first. IDs P1 to P6. The reference was the local prototype `RealityForge_Demo.html` (see `NOTICE-prototype.md` for what was reused).

## Scope

In scope: optional package `@realityforge/capture`, photo upload and generation in the Hoop Game, GLB export, loading the same GLB in the Ramp Lab, tests, smoke checks, README and demo script.
Out of scope: camera capture (`getUserMedia`), AI reconstruction (TripoSR or similar), textures, non-round objects, background removal on busy backgrounds.

## Glossary

- **Photo**: RGBA pixels decoded in the browser from a user file.
- **Background color**: average of the four corner pixels of the photo.
- **Silhouette**: the longest run of image rows whose foreground pixels form a solid span, with left and right edges per row.
- **Revolved mesh**: a mesh built by spinning each silhouette row's half-width around the vertical axis.
- **Previous model**: the ball appearance shown before the user tried a new photo or GLB.

## Requirements

### P1. Optional capture package
User story: as a developer I add photo-to-GLB to an experience only if I need it.

- P1.1 The capture code SHALL live in `packages/capture` (`@realityforge/capture`), separate from `@realityforge/core`.
- P1.2 `@realityforge/core` SHALL NOT import `@realityforge/capture`. An app that does not use capture SHALL NOT depend on it.
- P1.3 The conversion (silhouette, mesh, GLB encoding) SHALL be pure TypeScript with no DOM, so it runs in Node tests and in the browser.
- P1.4 All processing SHALL run locally in the browser. The package SHALL NOT call any network service or need a key.

### P2. Silhouette to mesh
- P2.1 WHEN a photo shows one object on a plain background that differs from it by more than the color threshold THEN the package SHALL return a silhouette and a closed revolved mesh with per-vertex colors sampled from the photo.
- P2.2 The mesh SHALL have positions, normals, colors and triangle indices, and every index SHALL point to an existing vertex.
- P2.3 The mesh SHALL be centered on the origin and its largest dimension SHALL be 2 (it is normalized again when used).
- P2.4 IF the photo has no clear silhouette (uniform image, too few rows, object touching the image border, or a silhouette too thin) THEN the package SHALL throw a `CaptureError` with a code and an English message that tells the user what to change.
- P2.5 IF the input is not a valid image buffer (wrong length, size below 32 px or above 4096 px) THEN the package SHALL throw a `CaptureError` before processing.

### P3. GLB export and import
- P3.1 The package SHALL encode the mesh as a binary glTF 2.0 file (GLB) with a valid header, a JSON chunk and a BIN chunk.
- P3.2 WHEN the exported GLB is loaded with `loadGlb` from `@realityforge/core` THEN it SHALL produce a mesh with the same vertex and triangle counts, and `normalizeModel` SHALL scale it to the requested diameter.

### P4. Photo input validation in the browser
- P4.1 WHEN a file is chosen THEN the app SHALL reject files that are not images or are larger than 15 MB with a clear message.
- P4.2 The decoded photo SHALL be downscaled so its largest side is at most 512 px before processing.
- P4.3 IF decoding or conversion fails THEN the app SHALL show the error and SHALL keep the previous model as the ball appearance.

### P5. Hoop Game
- P5.1 The Hoop Game SHALL offer photo upload, a "Generate 3D" step, a preview of the generated model and an "Export GLB" button.
- P5.2 WHEN a model is generated THEN it SHALL become the ball appearance. The collider SHALL stay a sphere with the same radius and mass, so launches and scoring are unchanged.
- P5.3 Launch, Reset ball, New game and GLB file loading SHALL keep working as before.
- P5.4 "Export GLB" SHALL be enabled only after a successful generation and SHALL download the GLB that is shown.
- P5.5 The app SHALL start with the sample GLB, with no photo needed.

### P6. Ramp Lab
- P6.1 The Ramp Lab SHALL load a GLB file (including one exported by the Hoop Game) as the ball appearance, keeping the collider a sphere.
- P6.2 IF the GLB fails to load THEN the Ramp Lab SHALL show the error and keep the previous model.
- P6.3 WHEN a custom model is loaded THEN the user SHALL be able to run the experiment again with different tilts, and the previous result and comparison SHALL keep working.
- P6.4 The Ramp Lab SHALL start with the sample GLB.

## Acceptance order (verification order)
1. Capture package converts a valid silhouette, rejects invalid ones, and its GLB loads back through the core. (P1 to P3)
2. Hoop Game: photo, generate, preview, export, reimport, basket. (P4, P5)
3. Ramp Lab: load the same GLB, two runs with different tilts. (P6)
4. `npm test`, `npm run build`, `npm run smoke` exit 0; no regression in existing tests.
