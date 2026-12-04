# @realityforge/core

Physics world, fixed-step simulation, zones, contact events and GLB normalization for RealityForge experiences. It is built on [Rapier 3D](https://rapier.rs) (WASM is bundled, nothing is downloaded at runtime) and [Three.js](https://threejs.org) for models.

The core reports facts: positions, contacts, zone enter/exit and step ticks. Scores, timers and UI belong to your app.

## Install

```bash
npm install three @realityforge/core   # three is a peer dependency (>= 0.170)
```

## Use

```ts
import { createWorld, loadGlb, normalizeModel, syncObject3D } from '@realityforge/core';
import ballUrl from '@realityforge/core/assets/sample-ball.glb?url'; // Vite

const world = await createWorld(); // gravity { x: 0, y: -9.81, z: 0 }, fixed step 1/60 s
world.addBody({ type: 'fixed', shape: { type: 'box', halfExtents: { x: 3, y: 0.1, z: 3 } }, position: { x: 0, y: -0.1, z: 0 } });
const ball = world.addBody({ id: 'ball', type: 'dynamic', shape: { type: 'sphere', radius: 0.12 }, position: { x: 0, y: 2, z: 0 } });
const zone = world.addZone({ id: 'landing', position: { x: 0, y: 0.15, z: 0 }, halfExtents: { x: 0.5, y: 0.15, z: 0.5 } });
const off = zone.on('enter', (e) => console.log(`${e.bodyId} arrived at t=${e.time}s`));

const visual = normalizeModel(await loadGlb(ballUrl), { diameter: 0.24 }); // appearance only
// each frame:
world.advance(frameSeconds); // whole fixed steps only, so results do not depend on FPS
syncObject3D(ball, visual);
```

## API

| Area | API |
|---|---|
| World | `createWorld({ gravity?, fixedTimeStep?, maxStepsPerAdvance? })`, `world.addBody`, `world.addZone`, `world.advance(frameDt)`, `world.on('zone:enter' \| 'zone:exit' \| 'contact:start' \| 'contact:end' \| 'step', fn)`, `world.removeBody`, `world.dispose()` |
| Body | `position`, `rotation`, `previousPosition`, `linearVelocity`, `mass`, `applyImpulse`, `setActive`, `reset`, `remove`, `on(...)` |
| Zone | `on('enter' \| 'exit', fn)`, `remove()` |
| Models | `loadGlb(url \| ArrayBuffer \| Blob)`, `normalizeModel(object, { diameter })`, `syncObject3D(body, object)` |
| Math | `quatFromAxisAngle`, `IDENTITY_QUAT` |

- Shapes are `sphere` or `box`, and the collider never comes from the GLB.
- Contact events are opt-in per body (`reportContacts: true`).
- Every `on` returns an unsubscribe function. `body.remove()` and `world.dispose()` clear subscriptions.
- `assets/sample-ball.glb` is a small sample model, deliberately off-center and oversized, so you can see normalization working.

## License

MIT
