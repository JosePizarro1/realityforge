import {
  AmbientLight,
  BoxGeometry,
  DirectionalLight,
  GridHelper,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { loadGlb, normalizeModel, syncObject3D } from '@realityforge/core';
import sampleBallUrl from '@realityforge/core/assets/sample-ball.glb?url';
import { RampLab } from './lab.js';
import { BALL_RADIUS, GOAL_HALF, GOAL_POSITION, RAMP_HALF } from './layout.js';
import { describeConfig } from './results.js';
import './style.css';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const tiltInput = $<HTMLInputElement>('tilt');
const frictionInput = $<HTMLInputElement>('friction');
const startBtn = $<HTMLButtonElement>('start');

async function main() {
  const lab = await RampLab.create();

  const renderer = new WebGLRenderer({ canvas: $<HTMLCanvasElement>('scene'), antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(-2.5, 2.6, 9);
  camera.lookAt(-2.2, 1.4, 0);

  scene.add(new AmbientLight(0xffffff, 0.9));
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(-3, 8, 6);
  scene.add(sun);

  const floor = new Mesh(new PlaneGeometry(40, 12), new MeshStandardMaterial({ color: 0x14303f }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.x = 3;
  scene.add(floor);
  const grid = new GridHelper(40, 40, 0x2c6482, 0x1b4357);
  grid.position.set(3, 0.002, 0);
  scene.add(grid);

  const rampMesh = new Mesh(
    new BoxGeometry(RAMP_HALF.x * 2, RAMP_HALF.y * 2, RAMP_HALF.z * 2),
    new MeshStandardMaterial({ color: 0xc9a86a }),
  );
  scene.add(rampMesh);

  const goalMesh = new Mesh(
    new BoxGeometry(GOAL_HALF.x * 2, GOAL_HALF.y * 2, GOAL_HALF.z * 2),
    new MeshBasicMaterial({ color: 0x3ddc97, transparent: true, opacity: 0.3 }),
  );
  goalMesh.position.set(GOAL_POSITION.x, GOAL_POSITION.y, GOAL_POSITION.z);
  scene.add(goalMesh);

  // The ball body is recreated on each reset; the visual stays and follows `lab.ball`.
  const ballRoot = new Group();
  scene.add(ballRoot);
  let ballModel: Object3D;
  try {
    ballModel = normalizeModel(await loadGlb(sampleBallUrl), { diameter: BALL_RADIUS * 2 });
  } catch (err) {
    console.error(err);
    ballModel = new Mesh(new SphereGeometry(BALL_RADIUS, 24, 16), new MeshStandardMaterial({ color: 0xee7320 }));
  }
  ballRoot.add(ballModel);

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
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
  }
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
    renderControls();
    renderResults();
  });
  lab.onFinish(() => {
    renderResults();
    renderControls();
  });

  (window as unknown as { __rf: unknown }).__rf = { lab };

  let last = performance.now();
  let lastStatus = lab.status;
  function frame(now: number) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    lab.advance(dt);
    syncObject3D(lab.ramp, rampMesh);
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
