// Builds @realityforge/core, capture and handoff and writes their npm tarballs to dist-pack/
// (ignored by git). Usage: npm run pack:packages
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'dist-pack');
const packages = ['@realityforge/core', '@realityforge/capture', '@realityforge/handoff'];

function run(args) {
  const r = spawnSync('npm', args, { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const p of packages) run(['run', 'build', '-w', p]);
run(['pack', ...packages.flatMap((p) => ['-w', p]), '--pack-destination', out, '--silent']);
const files = readdirSync(out).filter((f) => f.endsWith('.tgz')).sort();
if (files.length !== packages.length) {
  console.error(`expected ${packages.length} tarballs, found ${files.length}`);
  process.exit(1);
}
for (const f of files) console.log(`dist-pack/${f}`);
