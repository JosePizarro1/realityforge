# RealityForge

A TypeScript kit for building 3D experiences around real-world objects. Load a GLB model, give it physical properties, and program what happens when it touches something or crosses a zone.

One shared package, [`@realityforge/core`](packages/core), powers two separate apps:

| App | Folder | What it shows |
|---|---|---|
| Hoop Game | [`apps/hoop-game`](apps/hoop-game) | Throw a ball at a hoop. The app decides what counts as a basket. |
| Ramp Lab | [`apps/ramp-lab`](apps/ramp-lab) | Roll a ball down a ramp and time it. The app owns the stopwatch and the comparison. |

Built for **Kiroween 2026, Skeleton Crew**.

![Hoop Game](docs/screenshots/hoop-scored.png)
![Ramp Lab](docs/screenshots/lab-compare.png)

## What the core does (and does not)

- Physics world with configurable gravity (Rapier 3D), driven by a **fixed 1/60 s step** so results do not depend on browser FPS.
- Fixed and dynamic bodies (sphere, box) with per-body friction and restitution.
- Impulses, reset, removal with automatic cleanup of subscriptions.
- Sensor **zones** that emit `zone:enter` / `zone:exit` without stopping the body.
- GLB loading and **normalization** (re-center and rescale), so a different model never changes the physics. The visible mesh and the collider are separate: the ball collider is always a sphere.
- It does **not** know about scores, timers or UI. It emits data; each app interprets it.

## Run it

Requirements: Node 20+ and npm 10+.

```bash
git clone https://github.com/JosePizarro1/realityforge.git
cd realityforge
npm install        # also builds @realityforge/core (prepare script)
npm run dev:hoop   # http://localhost:5173
npm run dev:lab    # http://localhost:5174
```

Other commands:

```bash
npm test           # builds the core, then runs core + both apps' tests
npm run build      # builds the core and both apps
npm run smoke      # browser smoke test (needs Google Chrome, run after build)
```

Both apps ship with a sample ball (`packages/core/assets/sample-ball.glb`). In the Hoop Game you can pick another `.glb` file with the file input. If the file is invalid you get an error message and the current ball keeps working.

### Hoop Game rules

A point is scored when the ball **center** crosses the hoop plane **downward** inside `innerRadius - ballRadius` of the hoop axis. The crossing point is interpolated between the positions before and after each physics step, so fast shots are not missed. An upward pass through the hoop, a shot outside the opening and a rebound after a basket score nothing. A launch scores at most once. *Reset ball* keeps the score; *New game* clears it.

### Ramp Lab rules

The timer measures **simulated** time from release until the ball enters the goal zone, and stops once. Tilt and friction apply to the next run. The previous run is kept and compared with the current one.

## Use the package in a third app

Inside this monorepo, add the dependency to your app's `package.json` (`"@realityforge/core": "*"`) and run `npm install`. Then:

```ts
import { createWorld, loadGlb, normalizeModel, syncObject3D } from '@realityforge/core';
import sampleBallUrl from '@realityforge/core/assets/sample-ball.glb?url'; // Vite

const world = await createWorld({ gravity: { x: 0, y: -9.81, z: 0 } });

world.addBody({
  type: 'fixed',
  shape: { type: 'box', halfExtents: { x: 10, y: 0.5, z: 10 } },
  position: { x: 0, y: -0.5, z: 0 },
  restitution: 0.6,
});

const ball = world.addBody({
  type: 'dynamic',
  shape: { type: 'sphere', radius: 0.12 },
  position: { x: 0, y: 2, z: 0 },
  mass: 0.6, friction: 0.6, restitution: 0.75,
});
ball.applyImpulse({ x: 0, y: 2, z: -3 });

const zone = world.addZone({ id: 'goal', position: { x: 0, y: 0.5, z: -5 }, halfExtents: { x: 1, y: 0.5, z: 0.2 } });
const off = zone.on('enter', (e) => console.log(`${e.bodyId} reached ${e.zoneId} at t=${e.time}s`));

// Visual: the GLB is only appearance.
const visual = normalizeModel(await loadGlb(sampleBallUrl), { diameter: 0.24 });

// Each frame:
world.advance(frameSeconds);   // runs whole fixed steps
syncObject3D(ball, visual);    // copy position + rotation to the mesh

// Cleanup: body.remove() clears the body's subscriptions; world.dispose() frees everything.
```

`three` is a peer dependency. See [`.kiro/steering/architecture.md`](.kiro/steering/architecture.md) for the public API list and the separation rules.

## Project layout

```
.kiro/specs/realityforge/   requirements.md, design.md, tasks.md
.kiro/steering/             architecture.md
.kiro/hooks/                test-core-on-save.json
packages/core/              @realityforge/core
apps/hoop-game/             scoring rules live here
apps/ramp-lab/              stopwatch and comparison live here
scripts/                    sample GLB generator, browser smoke test
docs/screenshots/           captured by the smoke test
```

## How we used Kiro

**Spec first.** Before writing code we wrote `.kiro/specs/realityforge/`:
- `requirements.md` defines numbered acceptance criteria. Example: *R4.5* (a basket is a downward center crossing within `innerRadius - ballRadius`, compared before and after the physics step) and *R4.6/R4.7* (upward crossing, shot outside and rebound after a basket score zero; at most one point per launch).
- `design.md` fixes the public API and the decisions (Rapier sensors for zones, crossing detection done in the app, sphere collider independent of the GLB).
- `tasks.md` orders the work so it can be verified in four steps: ball falls and launches, one basket = one point, the lab imports the same package, clean-clone build.
- The tests cite those IDs (`R4.5 valid crossing`, `R4.7 single point per shot`, `R5.2 goal detection`).

**Steering.** `.kiro/steering/architecture.md` states the rule that kept the project clean: the core never contains scoring or timers, the score belongs to the hoop game, the stopwatch to the lab, and apps only import `@realityforge/core`. It also lists the public API a third experience should use.

**Hook.** `.kiro/hooks/test-core-on-save.json` runs `npm test -w @realityforge/core` on `PostFileSave` for paths matching `packages/core/`.
- Verification status: Kiro reported the hook as active only from the next session, so during the build session it **did not fire automatically**. We verified the hook file and ran its exact command by hand after a real change to `packages/core/src/world.ts` (all core tests passed). The run is recorded in [`docs/hook-evidence.md`](docs/hook-evidence.md). Automatic triggering still needs to be confirmed in a new session.

**A real example of the loop.** The first browser smoke test failed: the default shot did not score even though the Node tests passed. Reproducing it in the core showed that a body held inactive and then released lost its impulse, because Rapier reports mass 0 right after re-enabling a body. The fix (use the configured mass) went into `packages/core/src/world.ts` together with a regression test in the core and one in the hoop game, and the smoke test then passed 18/18.

## Previous prototype

The original idea included an HTML prototype that turns the silhouette of a round object into an approximate GLB mesh. **No code or assets from that prototype are included in this repository.** The sample GLB is generated by `scripts/generate-sample-ball.mjs`, written in this project. Silhouette conversion is not part of this delivery. See [`NOTICE-prototype.md`](NOTICE-prototype.md).

## License

MIT, see [`LICENSE`](LICENSE).

## Not in this first delivery

Camera capture, AI reconstruction, the live prompt editor and MCP. During the hackathon, natural language is used inside Kiro to build on this API.

## Known limits

- The browser bundle is large (about 2.8 MB, mostly Three.js and the Rapier WASM inlined as base64).
- Goal and zone events fire when the ball volume touches the zone, not exactly when its center crosses it.
- The rendering does not interpolate between physics steps.
