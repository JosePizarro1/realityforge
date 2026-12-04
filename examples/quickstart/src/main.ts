import { AmbientLight, DirectionalLight, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer } from 'three';
import { loadGlb, normalizeModel, syncObject3D } from '@realityforge/core';
import ballUrl from '@realityforge/core/assets/sample-ball.glb?url';
import { BALL_RADIUS, createDropScene } from './drop.js';

const status = document.getElementById('status')!;
const state = { arrived: 0, time: null as number | null };
(window as unknown as { __qs: typeof state }).__qs = state; // read by the verification script

const { world, ball, zone } = await createDropScene();
zone.on('enter', (e) => {
  state.arrived++;
  state.time = e.time;
  status.textContent = `${e.bodyId} reached "${e.zoneId}" at t = ${e.time.toFixed(3)} s`;
});

const renderer = new WebGLRenderer({ canvas: document.getElementById('scene') as HTMLCanvasElement, antialias: true });
const scene = new Scene();
const camera = new PerspectiveCamera(50, 1, 0.1, 50);
camera.position.set(0, 1.2, 3.5);
camera.lookAt(0, 0.6, 0);
scene.add(new AmbientLight(0xffffff, 0.9));
const sun = new DirectionalLight(0xffffff, 2);
sun.position.set(2, 4, 3);
scene.add(sun);
const floor = new Mesh(new PlaneGeometry(6, 6), new MeshStandardMaterial({ color: 0x2b1d3f }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const pad = new Mesh(new PlaneGeometry(1, 1), new MeshStandardMaterial({ color: 0x3ddc97, transparent: true, opacity: 0.4 }));
pad.rotation.x = -Math.PI / 2;
pad.position.y = 0.002;
scene.add(pad);

// The sample GLB is off-center and oversized; normalizeModel fits it to the collider.
const ballRoot = new Group();
ballRoot.add(normalizeModel(await loadGlb(ballUrl), { diameter: BALL_RADIUS * 2 }));
scene.add(ballRoot);

document.getElementById('drop')!.addEventListener('click', () => {
  ball.reset();
  status.textContent = 'Falling...';
});

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

let last = performance.now();
renderer.setAnimationLoop((now) => {
  world.advance(Math.min((now - last) / 1000, 0.1)); // real frame time in, fixed steps out
  last = now;
  syncObject3D(ball, ballRoot);
  renderer.render(scene, camera);
});
