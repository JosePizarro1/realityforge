# Demo Handoff: Requirements

Demo flow for Kiroween: photo, then Generate 3D in the Hoop Game, then a basket, then **Open in Ramp Lab**. The same mesh appears in the Ramp Lab automatically and the user compares tilts. Everything is local, with no backend. IDs H1 to H5.

## Glossary

- **Suite**: the three apps built as sibling folders of one origin (`hoop-game/`, `ramp-lab/`, `knockdown/`) plus a landing page, produced by `npm run demo:build`.
- **Handoff**: one GLB passed from the Hoop Game to the Ramp Lab through `sessionStorage` in the same tab.
- **Separate run**: an app started on its own (`npm run dev:hoop`, `vite preview` of one app).

## Requirements

### H1. Handoff package
- H1.1 The handoff code SHALL live in `@realityforge/handoff`, with no dependency on `@realityforge/core` or `@realityforge/capture`. The Ramp Lab SHALL NOT depend on `@realityforge/capture`.
- H1.2 WHEN a GLB is offered THEN it SHALL be stored as a versioned JSON envelope with base64 data, byte size, checksum, file name and creation time, under one fixed key.
- H1.3 IF the GLB is larger than 1 MB, or is not a glTF 2.0 binary whose header length matches its size, THEN the offer SHALL be refused and nothing SHALL be stored.
- H1.4 WHEN the Ramp Lab takes the handoff THEN the key SHALL be removed before validation, so the data is used at most once, valid or not.
- H1.5 IF the stored value is malformed, has the wrong version, size or checksum, an unsafe name, or is older than 10 minutes THEN taking it SHALL return an `invalid` result and no data.
- H1.6 IF `sessionStorage` is missing, throws on access, or throws on write (quota) THEN offer and take SHALL return a `blocked` result and never throw.

### H2. Hoop Game
- H2.1 WHEN a model was generated from a photo in a suite build THEN **Open in Ramp Lab** SHALL be enabled; it SHALL offer the shown GLB and navigate to `../ramp-lab/`.
- H2.2 IF the offer fails THEN the Hoop Game SHALL stay on the page, keep the game playable and tell the user to use Export GLB.
- H2.3 In a separate run the button SHALL be disabled and explain that it works in `npm run demo`. Export GLB and the GLB input SHALL keep working.

### H3. Ramp Lab
- H3.1 WHEN the Ramp Lab starts with a valid handoff THEN the handed-over mesh SHALL become the ball appearance and the page SHALL say where it came from.
- H3.2 IF the handoff is invalid THEN the Ramp Lab SHALL show a short message and start with the sample ball. With no handoff or blocked storage, it SHALL start with the sample ball.
- H3.3 Manual GLB import SHALL keep working. Physics, colliders and run results SHALL not depend on the appearance.

### H4. Suite and paths
- H4.1 `npm run demo:build` SHALL produce `dist-demo/` with the three apps and a landing page that links them. `npm run demo` SHALL build it and serve it on one origin. The individual `dev:*` commands SHALL stay.
- H4.2 All links and assets SHALL be relative, so the suite works at `/` and under a subdirectory.
- H4.3 No photo or GLB SHALL be sent over the network.

### H5. Layout
- H5.1 At 390×844 and at 1280×720, the capture and transfer controls (Photo, Example photo, Generate 3D, Export GLB, Open in Ramp Lab) and the Ramp Lab's GLB input and Start button SHALL be reachable, inside the viewport width, and at least 36 px tall.

## Verification
- Unit tests for H1 in Node.
- Playwright, on the suite served at `/` and under a subdirectory: the real generated GLB is handed over byte for byte, consumed once, used for two runs at different tilts. Also checked: blocked storage, invalid data, the separate run and both viewports.
- `npm test`, `npm run build`, `npm run smoke`, `git diff --check`.
