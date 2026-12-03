export { createWorld, World, Body, Zone } from './world.js';
export { quatFromAxisAngle, IDENTITY_QUAT } from './math.js';
export { loadGlb, normalizeModel, syncObject3D } from './model.js';
export type { NormalizeOptions, GlbSource } from './model.js';
export type {
  Vec3,
  Quat,
  Shape,
  BodyOptions,
  ZoneOptions,
  WorldOptions,
  ZoneEvent,
  ContactEvent,
  StepEvent,
  WorldEvents,
  Unsubscribe,
} from './types.js';
