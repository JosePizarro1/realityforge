// Night arcade court for Kiroween. Visuals only: every texture is drawn on a canvas here,
// nothing is loaded, and no collider changes (the physics bodies live in game.ts).
import {
  AmbientLight,
  BackSide,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Scene,
  SphereGeometry,
  SpotLight,
  TorusGeometry,
  Vector2,
  type Object3D,
} from 'three';
import { BACKBOARD_HALF, BACKBOARD_POS, HOOP, RIM_TUBE } from './game.js';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}

function texture(c: HTMLCanvasElement) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Deterministic pseudo-random numbers so the court looks the same on every load. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Court plane: x from -8 to 8, z from -6 to 14 (64 px per meter).
const COURT = { x0: -8, z0: -6, w: 16, l: 20, ppm: 64 };
const px = (x: number) => (x - COURT.x0) * COURT.ppm;
const pz = (z: number) => (z - COURT.z0) * COURT.ppm;

function courtTexture() {
  const { c, g } = canvas(COURT.w * COURT.ppm, COURT.l * COURT.ppm);
  const rand = rng(7);
  // Wood planks running along z.
  const plank = 0.18 * COURT.ppm;
  for (let x = 0; x < c.width; x += plank) {
    const tone = 0.82 + rand() * 0.18;
    g.fillStyle = `rgb(${Math.round(150 * tone)}, ${Math.round(92 * tone)}, ${Math.round(52 * tone)})`;
    g.fillRect(x, 0, plank, c.height);
    g.fillStyle = 'rgba(30, 12, 4, 0.35)';
    g.fillRect(x, 0, 1.5, c.height);
    for (let y = rand() * 400; y < c.height; y += 260 + rand() * 300) g.fillRect(x, y, plank, 1.5);
  }
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = `rgba(40, 18, 6, ${0.05 + rand() * 0.08})`;
    g.fillRect(rand() * c.width, rand() * c.height, 1 + rand() * 2, 6 + rand() * 30);
  }
  // Night tint toward the far end.
  const fade = g.createLinearGradient(0, 0, 0, c.height);
  fade.addColorStop(0, 'rgba(20, 6, 30, 0.35)');
  fade.addColorStop(1, 'rgba(20, 6, 30, 0.05)');
  g.fillStyle = fade;
  g.fillRect(0, 0, c.width, c.height);

  const baseline = HOOP.center.z - 1.2;
  const ftLine = baseline + 5.8;
  // Painted key.
  g.fillStyle = 'rgba(110, 30, 150, 0.55)';
  g.fillRect(px(-2.45), pz(baseline), 4.9 * COURT.ppm, 5.8 * COURT.ppm);
  g.lineWidth = 0.06 * COURT.ppm;
  g.strokeStyle = '#ffe9d6';
  g.strokeRect(px(-2.45), pz(baseline), 4.9 * COURT.ppm, 5.8 * COURT.ppm);
  g.beginPath();
  g.moveTo(px(-8), pz(baseline));
  g.lineTo(px(8), pz(baseline));
  g.stroke();
  g.beginPath();
  g.arc(px(0), pz(ftLine), 1.8 * COURT.ppm, 0, Math.PI * 2);
  g.stroke();
  // Three-point arc in neon orange.
  g.strokeStyle = '#ff8a3d';
  g.shadowColor = '#ff6a00';
  g.shadowBlur = 18;
  g.beginPath();
  g.arc(px(0), pz(HOOP.center.z), 6.75 * COURT.ppm, 0.12, Math.PI - 0.12);
  g.stroke();
  g.shadowBlur = 0;
  // Pumpkin emblem in the free-throw circle.
  const cx = px(0);
  const cy = pz(ftLine);
  const r = 1.05 * COURT.ppm;
  // One opaque silhouette (lobes merged), then darker ridges.
  g.fillStyle = '#e8701f';
  g.beginPath();
  for (const dx of [-0.45, 0, 0.45]) g.ellipse(cx + dx * r, cy, r * 0.55, r * 0.8, 0, 0, Math.PI * 2);
  g.fill('nonzero');
  g.strokeStyle = 'rgba(120, 40, 8, 0.55)';
  g.lineWidth = 0.05 * COURT.ppm;
  for (const dx of [-0.22, 0.22]) {
    g.beginPath();
    g.ellipse(cx + dx * r, cy, r * 0.28, r * 0.78, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = '#3d5a1e';
  g.fillRect(cx - r * 0.08, cy - r * 0.98, r * 0.16, r * 0.22);
  g.fillStyle = '#3a1a08';
  for (const dx of [-0.38, 0.38]) {
    g.beginPath();
    g.moveTo(cx + dx * r - r * 0.18, cy - r * 0.1);
    g.lineTo(cx + dx * r + r * 0.18, cy - r * 0.1);
    g.lineTo(cx + dx * r, cy - r * 0.42);
    g.fill();
  }
  g.beginPath();
  g.moveTo(cx - r * 0.5, cy + r * 0.25);
  for (let i = 0; i <= 6; i++) g.lineTo(cx - r * 0.5 + (i * r) / 6, cy + r * (i % 2 ? 0.48 : 0.3));
  g.lineTo(cx + r * 0.5, cy + r * 0.25);
  g.fill();
  // Event lettering along the sideline.
  g.save();
  g.translate(px(-6.6), pz(4));
  g.rotate(-Math.PI / 2);
  g.font = `900 ${0.9 * COURT.ppm}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.fillStyle = 'rgba(255, 138, 61, 0.55)';
  g.fillText('KIROWEEN', 0, 0);
  g.restore();
  return texture(c);
}

function skyTexture() {
  const { c, g } = canvas(32, 512);
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#04020a');
  grad.addColorStop(0.55, '#170a2a');
  grad.addColorStop(0.8, '#3b1440');
  grad.addColorStop(1, '#5a1f2c');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 512);
  return texture(c);
}

function backboardTexture() {
  const { c, g } = canvas(512, 312);
  g.fillStyle = 'rgba(235, 240, 255, 0.92)';
  g.fillRect(0, 0, 512, 312);
  g.lineWidth = 14;
  g.strokeStyle = '#1b0f2c';
  g.strokeRect(7, 7, 498, 298);
  g.lineWidth = 9;
  g.strokeStyle = '#ff6a1a';
  g.strokeRect(176, 150, 160, 116);
  g.fillStyle = '#7b2cbf';
  g.font = '900 34px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText('REALITYFORGE', 256, 62);
  return texture(c);
}

function pumpkin(x: number, z: number, scale: number): Group {
  const group = new Group();
  const profile: Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    profile.push(new Vector2(Math.sin(a) * 0.5 * (1 + 0.06 * Math.cos(a * 6)), -Math.cos(a) * 0.38));
  }
  const body = new Mesh(new LatheGeometry(profile, 18), new MeshStandardMaterial({ color: 0xe8651a, roughness: 0.6, emissive: 0x3a1200 }));
  body.castShadow = true;
  const stem = new Mesh(new CylinderGeometry(0.04, 0.06, 0.18, 6), new MeshStandardMaterial({ color: 0x3d5a1e }));
  stem.position.y = 0.45;
  const glow = new PointLight(0xff8a2a, 2.2, 3.5, 2);
  glow.position.y = 0.1;
  // Carved face: two triangle eyes and a jagged mouth that glow from inside.
  const lit = new MeshBasicMaterial({ color: 0xffc04d });
  group.add(body, stem, glow);
  for (const x of [-0.16, 0.16]) {
    const eye = new Mesh(new CircleGeometry(0.08, 3), lit);
    eye.position.set(x, 0.08, 0.475);
    eye.rotation.z = Math.PI / 2;
    group.add(eye);
  }
  for (let i = 0; i < 5; i++) {
    const tooth = new Mesh(new CircleGeometry(0.055, 3), lit);
    tooth.position.set(-0.2 + i * 0.1, -0.12, 0.47);
    tooth.rotation.z = i % 2 ? Math.PI / 2 : -Math.PI / 2;
    group.add(tooth);
  }
  group.position.set(x, 0.38 * scale, z);
  group.scale.setScalar(scale);
  return group;
}

export interface Arena {
  /** Brief rim and light flash; `kind` picks the color. Safe to call every shot. */
  flash(kind: 'score' | 'miss'): void;
  /** Call every frame with real seconds. */
  update(dt: number): void;
  /** Objects that should cast shadows (the app adds the ball). */
  readonly key: SpotLight;
}

/** Builds the court, hoop visuals, lights and decorations into `scene`. */
export function buildArena(scene: Scene, reducedMotion: () => boolean): Arena {
  const sky = new Mesh(new SphereGeometry(60, 24, 12), new MeshBasicMaterial({ map: skyTexture(), side: BackSide, fog: false }));
  scene.add(sky);
  const rand = rng(42);
  const stars: number[] = [];
  for (let i = 0; i < 500; i++) {
    const a = rand() * Math.PI * 2;
    const e = 0.15 + rand() * 1.2;
    stars.push(Math.cos(a) * Math.cos(e) * 55, Math.sin(e) * 55, Math.sin(a) * Math.cos(e) * 55);
  }
  const starGeo = new BufferGeometry();
  starGeo.setAttribute('position', new Float32BufferAttribute(stars, 3));
  scene.add(new Points(starGeo, new PointsMaterial({ color: 0xffffff, size: 0.18, fog: false, transparent: true, opacity: 0.8 })));
  const moon = new Mesh(new SphereGeometry(2.2, 24, 16), new MeshBasicMaterial({ color: 0xfff2d6, fog: false }));
  moon.position.set(-16, 20, -40);
  scene.add(moon);

  scene.add(new AmbientLight(0x6a4c9c, 0.55));
  scene.add(new HemisphereLight(0x8a6cff, 0x1a0a10, 0.5));
  const key = new SpotLight(0xfff1dd, 160, 30, 0.55, 0.45, 1.6);
  key.position.set(3, 11, 6);
  key.target.position.set(0, 0, -0.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  scene.add(key, key.target);
  const rimLight = new SpotLight(0xb46cff, 70, 25, 0.5, 0.6, 1.5);
  rimLight.position.set(-5, 8, -7);
  rimLight.target.position.set(0, 2.5, -2);
  scene.add(rimLight, rimLight.target);

  const ground = new Mesh(new PlaneGeometry(90, 90), new MeshStandardMaterial({ color: 0x0b0712, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.01;
  ground.receiveShadow = true;
  scene.add(ground);
  const court = new Mesh(new PlaneGeometry(COURT.w, COURT.l), new MeshStandardMaterial({ map: courtTexture(), roughness: 0.55, metalness: 0.05 }));
  court.rotation.x = -Math.PI / 2;
  court.position.set(COURT.x0 + COURT.w / 2, 0, COURT.z0 + COURT.l / 2);
  court.receiveShadow = true;
  scene.add(court);

  // Backboard, same size as its collider.
  const board = new Mesh(
    new BoxGeometry(BACKBOARD_HALF.x * 2, BACKBOARD_HALF.y * 2, BACKBOARD_HALF.z * 2),
    new MeshStandardMaterial({ map: backboardTexture(), transparent: true, opacity: 0.93, roughness: 0.25 }),
  );
  board.position.set(BACKBOARD_POS.x, BACKBOARD_POS.y, BACKBOARD_POS.z);
  board.castShadow = true;
  scene.add(board);
  const metal = new MeshStandardMaterial({ color: 0x2a2438, metalness: 0.7, roughness: 0.35 });
  const poleH = HOOP.center.y + 0.95;
  const pole = new Mesh(new CylinderGeometry(0.08, 0.1, poleH, 16), metal);
  pole.position.set(0, poleH / 2, BACKBOARD_POS.z - 0.9);
  pole.castShadow = true;
  const arm = new Mesh(new BoxGeometry(0.1, 0.1, 0.9), metal);
  arm.position.set(0, BACKBOARD_POS.y, BACKBOARD_POS.z - 0.47);
  const pad = new Mesh(new BoxGeometry(0.5, 1.1, 0.5), new MeshStandardMaterial({ color: 0x7b2cbf, roughness: 0.8 }));
  pad.position.set(0, 0.55, BACKBOARD_POS.z - 0.9);
  pad.castShadow = true;
  scene.add(pole, arm, pad);

  // Rim and net: glowing orange, flashes on each resolved shot.
  const rimMat = new MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff4a00, emissiveIntensity: 0.6, metalness: 0.4, roughness: 0.3 });
  const rim = new Mesh(new TorusGeometry(HOOP.innerRadius + RIM_TUBE, RIM_TUBE, 12, 48), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(HOOP.center.x, HOOP.center.y, HOOP.center.z);
  rim.castShadow = true;
  const net = new Mesh(
    new CylinderGeometry(HOOP.innerRadius + RIM_TUBE, 0.24, 0.5, 18, 5, true),
    new MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.7 }),
  );
  net.position.set(HOOP.center.x, HOOP.center.y - 0.25, HOOP.center.z);
  const rimGlow = new PointLight(0xff6a1a, 4, 4.5, 2);
  rimGlow.position.set(HOOP.center.x, HOOP.center.y + 0.15, HOOP.center.z + 0.2);
  scene.add(rim, net, rimGlow);

  // String lights over the baseline and two glowing pumpkins.
  const bulbs: Object3D[] = [];
  for (let i = 0; i <= 18; i++) {
    const x = -7 + (i * 14) / 18;
    const y = 6.4 - Math.sin((i / 18) * Math.PI) * 0.8;
    const bulb = new Mesh(
      new SphereGeometry(0.07, 8, 6),
      new MeshBasicMaterial({ color: i % 2 ? 0xff8a3d : 0xb46cff }),
    );
    bulb.position.set(x, y, -4.5);
    bulbs.push(bulb);
    scene.add(bulb);
  }
  scene.add(pumpkin(-4.6, -3.6, 0.9), pumpkin(4.8, -3.4, 0.75), pumpkin(6.4, 1.5, 0.6));

  let flashT = 0;
  let flashKind: 'score' | 'miss' = 'score';
  let t = 0;
  return {
    key,
    flash(kind) {
      flashKind = kind;
      flashT = 1;
    },
    update(dt) {
      t += dt;
      if (!reducedMotion()) bulbs.forEach((b, i) => (b.visible = Math.sin(t * 2 + i * 1.7) > -0.85));
      else bulbs.forEach((b) => (b.visible = true));
      if (flashT > 0) {
        flashT = Math.max(0, flashT - dt * (reducedMotion() ? 3 : 1.4));
        const k = flashT;
        rimMat.emissive.setHex(flashKind === 'score' ? 0x3dff9a : 0xff2a2a);
        rimMat.emissiveIntensity = 0.6 + k * 2.4;
        rimGlow.color.setHex(flashKind === 'score' ? 0x3dff9a : 0xff3030);
        rimGlow.intensity = 4 + k * 14;
        if (flashT === 0) {
          rimMat.emissive.setHex(0xff4a00);
          rimMat.emissiveIntensity = 0.6;
          rimGlow.color.setHex(0xff6a1a);
          rimGlow.intensity = 4;
        }
      }
    },
  };
}
