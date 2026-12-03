# RealityForge: Tasks

Mark a task done only after its verification passes. Order follows the acceptance order in `requirements.md`.

## Phase 0: Setup
- [x] 0.1 Root workspaces, tsconfig, `.gitignore` (does not ignore `.kiro/`), `prepare` script. Verify: `npm install` succeeds.
- [x] 0.2 Steering file and test hook. Verify: files exist; hook run recorded in README. (Hook command run manually; automatic trigger not yet observed, needs a new session.)

## Phase 1: Ball from the GLB falls, bounces, launches (R1, R3, R4.1, R4.4)
- [x] 1.1 Core world, fixed step, bodies (sphere, box), friction and restitution. Verify: tests `bounce`, `fixed step determinism`.
- [x] 1.2 Impulse, reset, remove with subscription cleanup. Verify: tests `impulse`, `reset`, `cleanup`.
- [x] 1.3 Zones with enter and exit that do not stop the body. Verify: test `zone does not stop body`.
- [x] 1.4 Sample GLB generator, `normalizeModel`, `loadGlb`. Verify: test loads `sample-ball.glb` and checks diameter and center.
- [x] 1.5 Hoop app scene: floor, ball with sample GLB, controls, launch. Verify: browser smoke test launches the ball.

## Phase 2: Basket scores exactly one point (R4.5 to R4.8)
- [x] 2.1 `ShotTracker`. Verify tests: valid crossing = 1, upward = 0, outside = 0, single point per shot, rebound after score = 0, fast crossing detected.
- [x] 2.2 Rim, backboard, score UI, Reset ball, New game. Verify: integration test with real world and a ballistic shot gives score 1.
- [x] 2.3 Local GLB loading with error message and fallback. Verify: browser test with a valid and a corrupt GLB.

## Phase 3: Ramp lab imports the same package (R5)
- [x] 3.1 `buildRampLayout` and `LabSession`. Verify tests: goal stops the timer once; higher tilt gives lower time; comparison output.
- [x] 3.2 Lab UI: tilt, friction, Start, Reset, timer, previous result. Verify: browser smoke test completes a run.
- [x] 3.3 Confirm both apps depend on `@realityforge/core` through workspaces. Verify: `npm ls @realityforge/core`.

## Phase 4: Clean clone (R6)
- [x] 4.1 README (English), `NOTICE-prototype.md`. Verify: manual review against R6.4.
- [x] 4.2 Clone to a temp dir, then `npm ci`, `npm test`, `npm run build`. Verify: all exit 0. (Done on commit 3a447b9: ci exit 0; tests 22 core + 22 hoop + 10 lab pass; build exit 0.)
- [ ] 4.3 Record commands, results and pending items.
