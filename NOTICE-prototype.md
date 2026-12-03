# Prototype provenance

RealityForge started from the idea of a previous HTML prototype that converts the silhouette of a round object into an approximate GLB mesh (an approximation, not a faithful reconstruction).

## What was incorporated from the prototype

Nothing. The prototype file was not available in this workspace, so no code, texture, model or other resource from it was copied.

## What was developed in this repository with Kiro

Everything in it: the spec in `.kiro/specs/`, the steering and hook, `packages/core`, `apps/hoop-game`, `apps/ramp-lab`, the sample GLB generator (`scripts/generate-sample-ball.mjs`), the tests and the browser smoke test.

## Third-party dependencies

Three.js, Rapier 3D (`@dimforge/rapier3d-compat`), Vite, Vitest, TypeScript and Playwright (core only, for the smoke test). Each keeps its own license.

If prototype code or assets are added later, list them here with file names and what changed.
