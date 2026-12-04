// Node check of the quickstart against the installed package (run with `npm run check`).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Box3, Vector3 } from 'three';
import { loadGlb, normalizeModel } from '@realityforge/core';
import { BALL_RADIUS, createDropScene } from './drop.js';

const failures: string[] = [];
const expect = (ok: boolean, label: string) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) failures.push(label);
};

const { world, ball, zone } = await createDropScene();
const arrivals: number[] = [];
zone.on('enter', (e) => arrivals.push(e.time));
for (let i = 0; i < 60 * 3; i++) world.advance(1 / 60);
expect(arrivals.length >= 1, `zone:enter fired (${arrivals.length}x, first at ${arrivals[0]?.toFixed(3)} s)`);
// Free fall from 2 m to the zone top (0.3 m + radius 0.12): about 0.53 s.
expect(arrivals[0] !== undefined && arrivals[0] > 0.45 && arrivals[0] < 0.62, 'arrival time matches free fall');
expect(Math.abs(ball.position.y - BALL_RADIUS) < 0.02, `ball rests on the floor (y = ${ball.position.y.toFixed(3)})`);

const glbPath = fileURLToPath(import.meta.resolve('@realityforge/core/assets/sample-ball.glb'));
const file = readFileSync(glbPath);
const model = normalizeModel(await loadGlb(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), {
  diameter: BALL_RADIUS * 2,
});
model.updateMatrixWorld(true);
const size = new Box3().setFromObject(model).getSize(new Vector3());
expect(Math.abs(Math.max(size.x, size.y, size.z) - BALL_RADIUS * 2) < 1e-4, 'sample GLB normalized to the collider diameter');
expect(!glbPath.includes('/packages/core/'), `GLB comes from the installed package (${glbPath})`);

world.dispose();
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nquickstart check passed');
process.exit(failures.length ? 1 : 0);
