import * as THREE from 'three';
import { G } from './state.js';
import { createRenderer, buildComposer, resize } from './renderer.js';
import { Sky, Lighting } from './sky.js';
import { World } from './world.js';
import valdoria, { atmoAt, PLACES } from './realms/valdoria.js';

const params = new URLSearchParams(location.search);
function boot() {
  createRenderer(document.getElementById('app'));
  G.scene = new THREE.Scene();
  G.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 6000);
  buildComposer(G.scene, G.camera);
  G.sky = new Sky(G.scene); G.light = new Lighting(G.scene, G.sky);
  G.world = new World(valdoria);
  G.phase = +(params.get('p') ?? 2.55);
  G.light.apply(atmoAt(G.phase)); G.sky.bakeEnv();
  addEventListener('resize', resize);
  const cam = G.camera;
  cam.position.set(PLACES.valeClaro.x, 40, PLACES.valeClaro.z + 120);
  cam.lookAt(PLACES.valeClaro.x, 12, PLACES.valeClaro.z - 200);
  window.__dev = {
    G, THREE,
    cam(x, y, z, tx, ty, tz) { cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); },
    ground(x, z, off, tx, tz, toff = 1.5) { const y = G.world.height(x, z) + off; cam.position.set(x, y, z); cam.lookAt(tx, G.world.height(tx, tz) + toff, tz); return y; },
    time(phase) { G.phase = phase; G.light.apply(atmoAt(phase)); G.sky.bakeEnv(); },
    prep() { const t0 = performance.now(); G.world.preload(cam.position.x, cam.position.z); return Math.round(performance.now() - t0); },
    info() { return { chunks: G.world.chunks.size, calls: G.renderer.info.render.calls, tris: G.renderer.info.render.triangles }; },
  };
  let last = performance.now();
  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    G.world.update(dt, cam.position);
    G.sky.update(dt, cam.position);
    G.light.follow(new THREE.Vector3(cam.position.x, G.world.height(cam.position.x, cam.position.z), cam.position.z));
    if (G.grade) G.grade.uTime.value = now / 1000;
    G.composer.render(dt);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  window.__ready = true;
}
boot();
