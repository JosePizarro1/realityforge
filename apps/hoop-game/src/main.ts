import {
  AmbientLight,
  ArrowHelper,
  BoxGeometry,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  GridHelper,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { loadGlb, normalizeModel, syncObject3D } from '@realityforge/core';
import sampleBallUrl from '@realityforge/core/assets/sample-ball.glb?url';
import {
  BACKBOARD_HALF,
  BACKBOARD_POS,
  BALL_RADIUS,
  BALL_START,
  DEFAULT_AIM,
  HOOP,
  RIM_TUBE,
  aimToVelocity,
  createHoopGame,
  type Aim,
} from './game.js';
import './style.css';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = $<HTMLCanvasElement>('scene');
const statusEl = $('status');
const scoreEl = $('score');
const launchBtn = $<HTMLButtonElement>('launch');
const sliders = {
  yaw: $<HTMLInputElement>('yaw'),
  pitch: $<HTMLInputElement>('pitch'),
  power: $<HTMLInputElement>('power'),
};

let statusTimer: number | undefined;
function setStatus(text: string, kind: 'info' | 'ok' | 'error' = 'info', ttl = 0) {
  window.clearTimeout(statusTimer);
  statusEl.textContent = text;
  statusEl.className = kind;
  if (ttl > 0) statusTimer = window.setTimeout(() => (statusEl.textContent = ''), ttl);
}

function readAim(): Aim {
  return {
    yawDeg: Number(sliders.yaw.value),
    pitchDeg: Number(sliders.pitch.value),
    power: Number(sliders.power.value),
  };
}

async function main() {
  const game = await createHoopGame();

  // ---- Three.js scene (visuals only; physics lives in the core) ----
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene();
  scene.background = null;
  scene.fog = new Fog(0x0e0a14, 14, 40);
  const camera = new PerspectiveCamera(55, 1, 0.1, 100);
  camera.position.set(0, 2.4, 8.5);
  camera.lookAt(0, 2.3, -2);

  scene.add(new AmbientLight(0xffffff, 0.8));
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(4, 8, 6);
  scene.add(sun);

  const floor = new Mesh(new PlaneGeometry(30, 30), new MeshStandardMaterial({ color: 0x2b1d3f }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const grid = new GridHelper(30, 30, 0x5a4380, 0x3a2a55);
  grid.position.y = 0.002;
  scene.add(grid);

  const backboard = new Mesh(
    new BoxGeometry(BACKBOARD_HALF.x * 2, BACKBOARD_HALF.y * 2, BACKBOARD_HALF.z * 2),
    new MeshStandardMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.85 }),
  );
  backboard.position.set(BACKBOARD_POS.x, BACKBOARD_POS.y, BACKBOARD_POS.z);
  scene.add(backboard);
  const pole = new Mesh(
    new CylinderGeometry(0.06, 0.06, HOOP.center.y + 0.9, 12),
    new MeshStandardMaterial({ color: 0x777788 }),
  );
  pole.position.set(0, (HOOP.center.y + 0.9) / 2, BACKBOARD_POS.z - 0.15);
  scene.add(pole);
  const rim = new Mesh(
    new TorusGeometry(HOOP.innerRadius + RIM_TUBE, RIM_TUBE, 12, 40),
    new MeshStandardMaterial({ color: 0xff5a1f }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(HOOP.center.x, HOOP.center.y, HOOP.center.z);
  scene.add(rim);
  const net = new Mesh(
    new CylinderGeometry(HOOP.innerRadius + RIM_TUBE, 0.22, 0.5, 16, 4, true),
    new MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.6 }),
  );
  net.position.set(HOOP.center.x, HOOP.center.y - 0.25, HOOP.center.z);
  scene.add(net);

  // Ball visual. The collider is always a sphere; the GLB only changes appearance.
  const ballRoot = new Group();
  scene.add(ballRoot);
  let ballModel: Object3D | undefined;
  function setBallModel(model: Object3D) {
    if (ballModel) {
      ballRoot.remove(ballModel);
      disposeObject(ballModel);
    }
    ballModel = model;
    ballRoot.add(model);
  }
  function fallbackBall(): Object3D {
    return new Mesh(
      new SphereGeometry(BALL_RADIUS, 24, 16),
      new MeshStandardMaterial({ color: 0xee7320 }),
    );
  }
  try {
    setBallModel(normalizeModel(await loadGlb(sampleBallUrl), { diameter: BALL_RADIUS * 2 }));
  } catch (err) {
    console.error(err);
    setBallModel(fallbackBall());
    setStatus('Sample ball model failed to load. Using a plain sphere.', 'error');
  }

  const arrow = new ArrowHelper(new Vector3(0, 0, -1), new Vector3(), 1, 0xffd34d, 0.25, 0.15);
  scene.add(arrow);
  function updateArrow() {
    const aim = readAim();
    const v = aimToVelocity(aim);
    arrow.position.set(BALL_START.x, BALL_START.y, BALL_START.z);
    arrow.setDirection(new Vector3(v.x, v.y, v.z).normalize());
    arrow.setLength(0.3 + aim.power * 0.12, 0.25, 0.15);
    arrow.visible = game.phase === 'ready';
    ($('yaw-out') as HTMLOutputElement).textContent = `${aim.yawDeg}°`;
    ($('pitch-out') as HTMLOutputElement).textContent = `${aim.pitchDeg}°`;
    ($('power-out') as HTMLOutputElement).textContent = `${aim.power.toFixed(1)} m/s`;
  }
  for (const s of Object.values(sliders)) s.addEventListener('input', updateArrow);

  function refresh() {
    scoreEl.textContent = String(game.score);
    launchBtn.disabled = game.phase !== 'ready';
    updateArrow();
  }

  // ---- Controls ----
  launchBtn.addEventListener('click', () => {
    if (game.launch(readAim())) {
      setStatus('Ball in the air...', 'info');
      refresh();
    }
  });
  $('reset-ball').addEventListener('click', () => {
    game.resetBall();
    setStatus('Ball reset. Score kept.', 'info', 2000);
    refresh();
  });
  $('new-game').addEventListener('click', () => {
    game.newGame();
    setStatus('New game. Score reset to 0.', 'info', 2000);
    refresh();
  });
  game.onScore((score) => {
    setStatus(`Basket! Score: ${score}`, 'ok', 2500);
    refresh();
  });

  const fileInput = $<HTMLInputElement>('glb-input');
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      const model = normalizeModel(await loadGlb(file), { diameter: BALL_RADIUS * 2 });
      setBallModel(model);
      setStatus(`Ball model loaded: ${file.name}`, 'ok', 3000);
    } catch (err) {
      console.warn('GLB load failed:', err);
      setStatus(
        `Could not load "${file.name}". Make sure it is a valid .glb file. The current ball still works.`,
        'error',
        6000,
      );
    } finally {
      fileInput.value = '';
    }
  });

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
    arrow.visible = game.phase === 'ready';
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  refresh();
  setStatus('Aim and press Launch.', 'info', 4000);
  requestAnimationFrame(frame);
  void DEFAULT_AIM;
}

function disposeObject(obj: Object3D) {
  obj.traverse((child) => {
    const mesh = child as Mesh;
    mesh.geometry?.dispose?.();
    const mat = mesh.material;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else mat?.dispose?.();
  });
}

main().catch((err) => {
  console.error(err);
  setStatus(`Failed to start: ${err instanceof Error ? err.message : String(err)}`, 'error');
});
