// Browser smoke test. Needs a built workspace (npm run build) and Google Chrome.
// Usage: npm run smoke   (CHROME_PATH overrides the browser location)
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const shots = resolve(root, 'docs/screenshots');
mkdirSync(shots, { recursive: true });
const chromePath =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

function startPreview(app, port) {
  const child = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], {
    cwd: resolve(root, 'apps', app),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return new Promise((res, rej) => {
    const timer = setTimeout(() => rej(new Error(`preview ${app} did not start`)), 20000);
    child.stdout.on('data', (d) => {
      if (String(d).includes('http://')) {
        clearTimeout(timer);
        res(child);
      }
    });
    child.on('exit', (c) => rej(new Error(`preview ${app} exited with ${c}`)));
  });
}

async function waitFor(fn, timeoutMs, label) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await fn()) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  console.log(`  timeout waiting for: ${label}`);
  return false;
}

const servers = [];
let browser;
try {
  servers.push(await startPreview('hoop-game', 4173), await startPreview('ramp-lab', 4174));
  browser = await chromium.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });

  // ---------------- Hoop game ----------------
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && !m.text().includes('Could not load') && errors.push(m.text()));
    await page.goto('http://localhost:4173/');
    await page.waitForFunction(() => window.__rf?.game, null, { timeout: 15000 });
    check('hoop: app loads with sample ball and score 0', (await page.textContent('#score')) === '0');
    await page.screenshot({ path: `${shots}/hoop-ready.png` });

    await page.click('#launch');
    const y0 = await page.evaluate(() => window.__rf.game.ball.position.y);
    const scored = await waitFor(async () => (await page.textContent('#score')) === '1', 30000, 'score 1');
    check('hoop: default shot scores', scored);
    await page.screenshot({ path: `${shots}/hoop-scored.png` });
    // let it bounce around for a while: score must stay at 1
    await page.waitForTimeout(4000);
    check('hoop: exactly one point after rebounds', (await page.textContent('#score')) === '1');

    await page.click('#reset-ball');
    const afterReset = await page.evaluate(() => ({
      score: document.getElementById('score').textContent,
      phase: window.__rf.game.phase,
      y: window.__rf.game.ball.position.y,
    }));
    check('hoop: reset ball keeps score and is ready', afterReset.score === '1' && afterReset.phase === 'ready');
    check('hoop: ball back at start height', Math.abs(afterReset.y - 1.4) < 1e-3, String(afterReset.y));

    await page.click('#new-game');
    check('hoop: new game clears score', (await page.textContent('#score')) === '0');

    // corrupt GLB: clear message, ball still usable
    await page.setInputFiles('#glb-input', {
      name: 'broken.glb',
      mimeType: 'model/gltf-binary',
      buffer: Buffer.from('this is not a glb'),
    });
    const errShown = await waitFor(async () => (await page.textContent('#status'))?.includes('Could not load'), 5000, 'error msg');
    check('hoop: corrupt GLB shows a clear error', errShown, await page.textContent('#status'));
    await page.click('#launch');
    await page.waitForTimeout(800);
    const moved = await page.evaluate((y) => window.__rf.game.ball.position.y !== y, y0);
    check('hoop: ball still launchable after failed load', moved);
    await page.click('#reset-ball');

    // valid GLB from disk
    await page.setInputFiles('#glb-input', resolve(root, 'packages/core/assets/sample-ball.glb'));
    const okShown = await waitFor(async () => (await page.textContent('#status'))?.includes('Ball model loaded'), 5000, 'loaded msg');
    check('hoop: local GLB loads as ball appearance', okShown);
    check('hoop: no browser errors', errors.length === 0, errors.join(' | '));
    await page.close();
  }

  // ---------------- Ramp lab ----------------
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto('http://localhost:4174/');
    await page.waitForFunction(() => window.__rf?.lab, null, { timeout: 15000 });
    check('lab: app loads, timer at 0', (await page.textContent('#timer')) === '0.000');
    await page.screenshot({ path: `${shots}/lab-ready.png` });

    await page.click('#start');
    const done1 = await waitFor(async () => (await page.textContent('#state'))?.includes('Finished'), 60000, 'first run finished');
    check('lab: run 1 reaches the goal', done1);
    const t1 = await page.textContent('#timer');
    await page.waitForTimeout(1500);
    check('lab: timer stays stopped after the goal', (await page.textContent('#timer')) === t1, t1);
    await page.screenshot({ path: `${shots}/lab-finished.png` });

    await page.fill('#tilt', '35');
    await page.fill('#friction', '0.5');
    await page.dispatchEvent('#tilt', 'input');
    await page.click('#reset');
    check('lab: reset returns to ready with timer 0', (await page.textContent('#timer')) === '0.000');
    await page.click('#start');
    const done2 = await waitFor(async () => (await page.textContent('#state'))?.includes('Finished'), 60000, 'second run finished');
    check('lab: run 2 reaches the goal', done2);
    const prev = await page.textContent('#previous-run');
    const cmp = await page.textContent('#comparison');
    check('lab: previous result is kept', prev.includes('tilt 20'), prev);
    check('lab: comparison is shown', /faster|slower/.test(cmp), cmp);
    await page.screenshot({ path: `${shots}/lab-compare.png` });
    check('lab: no browser errors', errors.length === 0, errors.join(' | '));
    await page.close();
  }
} catch (err) {
  check('smoke test infrastructure', false, String(err));
} finally {
  await browser?.close();
  for (const s of servers) s.kill();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
