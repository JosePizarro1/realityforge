// Builds the demo suite: the two apps as sibling folders of one origin plus a landing page.
//   dist-demo/index.html, dist-demo/hoop-game/, dist-demo/ramp-lab/
// Apps use base './' so the folder works at / and under any subdirectory.
// VITE_RF_SUITE=1 enables "Open in Ramp Lab" in the Hoop Game. Needs built packages.
import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'dist-demo');
const apps = ['hoop-game', 'ramp-lab'];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const app of apps) {
  const r = spawnSync('npx', ['vite', 'build', '--outDir', resolve(out, app), '--emptyOutDir', '--logLevel', 'warn'], {
    cwd: resolve(root, 'apps', app),
    env: { ...process.env, VITE_RF_SUITE: '1' },
    stdio: 'inherit',
  });
  if (r.status !== 0) {
    console.error(`demo build failed for ${app}`);
    process.exit(r.status ?? 1);
  }
}
copyFileSync(resolve(root, 'site/index.html'), resolve(out, 'index.html'));
// Landing-page art (for example site/assets/forge-zombie.webp). Optional: the page has a color fallback.
const assets = resolve(root, 'site/assets');
if (existsSync(assets)) cpSync(assets, resolve(out, 'assets'), { recursive: true });
console.log(`demo suite built in ${out}`);
