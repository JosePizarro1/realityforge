import {
  AmbientLight,
  ArrowHelper,
  DirectionalLight,
  Fog,
  Group,
  MOUSE,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  ACESFilmicToneMapping,
  Scene,
  SphereGeometry,
  TOUCH,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { loadGlb, normalizeModel, syncObject3D } from '@realityforge/core';
import sampleBallUrl from '@realityforge/core/assets/sample-ball.glb?url';
import { photoToGlb, type RgbaImage } from '@realityforge/capture';
import { downloadGlb, fileToRgba } from '@realityforge/capture/browser';
import { fnv1a, offerModel } from '@realityforge/handoff';

/** True only in `npm run demo:build`, where the Ramp Lab is served next to this app. */
const SUITE = import.meta.env.VITE_RF_SUITE === '1';
import samplePhotoUrl from '@realityforge/capture/assets/sample-photo.png?url';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { dragToAim, isClick } from './aim.js';
import { buildArena } from './arena.js';
import { Particles, Trail } from './fx.js';
import { Sfx } from './sound.js';
import {
  BALL_RADIUS,
  BALL_START,
  DEFAULT_AIM,
  HOOP,
  aimToVelocity,
  createHoopGame,
  type Aim,
} from './game.js';
import './style.css';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = $<HTMLCanvasElement>('scene');
const statusEl = $('status');
const scoreEl = $('score');
const shotsEl = $('shots');
const accuracyEl = $('accuracy');
const bannerEl = $('banner');
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const reducedMotion = () => motionQuery.matches;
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
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene();
  scene.fog = new Fog(0x120818, 16, 48);
  // Fixed camera: stable framing of the shooter, the arc and the hoop.
  const camera = new PerspectiveCamera(55, 1, 0.1, 140);
  camera.position.set(0, 2.4, 8.5);
  camera.lookAt(0, 2.3, -2);
  const SHOT_VIEW = { position: new Vector3(0, 2.4, 8.5), target: new Vector3(0, 2.3, -2) };
  const orbit = new OrbitControls(camera, canvas);
  orbit.target.copy(SHOT_VIEW.target);
  orbit.enablePan = false;
  orbit.minDistance = 3;
  orbit.maxDistance = 20;
  orbit.maxPolarAngle = Math.PI * 0.48; // never below the court
  orbit.enableDamping = !reducedMotion();
  orbit.update();
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const arena = buildArena(scene, reducedMotion);
  const trail = new Trail(scene);
  const particles = new Particles(scene, 240, 0.14);
  const sfx = new Sfx();

  // Ball visual. The collider is always a sphere; the GLB only changes appearance.
  const ballRoot = new Group();
  scene.add(ballRoot);
  let ballModel: Object3D | undefined;
  /** Where the current appearance came from. Read by the smoke test. */
  let modelSource: { kind: 'sample' | 'fallback' | 'file' | 'photo'; name: string } = { kind: 'sample', name: 'sample-ball.glb' };
  function setBallModel(model: Object3D) {
    if (ballModel) {
      ballRoot.remove(ballModel);
      disposeObject(ballModel);
    }
    ballModel = model;
    model.traverse((o) => (o.castShadow = true));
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
    modelSource = { kind: 'fallback', name: 'sphere' };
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
    shotsEl.textContent = String(game.shots);
    const acc = game.outcome.accuracy;
    accuracyEl.textContent = acc === null ? '–' : `${Math.round(acc * 100)}%`;
    launchBtn.disabled = game.phase !== 'ready';
    updateArrow();
  }

  // ---- Shot feedback: banner, rim flash, particles, optional sound ----
  let bannerTimer: number | undefined;
  function showBanner(kind: 'score' | 'miss') {
    window.clearTimeout(bannerTimer);
    bannerEl.textContent = kind === 'score' ? 'BASKET!' : 'MISS';
    bannerEl.className = `show ${kind}`;
    // Keep the color class while it fades out; only drop "show".
    bannerTimer = window.setTimeout(() => bannerEl.classList.remove('show'), 1600);
  }
  const BALL_RETURN_MS = 1500;
  let returnTimer: number | undefined;
  game.onShot((result) => {
    showBanner(result);
    arena.flash(result);
    if (result === 'score') {
      sfx.score();
      if (!reducedMotion()) {
        particles.burst({ x: HOOP.center.x, y: HOOP.center.y - 0.15, z: HOOP.center.z + 0.35 }, [0xff8a3d, 0x3dff9a, 0xb46cff, 0xffd34d], 90, 2.4, 1.8);
      }
    } else {
      sfx.miss();
      if (!reducedMotion()) particles.burst(game.ball.position, [0x8a7aa8, 0xff4a4a], 24, 1.2, 1.2);
    }
    refresh();
    // Bring the ball back so the next click shoots again (it may have rolled out of view).
    window.clearTimeout(returnTimer);
    returnTimer = window.setTimeout(() => {
      if (game.phase !== 'flying') return;
      game.resetBall(); // the shot is already resolved, so this adds no miss
      trail.clear();
      setStatus('Ball is back. Click the court to shoot again.', 'info', 3000);
      refresh();
    }, BALL_RETURN_MS);
  });

  const soundBtn = $<HTMLButtonElement>('sound');
  soundBtn.addEventListener('click', () => {
    const on = sfx.toggle();
    soundBtn.setAttribute('aria-pressed', String(on));
    soundBtn.textContent = on ? 'Sound: on' : 'Sound: off';
  });

  // ---- Controls ----
  function shoot(aim: Aim): boolean {
    if (!game.launch(aim)) return false;
    window.clearTimeout(returnTimer);
    trail.clear();
    sfx.launch();
    setStatus('Ball in the air...', 'info');
    refresh();
    return true;
  }
  launchBtn.addEventListener('click', () => shoot(readAim()));

  // Click or tap the court to shoot. Drag before releasing to fine-tune:
  // up = more power, sideways = direction (the arrow and sliders follow live).
  function writeAim(aim: Aim) {
    sliders.yaw.value = String(aim.yawDeg);
    sliders.power.value = aim.power.toFixed(1);
    updateArrow();
  }
  let drag: { id: number; x: number; y: number; start: Aim } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (drag && e.pointerId !== drag.id) {
      // A second finger means pinch or orbit, not a shot.
      writeAim(drag.start);
      drag = null;
      canvas.classList.remove('aiming');
      return;
    }
    if (cameraMode || e.button !== 0 || !e.isPrimary || game.phase !== 'ready') return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: readAim() };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('aiming');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    writeAim(dragToAim(drag.start, e.clientX - drag.x, e.clientY - drag.y));
  });
  const endDrag = (e: PointerEvent, fire: boolean) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    canvas.classList.remove('aiming');
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    const aim = isClick(dx, dy) ? d.start : dragToAim(d.start, dx, dy);
    writeAim(aim);
    if (fire) shoot(aim);
  };
  canvas.addEventListener('pointerup', (e) => endDrag(e, true));
  canvas.addEventListener('pointercancel', (e) => endDrag(e, false));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drag) {
      writeAim(drag.start);
      drag = null;
      canvas.classList.remove('aiming');
    }
  });

  // Free camera: right-drag (or two fingers) orbits, wheel or pinch zooms.
  // "Move camera" lets one finger or the left button orbit too; "Reset view" restores the shot view.
  let cameraMode = false;
  const cameraBtn = $<HTMLButtonElement>('camera-mode');
  function setCameraMode(on: boolean) {
    cameraMode = on;
    orbit.mouseButtons = { LEFT: on ? MOUSE.ROTATE : null, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE };
    orbit.touches = { ONE: on ? TOUCH.ROTATE : null, TWO: TOUCH.DOLLY_ROTATE };
    cameraBtn.setAttribute('aria-pressed', String(on));
    cameraBtn.textContent = on ? 'Camera: move' : 'Camera: aim';
    canvas.classList.toggle('orbiting', on);
  }
  cameraBtn.addEventListener('click', () => setCameraMode(!cameraMode));
  $('reset-view').addEventListener('click', () => {
    camera.position.copy(SHOT_VIEW.position);
    orbit.target.copy(SHOT_VIEW.target);
    orbit.update();
  });
  setCameraMode(false);
  $('reset-ball').addEventListener('click', () => {
    window.clearTimeout(returnTimer);
    game.resetBall();
    trail.clear();
    setStatus('Ball reset. Score kept.', 'info', 2000);
    refresh();
  });
  $('new-game').addEventListener('click', () => {
    window.clearTimeout(returnTimer);
    game.newGame();
    trail.clear();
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
      modelSource = { kind: 'file', name: file.name };
      generatedGlb = null; // Export and Open in Ramp Lab only offer the generated model that is shown
      setCaptureButtons();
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

  // ---- Photo to 3D (optional package @realityforge/capture, all local) ----
  const photoInput = $<HTMLInputElement>('photo-input');
  const generateBtn = $<HTMLButtonElement>('generate');
  const exportBtn = $<HTMLButtonElement>('export-glb');
  const thumb = $<HTMLCanvasElement>('photo-thumb');
  let pendingPhoto: RgbaImage | null = null;
  let photoName = 'capture';
  let generatedGlb: Uint8Array | null = null;
  let busy = false;

  const previewRenderer = new WebGLRenderer({ canvas: $<HTMLCanvasElement>('preview'), antialias: true, alpha: true });
  previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  previewRenderer.setSize(208, 140, false);
  const previewScene = new Scene();
  previewScene.add(new AmbientLight(0xffffff, 1));
  const previewSun = new DirectionalLight(0xffffff, 2);
  previewSun.position.set(2, 3, 4);
  previewScene.add(previewSun);
  const previewCamera = new PerspectiveCamera(40, 208 / 140, 0.1, 20);
  previewCamera.position.set(0, 0.6, 3.2);
  previewCamera.lookAt(0, 0, 0);
  const previewRoot = new Group();
  previewScene.add(previewRoot);

  function drawThumb(image: RgbaImage) {
    const tmp = document.createElement('canvas');
    tmp.width = image.width;
    tmp.height = image.height;
    tmp.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(image.data), image.width, image.height), 0, 0);
    const ctx = thumb.getContext('2d')!;
    ctx.clearRect(0, 0, thumb.width, thumb.height);
    const k = Math.min(thumb.width / image.width, thumb.height / image.height);
    const w = image.width * k;
    const h = image.height * k;
    ctx.drawImage(tmp, (thumb.width - w) / 2, (thumb.height - h) / 2, w, h);
  }

  const openRampBtn = $<HTMLButtonElement>('open-ramp');
  const handoffNote = $('handoff-note');
  handoffNote.textContent = SUITE
    ? 'Open in Ramp Lab carries the generated model to the lab in this tab.'
    : 'Open in Ramp Lab works in the combined demo (npm run demo). Here, use Export GLB and load the file in the Ramp Lab.';

  function setCaptureButtons() {
    generateBtn.disabled = busy || !pendingPhoto;
    exportBtn.disabled = busy || !generatedGlb;
    openRampBtn.disabled = busy || !generatedGlb || !SUITE;
  }

  async function usePhoto(file: Blob, name: string) {
    busy = true;
    setCaptureButtons();
    try {
      const image = await fileToRgba(file);
      pendingPhoto = image;
      photoName = name.replace(/\.[^.]+$/, '') || 'capture';
      drawThumb(image);
      setStatus('Photo ready. Press Generate 3D.', 'info', 4000);
    } catch (err) {
      // Keep both the previous photo and the current ball model.
      console.warn('Photo rejected:', err);
      setStatus(`${err instanceof Error ? err.message : String(err)} The current ball is unchanged.`, 'error', 7000);
    } finally {
      busy = false;
      setCaptureButtons();
    }
  }

  photoInput.addEventListener('change', async () => {
    const file = photoInput.files?.[0];
    photoInput.value = '';
    if (file) await usePhoto(file, file.name);
  });
  $('example-photo').addEventListener('click', async () => {
    const res = await fetch(samplePhotoUrl);
    await usePhoto(await res.blob(), 'pumpkin');
  });

  generateBtn.addEventListener('click', async () => {
    if (!pendingPhoto || busy) return;
    busy = true;
    setCaptureButtons();
    const t0 = performance.now();
    try {
      const { glb, triangles } = photoToGlb(pendingPhoto, { name: photoName });
      const bytes = () => glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength) as ArrayBuffer;
      // Build everything before touching the current ball, so a failure keeps it.
      const model = normalizeModel(await loadGlb(bytes()), { diameter: BALL_RADIUS * 2 });
      const preview = normalizeModel(await loadGlb(bytes()), { diameter: 1.6 });
      setBallModel(model);
      for (const child of [...previewRoot.children]) {
        previewRoot.remove(child);
        disposeObject(child);
      }
      previewRoot.add(preview);
      generatedGlb = glb;
      modelSource = { kind: 'photo', name: photoName };
      const ms = performance.now() - t0;
      setStatus(`3D model generated in ${ms.toFixed(0)} ms (${triangles} triangles). It is now the ball. The collider is still a sphere.`, 'ok', 6000);
    } catch (err) {
      console.warn('Generation failed:', err);
      setStatus(`${err instanceof Error ? err.message : String(err)} The current ball is unchanged.`, 'error', 7000);
    } finally {
      busy = false;
      setCaptureButtons();
    }
  });

  exportBtn.addEventListener('click', () => {
    if (generatedGlb) downloadGlb(generatedGlb, `${photoName}.glb`);
  });

  openRampBtn.addEventListener('click', () => {
    if (!generatedGlb || !SUITE) return;
    const result = offerModel(generatedGlb, `${photoName}.glb`);
    if (result.status === 'ok') {
      // Relative, so it works at / and under any subdirectory.
      window.location.assign(new URL('../ramp-lab/', window.location.href).href);
      return;
    }
    // Stay here: the game keeps working and the manual path is still available.
    const why = result.status === 'blocked' ? 'This browser blocks session storage.' : `The model cannot be handed over (${result.reason}).`;
    setStatus(`${why} Use Export GLB and load the file in the Ramp Lab.`, 'error', 8000);
  });

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // Debug handle used by the browser smoke test.
  (window as unknown as { __rf: unknown }).__rf = {
    game,
    get model() {
      return modelSource;
    },
    view: {
      get cameraMode() {
        return cameraMode;
      },
      get distanceFromShotView() {
        return camera.position.distanceTo(SHOT_VIEW.position);
      },
    },
    fx: {
      get reducedMotion() {
        return reducedMotion();
      },
      get trailPoints() {
        return trail.points;
      },
      get particles() {
        return particles.alive;
      },
      get bursts() {
        return particles.bursts;
      },
      get sound() {
        return { enabled: sfx.enabled, state: sfx.state };
      },
    },
    get generated() {
      return generatedGlb ? { size: generatedGlb.byteLength, fnv1a: fnv1a(generatedGlb) } : null;
    },
  };

  // ---- Frame loop: real frame time in, fixed steps out ----
  let last = performance.now();
  function frame(now: number) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    game.advance(dt);
    orbit.update();
    syncObject3D(game.ball, ballRoot);
    arrow.visible = game.phase === 'ready';
    if (game.phase === 'flying' && !reducedMotion()) trail.push(game.ball.position);
    else if (trail.points > 0 && (game.phase !== 'flying' || reducedMotion())) trail.clear();
    particles.update(dt);
    arena.update(dt);
    renderer.render(scene, camera);
    if (previewRoot.children.length > 0) {
      if (!reducedMotion()) previewRoot.rotation.y += dt * 0.8;
      previewRenderer.render(previewScene, previewCamera);
    }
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
