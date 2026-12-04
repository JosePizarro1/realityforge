# Demo Handoff: Tasks

Mark a task done only after its verification passes.

- [x] 1 `@realityforge/handoff` with Node tests: round trip, consumed once, size limit, bad header, checksum, version, name, expiry, blocked access, quota. (H1) (9 tests pass. They were written together with the implementation, not run first.)
- [x] 2 Hoop Game: Open in Ramp Lab (suite only), fallback message, hint in separate runs. (H2) (Smoke: suite handoff, blocked storage, single-app preview.)
- [x] 3 Ramp Lab: take handoff at startup, messages, sample fallback. (H3) (Smoke: same bytes by size and FNV-1a; invalid data; reload uses the sample ball.)
- [x] 4 `demo:build`, `demo`, landing page, static server with `--base`. (H4) (Smoke serves `dist-demo/` at `/` and `/demo/realityforge/`.)
- [x] 5 Responsive panel. (H5) (Smoke at 390×844 and 1280×720; the first run failed on the 16 px slider, fixed to 36 px.)
- [x] 6 Playwright: handoff at `/` and under a subdirectory with the real GLB; consumed once; two tilts; blocked storage; invalid data; separate run; 390×844 and desktop. Existing checks kept. (71/71.)
- [x] 7 `npm test`, `npm run build`, `npm run smoke`, `git diff --check`; README results and demo script. (All exit 0 on 2026-12-03.)

## Not verified
- Real phones (iOS Safari, Android Chrome) and a real static host under a subdirectory. Only headless Chrome with a 390×844 touch viewport and the local server were tested.
- `npm run demo` was not started as a long-running command here. The smoke test exercises the same build and server code.
