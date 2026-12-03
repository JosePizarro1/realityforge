# RealityForge: Design

## Layout

```
packages/core/        @realityforge/core  (TS, ESM, built to dist/)
apps/hoop-game/       Vite app, owns scoring
apps/ramp-lab/        Vite app, owns timer and comparison
apps/knockdown/       Vite app, owns pin counting (see .kiro/specs/knockdown)
.kiro/                spec, steering, hooks
```

npm workspaces link the package into both apps. The root `prepare` script builds the core so a fresh `npm install` leaves `dist/` ready.

## Core public API

```ts
const world = await createWorld({ gravity?: Vec3, fixedTimeStep?: number /* 1/60 */ });

const ball = world.addBody({
  id?: string, type: 'fixed' | 'dynamic',
  shape: { type: 'sphere', radius } | { type: 'box', halfExtents: Vec3 },
  position?: Vec3, rotation?: Quat,
  friction?: number, restitution?: number, mass?: number,
  linearDamping?: number, angularDamping?: number, userData?: unknown,
  reportContacts?: boolean,   // opt-in contact events (see .kiro/specs/knockdown)
});
ball.position / ball.rotation / ball.previousPosition / ball.linearVelocity / ball.mass
ball.applyImpulse(v); ball.setActive(bool); ball.reset(); ball.remove();
ball.on('zone:enter' | 'zone:exit' | 'contact:start' | 'contact:end', fn) -> unsubscribe

const zone = world.addZone({ id?, position, halfExtents, rotation? });
zone.on('enter' | 'exit', fn) -> unsubscribe; zone.remove();

world.on('zone:enter' | 'zone:exit' | 'contact:start' | 'contact:end' | 'step', fn) -> unsubscribe
world.advance(frameSeconds) -> number of fixed steps executed
world.removeBody(id); world.dispose();

normalizeModel(object3D, { diameter }) -> Group   // centers and scales
loadGlb(source: string | ArrayBuffer | File) -> Promise<Group>
syncObject3D(body, object3D)
quatFromAxisAngle(axis, angle)
```

## Key decisions

| Topic | Decision | Reason |
|---|---|---|
| Physics | `@dimforge/rapier3d-compat` | WASM embedded, same code in Node tests and the browser. |
| Fixed step | Accumulator, max 5 steps per frame, `integrationParameters.dt = 1/60` | Results independent of FPS (R1.5). |
| Zones | Rapier sensor colliders plus collision events | Do not affect motion (R2.2). |
| Crossing detection | Done in the app from `previousPosition` and `position` | Scoring is game logic (R2.5). Interpolation handles fast crossings. |
| CCD | Enabled on dynamic bodies | Avoids tunneling through thin rim colliders. |
| Ball collider | Sphere, mass set explicitly | GLB never changes the physics (R3). |
| Pause before launch | `setActive(false)` (Rapier `setEnabled`) | Ball waits in place without gravity. |
| Subscriptions | Each body and zone tracks its own unsubscribers | `remove()` clears them (R1.7). |

## Normalization

`Box3` of the loaded scene gives center `c` and size `s`. The wrapper group scales by `diameter / max(s.x,s.y,s.z)` and offsets by `-c * scale`. The sample GLB is intentionally off-center and about 50x larger than the collider to prove this.

## Hoop game

- `ShotTracker` (pure, no physics): `launch()`, `update(prev, cur)` returns `'score' | 'upward' | 'none'`, `score`, `newGame()`.
- Crossing: `prev.y > planeY >= cur.y`; `t = (prev.y - planeY)/(prev.y - cur.y)`; point = lerp; valid if `hypot(dx, dz) <= innerRadius - ballRadius`.
- Upward crossing (`prev.y < planeY <= cur.y`, same horizontal test not required) marks the shot invalid.
- Scene: floor, backboard (box), rim (ring of small fixed spheres), ball (sphere). Impulse = mass * power * direction(yaw, pitch).

## Ramp lab

- `buildRampLayout(tiltDeg)`: pure geometry (center, rotation, ball start, goal zone).
- `LabSession`: states `idle | running | finished | timeout`. Adds the fixed `dt` from `world.on('step')` while running; `goal` zone enter by the ball finishes once. Stores `previous` and `current` and produces a comparison.
- Each run rebuilds the ramp with the current tilt and sets friction on the ramp and ball.

## Testing strategy

- Core (Vitest, Node): bounce, fixed-step determinism, zone events without stopping, subscription cleanup, impulse, reset, normalization with the sample GLB.
- Hoop: `ShotTracker` unit tests plus integration with the real world using a ballistic shot.
- Ramp: goal detected once, tilt changes time, comparison logic.
- Browser smoke test (Playwright with local Chrome): both apps load, main flows work, a corrupt GLB shows an error.
