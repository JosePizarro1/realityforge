import RAPIER from '@dimforge/rapier3d-compat';
import { Emitter } from './emitter.js';
import { IDENTITY_QUAT } from './math.js';
import type {
  BodyOptions,
  ContactEvent,
  Quat,
  StepEvent,
  Unsubscribe,
  Vec3,
  WorldEvents,
  WorldOptions,
  ZoneEvent,
  ZoneOptions,
} from './types.js';

let rapierReady: Promise<void> | undefined;
function initRapier(): Promise<void> {
  rapierReady ??= RAPIER.init();
  return rapierReady;
}

type BodyEvents = {
  'zone:enter': ZoneEvent;
  'zone:exit': ZoneEvent;
  'contact:start': ContactEvent;
  'contact:end': ContactEvent;
};
type ZoneEvents = { enter: ZoneEvent; exit: ZoneEvent };

export class Body {
  readonly id: string;
  readonly type: 'fixed' | 'dynamic';
  readonly userData: unknown;
  /** Position at the start of the most recent fixed step. */
  previousPosition: Vec3;

  private readonly emitter = new Emitter<BodyEvents>();
  private readonly initialPosition: Vec3;
  private readonly initialRotation: Quat;
  private readonly configuredMass: number;
  private removed = false;

  /** @internal */
  constructor(
    private readonly world: World,
    /** @internal */ readonly rb: RAPIER.RigidBody,
    /** @internal */ readonly collider: RAPIER.Collider,
    id: string,
    options: BodyOptions,
  ) {
    this.id = id;
    this.type = options.type;
    this.userData = options.userData;
    this.configuredMass = options.mass ?? 1;
    this.initialPosition = { ...(options.position ?? { x: 0, y: 0, z: 0 }) };
    this.initialRotation = { ...(options.rotation ?? IDENTITY_QUAT) };
    this.previousPosition = { ...this.initialPosition };
  }

  get position(): Vec3 {
    const t = this.rb.translation();
    return { x: t.x, y: t.y, z: t.z };
  }

  get rotation(): Quat {
    const r = this.rb.rotation();
    return { x: r.x, y: r.y, z: r.z, w: r.w };
  }

  get linearVelocity(): Vec3 {
    const v = this.rb.linvel();
    return { x: v.x, y: v.y, z: v.z };
  }

  get angularVelocity(): Vec3 {
    const v = this.rb.angvel();
    return { x: v.x, y: v.y, z: v.z };
  }

  get mass(): number {
    return this.type === 'dynamic' ? this.configuredMass : this.rb.mass();
  }

  get isActive(): boolean {
    return this.rb.isEnabled();
  }

  /** Instant change of momentum (kg*m/s). Velocity changes by `impulse / mass`. */
  applyImpulse(impulse: Vec3): void {
    this.assertAlive();
    // Implemented as a velocity change (impulse at the center of mass is exactly that).
    // Rapier reports mass 0 right after a disabled body is re-enabled (mass properties are
    // recomputed on the next step), so its own applyImpulse is dropped. We use the
    // configured mass instead, which broke "hold the ball, then launch".
    const m = this.mass;
    const v = this.rb.linvel();
    this.rb.setLinvel({ x: v.x + impulse.x / m, y: v.y + impulse.y / m, z: v.z + impulse.z / m }, true);
  }

  setLinearVelocity(velocity: Vec3): void {
    this.assertAlive();
    this.rb.setLinvel(velocity, true);
  }

  /**
   * Inactive bodies are frozen in place: no gravity, no collisions.
   * Use it to hold an object until the user launches it.
   */
  setActive(active: boolean): void {
    this.assertAlive();
    this.rb.setEnabled(active);
    if (active) this.rb.wakeUp();
    this.previousPosition = this.position;
  }

  /** Restores the creation position and rotation and zeroes velocities. */
  reset(): void {
    this.assertAlive();
    this.rb.setTranslation(this.initialPosition, true);
    this.rb.setRotation(this.initialRotation, true);
    this.rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
    // A teleport must not look like a fast crossing to apps that compare positions.
    this.previousPosition = { ...this.initialPosition };
  }

  /**
   * Subscribe to zone or contact events for this body only.
   * Contact events have `bodyA === this.id`.
   */
  on<K extends keyof BodyEvents>(event: K, handler: (e: BodyEvents[K]) => void): Unsubscribe {
    this.assertAlive();
    return this.emitter.on(event, handler);
  }

  /** Removes the body, its collider and every subscription made through `on`. */
  remove(): void {
    if (this.removed) return;
    this.world.removeBody(this.id);
  }

  /** @internal */
  _emit<K extends keyof BodyEvents>(event: K, payload: BodyEvents[K]): void {
    this.emitter.emit(event, payload);
  }

  /** @internal */
  _dispose(): void {
    this.removed = true;
    this.emitter.clear();
  }

  get isRemoved(): boolean {
    return this.removed;
  }

