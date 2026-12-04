// Light visual effects: a short ball trail and a pooled particle burst. Visuals only.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Line,
  LineBasicMaterial,
  Points,
  PointsMaterial,
  type Scene,
} from 'three';
import type { Vec3 } from '@realityforge/core';

export class Trail {
  readonly line: Line;
  readonly sparks: Points;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private count = 0;

  constructor(scene: Scene, private readonly length = 26, color = 0xff8a3d) {
    this.positions = new Float32Array(length * 3);
    this.colors = new Float32Array(length * 3);
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new BufferAttribute(this.colors, 3));
    geo.setDrawRange(0, 0);
    this.line = new Line(
      geo,
      new LineBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false }),
    );
    this.line.frustumCulled = false;
    // Soft sparks on the same vertices, so the trail reads even when seen head-on.
    this.sparks = new Points(
      geo,
      new PointsMaterial({ size: 0.16, map: sparkTexture(), vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false }),
    );
    this.sparks.frustumCulled = false;
    scene.add(this.line, this.sparks);
    this.base = new Color(color);
  }

  private readonly base: Color;

  /** Number of points currently drawn. */
  get points(): number {
    return this.count;
  }

  push(p: Vec3): void {
    this.positions.copyWithin(3, 0, (this.length - 1) * 3);
    this.positions[0] = p.x;
    this.positions[1] = p.y;
    this.positions[2] = p.z;
    this.count = Math.min(this.length, this.count + 1);
    for (let i = 0; i < this.count; i++) {
      const k = (1 - i / this.length) ** 1.6;
      this.colors[i * 3] = this.base.r * k;
      this.colors[i * 3 + 1] = this.base.g * k;
      this.colors[i * 3 + 2] = this.base.b * k;
    }
    const geo = this.line.geometry;
    geo.attributes.position!.needsUpdate = true;
    geo.attributes.color!.needsUpdate = true;
    geo.setDrawRange(0, this.count);
  }

  clear(): void {
    this.count = 0;
    this.line.geometry.setDrawRange(0, 0);
  }
}

/** Soft round sprite so points read as sparks, not squares. */
function sparkTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

/** Fixed pool of additive points with simple ballistic motion (not the physics engine). */
export class Particles {
  readonly points: Points;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly tint: Float32Array;
  private next = 0;
  /** Bursts started so far (read by the smoke test). */
  bursts = 0;

  constructor(scene: Scene, private readonly size = 240, pointSize = 0.09) {
    this.pos = new Float32Array(size * 3);
    this.col = new Float32Array(size * 3);
    this.vel = new Float32Array(size * 3);
    this.life = new Float32Array(size);
    this.tint = new Float32Array(size * 3);
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new BufferAttribute(this.col, 3));
    this.points = new Points(
      geo,
      new PointsMaterial({
        size: pointSize,
        map: sparkTexture(),
        vertexColors: true,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  /** Live particles. */
  get alive(): number {
    let n = 0;
    for (let i = 0; i < this.size; i++) if (this.life[i]! > 0) n++;
    return n;
  }

  burst(at: Vec3, colors: number[], count: number, speed = 3, up = 2.5): void {
    this.bursts++;
    const c = new Color();
    for (let k = 0; k < count; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.size;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      this.pos.set([at.x, at.y, at.z], i * 3);
      this.vel.set([Math.cos(a) * s, up * (0.4 + Math.random()), Math.sin(a) * s], i * 3);
      this.life[i] = 0.7 + Math.random() * 0.6;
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
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1]! - 6 * dt;
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k] = this.pos[i * 3 + k]! + this.vel[i * 3 + k]! * dt;
      const f = Math.min(1, l * 1.5) * 0.8;
      for (let k = 0; k < 3; k++) this.col[i * 3 + k] = this.tint[i * 3 + k]! * f;
    }
    this.points.geometry.attributes.position!.needsUpdate = true;
    this.points.geometry.attributes.color!.needsUpdate = true;
  }
}
