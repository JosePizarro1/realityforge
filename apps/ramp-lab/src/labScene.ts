// Experiment-table look for the Ramp Lab. Visuals only: procedural canvas textures,
// no loaded assets, and no collider changes (the physics bodies live in lab.ts).
import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Scene,
  SpotLight,
} from 'three';
import type { Vec3 } from '@realityforge/core';
import { GOAL_HALF, GOAL_POSITION, RAMP_HALF, RAMP_LENGTH, START_OFFSET } from './layout.js';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}
function tex(c: HTMLCanvasElement) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function woodTexture() {
  const { c, g } = canvas(2048, 512);
  const rand = rng(11);
  g.fillStyle = '#6b4526';
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 900; i++) {
    const y = rand() * c.height;
    g.strokeStyle = `rgba(${rand() < 0.5 ? '40, 22, 10' : '150, 100, 60'}, ${0.08 + rand() * 0.12})`;
    g.lineWidth = 1 + rand() * 3;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= c.width; x += 128) g.lineTo(x, y + Math.sin(x / 300 + i) * 6);
    g.stroke();
  }
  for (let x = 0; x < c.width; x += 410) {
    g.fillStyle = 'rgba(20, 10, 4, 0.5)';
    g.fillRect(x, 0, 3, c.height);
  }
  return tex(c);
}

function pegboardTexture() {
  const { c, g } = canvas(1024, 512);
  g.fillStyle = '#1c2f3a';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#0d1a21';
  for (let y = 16; y < c.height; y += 32) for (let x = 16; x < c.width; x += 32) {
    g.beginPath();
    g.arc(x, y, 4, 0, Math.PI * 2);
    g.fill();
  }
  // A taped results poster with a hand-drawn distance-time sketch.
  g.fillStyle = '#e9efe6';
  g.fillRect(620, 70, 300, 210);
  g.strokeStyle = '#1c2f3a';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(650, 250);
  g.lineTo(650, 100);
  g.moveTo(650, 250);
  g.lineTo(890, 250);
  g.stroke();
  g.strokeStyle = '#d9480f';
  g.beginPath();
  g.moveTo(650, 250);
  g.quadraticCurveTo(770, 240, 880, 115);
  g.stroke();
  g.fillStyle = '#1c2f3a';
  g.font = '700 22px system-ui, sans-serif';
  g.fillText('d = ½ a t²', 690, 135);
  g.fillStyle = 'rgba(255, 220, 120, 0.85)';
  g.fillRect(740, 60, 60, 20);
  g.fillStyle = 'rgba(61, 220, 151, 0.75)';
  g.font = '900 40px system-ui, sans-serif';
  g.fillText('RAMP LAB', 90, 300);
  g.fillStyle = 'rgba(139, 233, 191, 0.7)';
  g.font = '600 20px system-ui, sans-serif';
  g.fillText('inclined plane · simulated time', 92, 332);
  return tex(c);
}

/** Track surface with distance ticks measured downhill from the ball start. */
function trackTexture() {
  const ppm = 320;
  const w = RAMP_LENGTH * ppm;
  const h = RAMP_HALF.z * 2 * ppm;
  const { c, g } = canvas(w, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#9aa7b0');
  grad.addColorStop(0.5, '#c7d0d6');
  grad.addColorStop(1, '#8e9aa3');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  const rand = rng(3);
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = `rgba(255,255,255,${rand() * 0.08})`;
    g.fillRect(rand() * w, rand() * h, 40 + rand() * 160, 1);
  }
  g.fillStyle = 'rgba(20, 60, 50, 0.18)';
  g.fillRect(0, h * 0.3, w, h * 0.4);
  const startX = START_OFFSET * ppm;
  g.fillStyle = '#12303f';
  g.textAlign = 'center';
  g.font = `800 ${0.14 * ppm}px system-ui, sans-serif`;
  for (let d = 0; START_OFFSET + d <= RAMP_LENGTH + 1e-6; d += 0.25) {
    const x = startX + d * ppm;
    const major = Math.abs(d - Math.round(d)) < 1e-6;
    g.fillStyle = major ? '#12303f' : 'rgba(18, 48, 63, 0.6)';
    g.fillRect(x - (major ? 4 : 2), 0, major ? 8 : 4, major ? h * 0.26 : h * 0.14);
    g.fillRect(x - (major ? 4 : 2), h - (major ? h * 0.26 : h * 0.14), major ? 8 : 4, major ? h * 0.26 : h * 0.14);
    if (major) g.fillText(`${d} m`, x, h * 0.58);
  }
  g.fillStyle = '#d9480f';
  g.fillRect(startX - 6, 0, 12, h);
  return tex(c);
}

