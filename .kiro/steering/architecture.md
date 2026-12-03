# RealityForge architecture rules

## Separation

- `packages/core` (`@realityforge/core`) owns physics, fixed step, bodies, zones, events and model normalization.
- The core never contains scoring, timers, UI or game rules. It reports facts: positions, contacts, zone enter/exit, step ticks.
- `apps/hoop-game` owns the score and the hoop crossing rule (`ShotTracker`).
- `apps/ramp-lab` owns the stopwatch, run results and comparison (`LabSession`).
- `apps/knockdown` owns pin counting, the first-hit rule and the bowling UI (`PinCounter`).
- Apps never import from each other and never import Rapier directly. They import only `@realityforge/core`.
- The visible mesh and the collider are separate. A GLB only changes appearance; the collider stays a sphere or box.

## Public API for a third experience

Import from `@realityforge/core` only:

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
