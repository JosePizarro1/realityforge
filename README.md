# RealityForge

A TypeScript kit for building 3D experiences around real-world objects. Photograph a round object or load a GLB model, give it physical properties, and program what happens when it touches something or crosses a zone.

One shared package, [`@realityforge/core`](packages/core), powers two separate apps:

| App | Folder | What it shows |
|---|---|---|
| Hoop Game | [`apps/hoop-game`](apps/hoop-game) | Throw a ball at a hoop. The app decides what counts as a basket. |
| Ramp Lab | [`apps/ramp-lab`](apps/ramp-lab) | Roll a ball down a ramp and time it. The app owns the stopwatch and the comparison. |

An optional second package, [`@realityforge/capture`](packages/capture), turns a photo into an approximate GLB in the browser. The Hoop Game uses it to generate and export a ball, and the Ramp Lab loads the exported file.

Built for **Kiroween 2026, Skeleton Crew**.

[Try the live demo](https://josepizarro1.github.io/realityforge/)

![Hoop Game with a ball generated from a photo](docs/screenshots/hoop-photo.png)
![Hoop Game](docs/screenshots/hoop-scored.png)
![Ramp Lab](docs/screenshots/lab-compare.png)

## What the core does (and does not)

- Physics world with configurable gravity (Rapier 3D), driven by a **fixed 1/60 s step** so results do not depend on browser FPS.
- Fixed and dynamic bodies (sphere, box) with per-body friction and restitution.
- Impulses, reset, removal with automatic cleanup of subscriptions.
- Sensor **zones** that emit `zone:enter` / `zone:exit` without stopping the body.
- Opt-in **contact events** (`contact:start` / `contact:end`) when two bodies touch.
- GLB loading and **normalization** (re-center and rescale), so a different model never changes the physics. The visible mesh and the collider are separate: the ball collider is always a sphere.
- It does **not** know about scores, timers or UI. It emits data; each app interprets it.

## Run it

Requirements: Node 20+ and npm 10+.

```bash
git clone https://github.com/JosePizarro1/realityforge.git
cd realityforge
npm install        # also builds @realityforge/core and @realityforge/capture (prepare script)
npm run dev:hoop   # http://localhost:5173
npm run dev:lab    # http://localhost:5174
```

### Demo suite (one origin, for the video)

```bash
npm run demo       # builds dist-demo/ and serves it at http://127.0.0.1:4180/
node scripts/serve-demo.mjs --base /demo/realityforge/   # same folder under a subdirectory
```

`dist-demo/` holds a landing page and the two apps as sibling folders (`hoop-game/`, `ramp-lab/`). All links are relative, so the folder works at the root or under any subdirectory of a static host.

In the suite, **Open in Ramp Lab** in the Hoop Game carries the generated mesh to the Ramp Lab in the same tab. It uses `@realityforge/handoff`:

- The GLB goes into `sessionStorage` as base64 in a JSON envelope with a version, size, FNV-1a checksum, safe file name and timestamp.
- The limit is 1 MB. Only a glTF 2.0 binary whose header length matches is accepted.
- The Ramp Lab removes the entry before validating it, so it is used at most once. A tampered or expired entry is ignored with a message.
- If storage is blocked or full, the Hoop Game stays on the page, keeps playing and points to *Export GLB*.
- In separate runs (`dev:*`, single-app preview) the button is disabled with the same hint.
- Manual *Export GLB* and GLB import work everywhere. Nothing is sent over the network.

Other commands:

```bash
npm test           # builds the packages, then runs core, capture and all app tests
npm run build      # builds the three packages, the two apps and dist-demo/
npm run smoke      # browser smoke test (needs Google Chrome, run after build)
```

Every app starts with a sample ball (`packages/core/assets/sample-ball.glb`), so it works with no photo. In the Hoop Game and the Ramp Lab you can pick another `.glb` file. If the file is invalid you get an error message and the current ball keeps working.

### Photo to 3D (`@realityforge/capture`)

In the Hoop Game, open **Photo to 3D**:

1. Choose a photo of one round object (ball, fruit, bottle) on a plain background that contrasts with it, with a margin around the object. *Example photo* loads a bundled pumpkin.
2. Press **Generate 3D**. Each row of the silhouette is spun around the vertical axis into a mesh, which becomes the ball and spins in the preview.
3. Press **Export GLB** to download it, then load that file in the Ramp Lab and run the experiment with any tilt.

How it behaves:

- Everything runs in the browser. Nothing is uploaded and no key is needed.
- The shape is an **approximation**: the back of the object mirrors the front.
- The collider is still a sphere of the same radius and mass, so launches, scores and lab times do not change.
- Rejected inputs show a message and keep the previous ball:
  - a file that is not an image, or is larger than 15 MB;
  - a photo that cannot be decoded;
  - a uniform or low-contrast photo;
  - an object that touches the edge of the photo or is too small.

```ts
import { photoToGlb, CaptureError } from '@realityforge/capture';
import { fileToRgba, downloadGlb } from '@realityforge/capture/browser';
import { loadGlb, normalizeModel } from '@realityforge/core';

try {
  const { glb, triangles } = photoToGlb(await fileToRgba(file)); // pure, also runs in Node
  const ball = normalizeModel(await loadGlb(glb.slice().buffer), { diameter: 0.24 });
  downloadGlb(glb, 'my-ball.glb');
} catch (err) {
  if (err instanceof CaptureError) showMessage(err.message); // err.code: 'touches-edge', ...
}
```

`@realityforge/capture` has no runtime dependencies and the core does not depend on it. The Ramp Lab does not depend on it either: the Ramp Lab imports GLBs through the core and takes handoffs through `@realityforge/handoff`, which depends on nothing.

### Hoop Game rules

A point is scored when the ball **center** crosses the hoop plane **downward** inside `innerRadius - ballRadius` of the hoop axis. The crossing point is interpolated between the positions before and after each physics step, so fast shots are not missed. An upward pass through the hoop, a shot outside the opening and a rebound after a basket score nothing. A launch scores at most once. *Reset ball* keeps the score; *New game* clears it.

### Ramp Lab rules

The timer measures **simulated** time from release until the ball enters the goal zone, and stops once. Tilt and friction apply to the next run. The previous run is kept and compared with the current one.

## Packages and quickstart outside the monorepo

| Package | What | Runtime dependencies | License |
|---|---|---|---|
| [`@realityforge/core`](packages/core/README.md) | physics, zones, contacts, GLB normalization | `@dimforge/rapier3d-compat`; peer `three` | MIT |
| [`@realityforge/capture`](packages/capture/README.md) | photo to approximate GLB | none | MIT |
| [`@realityforge/handoff`](packages/handoff/README.md) | GLB between pages in one tab | none | MIT |

None of them is published to npm yet. To use them in another project:

```bash
npm run pack:packages        # builds the three packages, writes dist-pack/*.tgz (git-ignored)
npm run verify:quickstart    # installs the tarballs into a clean temp copy of examples/quickstart, builds and runs it
```

[`examples/quickstart`](examples/quickstart/README.md) is a minimal Vite and TypeScript app. It drops a ball that uses the sample GLB as its appearance and reports when it reaches a zone, through the public core API only. `verify:quickstart` checks it in a fresh temporary folder outside the repository:

- it installs the three `.tgz` files (no links, no aliases, no symlinks into the repo; the script asserts this);
- `npm run build` and the Node `npm run check` pass;
- the built page in headless Chrome shows the arrival, makes no outside requests and logs no errors.

The temp folder is deleted afterwards, and the screenshot is in `docs/screenshots/quickstart.png`.

The install needs network access to the npm registry for `three`, Rapier, Vite and TypeScript. Only the `@realityforge/*` packages come from the local tarballs.

## Use the package in another app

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

### Contact events

A body created with `reportContacts: true` reports when it starts and stops touching another body. Bodies without the flag add no events, so existing worlds are unchanged.

```ts
import type { ContactEvent } from '@realityforge/core';

const ball = world.addBody({ id: 'ball', type: 'dynamic', shape: { type: 'sphere', radius: 0.1 }, reportContacts: true });

// World level: every reported contact. bodyA/bodyB are body ids, time is simulated seconds.
const offWorld = world.on('contact:start', (e: ContactEvent) => console.log(e.bodyA, 'touched', e.bodyB, 'at', e.time));

// Body level: bodyA is always the subscribed body, bodyB the other one.
const offBall = ball.on('contact:start', (e) => console.log('ball hit', e.bodyB));
ball.on('contact:end', (e) => console.log('ball left', e.bodyB));
```

- A pair is reported when **at least one** of the two bodies has `reportContacts: true`. Both bodies and the world receive the event.
- `contact:start` fires once when a touch begins and `contact:end` once when it ends. A ball resting on the floor produces one `contact:start` and nothing more until it leaves.
- Overlaps with a zone produce only `zone:enter` / `zone:exit`, never contact events.
- A removed body emits nothing, including no late `contact:end`. `body.remove()` clears its subscriptions and `world.dispose()` clears all of them. Every `on` returns an unsubscribe function.
- The core reports the fact only. What a contact means (a hit pin, a foul) is decided by the app.

`three` is a peer dependency. See [`.kiro/steering/architecture.md`](.kiro/steering/architecture.md) for the public API list and the separation rules.

## Project layout

```
.kiro/specs/realityforge/   requirements.md, design.md, tasks.md
.kiro/specs/knockdown/      contact events + Knockdown (K1 to K5); the app is retired, spec kept
.kiro/specs/photo-capture/  photo to GLB, Hoop and Ramp integration (P1 to P6)
.kiro/specs/demo-handoff/   demo suite, Open in Ramp Lab, layout (H1 to H5)
.kiro/steering/             architecture.md
.kiro/hooks/                test-core-on-save.json
packages/core/              @realityforge/core
packages/capture/           @realityforge/capture (optional photo to GLB)
packages/handoff/           @realityforge/handoff (GLB between apps in the same tab)
site/                       landing page of the demo suite
examples/quickstart/        standalone Vite + TS app that installs the .tgz packages
apps/hoop-game/             scoring rules live here
apps/ramp-lab/              stopwatch and comparison live here
scripts/                    sample generators, demo build/server, pack, quickstart check, smoke test
docs/screenshots/           captured by the smoke test
```

## How we used Kiro

Everything below can be checked in the repository and its history:

| Commit | Content |
|---|---|
| `e4e4807` | core, hoop game, ramp lab, spec, steering, hook |
| `3a447b9` | license and hook evidence |
| `bfc583b` | contact events and Knockdown (Knockdown later retired; the events stay in the core) |

The photo capture work is not committed yet.

**Specs before code.** Each feature has a spec in `.kiro/specs/` with numbered EARS requirements, a design and a task list, written before the code:

| Spec | IDs | Example |
|---|---|---|
| `realityforge/` | R1 to R6 | *R4.5*: a basket is a downward crossing of the ball center inside `innerRadius - ballRadius` |
| `knockdown/` | K1 to K5 | *K1.5*: contacts with a zone produce zone events only (app retired; K1 core events remain) |
| `photo-capture/` | P1 to P6 | *P4.3*: a failed photo keeps the previous model |

Test names cite these IDs (`R4.7 single point per shot`, `K1.7 a removed body emits nothing`, `P3.2 the exported GLB loads back through @realityforge/core`). Tasks are marked done only after their verification ran.

**Tests first, observed failing.**
- Contact events: the 11 core tests in `packages/core/test/contacts.test.ts` were run before the implementation. 6 failed and 5 passed. The 5 check that nothing is emitted, so they pass vacuously until real events exist. After the implementation all 33 core tests passed.
- Capture: the 14 tests in `packages/capture/test/capture.test.ts` all failed first (`extractSilhouette is not a function`), then passed.

**Steering.** `.kiro/steering/architecture.md` sets the rules:
- The core holds no game rules.
- Each app owns its rules (`ShotTracker`, `LabSession`, `PinCounter`).
- Apps import only the packages, never Rapier or each other.
- Every core change needs a core test.

Knockdown (since retired) needed a new capability, so contact events went into the core as a generic, opt-in feature with tests. They stay in the core. Photo capture went into a separate optional package, so the core stayed unchanged.

**Hook.** `.kiro/hooks/test-core-on-save.json` runs `npm test -w @realityforge/core` on `PostFileSave` for `packages/core/`.
- Its original command piped into `tail -30`. With a forced failure, that pipe returned exit 0 and hid the failure. Without the pipe the same check returns 1, so the pipe was removed.
- Automatic firing has **not been observed**. Agent and shell writes to `packages/core/` produced no hook output, and a human editor save has not been tested yet. The core suite always runs through `npm test`.
- Details: [`docs/hook-evidence.md`](docs/hook-evidence.md).

**Real examples of the loop.**
- *Hoop Game.* The first browser smoke test failed: the default shot did not score although the Node tests passed. A body held inactive and then released lost its impulse, because Rapier reports mass 0 right after re-enabling a body. The fix (use the configured mass) went into `packages/core/src/world.ts` with regression tests in the core and in the hoop game.
- *Photo capture.* The first smoke run with photo capture passed 36/38. The exported GLB was saved under a temporary name, so re-importing it showed a different file name than the app's `pumpkin.glb`. The smoke test now writes `pumpkin.glb` into a unique temporary folder, removes the folder at the end, and passes 38/38.
- *Demo layout.* The first run with the new suite checks passed 68/71. On desktop and on a 390×844 phone, the Ramp Lab tilt slider was 16 px tall, below the 36 px target the checks require. The sliders got a 36 px touch target, the check was kept as written, and the next run passed 71/71.

**Current status** (2026-12-03, after the visual polish and the removal of Knockdown). Commands were run one after another, because `npm test` and `npm run build` both rewrite `packages/*/dist`:

| Check | Status |
|---|---|
| `npm test` | passes: 103 unit tests (33 core, 15 capture, 9 handoff, 32 Hoop Game, 14 Ramp Lab) |
| `npm run build` | passes: 3 packages, 2 apps and `dist-demo/` |
| HTTP check of `dist-demo/` | passes at `/` and under `/demo/realityforge/`: the landing page links exactly `./hoop-game/` and `./ramp-lab/`, both return 200, `knockdown/` returns 404 |
| `npm run smoke` (full browser run) | **pending**. The last run stopped at its first step: with the new court and lighting, the Hoop Game took 18 to 38 s to start in headless Chrome with software rendering (about 0.3 fps), and the harness waits 15 s. Its 16 new checks for the polish have not run yet. |
| Interactive check in a real browser | done by hand: example photo, then 3D in 26 ms (3280 triangles), a basket, the same `pumpkin.glb` in the Ramp Lab, 2.667 s at 15° and 1.933 s at 30° |
| `npm run verify:quickstart` | last passed 16/16 on 2026-12-03 19:15; not re-run since |
| Published demo | not published yet; to verify once hosted |

History: on 2026-12-03 19:15, before the polish and with three apps, the full smoke passed 71/71.

Limits:
- The quickstart install needs the npm registry for third-party dependencies.
- Browsers were Chrome only, with a 390×844 touch viewport for phones. No real phones, Safari or Firefox.

## Demo script (about 2 minutes)

Start with `npm run demo` and open `http://127.0.0.1:4180/`.

1. **0:00 Hook.** On the landing page: "RealityForge: photograph a real object, shoot it, then roll it down a ramp." Click *Hoop Game*.
2. **0:15 Photo to 3D.** Press *Example photo* and *Generate 3D*. The pumpkin appears in the preview and becomes the ball; point at the generation time and triangle count. Optionally, upload a blank photo to show the error and that the ball stays.
3. **0:40 Basket.** Press *Launch*. It scores 1, and the rebounds add nothing. "The collider is still a sphere; the photo only changes the look."
4. **0:55 Open in Ramp Lab.** One click: the Ramp Lab opens with the same pumpkin ("Ball from the Hoop Game: pumpkin.glb"). Run at tilt 15, then at 30. The second run is faster and the comparison shows it. "No server: the GLB moved inside this tab." *Export GLB* still gives the file for manual use.
5. **1:25 Kiro.** Show `.kiro/specs/demo-handoff/requirements.md` (H-IDs), a test named after an ID, the steering rule, and the hook with its exit-code fix.
6. **1:50 Close.** "One core, two optional packages, two apps, one origin."

## Previous prototype

Photo to 3D is a TypeScript rewrite of the algorithm in the HTML prototype `RealityForge_Demo.html`. The prototype was created on 2026-12-02 in a ChatGPT/Codex conversation with the user, outside this repository and not in Kiro. The TypeScript adaptation and the integration into this repository were done with Kiro. The reused parts are the background detection, the row rules, the revolution and the GLB layout. Validation, normals, the PBR material, typed errors and the browser input are new. The camera, renderer, UI and TripoSR script were not reused. The list of reused parts, with file names and changes, is in [`NOTICE-prototype.md`](NOTICE-prototype.md).

## License

MIT, see [`LICENSE`](LICENSE).

## Not in this delivery

Camera capture, AI reconstruction (for example TripoSR), textured meshes, the live prompt editor and MCP.

## Known limits

- The browser bundle is large (about 2.8 MB, mostly Three.js and the Rapier WASM inlined as base64).
- Goal and zone events fire when the ball volume touches the zone, not exactly when its center crosses it.
- The rendering does not interpolate between physics steps.
- Photo to 3D only suits round, roughly symmetric objects on a plain background. The back mirrors the front, and busy backgrounds are rejected rather than cleaned up.