  get listenerCount(): number {
    return this.emitter.listenerCount();
  }

  private assertAlive(): void {
    if (this.removed) throw new Error(`Body "${this.id}" was removed`);
  }
}

export class Zone {
  readonly id: string;
  private readonly emitter = new Emitter<ZoneEvents>();
  private removed = false;

  /** @internal */
  constructor(
    private readonly world: World,
    /** @internal */ readonly collider: RAPIER.Collider,
    id: string,
  ) {
    this.id = id;
  }

  on<K extends keyof ZoneEvents>(event: K, handler: (e: ZoneEvents[K]) => void): Unsubscribe {
    if (this.removed) throw new Error(`Zone "${this.id}" was removed`);
    return this.emitter.on(event, handler);
  }

  remove(): void {
    if (this.removed) return;
    this.world.removeZone(this.id);
  }

  get listenerCount(): number {
    return this.emitter.listenerCount();
  }

  /** @internal */
  _emit<K extends keyof ZoneEvents>(event: K, payload: ZoneEvents[K]): void {
    this.emitter.emit(event, payload);
  }

  /** @internal */
  _dispose(): void {
    this.removed = true;
    this.emitter.clear();
  }
}

export class World {
  readonly fixedTimeStep: number;
  private readonly maxSteps: number;
  private readonly rapier: RAPIER.World;
  private readonly queue = new RAPIER.EventQueue(true);
  private readonly emitter = new Emitter<WorldEvents>();
  private readonly bodies = new Map<string, Body>();
  private readonly zones = new Map<string, Zone>();
  private readonly bodyByCollider = new Map<number, Body>();
  private readonly zoneByCollider = new Map<number, Zone>();
  private accumulator = 0;
  private stepCount = 0;
  private autoId = 0;
  private disposed = false;

  /** @internal Use `createWorld`. */
  constructor(options: WorldOptions = {}) {
    this.fixedTimeStep = options.fixedTimeStep ?? 1 / 60;
    this.maxSteps = options.maxStepsPerAdvance ?? 5;
    this.rapier = new RAPIER.World(options.gravity ?? { x: 0, y: -9.81, z: 0 });
    this.rapier.integrationParameters.dt = this.fixedTimeStep;
  }

  /** Simulated time in seconds (only advances in whole fixed steps). */
  get time(): number {
    return this.stepCount * this.fixedTimeStep;
  }

  get steps(): number {
    return this.stepCount;
  }

  get gravity(): Vec3 {
    const g = this.rapier.gravity;
    return { x: g.x, y: g.y, z: g.z };
  }

  setGravity(gravity: Vec3): void {
    this.rapier.gravity = { ...gravity };
  }

  addBody(options: BodyOptions): Body {
    const id = this.uniqueId(options.id, 'body', this.bodies);
    const dynamic = options.type === 'dynamic';
    const rbDesc = (dynamic ? RAPIER.RigidBodyDesc.dynamic() : RAPIER.RigidBodyDesc.fixed())
      .setTranslation(options.position?.x ?? 0, options.position?.y ?? 0, options.position?.z ?? 0)
      .setLinearDamping(options.linearDamping ?? 0)
      .setAngularDamping(options.angularDamping ?? 0);
    if (options.rotation) rbDesc.setRotation(options.rotation);
    if (dynamic) rbDesc.setCcdEnabled(true);
    const rb = this.rapier.createRigidBody(rbDesc);

    const shape = options.shape;
    const colDesc =
      shape.type === 'sphere'
        ? RAPIER.ColliderDesc.ball(shape.radius)
        : RAPIER.ColliderDesc.cuboid(shape.halfExtents.x, shape.halfExtents.y, shape.halfExtents.z);
    colDesc.setFriction(options.friction ?? 0.5).setRestitution(options.restitution ?? 0);
    if (dynamic) colDesc.setMass(options.mass ?? 1);
    if (options.reportContacts) colDesc.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    const collider = this.rapier.createCollider(colDesc, rb);

    const body = new Body(this, rb, collider, id, options);
    this.bodies.set(id, body);
    this.bodyByCollider.set(collider.handle, body);
    return body;
  }

  /** Zones are sensors: they report overlaps and never change a body's motion. */
  addZone(options: ZoneOptions): Zone {
    const id = this.uniqueId(options.id, 'zone', this.zones);
    const desc = RAPIER.ColliderDesc.cuboid(
      options.halfExtents.x,
      options.halfExtents.y,
      options.halfExtents.z,
    )
      .setTranslation(options.position.x, options.position.y, options.position.z)
      .setSensor(true)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    if (options.rotation) desc.setRotation(options.rotation);
    const collider = this.rapier.createCollider(desc);
    const zone = new Zone(this, collider, id);
    this.zones.set(id, zone);
    this.zoneByCollider.set(collider.handle, zone);
    return zone;
  }