function labelTexture(text: string) {
  const { c, g } = canvas(256, 128);
  g.fillStyle = '#ffd34d';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#12303f';
  g.fillRect(0, 0, 256, 10);
  g.font = '900 72px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 72);
  return tex(c);
}

function sparkTexture() {
  const { c, g } = canvas(64, 64);
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

function checkerTexture(text: string) {
  const { c, g } = canvas(512, 160);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) {
    g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4';
    g.fillRect(x * 32, y * 40, 32, 40);
  }
  g.fillStyle = 'rgba(10, 30, 20, 0.82)';
  g.fillRect(110, 36, 292, 88);
  g.fillStyle = '#3ddc97';
  g.font = '900 64px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 82);
  return tex(c);
}

/** Pooled additive confetti with simple ballistic motion (not the physics engine). */
class Confetti {
  readonly points: Points;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly tint: Float32Array;
  private next = 0;
  bursts = 0;

  constructor(scene: Scene, private readonly size = 160) {
    this.pos = new Float32Array(size * 3);
    this.col = new Float32Array(size * 3);
    this.vel = new Float32Array(size * 3);
    this.life = new Float32Array(size);
    this.tint = new Float32Array(size * 3);
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new BufferAttribute(this.col, 3));
    this.points = new Points(geo, new PointsMaterial({ size: 0.12, map: sparkTexture(), vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false }));
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  get alive(): number {
    let n = 0;
    for (let i = 0; i < this.size; i++) if (this.life[i]! > 0) n++;
    return n;
  }

  burst(at: Vec3, colors: number[], count: number): void {
    this.bursts++;
    const c = new Color();
    for (let k = 0; k < count; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.size;
      const a = Math.random() * Math.PI * 2;
      const s = 0.8 + Math.random() * 1.6;
      this.pos.set([at.x, at.y + Math.random() * 0.8, at.z + (Math.random() - 0.5) * 1.4], i * 3);
      this.vel.set([Math.cos(a) * s * 0.6, 1.2 + Math.random() * 2, Math.sin(a) * s], i * 3);
      this.life[i] = 0.8 + Math.random() * 0.7;
      c.setHex(colors[k % colors.length]!);
      this.tint.set([c.r, c.g, c.b], i * 3);
    }
  }

  update(dt: number): void {
    for (let i = 0; i < this.size; i++) {
      let l = this.life[i]!;
      if (l <= 0) {
        this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0;
        continue;
      }
      l = Math.max(0, l - dt);
      this.life[i] = l;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1]! - 5 * dt;
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k] = this.pos[i * 3 + k]! + this.vel[i * 3 + k]! * dt;
      const f = Math.min(1, l * 1.5);
      for (let k = 0; k < 3; k++) this.col[i * 3 + k] = this.tint[i * 3 + k]! * f;
    }
    this.points.geometry.attributes.position!.needsUpdate = true;
    this.points.geometry.attributes.color!.needsUpdate = true;
  }
}

export interface LabScene {
  /** Mesh synced to the ramp body every frame; marks and rails are its children. */
  rampMesh: Mesh;
  /** Arrival feedback at the goal. */
  celebrate(): void;
  /** Clears the arrival highlight (on Reset). */
  clear(): void;
  update(dt: number): void;
  readonly bursts: number;
  readonly particles: number;
}

