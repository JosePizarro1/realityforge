import { Box3, Group, Vector3 } from 'three';
import type { Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Body } from './world.js';

export interface NormalizeOptions {
  /** Target size of the largest bounding-box dimension, in world units. */
  diameter: number;
}

/**
 * Wraps `object` in a Group whose bounding-box center sits at the origin and whose
 * largest dimension equals `diameter`. The physics collider is independent of this:
 * a different model changes appearance only.
 */
export function normalizeModel(object: Object3D, options: NormalizeOptions): Group {
  if (!(options.diameter > 0)) throw new Error('diameter must be greater than zero');
  object.updateMatrixWorld(true);
  const box = new Box3().setFromObject(object);
  if (box.isEmpty()) throw new Error('Model has no geometry');
  const size = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());
  const largest = Math.max(size.x, size.y, size.z);
  if (!(largest > 0)) throw new Error('Model has zero size');
  const scale = options.diameter / largest;

  const inner = new Group();
  inner.add(object);
  inner.scale.setScalar(scale);
  inner.position.copy(center).multiplyScalar(-scale);

  const outer = new Group();
  outer.name = 'normalized-model';
  outer.add(inner);
  return outer;
}

export type GlbSource = string | ArrayBuffer | Blob;

/** Loads a GLB from a URL, ArrayBuffer or File/Blob and returns its scene. */
export async function loadGlb(source: GlbSource): Promise<Group> {
  const loader = new GLTFLoader();
  if (typeof source === 'string') {
    const gltf = await loader.loadAsync(source);
    return gltf.scene;
  }
  const data = source instanceof ArrayBuffer ? source : await source.arrayBuffer();
  return new Promise<Group>((resolve, reject) => {
    loader.parse(
      data,
      '',
      (gltf) => resolve(gltf.scene),
      (err) => reject(err instanceof Error ? err : new Error(String((err as { message?: string })?.message ?? err))),
    );
  });
}

/** Copies the body pose onto a visual object. Call it every rendered frame. */
export function syncObject3D(body: Body, object: Object3D): void {
  const p = body.position;
  const q = body.rotation;
  object.position.set(p.x, p.y, p.z);
  object.quaternion.set(q.x, q.y, q.z, q.w);
}
