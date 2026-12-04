# RealityForge architecture rules

## Separation

- `packages/core` (`@realityforge/core`) owns physics, fixed step, bodies, zones, events and model normalization.
- The core never contains scoring, timers, UI or game rules. It reports facts: positions, contacts, zone enter/exit, step ticks.
- `apps/hoop-game` owns the score and the hoop crossing rule (`ShotTracker`).
- `apps/ramp-lab` owns the stopwatch, run results and comparison (`LabSession`).
- Knockdown was retired (code in git history at `apps/knockdown/`, commit `bfc583b`; spec in `.kiro/specs/knockdown/`). The only active apps are `apps/hoop-game` and `apps/ramp-lab`. The generic contact events it introduced stay in the core.
- `packages/capture` (`@realityforge/capture`) is optional: photo to approximate GLB, pure TypeScript, no runtime dependencies, local only. The core never imports it; apps that do not need photos do not depend on it.
- Apps never import from each other and never import Rapier directly. They import only `@realityforge/core` and, if they need photos, `@realityforge/capture`. To pass a model to another app in the same tab they use `@realityforge/handoff` (no dependencies); an app that only imports GLBs must not depend on `@realityforge/capture`.
- The visible mesh and the collider are separate. A GLB only changes appearance; the collider stays a sphere or box.

## Public API for a third experience

Import from `@realityforge/core` (and optionally `@realityforge/capture`):

- `createWorld`, `world.addBody`, `world.addZone`, `world.advance(frameDt)`, `world.on`, `world.removeBody`, `world.dispose`
- `Body`: `position`, `rotation`, `previousPosition`, `linearVelocity`, `mass`, `applyImpulse`, `setActive`, `reset`, `remove`, `on`
- `Zone`: `on`, `remove`
- `loadGlb`, `normalizeModel`, `syncObject3D`, `quatFromAxisAngle`

If a third app needs something missing, extend the core with a generic capability (not a game rule) and add a core test first.

## Rules when editing

- Every change in `packages/core/src` needs a test in `packages/core/test`. Run `npm test -w @realityforge/core`.
- Drive the simulation with `world.advance(frameDt)`; never step by raw FPS.
- Always keep unsubscribe functions and call them (or `body.remove()`) when an object goes away.
- Do not add `.kiro/` to `.gitignore`.
