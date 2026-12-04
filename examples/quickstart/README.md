# RealityForge quickstart

A minimal Vite and TypeScript app outside the monorepo. A ball that uses the sample GLB as its appearance (with a sphere collider) falls onto a floor, and a zone reports when it arrives. It uses only the public API of `@realityforge/core`.

## Run it from the tarballs

From the RealityForge repository:

```bash
npm install
npm run pack:packages          # writes dist-pack/realityforge-{core,capture,handoff}-0.1.0.tgz
cp -R examples/quickstart ~/rf-quickstart
cd ~/rf-quickstart
npm install /path/to/realityforge/dist-pack/realityforge-core-0.1.0.tgz
npm run dev                    # open the printed URL: the ball drops and the status shows the arrival
npm run build                  # tsc --noEmit && vite build
npm run check                  # the same scene in Node: zone event, timing, GLB normalization
```

`npm install <file>.tgz` unpacks a copy into `node_modules`, so nothing links back to the repository. The other dependencies come from the npm registry: `three` (a peer dependency of the core), Rapier through the core, Vite and TypeScript. The capture and handoff tarballs are optional: the quickstart does not use them.

## What the code shows

- `src/drop.ts` creates the world, the floor, a dynamic sphere and a sensor zone. This is the whole physics setup.
- `src/main.ts` loads the sample GLB with `loadGlb('@realityforge/core/assets/sample-ball.glb?url')` and fits it to the collider with `normalizeModel`. It runs `world.advance(frameSeconds)` every frame and copies the pose with `syncObject3D`.
- `zone.on('enter', e => ...)` gives `{ zoneId, bodyId, time }`, where `time` is simulated seconds. The zone never stops the ball.

## Automated check

`npm run verify:quickstart` in the repository does all of the above in a fresh temporary folder and removes it afterwards:

1. pack the three packages and install the tarballs;
2. assert that nothing in `node_modules` is a symlink into the repository;
3. build, then run `npm run check`;
4. load the built page in headless Chrome and wait for the zone event, also checking that no request goes outside the local server.
