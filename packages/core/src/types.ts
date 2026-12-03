export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export type Shape =
  | { type: 'sphere'; radius: number }
  | { type: 'box'; halfExtents: Vec3 };

export interface BodyOptions {
  id?: string;
  type: 'fixed' | 'dynamic';
  shape: Shape;
  position?: Vec3;
  rotation?: Quat;
  friction?: number;
  restitution?: number;
  /** Mass in kg. Only meaningful for dynamic bodies. Defaults to 1. */
  mass?: number;
  linearDamping?: number;
  angularDamping?: number;
  userData?: unknown;
}

export interface ZoneOptions {
  id?: string;
  position: Vec3;
  halfExtents: Vec3;
  rotation?: Quat;
}

export interface WorldOptions {
  gravity?: Vec3;
  /** Fixed simulation step in seconds. Default 1/60. */
  fixedTimeStep?: number;
  /** Max fixed steps executed per advance() call. Default 5. */
  maxStepsPerAdvance?: number;
}

export interface ZoneEvent {
  zoneId: string;
  bodyId: string;
  /** Simulated time in seconds when the event was produced. */
  time: number;
}

export interface StepEvent {
  step: number;
  /** Simulated time in seconds after this step. */
  time: number;
  dt: number;
}

export interface WorldEvents {
  'zone:enter': ZoneEvent;
  'zone:exit': ZoneEvent;
  step: StepEvent;
}

export type Unsubscribe = () => void;
