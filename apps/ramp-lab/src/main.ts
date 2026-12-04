import {
  ACESFilmicToneMapping,
  Color,
  Fog,
  Group,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { loadGlb, normalizeModel, syncObject3D } from '@realityforge/core';
import sampleBallUrl from '@realityforge/core/assets/sample-ball.glb?url';
import { fnv1a, takeModel } from '@realityforge/handoff';
import { RampLab } from './lab.js';
import { buildLabScene } from './labScene.js';
import { BALL_RADIUS, GOAL_HALF, GOAL_POSITION } from './layout.js';
import { chartRows, describeConfig, type RunResult } from './results.js';
import './style.css';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const tiltInput = $<HTMLInputElement>('tilt');
const frictionInput = $<HTMLInputElement>('friction');
const startBtn = $<HTMLButtonElement>('start');
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const reducedMotion = () => motionQuery.matches;

async function main() {
  const lab = await RampLab.create();

  const renderer = new WebGLRenderer({ canvas: $<HTMLCanvasElement>('scene'), antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene();
  scene.background = new Color(0x0a1419);
  scene.fog = new Fog(0x0a1419, 14, 32);
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(-2.5, 2.6, 9);
  camera.lookAt(-2.2, 1.4, 0);
  const labScene = buildLabScene(scene, reducedMotion);
  const rampMesh = labScene.rampMesh;
  // The ball body is recreated on each reset; the visual stays and follows `lab.ball`.
  const ballRoot = new Group();
  scene.add(ballRoot);
  let ballModel: Object3D;
  let modelSource: { kind: string; name: string; size?: number; fnv1a?: string } = {
    kind: 'sample',
    name: 'sample-ball.glb',
  };
  try {
    ballModel = normalizeModel(await loadGlb(sampleBallUrl), { diameter: BALL_RADIUS * 2 });
  } catch (err) {
    console.error(err);
    ballModel = new Mesh(new SphereGeometry(BALL_RADIUS, 24, 16), new MeshStandardMaterial({ color: 0xee7320 }));
  }
  ballRoot.add(ballModel);
  const castShadows = (o: Object3D) => o.traverse((c) => (c.castShadow = true));
  castShadows(ballRoot);

  // Appearance only: the collider stays a sphere of BALL_RADIUS, so times do not change.
  const glbInput = $<HTMLInputElement>('glb-input');
  const modelStatus = $('model-status');

  // A model handed over by the Hoop Game in this tab (demo suite). Used once.
  const handoff = takeModel();
  if (handoff.status === 'ok') {
    try {
      const bytes = handoff.glb.buffer.slice(handoff.glb.byteOffset, handoff.glb.byteOffset + handoff.glb.byteLength) as ArrayBuffer;
      const next = normalizeModel(await loadGlb(bytes), { diameter: BALL_RADIUS * 2 });
      ballRoot.remove(ballModel);
      disposeObject(ballModel);
      ballModel = next;
      ballRoot.add(next);
      castShadows(next);
      modelSource = { kind: 'handoff', name: handoff.name, size: handoff.glb.byteLength, fnv1a: fnv1a(handoff.glb) };
      modelStatus.className = 'hint ok';
      modelStatus.textContent = `Ball from the Hoop Game: ${handoff.name}. Same sphere collider; compare tilts.`;
    } catch (err) {
      console.warn('Handed-over GLB failed to load:', err);
      modelStatus.className = 'hint error';
      modelStatus.textContent = 'The model from the Hoop Game could not be loaded. Using the sample ball.';
    }
  } else if (handoff.status === 'invalid') {
    console.warn('Ignored handoff:', handoff.reason);
    modelStatus.className = 'hint error';
    modelStatus.textContent = 'The model from the Hoop Game was invalid and was ignored. Using the sample ball.';
  }
  glbInput.addEventListener('change', async () => {
    const file = glbInput.files?.[0];
    glbInput.value = '';
    if (!file) return;
    try {
      const next = normalizeModel(await loadGlb(file), { diameter: BALL_RADIUS * 2 });
      ballRoot.remove(ballModel);
      disposeObject(ballModel);
      ballModel = next;
      ballRoot.add(next);
      castShadows(next);
      modelSource = { kind: 'file', name: file.name };
      modelStatus.className = 'hint ok';
      modelStatus.textContent = `Ball: ${file.name}. Same sphere collider; run again with any tilt.`;
    } catch (err) {
      console.warn('GLB load failed:', err);
      modelStatus.className = 'hint error';
      modelStatus.textContent = `Could not load "${file.name}". Make sure it is a valid .glb file. The current ball still works.`;
    }
  });

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    if (camera.aspect < 0.8) {
      // Portrait phones: pull back so ramp and goal fit the width, and aim low so they sit
      // in the upper part of the screen, above the bottom sheet with the controls.
      camera.position.set(-2.3, 6, 20);
      camera.lookAt(-2.3, -2.6, 0);
    } else {
      camera.position.set(-2.5, 2.6, 9);
      camera.lookAt(-2.2, 1.4, 0);
    }
    camera.updateProjectionMatrix();
  }

  /** Screen position in CSS pixels of a world point (read by the smoke test). */
  function toScreen(p: { x: number; y: number; z: number }) {
    const v = new Vector3(p.x, p.y, p.z).project(camera);
    return { x: ((v.x + 1) / 2) * window.innerWidth, y: ((1 - v.y) / 2) * window.innerHeight };
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- UI ----
  function renderControls() {
    $('tilt-out').textContent = `${Number(tiltInput.value).toFixed(0)}°`;
    $('friction-out').textContent = Number(frictionInput.value).toFixed(2);
    $('pending-note').textContent =
      lab.status === 'running' ? 'Changes will apply to the next run.' : '';
    startBtn.disabled = lab.status !== 'ready';
  }
  function renderResults() {
    $('current-run').textContent = lab.current
      ? `Current: ${lab.current.timeSeconds.toFixed(3)} s (${describeConfig(lab.current.config)})`
      : 'Current: no run yet';
    $('previous-run').textContent = lab.previous
      ? `Previous: ${lab.previous.timeSeconds.toFixed(3)} s (${describeConfig(lab.previous.config)})`
      : 'Previous: none';
    $('comparison').textContent = lab.comparison?.message ?? '';
    renderChart();
  }

  // Compact chart of measured runs (UI history; the lab itself keeps current and previous).
  const history: RunResult[] = [];
  const chartEl = $('chart');
  function renderChart() {
    const rows = chartRows(history);
    chartEl.replaceChildren();
    if (rows.length === 0) {
      chartEl.textContent = 'Run the test to chart its time.';
      chartEl.className = 'chart empty';
      return;
    }
    chartEl.className = 'chart';
    for (const r of rows) {
      const row = document.createElement('div');
      row.className = `bar-row${r.current ? ' current' : ''}${r.best ? ' best' : ''}`;
      row.dataset.tilt = r.label;
      const label = document.createElement('span');
      label.className = 'bar-label';
      label.textContent = r.label;
      const track = document.createElement('span');
      track.className = 'bar-track';
      const bar = document.createElement('span');
      bar.className = 'bar';
      bar.style.width = `${Math.max(4, r.widthPct).toFixed(1)}%`;
      track.append(bar);
      const time = document.createElement('span');
      time.className = 'bar-time';
      time.textContent = `${r.timeSeconds.toFixed(3)} s`;
      const delta = document.createElement('span');
      delta.className = `bar-delta ${r.trend}`;
      delta.textContent = r.deltaText;
      row.append(label, track, time, delta);
      chartEl.append(row);
    }
    chartEl.setAttribute(
      'aria-label',
      rows.map((r) => `${r.label}: ${r.timeSeconds.toFixed(3)} s${r.deltaText ? ` (${r.deltaText})` : ''}`).join('; '),
    );
  }

  let arrivals = 0;
  const timerPanel = $('timer-panel');
  function applySliders() {
    lab.setConfig({ tiltDeg: Number(tiltInput.value), friction: Number(frictionInput.value) });
    renderControls();
  }
  tiltInput.addEventListener('input', applySliders);
  frictionInput.addEventListener('input', applySliders);
  startBtn.addEventListener('click', () => {
    lab.start();
    renderControls();
  });
  $('reset').addEventListener('click', () => {
    lab.reset();
    labScene.clear();
    timerPanel.classList.remove('arrived');
    renderControls();
    renderResults();
  });
  lab.onFinish((result) => {
    history.push(result);
    arrivals++;
    labScene.celebrate();
    timerPanel.classList.remove('arrived');
    void timerPanel.offsetWidth; // restart the CSS pulse
    timerPanel.classList.add('arrived');
    renderResults();
    renderControls();
  });

  (window as unknown as { __rf: unknown }).__rf = {
    lab,
    get model() {
      return modelSource;
    },
    fx: {
      get reducedMotion() {
        return reducedMotion();
      },
      get arrivals() {
        return arrivals;
      },
      get bursts() {
        return labScene.bursts;
      },
      get particles() {
        return labScene.particles;
      },
      /** Where the ball start, the ramp foot and the goal appear on screen. */
      screen() {
        return {
          ballStart: toScreen(lab.ball.position),
          rampFoot: toScreen({ x: 0, y: 0, z: 0 }),
          goalTop: toScreen({ x: GOAL_POSITION.x, y: GOAL_HALF.y * 2, z: 0 }),
          goalBase: toScreen({ x: GOAL_POSITION.x, y: 0, z: 0 }),
        };
      },
    },
  };

  let last = performance.now();
  let lastStatus = lab.status;
  function frame(now: number) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    lab.advance(dt);
    syncObject3D(lab.ramp, rampMesh);
    labScene.update(dt);
    syncObject3D(lab.ball, ballRoot);
    $('timer').textContent = lab.elapsed.toFixed(3);
    const stateEl = $('state');
    stateEl.className = lab.status;
    stateEl.textContent =
      lab.status === 'ready' ? 'Ready' :
      lab.status === 'running' ? 'Running...' :
      lab.status === 'finished' ? 'Finished! Goal reached' :
      'Timed out (goal not reached)';
    if (lab.status !== lastStatus) {
      lastStatus = lab.status;
      renderControls();
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  renderControls();
  renderResults();
  requestAnimationFrame(frame);
}

main().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML(
    'beforeend',
    `<p style="position:fixed;top:12px;left:12px;color:#ff8a8a">Failed to start: ${
      err instanceof Error ? err.message.replace(/</g, '&lt;') : 'unknown error'
    }</p>`,
  );
});

function disposeObject(obj: Object3D) {
  obj.traverse((child) => {
    const mesh = child as Mesh;
    mesh.geometry?.dispose?.();
    const mat = mesh.material;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else mat?.dispose?.();
  });
}
