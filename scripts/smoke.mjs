// Browser smoke test. Needs a built workspace (npm run build) and Google Chrome.
// Usage: npm run smoke   (CHROME_PATH overrides the browser location)
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startDemoServer } from './serve-demo.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const shots = resolve(root, 'docs/screenshots');
mkdirSync(shots, { recursive: true });
const chromePath =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const results = [];
// Unique per run; removed in the finally block. The file keeps the name the app suggests.
const exportDir = mkdtempSync(resolve(tmpdir(), 'realityforge-smoke-'));
const exportedGlb = resolve(exportDir, 'pumpkin.glb');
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
const demoServers = [];
let browser;
try {
  servers.push(
    await startPreview('hoop-game', 4173),
    await startPreview('ramp-lab', 4174),
  );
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

    // ---- Photo to 3D (@realityforge/capture) ----
    const status = () => page.textContent('#status');
    const modelKind = () => page.evaluate(() => window.__rf.model.kind);
    await page.setInputFiles('#photo-input', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    const typeErr = await waitFor(async () => (await status())?.includes('not an image'), 5000, 'not-an-image msg');
    check('photo: non-image file is rejected, model kept', typeErr && (await modelKind()) === 'file', await status());
    const uniformPng = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 200;
      c.height = 150;
      const g = c.getContext('2d');
      g.fillStyle = '#d8d4cc';
      g.fillRect(0, 0, 200, 150);
      return c.toDataURL('image/png').split(',')[1];
    });
    await page.setInputFiles('#photo-input', { name: 'wall.png', mimeType: 'image/png', buffer: Buffer.from(uniformPng, 'base64') });
    await waitFor(async () => (await status())?.includes('Photo ready'), 5000, 'uniform photo ready');
    await page.click('#generate');
    const silErr = await waitFor(async () => (await status())?.includes('No object found'), 5000, 'no-silhouette msg');
    check('photo: invalid silhouette shows an error, model kept', silErr && (await modelKind()) === 'file', await status());
    check('photo: export stays disabled without a generated model', await page.isDisabled('#export-glb'));
    const previewBefore = await page.locator('#preview').screenshot();
    await page.click('#example-photo');
    await waitFor(async () => (await status())?.includes('Photo ready'), 5000, 'example photo ready');
    await page.click('#generate');
    const generated = await waitFor(async () => (await status())?.includes('3D model generated'), 10000, 'generated msg');
    check('photo: example photo generates a 3D ball', generated && (await modelKind()) === 'photo', await status());
    check(
      'photo: separate run disables Open in Ramp Lab and points to Export GLB',
      (await page.isDisabled('#open-ramp')) && (await page.textContent('#handoff-note')).includes('npm run demo'),
    );
    await page.waitForTimeout(500);
    const previewAfter = await page.locator('#preview').screenshot();
    check('photo: preview shows the model', !previewAfter.equals(previewBefore));
    await page.screenshot({ path: `${shots}/hoop-photo.png` });
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#export-glb')]);
    await download.saveAs(exportedGlb);
    const glb = readFileSync(exportedGlb);
    check(
      'photo: Export GLB downloads a valid glTF 2.0 file',
      download.suggestedFilename() === 'pumpkin.glb' && glb.toString('ascii', 0, 4) === 'glTF' && glb.readUInt32LE(8) === glb.length,
      `${download.suggestedFilename()} ${glb.length} bytes`,
    );
    await page.setInputFiles('#glb-input', exportedGlb);
    const reimported = await waitFor(async () => (await status())?.includes('Ball model loaded: pumpkin.glb'), 5000, 're-import msg');
    check('photo: exported GLB imports back as the ball', reimported && (await modelKind()) === 'file');
    await page.click('#new-game');
    await page.click('#launch');
    const scoredWithPhoto = await waitFor(async () => (await page.textContent('#score')) === '1', 30000, 'score with photo ball');
    check('photo: default shot still scores with the generated ball', scoredWithPhoto);
    await page.waitForTimeout(3000);
    check('photo: still exactly one point', (await page.textContent('#score')) === '1');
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

    // Same GLB exported by the Hoop Game, then two runs with different tilts.
    await page.setInputFiles('#glb-input', exportedGlb);
    const labLoaded = await waitFor(async () => (await page.textContent('#model-status'))?.includes('pumpkin.glb'), 5000, 'lab glb loaded');
    check('lab: loads the GLB exported by the Hoop Game', labLoaded && (await page.evaluate(() => window.__rf.model.kind)) === 'file');
    async function runWithTilt(tilt) {
      await page.fill('#tilt', String(tilt));
      await page.dispatchEvent('#tilt', 'input');
      await page.click('#reset');
      await page.click('#start');
      const done = await waitFor(async () => (await page.textContent('#state'))?.includes('Finished'), 60000, `tilt ${tilt} finished`);
      return { done, time: Number(await page.textContent('#timer')) };
    }
    const r15 = await runWithTilt(15);
    const r30 = await runWithTilt(30);
    check('lab: custom ball, run at tilt 15 reaches the goal', r15.done, String(r15.time));
    check('lab: custom ball, run at tilt 30 reaches the goal and is faster', r30.done && r30.time < r15.time, String(r30.time));
    const prev2 = await page.textContent('#previous-run');
    const cmp2 = await page.textContent('#comparison');
    check('lab: previous run and comparison with the custom ball', prev2.includes('tilt 15') && /faster/.test(cmp2), `${prev2} | ${cmp2}`);
    await page.screenshot({ path: `${shots}/lab-photo-ball.png` });
    await page.setInputFiles('#glb-input', { name: 'broken.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('nope') });
    const labErr = await waitFor(async () => (await page.textContent('#model-status'))?.includes('Could not load'), 5000, 'lab glb error');
    check('lab: corrupt GLB shows an error and keeps the ball', labErr && (await page.evaluate(() => window.__rf.model.name)) === 'pumpkin.glb');
    check('lab: no browser errors', errors.length === 0, errors.join(' | '));
    await page.close();
  }

  // ---------------- Visual polish: arcade HUD, shot feedback, lab chart and arrival ----------------
  {
    const launchArgs = { viewport: { width: 1280, height: 720 } };
    const fx = (page) => page.evaluate(() => ({ ...window.__rf.fx, sound: window.__rf.fx.sound }));
    const hud = (page) =>
      page.evaluate(() => ({
        points: document.getElementById('score').textContent,
        shots: document.getElementById('shots').textContent,
        accuracy: document.getElementById('accuracy').textContent,
        banner: document.getElementById('banner').className,
      }));

    // Hoop Game, desktop.
    {
      const ctx = await browser.newContext(launchArgs);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await page.goto('http://localhost:4173/');
      await page.waitForFunction(() => window.__rf?.game, null, { timeout: 15000 });
      const h0 = await hud(page);
      check('arcade: HUD starts at 0 points, 0 shots, no accuracy', h0.points === '0' && h0.shots === '0' && h0.accuracy === '–', JSON.stringify(h0));
      await page.click('#sound');
      const snd = (await fx(page)).sound;
      check('arcade: sound toggle is opt-in and turns on', (await page.getAttribute('#sound', 'aria-pressed')) === 'true' && snd.enabled && snd.state !== 'none', JSON.stringify(snd));
      await page.click('#launch');
      const trailed = await waitFor(async () => (await fx(page)).trailPoints > 5, 3000, 'trail points');
      check('arcade: ball leaves a short trail in flight', trailed);
      const scoreBanner = await waitFor(async () => (await hud(page)).banner.includes('score'), 10000, 'score banner');
      await page.screenshot({ path: `${shots}/hoop-arcade.png` });
      const h1 = await hud(page);
      const f1 = await fx(page);
      check('arcade: default shot shows BASKET!, 1 point, 1 shot, 100%', scoreBanner && h1.points === '1' && h1.shots === '1' && h1.accuracy === '100%', JSON.stringify(h1));
      check('arcade: basket fires a particle burst', f1.bursts >= 1 && f1.particles > 0, JSON.stringify(f1));
      await page.click('#reset-ball');
      await page.fill('#yaw', '30');
      await page.dispatchEvent('#yaw', 'input');
      await page.click('#launch');
      const missBanner = await waitFor(async () => (await hud(page)).banner.includes('miss'), 10000, 'miss banner');
      const h2 = await hud(page);
      check('arcade: wide shot shows MISS, 2 shots, 50%, points kept', missBanner && h2.points === '1' && h2.shots === '2' && h2.accuracy === '50%', JSON.stringify(h2));
      await page.click('#new-game');
      const h3 = await hud(page);
      check('arcade: New game clears points and shots', h3.points === '0' && h3.shots === '0' && h3.accuracy === '–', JSON.stringify(h3));
      check('arcade: no browser errors', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }

    // Hoop Game, reduced motion and phone.
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto('http://localhost:4173/');
      await page.waitForFunction(() => window.__rf?.game, null, { timeout: 15000 });
      await page.locator('#launch').scrollIntoViewIfNeeded();
      await page.tap('#launch');
      const scored = await waitFor(async () => (await hud(page)).banner.includes('score'), 10000, 'reduced-motion banner');
      await page.screenshot({ path: `${shots}/hoop-arcade-mobile.png` });
      const f = await fx(page);
      check('arcade reduced motion: banner shown, no particles and no trail', scored && f.reducedMotion && f.bursts === 0 && f.trailPoints === 0, JSON.stringify(f));
      const panel = await page.locator('#score-panel').boundingBox();
      check('arcade phone: HUD fits the width', panel && panel.x >= 0 && panel.x + panel.width <= 390, JSON.stringify(panel));
      check('arcade phone: no page errors', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }

    async function labRun(page, tilt) {
      await page.fill('#tilt', String(tilt));
      await page.dispatchEvent('#tilt', 'input');
      await page.click('#reset');
      await page.click('#start');
      return waitFor(async () => (await page.textContent('#state'))?.includes('Finished'), 60000, `lab tilt ${tilt}`);
    }
    const chart = (page) =>
      page.$$eval('#chart .bar-row', (rows) =>
        rows.map((r) => ({
          label: r.querySelector('.bar-label').textContent,
          time: r.querySelector('.bar-time').textContent,
          delta: r.querySelector('.bar-delta').textContent,
          current: r.classList.contains('current'),
        })),
      );

    // Ramp Lab, desktop.
    {
      const ctx = await browser.newContext(launchArgs);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await page.goto('http://localhost:4174/');
      await page.waitForFunction(() => window.__rf?.lab, null, { timeout: 15000 });
      const ok15 = await labRun(page, 15);
      const arrived = await page.evaluate(() => document.getElementById('timer-panel').classList.contains('arrived'));
      const fa = await fx(page);
      check('lab table: arrival lights the timer and bursts confetti', ok15 && arrived && fa.arrivals === 1 && fa.bursts === 1, JSON.stringify(fa));
      const ok30 = await labRun(page, 30);
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${shots}/lab-table.png` });
      const rows = await chart(page);
      check(
        'lab table: chart shows both runs with degrees, times and the difference',
        ok30 && rows.length === 2 && rows[0].label === '15°' && rows[1].label === '30°' && rows[1].current && /^−\d\.\d{3} s$/.test(rows[1].delta) && rows.every((r) => / s$/.test(r.time)),
        JSON.stringify(rows),
      );
      await page.click('#reset');
      const afterReset = await page.evaluate(() => ({
        arrived: document.getElementById('timer-panel').classList.contains('arrived'),
        rows: document.querySelectorAll('#chart .bar-row').length,
      }));
      check('lab table: Reset clears the arrival highlight and keeps the chart', !afterReset.arrived && afterReset.rows === 2, JSON.stringify(afterReset));
      check('lab table: no browser errors', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }

    // Ramp Lab, phone (ramp and goal above the controls) and reduced motion.
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto('http://localhost:4174/');
      await page.waitForFunction(() => window.__rf?.lab, null, { timeout: 15000 });
      const panelTop = (await page.locator('#controls').boundingBox()).y;
      const timerBottom = await page.evaluate(() => document.getElementById('timer-panel').getBoundingClientRect().bottom);
      const pts = await page.evaluate(() => window.__rf.fx.screen());
      const inView = Object.values(pts).every((p) => p.x >= 0 && p.x <= 390 && p.y > timerBottom && p.y < panelTop);
      check('lab phone: ball start, ramp foot and goal are visible above the controls', inView, `${JSON.stringify(pts)} panelTop ${panelTop.toFixed(0)} timerBottom ${timerBottom.toFixed(0)}`);
      const done = await labRun(page, 20);
      const f = await fx(page);
      await page.screenshot({ path: `${shots}/lab-table-mobile.png` });
      check('lab reduced motion: arrival counted, no confetti', done && f.reducedMotion && f.arrivals === 1 && f.bursts === 0, JSON.stringify(f));
      check('lab phone: no page errors', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
  }

  // ---------------- Demo suite: one origin, sibling routes, automatic handoff ----------------
  // (Knockdown was retired: it is no longer served or built.)
  const HANDOFF_KEY = 'realityforge:handoff:glb';
  demoServers.push(
    await startDemoServer({ root: resolve(root, 'dist-demo'), port: 4180, base: '/' }),
    await startDemoServer({ root: resolve(root, 'dist-demo'), port: 4181, base: '/demo/realityforge/' }),
  );

  function collectErrors(page) {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    return errors;
  }
  async function generateInHoop(page) {
    await page.waitForFunction(() => window.__rf?.game, null, { timeout: 15000 });
    await page.click('#example-photo');
    await waitFor(async () => (await page.textContent('#status'))?.includes('Photo ready'), 5000, 'photo ready');
    await page.click('#generate');
    await waitFor(async () => (await page.textContent('#status'))?.includes('3D model generated'), 10000, 'generated');
    return page.evaluate(() => window.__rf.generated);
  }
  async function runAtTilt(page, tilt) {
    await page.fill('#tilt', String(tilt));
    await page.dispatchEvent('#tilt', 'input');
    await page.click('#reset');
    await page.click('#start');
    const done = await waitFor(async () => (await page.textContent('#state'))?.includes('Finished'), 60000, `tilt ${tilt}`);
    return { done, time: Number(await page.textContent('#timer')) };
  }
  /** Controls must be inside the viewport width, reachable by scrolling and at least 36 px tall. */
  async function checkReachable(page, ids, label) {
    const vp = page.viewportSize();
    const bad = [];
    for (const id of ids) {
      const el = page.locator(`#${id}`);
      await el.scrollIntoViewIfNeeded();
      const b = await el.boundingBox();
      if (!b || b.x < 0 || b.x + b.width > vp.width + 0.5 || b.y < 0 || b.y + b.height > vp.height + 0.5 || b.height < 36) {
        bad.push(`${id}:${b ? `${b.x.toFixed(0)},${b.y.toFixed(0)} ${b.width.toFixed(0)}x${b.height.toFixed(0)}` : 'hidden'}`);
      }
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${label}: controls reachable at ${vp.width}x${vp.height}`, bad.length === 0 && overflow <= 0, bad.join(' ') || `overflow ${overflow}`);
  }

  for (const { url } of demoServers) {
    const tag = url.includes('/demo/realityforge/') ? 'demo (subdir)' : 'demo (root)';
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    const errors = collectErrors(page);
    await page.goto(url);
    const links = await page.$$eval('nav a', (as) => as.map((a) => a.getAttribute('href')));
    check(`${tag}: landing links exactly the 2 apps with relative paths`, links.join() === './hoop-game/,./ramp-lab/', links.join());
    await page.click('#link-hoop');
    await page.waitForURL(`${url}hoop-game/`);
    const gen = await generateInHoop(page);
    check(`${tag}: hoop generates a model from the photo`, gen && gen.size > 1000, JSON.stringify(gen));
    await checkReachable(page, ['photo-input', 'example-photo', 'generate', 'export-glb', 'open-ramp', 'launch'], `${tag} hoop`);
    await page.click('#launch');
    const scored = await waitFor(async () => (await page.textContent('#score')) === '1', 30000, 'demo score');
    check(`${tag}: basket with the generated ball`, scored);
    await page.click('#open-ramp');
    await page.waitForURL(`${url}ramp-lab/`);
    await page.waitForFunction(() => window.__rf?.lab, null, { timeout: 15000 });
    const got = await page.evaluate(() => window.__rf.model);
    check(
      `${tag}: Ramp Lab shows the same generated GLB automatically`,
      got.kind === 'handoff' && got.name === 'pumpkin.glb' && got.size === gen.size && got.fnv1a === gen.fnv1a,
      `${JSON.stringify(got)} vs ${JSON.stringify(gen)}`,
    );
    check(`${tag}: handoff is consumed (key removed)`, (await page.evaluate((k) => sessionStorage.getItem(k), HANDOFF_KEY)) === null);
    await checkReachable(page, ['glb-input', 'tilt', 'start'], `${tag} lab`);
    const a = await runAtTilt(page, 15);
    const b = await runAtTilt(page, 30);
    const cmp = await page.textContent('#comparison');
    check(`${tag}: two tilts with the handed-over ball, 30 faster than 15`, a.done && b.done && b.time < a.time && /faster/.test(cmp), `${a.time} / ${b.time} | ${cmp}`);
    if (tag === 'demo (root)') await page.screenshot({ path: `${shots}/lab-handoff.png` });
    await page.reload();
    await page.waitForFunction(() => window.__rf?.lab, null, { timeout: 15000 });
    check(`${tag}: reload uses the sample ball (handoff used once)`, (await page.evaluate(() => window.__rf.model.kind)) === 'sample');
    check(`${tag}: no browser errors`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  const base = demoServers[1].url; // remaining checks under the subdirectory

  // Blocked storage: the handoff fails cleanly, the game and the manual path keep working.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript(() => {
      Object.defineProperty(window, 'sessionStorage', {
        configurable: true,
        get() {
          throw new DOMException('The operation is insecure.', 'SecurityError');
        },
      });
    });
    const page = await ctx.newPage();
    const errors = collectErrors(page);
    await page.goto(`${base}hoop-game/`);
    await generateInHoop(page);
    await page.click('#open-ramp');
    const msg = await waitFor(async () => (await page.textContent('#status'))?.includes('blocks session storage'), 5000, 'blocked msg');
    check('blocked storage: hoop stays, explains and suggests Export GLB', msg && page.url().endsWith('/hoop-game/') && (await page.textContent('#status')).includes('Export GLB'));
    await page.click('#launch');
    check('blocked storage: game still scores', await waitFor(async () => (await page.textContent('#score')) === '1', 30000, 'blocked score'));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#export-glb')]);
    check('blocked storage: Export GLB still works', dl.suggestedFilename() === 'pumpkin.glb');
    await page.goto(`${base}ramp-lab/`);
    await page.waitForFunction(() => window.__rf?.lab, null, { timeout: 15000 });
    const run = await runAtTilt(page, 20);
    check('blocked storage: Ramp Lab starts with the sample ball and runs', run.done && (await page.evaluate(() => window.__rf.model.kind)) === 'sample');
    check('blocked storage: no browser errors', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  // Invalid data in storage: ignored once, removed, sample ball, lab works.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`${base}ramp-lab/`);
    await page.waitForFunction(() => window.__rf?.lab, null, { timeout: 15000 });
    await page.evaluate((k) => sessionStorage.setItem(k, JSON.stringify({ v: 1, kind: 'model/gltf-binary', name: 'x.glb', size: 4, fnv1a: '0', createdAt: Date.now(), data: 'AAAA' })), HANDOFF_KEY);
    await page.reload();
    await page.waitForFunction(() => window.__rf?.lab, null, { timeout: 15000 });
    const st = await page.textContent('#model-status');
    const left = await page.evaluate((k) => sessionStorage.getItem(k), HANDOFF_KEY);
    check('invalid handoff: message, sample ball, key removed', st.includes('invalid') && left === null && (await page.evaluate(() => window.__rf.model.kind)) === 'sample', st);
    const run = await runAtTilt(page, 20);
    check('invalid handoff: lab still runs', run.done);
    check('invalid handoff: no page errors', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  // Phone viewport: the whole flow with taps, under the subdirectory.
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    const errors = collectErrors(page);
    await page.goto(`${base}hoop-game/`);
    await page.waitForFunction(() => window.__rf?.game, null, { timeout: 15000 });
    await checkReachable(page, ['photo-input', 'example-photo', 'generate', 'export-glb', 'open-ramp', 'launch'], 'mobile hoop');
    await page.tap('#example-photo');
    await waitFor(async () => (await page.textContent('#status'))?.includes('Photo ready'), 5000, 'mobile photo');
    await page.locator('#generate').scrollIntoViewIfNeeded();
    await page.tap('#generate');
    await waitFor(async () => (await page.textContent('#status'))?.includes('3D model generated'), 10000, 'mobile generated');
    const gen = await page.evaluate(() => window.__rf.generated);
    await page.locator('#open-ramp').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${shots}/hoop-mobile.png` });
    await page.tap('#open-ramp');
    await page.waitForURL(`${base}ramp-lab/`);
    await page.waitForFunction(() => window.__rf?.lab, null, { timeout: 15000 });
    const got = await page.evaluate(() => window.__rf.model);
    check('mobile: handoff arrives with the same bytes', got.kind === 'handoff' && got.fnv1a === gen.fnv1a, JSON.stringify(got));
    await checkReachable(page, ['glb-input', 'tilt', 'start'], 'mobile lab');
    await page.screenshot({ path: `${shots}/lab-mobile.png` });
    check('mobile: no browser errors', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
} catch (err) {
  check('smoke test infrastructure', false, String(err));
} finally {
  await browser?.close();
  for (const s of servers) s.kill();
  for (const d of demoServers) d.server.close();
  rmSync(exportDir, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
