# RealityForge: Requirements

RealityForge is a TypeScript kit for building 3D experiences around real-world objects. A developer loads a GLB model, gives it physical properties and programs what happens when it touches something or crosses a zone. One package (`@realityforge/core`) powers two apps: a hoop game and a ramp lab.

## Scope

In scope: shared core, hoop game, ramp lab, sample GLB, local GLB loading, tests, build from a clean clone.
Out of scope for the first delivery: camera capture, AI reconstruction, silhouette-to-GLB conversion, live prompt editor, MCP.
Note: no prototype code or assets were incorporated (see `NOTICE-prototype.md`).

## Glossary

- **World**: physics simulation owned by the core.
- **Body**: fixed or dynamic rigid body with a sphere or box collider.
- **Zone**: sensor volume that emits events and never stops a body.
- **Fixed step**: constant simulation delta (1/60 s) independent of browser FPS.

## Requirements

### R1. Core world and bodies
User story: as a developer I create a world and add bodies without touching Rapier directly.

- R1.1 WHEN `createWorld({ gravity })` is called THEN the world SHALL use that gravity (default `{0,-9.81,0}`).
- R1.2 WHEN a body is added with shape `sphere` or `box` and `type` `fixed` or `dynamic` THEN the world SHALL return a handle exposing `position`, `rotation`, `previousPosition`, `linearVelocity`.
- R1.3 WHEN friction and restitution are given per body THEN they SHALL be applied to that body's collider only.
- R1.4 WHEN `body.applyImpulse(v)` is called THEN the velocity change SHALL equal `v / mass`.
- R1.5 WHEN `world.advance(frameDt)` is called THEN the world SHALL execute only whole fixed steps; the same total simulated time SHALL give the same result regardless of how frames are split.
- R1.6 WHEN `body.reset()` is called THEN position, rotation and velocities SHALL return to the creation values.
- R1.7 WHEN `body.remove()` is called THEN its collider SHALL be removed and every subscription made through that body SHALL be cleared.

### R2. Zones and events
- R2.1 WHEN a dynamic body overlaps a zone THEN the core SHALL emit `zone:enter { zoneId, bodyId }`; WHEN it leaves, `zone:exit`.
- R2.2 A zone SHALL NOT alter the motion of any body.
- R2.3 AFTER each fixed step the world SHALL emit `step { step, time, dt }`, and bodies SHALL expose positions before and after the step.
- R2.4 Every subscription SHALL return an unsubscribe function; `zone.remove()` and `world.dispose()` SHALL clear subscriptions.
- R2.5 The core SHALL NOT contain scoring, timers or UI rules.

### R3. Model normalization
- R3.1 WHEN a GLB is loaded THEN the visual SHALL be re-centered on its bounding-box center and scaled so its largest dimension equals the collider diameter.
- R3.2 The visual mesh SHALL be separate from the collider. The ball collider SHALL be a sphere regardless of the GLB.
- R3.3 Two GLBs with different native size or offset SHALL yield the same physical launch result.

### R4. Hoop game (`apps/hoop-game`)
- R4.1 WHEN the app opens THEN the sample ball SHALL be visible and launchable with no configuration.
- R4.2 The UI SHALL provide direction, angle and power controls, a visible score, a "Reset ball" button and a separate "New game" button.
- R4.3 WHEN the user picks a local GLB THEN it SHALL become the ball appearance. IF loading fails THEN the app SHALL show a clear message and keep the current ball usable.
- R4.4 The ball SHALL fall, bounce on the floor and respond to direction and power.
- R4.5 **Scoring.** WHEN the ball center crosses the hoop plane downward AND the interpolated crossing point lies within `innerRadius - ballRadius` of the hoop axis THEN the game SHALL add exactly one point. Crossing detection SHALL compare positions before and after the physics step so fast crossings are not missed.
- R4.6 An upward crossing, a shot outside the opening, and a bounce after a score SHALL add zero points.
- R4.7 A launch SHALL add at most one point. An upward crossing invalidates the rest of that shot.
- R4.8 "Reset ball" SHALL allow another launch and keep the score. "New game" SHALL set the score to zero.

### R5. Ramp lab (`apps/ramp-lab`)
- R5.1 The app SHALL contain a ramp, a ball, tilt and friction controls, a Start button and a timer, and SHALL import `@realityforge/core`.
- R5.2 The timer SHALL measure simulated time from release until the ball enters the goal zone, and SHALL stop exactly once.
- R5.3 Tilt and friction SHALL apply to the next run.
- R5.4 The app SHALL keep the previous run's result and show the comparison with the current one.
- R5.5 Reset SHALL allow repeating the experiment from the same start position.
- R5.6 Timer, results and comparison logic SHALL live in the app, not in the core.

### R6. Delivery
- R6.1 Both apps SHALL import the same local package through npm workspaces.
- R6.2 From a clean clone, `npm install`, `npm test` and `npm run build` SHALL succeed.
- R6.3 `.kiro/` SHALL be committed and not ignored.
- R6.4 The README SHALL describe how to run both apps, how to use the package from a third app, how Kiro was used, and the prototype status.

## Acceptance order (verification order)
1. Ball from the GLB falls, bounces and can be launched. (R1, R3, R4.1, R4.4)
2. Hoop detects a basket and adds exactly one point. (R4.5 to R4.8)
3. Ramp lab works importing the same package. (R5)
4. Both apps build and test from a clean clone. (R6)