export function buildLabScene(scene: Scene, reducedMotion: () => boolean): LabScene {
  scene.add(new AmbientLight(0x9fc4d9, 0.35));
  scene.add(new HemisphereLight(0xcfe8ff, 0x2a1a10, 0.55));
  const lamp = new SpotLight(0xffe2b8, 140, 30, 0.6, 0.5, 1.5);
  lamp.position.set(-1.5, 9, 4);
  lamp.target.position.set(-1.5, 0, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.0004;
  scene.add(lamp, lamp.target);
  const fill = new SpotLight(0x6fd6ff, 40, 30, 0.7, 0.8, 1.5);
  fill.position.set(6, 6, 8);
  fill.target.position.set(0, 0.5, 0);
  scene.add(fill, fill.target);

  // Lab bench: wood top whose surface is y = 0 (where the physics floor is), legs, wall.
  const top = new Mesh(new BoxGeometry(20, 0.16, 5.6), new MeshStandardMaterial({ map: woodTexture(), roughness: 0.7 }));
  top.position.set(1.5, -0.08, 0);
  top.receiveShadow = true;
  scene.add(top);
  const legMat = new MeshStandardMaterial({ color: 0x1e2a30, metalness: 0.6, roughness: 0.4 });
  for (const x of [-8, 11]) for (const z of [-2.4, 2.4]) {
    const leg = new Mesh(new BoxGeometry(0.16, 3, 0.16), legMat);
    leg.position.set(x, -1.66, z);
    scene.add(leg);
  }
  const wall = new Mesh(new PlaneGeometry(40, 9), new MeshStandardMaterial({ map: pegboardTexture(), roughness: 0.9 }));
  wall.position.set(1.5, 3, -3.4);
  wall.receiveShadow = true;
  scene.add(wall);
  const backstop = new Mesh(new BoxGeometry(0.4, 1, 5.6), new MeshStandardMaterial({ color: 0x24414f, roughness: 0.6 }));
  backstop.position.set(7, 0.5, 0); // same place as the backstop collider in lab.ts
  backstop.castShadow = backstop.receiveShadow = true;
  scene.add(backstop);

  // Ramp: brushed track with distance marks, side rails and a start mark. Same box as its collider.
  const rampMesh = new Mesh(
    new BoxGeometry(RAMP_HALF.x * 2, RAMP_HALF.y * 2, RAMP_HALF.z * 2),
    new MeshStandardMaterial({ color: 0x5d6b73, metalness: 0.55, roughness: 0.4 }),
  );
  rampMesh.castShadow = rampMesh.receiveShadow = true;
  const track = new Mesh(new PlaneGeometry(RAMP_LENGTH, RAMP_HALF.z * 2), new MeshStandardMaterial({ map: trackTexture(), metalness: 0.3, roughness: 0.45 }));
  track.rotation.x = -Math.PI / 2;
  track.position.y = RAMP_HALF.y + 0.002;
  track.receiveShadow = true;
  rampMesh.add(track);
  const railMat = new MeshStandardMaterial({ color: 0x3ddc97, emissive: 0x0d4030, metalness: 0.4, roughness: 0.3 });
  for (const z of [-RAMP_HALF.z, RAMP_HALF.z]) {
    const rail = new Mesh(new BoxGeometry(RAMP_LENGTH, 0.05, 0.03), railMat);
    rail.position.set(0, RAMP_HALF.y + 0.025, z);
    rampMesh.add(rail);
  }
  const startPost = new Mesh(new CylinderGeometry(0.02, 0.02, 0.5, 8), new MeshStandardMaterial({ color: 0xd9480f }));
  startPost.position.set(-RAMP_HALF.x + START_OFFSET, RAMP_HALF.y + 0.25, RAMP_HALF.z + 0.08);
  const startFlag = new Mesh(new PlaneGeometry(0.34, 0.16), new MeshBasicMaterial({ map: checkerTexture('START'), side: DoubleSide }));
  startFlag.position.set(-RAMP_HALF.x + START_OFFSET + 0.18, RAMP_HALF.y + 0.42, RAMP_HALF.z + 0.08);
  rampMesh.add(startPost, startFlag);
  // Raised distance plates every meter on the near side, readable from the camera.
  const plateMat = new MeshStandardMaterial({ color: 0xe9efe6, roughness: 0.5 });
  for (let d = 1; START_OFFSET + d <= RAMP_LENGTH - 0.2; d += 1) {
    const x = -RAMP_HALF.x + START_OFFSET + d;
    const stem = new Mesh(new CylinderGeometry(0.012, 0.012, 0.16, 6), plateMat);
    stem.position.set(x, RAMP_HALF.y + 0.08, RAMP_HALF.z + 0.06);
    const plate = new Mesh(new PlaneGeometry(0.3, 0.15), new MeshBasicMaterial({ map: labelTexture(`${d} m`), side: DoubleSide }));
    plate.position.set(x, RAMP_HALF.y + 0.22, RAMP_HALF.z + 0.06);
    rampMesh.add(stem, plate);
  }
  scene.add(rampMesh);

  // Tape from the foot of the ramp (x = 0) to the goal, with 10 cm ticks.
  const tapeMat = new MeshBasicMaterial({ color: 0xffd34d });
  const tape = new Mesh(new PlaneGeometry(GOAL_POSITION.x, 0.04), tapeMat);
  tape.rotation.x = -Math.PI / 2;
  tape.position.set(GOAL_POSITION.x / 2, 0.003, RAMP_HALF.z + 0.2);
  scene.add(tape);
  for (let x = 0; x <= GOAL_POSITION.x + 1e-6; x += 0.1) {
    const tick = new Mesh(new PlaneGeometry(0.012, 0.12), tapeMat);
    tick.rotation.x = -Math.PI / 2;
    tick.position.set(x, 0.003, RAMP_HALF.z + 0.2);
    scene.add(tick);
  }

  // Goal: finish strip on the bench, a light curtain where the sensor zone is, posts and a sign.
  const goal = new Group();
  goal.position.set(GOAL_POSITION.x, 0, GOAL_POSITION.z);
  const strip = new Mesh(new PlaneGeometry(GOAL_HALF.x * 2 + 0.1, GOAL_HALF.z * 2), new MeshBasicMaterial({ map: checkerTexture('') }));
  strip.rotation.x = -Math.PI / 2;
  strip.rotation.z = Math.PI / 2;
  strip.position.y = 0.004;
  const curtainMat = new MeshBasicMaterial({ color: 0x3ddc97, transparent: true, opacity: 0.16, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
  const curtain = new Mesh(new PlaneGeometry(GOAL_HALF.z * 2, GOAL_HALF.y * 2), curtainMat);
  curtain.rotation.y = Math.PI / 2;
  curtain.position.y = GOAL_HALF.y;
  const postMat = new MeshStandardMaterial({ color: 0xe9efe6, metalness: 0.3, roughness: 0.4 });
  for (const z of [-GOAL_HALF.z - 0.05, GOAL_HALF.z + 0.05]) {
    const post = new Mesh(new CylinderGeometry(0.03, 0.03, 1.1, 10), postMat);
    post.position.set(0, 0.55, z);
    post.castShadow = true;
    goal.add(post);
  }
  const bar = new Mesh(new CylinderGeometry(0.025, 0.025, GOAL_HALF.z * 2 + 0.1, 8), postMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.y = 1.1;
  const sign = new Mesh(new PlaneGeometry(0.9, 0.28), new MeshBasicMaterial({ map: checkerTexture('FINISH'), side: DoubleSide }));
  sign.position.set(0, 1.32, GOAL_HALF.z + 0.05);
  const goalLight = new PointLight(0x3ddc97, 2, 3, 2);
  goalLight.position.set(0, 0.8, 0);
  goal.add(strip, curtain, bar, sign, goalLight);
  scene.add(goal);

  const confetti = new Confetti(scene);
  let flash = 0;
  return {
    rampMesh,
    celebrate() {
      flash = 1;
      if (!reducedMotion()) {
        confetti.burst({ x: GOAL_POSITION.x, y: 0.3, z: 0 }, [0x3ddc97, 0xffd34d, 0x6fd6ff, 0xff8a3d], 110);
      }
    },
    clear() {
      flash = 0;
      curtainMat.opacity = 0.16;
      goalLight.intensity = 2;
    },
    update(dt) {
      confetti.update(dt);
      if (flash > 0) {
        flash = reducedMotion() ? 0.5 : Math.max(0, flash - dt * 0.8);
        curtainMat.opacity = 0.16 + flash * 0.5;
        goalLight.intensity = 2 + flash * 14;
      }
    },
    get bursts() {
      return confetti.bursts;
    },
    get particles() {
      return confetti.alive;
    },
  };
}
