import {
  AmbientLight,
  ArrowHelper,
  BoxGeometry,
  DirectionalLight,
  Fog,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { loadGlb, normalizeModel, syncObject3D } from '@realityforge/core';
import sampleBallUrl from '@realityforge/core/assets/sample-ball.glb?url';
import {
  BACKSTOP_HALF,
  BACKSTOP_POS,
  BALL_RADIUS,
  BALL_START,
  FLOOR_HALF,
  FLOOR_POS,
  LANE_HALF,
  LANE_POS,
  PIN_HALF,
  aimToVelocity,
  createKnockdownGame,
  type Aim,
} from './game.js';
import './style.css';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('scene');
const statusEl = $('status');
const countEl = $('count');
const firstHitEl = $('first-hit');
const rollBtn = $<HTMLButtonElement>('roll');
const sliders = { yaw: $<HTMLInputElement>('yaw'), power: $<HTMLInputElement>('power') };

let statusTimer: number | undefined;
function setStatus(text: string, kind: 'info' | 'ok' | 'error' = 'info', ttl = 0) {
  window.clearTimeout(statusTimer);
  statusEl.textContent = text;
  statusEl.className = kind;
  if (ttl > 0) statusTimer = window.setTimeout(() => (statusEl.textContent = ''), ttl);
}

function readAim(): Aim {
  return { yawDeg: Number(sliders.yaw.value), power: Number(sliders.power.value) };
}

function boxMesh(half: { x: number; y: number; z: number }, color: number): Mesh {
  return new Mesh(new BoxGeometry(half.x * 2, half.y * 2, half.z * 2), new MeshStandardMaterial({ color }));
}

async function main() {
  const game = await createKnockdownGame();

  // ---- Three.js scene (visuals only; physics lives in the core) ----
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene();
  scene.fog = new Fog(0x0e0a14, 16, 40);
  const camera = new PerspectiveCamera(50, 1, 0.05, 100);
  camera.position.set(0, 1.6, 2.6);
  camera.lookAt(0, 0, -9);

  scene.add(new AmbientLight(0xffffff, 0.9));
  const sun = new DirectionalLight(0xffffff, 2);
  sun.position.set(2, 6, 3);
  scene.add(sun);

  const lane = boxMesh(LANE_HALF, 0xc89a5b);
  lane.position.set(LANE_POS.x, LANE_POS.y, LANE_POS.z);
  scene.add(lane);
  const floor = boxMesh(FLOOR_HALF, 0x2b1d3f);
  floor.position.set(FLOOR_POS.x, FLOOR_POS.y, FLOOR_POS.z);
  scene.add(floor);
  const backstop = boxMesh(BACKSTOP_HALF, 0x1a1226);
  backstop.position.set(BACKSTOP_POS.x, BACKSTOP_POS.y, BACKSTOP_POS.z);
  scene.add(backstop);

  // Pins: plain boxes matching their colliders. Knocked pins turn orange, the first hit glows.
  const pinMat = { up: 0xf4f1ea, down: 0xff8a3d, first: 0xffd34d };
  const pinMeshes = game.pins.map(() => {
    const mesh = boxMesh(PIN_HALF, pinMat.up);
    scene.add(mesh);
    return mesh;
  });
  function colorPins() {
    game.pins.forEach((pin, i) => {
      const mat = pinMeshes[i]!.material as MeshStandardMaterial;
      const first = game.counter.firstHit === pin.id;
      mat.color.setHex(first ? pinMat.first : game.counter.knocked.has(pin.id) ? pinMat.down : pinMat.up);
      mat.emissive.setHex(first ? 0x553300 : 0x000000);
    });
  }

  // Ball visual. The collider is always a sphere; the GLB only changes appearance.
  const ballRoot = new Group();
  scene.add(ballRoot);
  let ballModel: Object3D;
  try {
    ballModel = normalizeModel(await loadGlb(sampleBallUrl), { diameter: BALL_RADIUS * 2 });
  } catch (err) {
    console.warn('Sample ball failed to load:', err);
    ballModel = new Mesh(new SphereGeometry(BALL_RADIUS, 24, 16), new MeshStandardMaterial({ color: 0x3355ff }));
    setStatus('Sample ball model failed to load. Using a plain sphere.', 'error');
  }
  ballRoot.add(ballModel);

  const arrow = new ArrowHelper(new Vector3(0, 0, -1), new Vector3(), 1, 0xffd34d, 0.2, 0.12);
  scene.add(arrow);
  function updateArrow() {
    const aim = readAim();
    const v = aimToVelocity(aim);
    arrow.position.set(BALL_START.x, BALL_START.y + 0.02, BALL_START.z);
    arrow.setDirection(new Vector3(v.x, v.y, v.z).normalize());
    arrow.setLength(0.4 + aim.power * 0.15, 0.2, 0.12);
    arrow.visible = game.phase === 'ready';
    ($('yaw-out') as HTMLOutputElement).textContent = `${aim.yawDeg}°`;
    ($('power-out') as HTMLOutputElement).textContent = `${aim.power.toFixed(1)} m/s`;
  }
  for (const s of Object.values(sliders)) s.addEventListener('input', updateArrow);

  function refresh() {
    countEl.textContent = String(game.count);
    firstHitEl.textContent = game.firstHitNumber === null ? '–' : `pin ${game.firstHitNumber}`;
    rollBtn.disabled = game.phase !== 'ready';
    colorPins();
    updateArrow();
  }

  // ---- Controls ----
  rollBtn.addEventListener('click', () => {
    if (game.roll(readAim())) setStatus('Rolling...', 'info', 2000);
    refresh();
  });
  $('reset-pins').addEventListener('click', () => {
    game.resetPins();
    setStatus('Pins reset.', 'info', 1500);
  });
  game.onChange(refresh);

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // Debug handle used by the browser smoke test.
  (window as unknown as { __rf: unknown }).__rf = { game };

  // ---- Frame loop: real frame time in, fixed steps out ----
  let last = performance.now();
  function frame(now: number) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    game.advance(dt);
    syncObject3D(game.ball, ballRoot);
    game.pins.forEach((pin, i) => syncObject3D(pin, pinMeshes[i]!));
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  refresh();
  setStatus('Aim and press Roll.', 'info', 4000);
  requestAnimationFrame(frame);
}

main().catch((err) => {
  console.error(err);
  setStatus(`Failed to start: ${err instanceof Error ? err.message : String(err)}`, 'error');
});
