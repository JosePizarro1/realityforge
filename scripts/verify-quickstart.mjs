// Proves the packages work outside the monorepo:
//  1. packs core, capture and handoff into dist-pack/ (npm pack, no links)
//  2. copies examples/quickstart into a fresh temp folder outside the repo
//  3. npm install of the three .tgz files there (dependencies come from the npm registry)
//  4. checks that nothing in node_modules is a symlink into this repo
//  5. npm run build, npm run check (Node), then the built page in headless Chrome
// Usage: npm run verify:quickstart  [--keep]   (CHROME_PATH overrides the browser)
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, lstatSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const keep = process.argv.includes('--keep');
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
function run(cmd, args, cwd, label) {
  const t0 = Date.now();
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, npm_config_fund: 'false', npm_config_audit: 'false' } });
  const ok = r.status === 0;
  check(`${label} (exit ${r.status}, ${((Date.now() - t0) / 1000).toFixed(1)} s)`, ok);
  if (!ok) console.log((r.stdout ?? '') + (r.stderr ?? ''));
  return { ok, out: (r.stdout ?? '') + (r.stderr ?? '') };
}

const pack = run('node', ['scripts/pack-packages.mjs'], root, 'pack core, capture, handoff');
const tarballs = readdirSync(resolve(root, 'dist-pack')).filter((f) => f.endsWith('.tgz')).map((f) => resolve(root, 'dist-pack', f));
check('three tarballs in dist-pack/', pack.ok && tarballs.length === 3, tarballs.map((t) => t.split('/').pop()).join(', '));

const dir = mkdtempSync(join(tmpdir(), 'rf-quickstart-'));
const realDir = realpathSync(dir);
const realRoot = realpathSync(root);
check('temp folder is outside the repo', !realDir.startsWith(realRoot), realDir);
cpSync(resolve(root, 'examples/quickstart'), dir, {
  recursive: true,
  filter: (src) => !/[\\/](node_modules|dist|dist-check)([\\/]|$)/.test(src),
});

let browser;
let preview;
try {
  const install = run('npm', ['install', '--no-audit', '--no-fund', ...tarballs], dir, 'npm install of the 3 .tgz + registry deps');
  if (!install.ok) throw new Error('install failed');

  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const specs = ['@realityforge/core', '@realityforge/capture', '@realityforge/handoff'].map((n) => `${n}=${pkg.dependencies?.[n]}`);
  check('package.json depends on the tarballs', specs.every((s) => s.includes('.tgz')), specs.join(' '));
  const links = [];
  const walk = (d, depth) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      const st = lstatSync(p);
      if (st.isSymbolicLink()) {
        const target = realpathSync(p);
        if (target.startsWith(realRoot)) links.push(`${p} -> ${target}`);
      } else if (st.isDirectory() && depth < 2) walk(p, depth + 1);
    }
  };
  walk(join(dir, 'node_modules'), 0);
  check('no symlink from node_modules into the repo', links.length === 0, links.join(', '));
  for (const n of ['core', 'capture', 'handoff']) {
    const p = join(dir, 'node_modules/@realityforge', n);
    const st = lstatSync(p);
    const lic = readFileSync(join(p, 'LICENSE'), 'utf8').startsWith('MIT License');
    const readme = readFileSync(join(p, 'README.md'), 'utf8').startsWith(`# @realityforge/${n}`);
    check(`@realityforge/${n} installed as a real folder with LICENSE and README`, !st.isSymbolicLink() && st.isDirectory() && lic && readme);
  }
  const imports = run(
    'node',
    [
      '--input-type=module',
      '-e',
      "const c = await import('@realityforge/capture'); const h = await import('@realityforge/handoff'); if (typeof c.photoToGlb !== 'function' || typeof h.takeModel !== 'function') process.exit(1);",
    ],
    dir,
    'capture and handoff import from the tarballs in Node',
  );
  void imports;

  run('npm', ['run', 'build'], dir, 'npm run build (tsc + vite build)');
  const nodeCheck = run('npm', ['run', 'check'], dir, 'npm run check (drop + zone + GLB in Node)');
  for (const line of nodeCheck.out.split('\n').filter((l) => /^(PASS|FAIL) /.test(l))) console.log(`      ${line}`);

  // Browser: serve the built app from the temp folder and watch the zone event.
  preview = spawn(join(dir, 'node_modules/.bin/vite'), ['preview', '--port', '4190', '--strictPort'], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error('preview did not start')), 20000);
    preview.stdout.on('data', (d) => String(d).includes('http://') && (clearTimeout(t), ok()));
    preview.on('exit', (c) => fail(new Error(`preview exited ${c}`)));
  });
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  const errors = [];
  const external = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => !r.url().startsWith('http://localhost:4190/') && !r.url().startsWith('data:') && external.push(r.url()));
  await page.goto('http://localhost:4190/');
  await page.waitForFunction(() => window.__qs?.arrived > 0, null, { timeout: 15000 }).catch(() => {});
  const qs = await page.evaluate(() => window.__qs);
  check('browser: the GLB ball falls and reaches the zone', qs?.arrived > 0, JSON.stringify(qs));
  check('browser: status text shows the arrival', (await page.textContent('#status')).includes('reached "landing"'));
  await page.screenshot({ path: resolve(root, 'docs/screenshots/quickstart.png') });
  check('browser: no requests outside the local server', external.length === 0, external.join(', '));
  check('browser: no errors', errors.length === 0, errors.join(' | '));
} catch (err) {
  check('verification infrastructure', false, String(err));
} finally {
  await browser?.close();
  preview?.kill();
  if (keep) console.log(`kept ${dir}`);
  else rmSync(dir, { recursive: true, force: true });
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} quickstart checks passed`);
process.exit(failed ? 1 : 0);