  getBody(id: string): Body | undefined {
    return this.bodies.get(id);
  }

  removeBody(id: string): void {
    const body = this.bodies.get(id);
    if (!body) return;
    this.bodies.delete(id);
    this.bodyByCollider.delete(body.collider.handle);
    this.rapier.removeRigidBody(body.rb);
    body._dispose();
  }

  removeZone(id: string): void {
    const zone = this.zones.get(id);
    if (!zone) return;
    this.zones.delete(id);
    this.zoneByCollider.delete(zone.collider.handle);
    this.rapier.removeCollider(zone.collider, false);
    zone._dispose();
  }

  on<K extends keyof WorldEvents>(event: K, handler: (e: WorldEvents[K]) => void): Unsubscribe {
    return this.emitter.on(event, handler);
  }

  /**
   * Feed it the real frame time. Runs as many whole fixed steps as fit
   * (capped by `maxStepsPerAdvance`) and returns how many were executed.
   */
  advance(frameSeconds: number): number {
    if (this.disposed) return 0;
    this.accumulator += Math.max(0, frameSeconds);
    let executed = 0;
    while (this.accumulator >= this.fixedTimeStep - 1e-9 && executed < this.maxSteps) {
      this.stepOnce();
      this.accumulator -= this.fixedTimeStep;
      executed++;
    }
    // Drop backlog after a long pause instead of spiraling.
    if (executed === this.maxSteps) this.accumulator = 0;
    else if (this.accumulator < 0) this.accumulator = 0;
    return executed;
  }

  /** Executes exactly one fixed step. */
  stepOnce(): void {
    if (this.disposed) return;
    for (const body of this.bodies.values()) body.previousPosition = body.position;
    this.rapier.step(this.queue);
    this.stepCount++;
    const time = this.time;
    this.queue.drainCollisionEvents((h1, h2, started) => {
      this.dispatchCollision(h1, h2, started, time);
    });
    const event: StepEvent = { step: this.stepCount, time, dt: this.fixedTimeStep };
    this.emitter.emit('step', event);
  }

  /** Frees the simulation and clears every subscription. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const body of this.bodies.values()) body._dispose();
    for (const zone of this.zones.values()) zone._dispose();
    this.bodies.clear();
    this.zones.clear();
    this.bodyByCollider.clear();
    this.zoneByCollider.clear();
    this.emitter.clear();
    this.queue.free();
    this.rapier.free();
  }

  get bodyCount(): number {
    return this.bodies.size;
  }

  get zoneCount(): number {
    return this.zones.size;
  }

  get listenerCount(): number {
    return this.emitter.listenerCount();
  }

  /**
   * Routes one Rapier collision event. Pairs with a zone become zone events only;
   * pairs of two live bodies become contact events. Anything else (for example a
   * late stop event for a removed body) is dropped.
   */
  private dispatchCollision(h1: number, h2: number, started: boolean, time: number): void {
    if (this.zoneByCollider.has(h1) || this.zoneByCollider.has(h2)) {
      this.dispatchZoneEvent(h1, h2, started, time);
      return;
    }
    const a = this.bodyByCollider.get(h1);
    const b = this.bodyByCollider.get(h2);
    if (!a || !b) return;
    const event = started ? 'contact:start' : 'contact:end';
    a._emit(event, { bodyA: a.id, bodyB: b.id, time });
    // A handler on `a` may have removed `b` (or itself); removed bodies stay silent.
    if (!b.isRemoved) b._emit(event, { bodyA: b.id, bodyB: a.id, time });
    this.emitter.emit(event, { bodyA: a.id, bodyB: b.id, time });
  }

  private dispatchZoneEvent(h1: number, h2: number, started: boolean, time: number): void {
    let zone = this.zoneByCollider.get(h1);
    let body = this.bodyByCollider.get(h2);
    if (!zone || !body) {
      zone = this.zoneByCollider.get(h2);
      body = this.bodyByCollider.get(h1);
    }
    if (!zone || !body) return;
    const payload: ZoneEvent = { zoneId: zone.id, bodyId: body.id, time };
    if (started) {
      zone._emit('enter', payload);
      body._emit('zone:enter', payload);
      this.emitter.emit('zone:enter', payload);
    } else {
      zone._emit('exit', payload);
      body._emit('zone:exit', payload);
      this.emitter.emit('zone:exit', payload);
    }
  }

  private uniqueId(requested: string | undefined, prefix: string, map: Map<string, unknown>): string {
    if (requested !== undefined) {
      if (map.has(requested)) throw new Error(`Duplicate ${prefix} id "${requested}"`);
      return requested;
    }
    let id: string;
    do id = `${prefix}-${++this.autoId}`;
    while (map.has(id));
    return id;
  }
}

/** Creates a world. Async because the Rapier WASM module must be initialised once. */
export async function createWorld(options: WorldOptions = {}): Promise<World> {
  await initRapier();
  return new World(options);
}
