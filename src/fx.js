// Efeitos visuais: partículas (faíscas, clarões, poeira) em pools fixos e trilhas de lâmina.
// Sem alocação por quadro. Os números aleatórios usam uma semente fixa para as capturas de tela serem reproduzíveis.
import * as THREE from 'three';
import { G } from './state.js';
import { mulberry32 } from './util.js';

const rnd = mulberry32(90210);
const ARROW_COL = { luz: [1.1, 1.9, 4.2], brasa: [4.2, 1.6, 0.4] };      // cor HDR da luz das flechas (o bloom faz brilhar)
const sgn = () => rnd() * 2 - 1;

// ---------------------------------------------------------------- partículas (Points com tamanho em metros)
const VS = `
attribute float aSize; attribute vec4 aCol; varying vec4 vCol; uniform float uScale;
void main() { vCol = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / max(0.1, -mv.z); }`;
const FS = `
varying vec4 vCol;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = 1.0 - smoothstep(0.3, 1.0, d); if (a < 0.01) discard; gl_FragColor = vec4(vCol.rgb, vCol.a * a); }`;

class Pool {
  constructor(n, additive) {
    this.n = n; this.i = 0; this.live = 0;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3);
    this.life = new Float32Array(n); this.max = new Float32Array(n); this.s0 = new Float32Array(n); this.s1 = new Float32Array(n);
    this.g = new Float32Array(n); this.drag = new Float32Array(n); this.c = new Float32Array(n * 4);
    this.aCol = new Float32Array(n * 4); this.aSize = new Float32Array(n);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aCol', new THREE.BufferAttribute(this.aCol, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.aSize, 1).setUsage(THREE.DynamicDrawUsage));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.u = { uScale: { value: 800 } };
    this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.u, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.pts = new THREE.Points(geo, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 10;
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav, drag) {
    const k = this.i; this.i = (this.i + 1) % this.n;
    this.p[k * 3] = x; this.p[k * 3 + 1] = y; this.p[k * 3 + 2] = z; this.v[k * 3] = vx; this.v[k * 3 + 1] = vy; this.v[k * 3 + 2] = vz;
    this.life[k] = this.max[k] = life; this.s0[k] = s0; this.s1[k] = s1; this.g[k] = grav; this.drag[k] = drag;
    this.c[k * 4] = r; this.c[k * 4 + 1] = g; this.c[k * 4 + 2] = b; this.c[k * 4 + 3] = a;
    this.live++;
  }
  update(dt) {
    if (this.live <= 0) return;
    let act = 0; const n = this.n, p = this.p, v = this.v, c = this.c;
    for (let k = 0; k < n; k++) {
      let l = this.life[k]; if (l <= 0) continue;
      l -= dt; this.life[k] = l;
      if (l <= 0) { this.aSize[k] = 0; this.aCol[k * 4 + 3] = 0; continue; }
      act++;
      const u = 1 - l / this.max[k], d = Math.exp(-this.drag[k] * dt), i3 = k * 3, i4 = k * 4;
      v[i3] *= d; v[i3 + 1] = v[i3 + 1] * d - this.g[k] * dt; v[i3 + 2] *= d;
      p[i3] += v[i3] * dt; p[i3 + 1] += v[i3 + 1] * dt; p[i3 + 2] += v[i3 + 2] * dt;
      this.aSize[k] = this.s0[k] + (this.s1[k] - this.s0[k]) * u;
      const f = (1 - u) * (1 - u) * c[i4 + 3];
      this.aCol[i4] = c[i4]; this.aCol[i4 + 1] = c[i4 + 1]; this.aCol[i4 + 2] = c[i4 + 2]; this.aCol[i4 + 3] = f;
    }
    this.live = act;
    const g = this.pts.geometry.attributes; g.position.needsUpdate = g.aCol.needsUpdate = g.aSize.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- trilha de lâmina (fita entre a base e a ponta, desbotando com o tempo)
const TRAIL_N = 20, TRAIL_LIFE = 0.2;
const TRAIL_COLOR = { espada: [0.8, 0.92, 1.0], montante: [0.85, 0.9, 1.0], lanca: [0.85, 0.95, 1.0], adagas: [0.9, 0.95, 1.0], martelo: [1.0, 0.8, 0.5] };
class Trail {
  constructor(rig, owner, color) {
    this.rig = rig; this.owner = owner; this.color = color; this.count = 0; this.live = false; this.quiet = 0;
    this.s = new Float32Array(TRAIL_N * 6); this.age = new Float32Array(TRAIL_N);   // amostras: base xyz + ponta xyz; 0 = a mais nova
    const pos = new Float32Array(TRAIL_N * 6), col = new Float32Array(TRAIL_N * 8), idx = [];
    for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(idx); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); geo.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; G.scene.add(this.mesh);
  }
  push(bx, by, bz, tx, ty, tz) {
    if (this.quiet > 0.06) this.count = 0;                       // parou de desenhar há um tempo: começa uma fita nova, sem ligar à antiga
    this.s.copyWithin(6, 0, (TRAIL_N - 1) * 6); this.age.copyWithin(1, 0, TRAIL_N - 1);
    this.s[0] = bx; this.s[1] = by; this.s[2] = bz; this.s[3] = tx; this.s[4] = ty; this.s[5] = tz; this.age[0] = 0;
    if (this.count < TRAIL_N) this.count++;
    this.quiet = 0;
  }
  update(dt) {
    if (!this.live) this.quiet += dt;
    for (let i = 0; i < this.count; i++) this.age[i] += dt;
    while (this.count > 0 && this.age[this.count - 1] > TRAIL_LIFE) this.count--;
    const g = this.mesh.geometry, pos = g.attributes.position.array, col = g.attributes.color.array, c = this.color;
    for (let i = 0; i < this.count; i++) {
      const a = Math.pow(Math.max(0, 1 - this.age[i] / TRAIL_LIFE), 1.5), o = i * 6, q = i * 8;
      pos[o] = this.s[o]; pos[o + 1] = this.s[o + 1]; pos[o + 2] = this.s[o + 2]; pos[o + 3] = this.s[o + 3]; pos[o + 4] = this.s[o + 4]; pos[o + 5] = this.s[o + 5];
      col[q] = c[0]; col[q + 1] = c[1]; col[q + 2] = c[2]; col[q + 3] = a * 0.08;                           // base: quase transparente
      col[q + 4] = c[0] * 1.15; col[q + 5] = c[1] * 1.15; col[q + 6] = c[2] * 1.15; col[q + 7] = a * 0.5;   // ponta: mais forte
    }
    g.setDrawRange(0, this.count >= 2 ? (this.count - 1) * 6 : 0);
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
  }
  dispose() { G.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// ---------------------------------------------------------------- cristais de gelo (InstancedMesh): crescem do chão, ficam um tempo e encolhem
const _d = new THREE.Object3D(); _d.rotation.order = 'YXZ';
const _m0 = new THREE.Matrix4().makeScale(0, 0, 0);
class Crystals {
  constructor(scene, n = 96) {
    const geo = new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0.5, 0.6), new THREE.Vector2(0.001, 1)], 6);      // prisma hexagonal com ponta de pirâmide (cristal)
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0.0, emissive: 0x2a7ad8, emissiveIntensity: 0.7, transparent: true, opacity: 0.88, flatShading: true });
    this.n = n; this.cur = 0; this.live = 0; this.st = [];
    this.mesh = new THREE.InstancedMesh(geo, mat, n); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, _m0); this.mesh.setColorAt(i, c.setRGB(0.2 + rnd() * 0.16, 0.56 + rnd() * 0.16, 1)); this.st.push({ on: false, x: 0, y: 0, z: 0, h: 1, w: 0.3, tx: 0, tz: 0, ry: 0, age: 0, delay: 0, hold: 1 }); }
    scene.add(this.mesh);
  }
  // cristal de altura h e largura w em (x,y,z); inclinado (tx,tz), girado ry; nasce depois de `delay` s e fica `hold` s
  add(x, y, z, h, w, tx, tz, ry, delay, hold) {
    const c = this.st[this.cur]; this.cur = (this.cur + 1) % this.n;          // se o pool estiver cheio, reaproveita o mais antigo
    if (!c.on) this.live++;
    c.on = true; c.x = x; c.y = y; c.z = z; c.h = h; c.w = w; c.tx = tx; c.tz = tz; c.ry = ry; c.age = 0; c.delay = delay; c.hold = hold;
  }
  update(dt) {
    if (this.live <= 0) return;
    for (let i = 0; i < this.n; i++) {
      const c = this.st[i]; if (!c.on) continue;
      c.age += dt; const u = c.age - c.delay;
      if (u >= c.hold + 0.4) { c.on = false; this.live--; this.mesh.setMatrixAt(i, _m0); continue; }
      let s = 0;
      if (u > 0) { const g = Math.min(1, u / 0.14) - 1, k = Math.max(0, (u - c.hold) / 0.4); s = (1 + 2.6 * g * g * g + 1.6 * g * g) * (1 - k * k); }      // surge com um pequeno excesso e encolhe no fim
      _d.position.set(c.x, c.y, c.z); _d.rotation.set(c.tx, c.ry, c.tz); _d.scale.set(c.w * s, c.h * s, c.w * s); _d.updateMatrix(); this.mesh.setMatrixAt(i, _d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// casca de gelo em volta de um corpo congelado
class Shells {
  constructor(scene, n = 8) {
    const geo = new THREE.IcosahedronGeometry(1, 1), mat = new THREE.MeshStandardMaterial({ color: 0x7ec0ff, roughness: 0.15, metalness: 0, emissive: 0x2a7ad8, emissiveIntensity: 0.55, transparent: true, opacity: 0.5, flatShading: true, depthWrite: false });
    this.items = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat); m.visible = false; m.renderOrder = 8; scene.add(m); this.items.push({ mesh: m, e: null, t: 0 }); }
  }
  acquire(e) { for (const it of this.items) if (!it.e) { it.e = e; it.t = 0; it.mesh.visible = true; return it; } return null; }
  release(it) { if (it) { it.e = null; it.mesh.visible = false; } }
  update(dt) {
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i], e = it.e; if (!e) continue;
      if (!e.alive || e.st.freeze <= 0) { this.release(it); continue; }
      it.t += dt; const g = Math.min(1, it.t / 0.18) - 1, k = 1 + 2.6 * g * g * g + 1.6 * g * g;
      it.mesh.position.set(e.pos.x, e.pos.y + e.height * 0.5, e.pos.z); it.mesh.scale.set(e.radius * 1.75 * k, e.height * 0.58 * k, e.radius * 1.75 * k);
    }
  }
}

// ---------------------------------------------------------------- raios: fitas voltadas para a câmera que tremem (~25 Hz) e somem rápido
// Cada raio tem duas fitas (brilho largo e miolo branco-azulado); em cada ponto são 3 vértices (borda, meio, borda) e só o do meio tem cor,
// então o aditivo já dá a borda suave. Cores acima de 1 fazem o bloom brilhar.
const BSEG = 18, BS = BSEG + 1, GLOW = [0.22, 0.42, 1.3], CORE = [1.9, 2.2, 2.9];
const _bc = new Float32Array(BS * 3);
class Bolts {
  constructor(scene, n = 16) {
    const idx = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < BSEG; i++) {
      const a = (r * BS + i) * 3, b = a + 3;                                   // esquerda, meio e direita de cada ponto; liga com o ponto seguinte
      idx.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
    }
    const index = new THREE.BufferAttribute(new Uint16Array(idx), 1);
    this.n = n; this.cur = 0; this.live = 0; this.items = [];
    for (let k = 0; k < n; k++) {
      const geo = new THREE.BufferGeometry(), pos = new Float32Array(2 * BS * 9), col = new Float32Array(2 * BS * 9);
      for (let r = 0; r < 2; r++) for (let i = 0; i < BS; i++) { const m = ((r * BS + i) * 3 + 1) * 3, c = r ? CORE : GLOW; col[m] = c[0]; col[m + 1] = c[1]; col[m + 2] = c[2]; }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setIndex(index); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 11; scene.add(mesh);
      this.items.push({ mesh, mat, pos, on: false, age: 0, life: 0.2, jt: 0, flick: 1, w: 0.2, amp: 0.3, a: [0, 0, 0], d: [0, 0, 0], u: [0, 0, 0], v: [0, 0, 0], off: new Float32Array(BS * 2) });
    }
  }
  // raio de a até b: dura `life` s, largura do miolo `w` (m), desvio lateral máximo `amp` (m)
  add(ax, ay, az, bx, by, bz, life, w, amp) {
    const it = this.items[this.cur]; this.cur = (this.cur + 1) % this.n;
    if (!it.on) this.live++;
    let tx = bx - ax, ty = by - ay, tz = bz - az; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
    let ux = -tz, uz = tx, ul = Math.hypot(ux, uz); if (ul < 1e-3) { ux = 1; uz = 0; ul = 1; } ux /= ul; uz /= ul;      // u ⟂ trajeto (no plano horizontal), v = t × u
    it.a[0] = ax; it.a[1] = ay; it.a[2] = az; it.d[0] = bx - ax; it.d[1] = by - ay; it.d[2] = bz - az;
    it.u[0] = ux; it.u[1] = 0; it.u[2] = uz; it.v[0] = ty * uz; it.v[1] = tz * ux - tx * uz; it.v[2] = -ty * ux;
    it.on = true; it.age = 0; it.life = life; it.jt = 0; it.w = w; it.amp = amp; it.mesh.visible = true;
  }
  update(dt) {
    if (this.live <= 0) return;
    const cam = G.camera.position;
    for (let k = 0; k < this.n; k++) {
      const it = this.items[k]; if (!it.on) continue;
      it.age += dt;
      if (it.age >= it.life) { it.on = false; it.mesh.visible = false; this.live--; continue; }
      if ((it.jt -= dt) <= 0) {                                                // novo traçado a cada 40 ms: curvas largas (nós a cada 3 pontos) + ruído fino
        it.jt = 0.04; it.flick = 0.7 + rnd() * 0.3;
        for (let q = 0; q < 2; q++) {
          let k0 = sgn(), k1 = sgn();
          for (let i = 0; i < BS; i++) { const m = i % 3; if (m === 0) { k0 = k1; k1 = sgn(); } it.off[i * 2 + q] = (k0 + (k1 - k0) * m / 3) * 0.8 + sgn() * 0.3; }
        }
      }
      const u = it.age / it.life; it.mat.opacity = it.flick * (1 - u * u);
      const a = it.a, d = it.d, uu = it.u, vv = it.v, off = it.off, pos = it.pos;
      for (let i = 0; i < BS; i++) {                                           // centro de cada ponto, com desvio lateral que some nas pontas
        const f = i / BSEG, pr = Math.sin(Math.PI * f) * it.amp, o1 = off[i * 2] * pr, o2 = off[i * 2 + 1] * pr;
        _bc[i * 3] = a[0] + d[0] * f + uu[0] * o1 + vv[0] * o2; _bc[i * 3 + 1] = a[1] + d[1] * f + uu[1] * o1 + vv[1] * o2; _bc[i * 3 + 2] = a[2] + d[2] * f + uu[2] * o1 + vv[2] * o2;
      }
      for (let i = 0; i < BS; i++) {                                           // fita voltada para a câmera: lado = tangente × direção da câmera
        const i0 = i > 0 ? i - 1 : 0, i1 = i < BSEG ? i + 1 : BSEG, cx = _bc[i * 3], cy = _bc[i * 3 + 1], cz = _bc[i * 3 + 2];
        const tx = _bc[i1 * 3] - _bc[i0 * 3], ty = _bc[i1 * 3 + 1] - _bc[i0 * 3 + 1], tz = _bc[i1 * 3 + 2] - _bc[i0 * 3 + 2], vx = cam.x - cx, vy = cam.y - cy, vz = cam.z - cz;
        let sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
        for (let r = 0; r < 2; r++) {
          const hw = r ? it.w * 0.5 : it.w * 1.7, m = (r * BS + i) * 9;
          pos[m] = cx - sx * hw; pos[m + 1] = cy - sy * hw; pos[m + 2] = cz - sz * hw; pos[m + 3] = cx; pos[m + 4] = cy; pos[m + 5] = cz; pos[m + 6] = cx + sx * hw; pos[m + 7] = cy + sy * hw; pos[m + 8] = cz + sz * hw;
        }
      }
      it.mesh.geometry.attributes.position.needsUpdate = true;
    }
  }
}

// ---------------------------------------------------------------- gerente
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _s = new THREE.Vector2();
export class Fx {
  constructor(scene) {
    this.sparks = new Pool(640, true); this.dust = new Pool(320, false);
    scene.add(this.sparks.pts); scene.add(this.dust.pts);
    this.trails = [];
    this.crystals = new Crystals(scene); this.shells = new Shells(scene); this.bolts = new Bolts(scene);
  }
  // faíscas em cone ao redor da direção (dx,dy,dz) (unitária); cor HDR (>1 faz o bloom brilhar)
  spark(x, y, z, dx, dy, dz, n, speed, r, g, b, size = 0.07) {
    for (let i = 0; i < n; i++) {
      const s = speed * (0.45 + rnd() * 0.75), sp = 0.9;
      this.sparks.emit(x, y, z, (dx + sgn() * sp) * s, (dy + sgn() * sp * 0.7) * s, (dz + sgn() * sp) * s, 0.22 + rnd() * 0.3, size * (0.7 + rnd() * 0.6), 0.0, r, g, b, 1, 9, 1.4);
    }
  }
  // clarão do impacto (um ponto grande e curto)
  flash(x, y, z, size, r, g, b) { this.sparks.emit(x, y, z, 0, 0, 0, 0.09, size, size * 0.25, r, g, b, 1, 0, 0); }
  puff(x, y, z, n, r, g, b, size = 0.35, speed = 1.2, a = 0.4) {
    for (let i = 0; i < n; i++) this.dust.emit(x + sgn() * 0.1, y + sgn() * 0.1, z + sgn() * 0.1, sgn() * speed, rnd() * speed * 0.8, sgn() * speed, 0.5 + rnd() * 0.5, size * 0.5, size * (1 + rnd()), r, g, b, a, -0.4, 2.5);
  }
  // pontos de impacto prontos. (dx,dz) = direção do golpe (do atacante para o alvo), unitária no plano.
  hit(kind, x, y, z, dx, dz, power = 1) {
    const bx = -dx * 0.7, bz = -dz * 0.7;                           // as faíscas voltam na direção do atacante
    switch (kind) {
      case 'aco': this.flash(x, y, z, 0.7, 1.4, 1.2, 0.8); this.spark(x, y, z, bx, 0.25, bz, 14, 7, 3.2, 2.2, 1.0, 0.08); break;
      case 'aparar': this.flash(x, y, z, 1.25, 1.0, 1.5, 2.2); this.spark(x, y, z, bx, 0.3, bz, 22, 8.5, 2.2, 3.0, 4.0, 0.09); break;
      case 'terra': this.puff(x, y, z, 7, 0.45, 0.36, 0.26, 0.5, 1.6, 0.5); break;
      case 'fogo': this.flash(x, y, z, 0.8, 2.4, 1.0, 0.3); this.spark(x, y, z, bx * 0.3, 0.9, bz * 0.3, 16, 5.5, 2.8, 1.0, 0.25, 0.1); this.puff(x, y, z, 3, 0.16, 0.13, 0.11, 0.5, 0.9, 0.4); break;
      case 'gelo': this.flash(x, y, z, 0.8, 1.0, 1.8, 2.6); this.spark(x, y, z, bx * 0.3, 0.8, bz * 0.3, 14, 5, 1.2, 2.0, 3.0, 0.06); this.puff(x, y, z, 3, 0.75, 0.9, 1.0, 0.4, 0.8, 0.4); break;
      case 'raio': this.flash(x, y, z, 0.7, 1.1, 1.6, 3.2); this.spark(x, y, z, bx * 0.2, 0.5, bz * 0.2, 18, 7, 1.6, 2.4, 4.2, 0.05); break;
      case 'luz': this.flash(x, y, z, 0.9, 2.6, 2.0, 0.8); this.spark(x, y, z, bx * 0.3, 0.9, bz * 0.3, 18, 5.5, 2.4, 1.8, 0.6, 0.08); this.puff(x, y, z, 2, 0.9, 0.8, 0.5, 0.35, 0.8, 0.35); break;
      case 'sombra': this.flash(x, y, z, 1.3, 0.5, 0.14, 2.0); this.spark(x, y, z, bx * 0.3, 0.7, bz * 0.3, 26, 6.5, 1.1, 0.35, 2.4, 0.09); this.puff(x, y, z, 4, 0.08, 0.05, 0.16, 0.5, 1.0, 0.6); break;
      default: // carne / armadura leve
        this.flash(x, y, z, 0.45 + 0.3 * power, 1.3, 0.8, 0.5); this.spark(x, y, z, bx, 0.3, bz, 6 + (power * 4) | 0, 5, 2.6, 1.2, 0.4, 0.07);
        this.puff(x, y, z, 3, 0.5, 0.18, 0.14, 0.3, 1.0, 0.45);
    }
  }
  // ---- flechas (arrows.js) ----
  // `style`: 'luz' (azul-branca, do Arco de Luar) ou 'brasa' (laranja, dos arqueiros da Legião)
  // rastro entre duas posições da flecha (chamar a cada quadro); k = 0..1 (a flecha carregada deixa um rastro mais forte)
  arrowTrail(ax, ay, az, bx, by, bz, k, style) {
    const c = style === 'brasa' ? ARROW_COL.brasa : ARROW_COL.luz, dx = bx - ax, dy = by - ay, dz = bz - az, n = Math.min(8, Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / 0.25)));
    for (let i = 1; i <= n; i++) { const u = i / n; this.sparks.emit(ax + dx * u, ay + dy * u, az + dz * u, sgn() * 0.3, sgn() * 0.3, sgn() * 0.3, 0.22 + 0.16 * k, 0.07 + 0.05 * k, 0.0, c[0] * 0.6, c[1] * 0.6, c[2] * 0.6, 0.9, 0, 2.4); }
    this.sparks.emit(bx, by, bz, 0, 0, 0, 0.08, 0.15 + 0.1 * k, 0.06, c[0], c[1], c[2], 1, 0, 0);          // ponto de luz na ponta
  }
  // soltar a corda: clarão e faíscas na saída da flecha
  arrowShot(x, y, z, dx, dy, dz, k, style) {
    const c = style === 'brasa' ? ARROW_COL.brasa : ARROW_COL.luz;
    this.flash(x, y, z, 0.4 + 0.5 * k, c[0], c[1], c[2]); this.spark(x, y, z, dx, dy, dz, 5 + (k * 10 | 0), 6 + 5 * k, c[0] * 0.5, c[1] * 0.5, c[2] * 0.5, 0.05);
  }
  // flecha num corpo: clarão e faíscas por cima do impacto de carne (combat.js); cabeça = maior
  arrowBody(x, y, z, dx, dy, dz, style, head) {
    const c = style === 'brasa' ? ARROW_COL.brasa : ARROW_COL.luz;
    this.flash(x, y, z, head ? 0.9 : 0.55, c[0], c[1], c[2]); this.spark(x, y, z, -dx * 0.5, 0.4, -dz * 0.5, head ? 12 : 7, 5.5, c[0] * 0.5, c[1] * 0.5, c[2] * 0.5, 0.055);
  }
  // flecha no chão ou num tronco: clarão, faíscas e (no chão) poeira
  arrowHit(x, y, z, dx, dy, dz, ground, style) {
    const c = style === 'brasa' ? ARROW_COL.brasa : ARROW_COL.luz;
    this.flash(x, y, z, 0.55, c[0], c[1], c[2]); this.spark(x, y, z, -dx * 0.6, 0.5 + Math.max(0, -dy) * 0.3, -dz * 0.6, 9, 4.5, c[0] * 0.5, c[1] * 0.5, c[2] * 0.5, 0.055);
    if (ground) this.puff(x, y, z, 3, 0.45, 0.36, 0.26, 0.35, 1.0, 0.4);
  }
  // ---- fogo ----
  // chamas em volta de um corpo (queimadura): chamar ~20 vezes por segundo. (x,y,z) = pés; r = raio; h = altura
  flame(x, y, z, r, h) {
    for (let i = 0; i < 4; i++) this.sparks.emit(x + sgn() * r, y + rnd() * h, z + sgn() * r, sgn() * 0.3, 0.8 + rnd() * 1.2, sgn() * 0.3, 0.22 + rnd() * 0.28, 0.09 + rnd() * 0.08, 0.0, 2.4, 0.6 + rnd() * 0.6, 0.1, 0.9, -2.0, 1.2);
    this.sparks.emit(x + sgn() * r * 0.7, y + rnd() * h * 0.8, z + sgn() * r * 0.7, 0, 1.3, 0, 0.18, 0.07, 0.0, 3.0, 2.2, 0.8, 0.9, -2.0, 1.0);      // miolo amarelo, menor
    this.sparks.emit(x + sgn() * r * 0.5, y + h * (0.25 + rnd() * 0.5), z + sgn() * r * 0.5, 0, 0.5, 0, 0.26, 0.85, 0.45, 1.5, 0.5, 0.1, 0.22, -1, 1.0);       // brilho suave: o corpo irradia fogo
    if (rnd() < 0.35) this.dust.emit(x + sgn() * r, y + h * (0.6 + rnd() * 0.5), z + sgn() * r, sgn() * 0.2, 0.7, sgn() * 0.2, 0.9, 0.18, 0.6, 0.1, 0.09, 0.09, 0.32, -0.5, 1.5);
  }
  // bola de fogo em voo (chamar a cada quadro): núcleo brilhante, brasas que ficam para trás e fumaça
  fireball(x, y, z, vx, vy, vz) {
    this.sparks.emit(x, y, z, 0, 0, 0, 0.1, 0.95, 0.45, 3.0, 1.35, 0.4, 1, 0, 0);
    this.sparks.emit(x, y, z, 0, 0, 0, 0.1, 0.5, 0.2, 3.6, 2.4, 1.3, 1, 0, 0);
    for (let i = 0; i < 2; i++) this.sparks.emit(x + sgn() * 0.12, y + sgn() * 0.12, z + sgn() * 0.12, -vx * 0.1 + sgn() * 0.6, -vy * 0.1 + sgn() * 0.6 + 0.4, -vz * 0.1 + sgn() * 0.6, 0.3 + rnd() * 0.3, 0.14, 0.0, 2.4, 0.8 + rnd() * 0.4, 0.15, 1, 1.5, 1.5);
    if (rnd() < 0.5) this.dust.emit(x, y, z, sgn() * 0.3, 0.3, sgn() * 0.3, 0.8, 0.25, 0.8, 0.14, 0.12, 0.1, 0.35, -0.2, 1.8);
  }
  // explosão de fogo de raio R
  explode(x, y, z, R) {
    this.flash(x, y, z, R * 1.1, 2.3, 0.95, 0.3); this.flash(x, y + 0.2, z, R * 0.5, 2.6, 1.7, 0.8);
    this.spark(x, y, z, 0, 0.6, 0, 64, 9, 2.2, 0.8, 0.2, 0.05);
    this.puff(x, y, z, 10, 0.16, 0.14, 0.12, 0.9, 2.2, 0.5);
    for (let i = 0; i < 12; i++) this.sparks.emit(x + sgn() * R * 0.5, y + rnd() * 0.3, z + sgn() * R * 0.5, sgn() * 0.5, 1.5 + rnd() * 1.5, sgn() * 0.5, 0.5 + rnd() * 0.5, 0.35, 0.05, 2.6, 0.9, 0.2, 0.9, -1, 1);
  }
  // ---- gelo ----
  // brilho de geada em volta de um corpo (frio): (x,y,z) = pés
  frost(x, y, z, r, h) { this.sparks.emit(x + sgn() * r, y + rnd() * h, z + sgn() * r, sgn() * 0.15, 0.3, sgn() * 0.15, 0.6, 0.05, 0.02, 1.4, 2.0, 2.8, 0.9, -0.2, 1); }
  // o gelo se parte (golpe pesado) ou derrete: estilhaços, neblina e um clarão
  shatter(x, y, z, r, h, burst = true) {
    for (let i = 0; i < (burst ? 34 : 10); i++) this.sparks.emit(x + sgn() * r, y + rnd() * h, z + sgn() * r, sgn() * 5, 1 + rnd() * 4, sgn() * 5, 0.4 + rnd() * 0.4, 0.07 + rnd() * 0.05, 0.0, 1.3, 2.1, 3.0, 1, 9, 1.4);
    this.puff(x, y + h * 0.5, z, burst ? 8 : 4, 0.8, 0.92, 1.0, 0.7, 1.4, 0.45);
    if (burst) this.flash(x, y + h * 0.5, z, 1.6, 1.2, 1.9, 2.8);
  }
  // neblina fria e brilho de geada rente ao chão num ponto da frente da onda de gelo
  iceMist(x, y, z) {
    this.dust.emit(x + sgn() * 0.3, y + 0.15, z + sgn() * 0.3, sgn() * 0.5, 0.4 + rnd() * 0.6, sgn() * 0.5, 0.7 + rnd() * 0.5, 0.5, 1.5 + rnd() * 1.2, 0.78, 0.9, 1.0, 0.34, -0.3, 1.5);
    this.sparks.emit(x + sgn() * 0.4, y + 0.2 + rnd() * 0.5, z + sgn() * 0.4, sgn() * 0.5, 0.6 + rnd() * 1.2, sgn() * 0.5, 0.5 + rnd() * 0.4, 0.06, 0.0, 1.5, 2.2, 3.0, 1, 0.5, 1.2);
  }
  // casca de gelo seguindo `e` enquanto e.st.freeze > 0 (devolve o identificador para releaseShell)
  iceShell(e) { return this.shells.acquire(e); }
  releaseShell(it) { this.shells.release(it); }

  // ---- sombra ----
  // nuvem de fumaça escura com faíscas violeta (onde o cavaleiro some ou reaparece): (x,y,z) = pés
  shadowPuff(x, y, z) {
    for (let i = 0; i < 14; i++) this.dust.emit(x + sgn() * 0.35, y + 0.2 + rnd() * 1.5, z + sgn() * 0.35, sgn() * 1.6, rnd() * 1.4, sgn() * 1.6, 0.6 + rnd() * 0.5, 0.5, 1.5 + rnd(), 0.07, 0.04, 0.12, 0.8, 0.3, 2.2);
    this.spark(x, y + 1.0, z, 0, 0.6, 0, 22, 5, 1.1, 0.35, 2.2, 0.06);
    this.flash(x, y + 1.0, z, 1.4, 0.55, 0.18, 1.3);
  }
  // rastro de fumaça escura e brasas violeta ao longo do salto de (a) até (b)
  shadowTrail(ax, ay, az, bx, by, bz) {
    const n = Math.min(18, Math.max(4, (Math.hypot(bx - ax, by - ay, bz - az) / 0.6) | 0));
    for (let i = 0; i < n; i++) {
      const f = (i + rnd()) / n, x = ax + (bx - ax) * f, y = ay + (by - ay) * f + 0.4 + rnd(), z = az + (bz - az) * f;
      this.dust.emit(x + sgn() * 0.25, y, z + sgn() * 0.25, sgn() * 0.4, rnd() * 0.5, sgn() * 0.4, 0.45 + rnd() * 0.4, 0.35, 1.0 + rnd() * 0.6, 0.07, 0.04, 0.12, 0.65, 0.1, 2.0);
      this.sparks.emit(x, y, z, sgn() * 0.6, sgn() * 0.6, sgn() * 0.6, 0.3 + rnd() * 0.3, 0.06, 0.0, 1.1, 0.35, 2.2, 1, 0, 1.5);
    }
  }
  // fiapos de sombra que sobem da arma enquanto o golpe sombrio está pronto: chamar ~20 vezes por segundo
  wisp(x, y, z) {
    this.dust.emit(x + sgn() * 0.06, y, z + sgn() * 0.06, sgn() * 0.25, 0.5 + rnd() * 0.5, sgn() * 0.25, 0.5, 0.12, 0.5, 0.07, 0.04, 0.13, 0.6, -0.2, 1.5);
    if (rnd() < 0.5) this.sparks.emit(x, y, z, sgn() * 0.4, 0.4 + rnd() * 0.6, sgn() * 0.4, 0.35, 0.05, 0.0, 1.0, 0.3, 2.0, 1, 0, 1.5);
  }
  // ---- luz ----
  // pulso de luz sagrada em volta de (x,y,z) = pés: anel de faíscas douradas que abre até R, anel fraco até onde a luz revela, coluna de luz subindo e clarão quente
  holyPulse(x, y, z, R) {
    const v0 = R * 3.6 / (1 - Math.exp(-3.6 * 0.55)), v1 = 14 * 3.0 / (1 - Math.exp(-3.0 * 0.9));      // anéis que desaceleram (arrasto) e param perto de R e de 14 m
    for (let i = 0; i < 56; i++) {
      const a = (i + rnd()) / 56 * Math.PI * 2, s = v0 * (0.92 + rnd() * 0.16);
      this.sparks.emit(x, y + 0.15, z, Math.sin(a) * s, 0.4 + rnd() * 0.5, Math.cos(a) * s, 0.55, 0.12, 0.02, 2.8, 2.0, 0.7, 1, 0, 3.6);
    }
    for (let i = 0; i < 40; i++) { const a = (i + rnd()) / 40 * Math.PI * 2; this.sparks.emit(x, y + 0.2, z, Math.sin(a) * v1, 0.3, Math.cos(a) * v1, 0.9, 0.06, 0.0, 1.5, 1.2, 0.5, 0.8, 0, 3.0); }
    for (let i = 0; i < 36; i++) this.sparks.emit(x + sgn() * 0.45, y + rnd() * 0.8, z + sgn() * 0.45, sgn() * 0.3, 4 + rnd() * 5, sgn() * 0.3, 0.5 + rnd() * 0.5, 0.09 + rnd() * 0.06, 0.0, 2.6, 2.0, 0.8, 1, 0, 0.8);
    this.flash(x, y + 1.1, z, 2.2, 2.2, 1.7, 0.7);
    this.puff(x, y + 0.3, z, 10, 0.95, 0.85, 0.55, 0.9, 5.5, 0.3);
  }
  // motes dourados que sobem em volta do corpo enquanto cura: chamar ~20 vezes por segundo; (x,y,z) = pés
  heal(x, y, z) {
    const a = rnd() * 6.283, r = 0.35 + rnd() * 0.3;
    this.sparks.emit(x + Math.sin(a) * r, y + 0.1 + rnd() * 0.6, z + Math.cos(a) * r, 0, 1.1 + rnd() * 0.9, 0, 0.8, 0.065, 0.0, 2.2, 1.9, 0.8, 1, 0, 0.6);
    if (rnd() < 0.3) this.sparks.emit(x + sgn() * 0.3, y + 0.8 + rnd(), z + sgn() * 0.3, 0, 0.6, 0, 0.5, 0.14, 0.0, 1.2, 1.1, 0.6, 0.5, 0, 0.5);
  }
  // estrelinhas em volta da cabeça de quem está com Medo (ofuscado): chamar ~8 vezes por segundo; (x,y,z) = pés
  dazzle(x, y, z, h) { this.sparks.emit(x + sgn() * 0.3, y + h + 0.1, z + sgn() * 0.3, sgn() * 0.5, 0.5 + rnd() * 0.4, sgn() * 0.5, 0.45, 0.07, 0.0, 2.4, 2.0, 0.8, 1, 0, 1.2); }
  // ---- raio ----
  // raio de a até b; `big` = o raio do céu (mais grosso, mais longo e com galhos)
  lightning(ax, ay, az, bx, by, bz, big = false) {
    const L = Math.hypot(bx - ax, by - ay, bz - az);
    this.bolts.add(ax, ay, az, bx, by, bz, big ? 0.34 : 0.24, big ? 0.12 : 0.085, Math.min(2.4, L * 0.075));
    if (big) for (let i = 0; i < 3; i++) {                                                                  // galhos que saem do tronco
      const f = 0.25 + rnd() * 0.55, x = ax + (bx - ax) * f, y = ay + (by - ay) * f, z = az + (bz - az) * f;
      this.bolts.add(x, y, z, x + sgn() * 5, y - 2.5 - rnd() * 4, z + sgn() * 5, 0.22, 0.05, 0.3);
    }
  }
  // faíscas elétricas em volta de um corpo em choque: chamar ~20 vezes por segundo. (x,y,z) = pés
  zap(x, y, z, r, h) {
    for (let i = 0; i < 3; i++) this.sparks.emit(x + sgn() * r, y + rnd() * h, z + sgn() * r, sgn() * 3, sgn() * 3, sgn() * 3, 0.08 + rnd() * 0.1, 0.07, 0.0, 2.2, 2.9, 4.4, 1, 0, 3);
  }
  // faíscas que se juntam num ponto (preparação de um poder): r,g,b = cor
  charge(x, y, z, r, g, b) {
    const ox = sgn() * 0.4, oy = sgn() * 0.4, oz = sgn() * 0.4;
    this.sparks.emit(x + ox, y + oy, z + oz, -ox * 4.5, -oy * 4.5, -oz * 4.5, 0.18, 0.07, 0.02, r, g, b, 1, 0, 0);
  }

  // trilha da lâmina: chamar a cada quadro, DEPOIS de posicionar o rig. `m` = golpe em curso (ou null); tA = tempo do golpe.
  swing(rig, m, tA) {
    const eq = rig.equipped; if (!eq || !eq.trails.length) return;
    if (!eq.fx) eq.fx = eq.trails.map(() => null);
    const on = !!(m && m.trail && tA >= m.trail[0] && tA <= m.trail[1]), side = (m && m.side) || 'R';
    for (let i = 0; i < eq.trails.length; i++) {
      const tr = eq.trails[i], act = on && side.indexOf(tr.hand) >= 0; let T = eq.fx[i];
      if (act && !T) { T = eq.fx[i] = new Trail(rig, eq, eq.trailColor || TRAIL_COLOR[eq.id] || TRAIL_COLOR.espada); this.trails.push(T); }
      if (!T) continue;
      T.live = act;
      if (act) {
        tr.obj.updateWorldMatrix(true, false);
        const b0 = tr.base ?? 0, t0 = tr.tip ?? tr.len ?? 0.8;                   // a fita cobre só o terço de fora da lâmina (parece um risco de luz, não uma folha)
        _v.set(0, 0, b0 + (t0 - b0) * 0.3).applyMatrix4(tr.obj.matrixWorld); _w.set(0, 0, t0).applyMatrix4(tr.obj.matrixWorld);
        T.push(_v.x, _v.y, _v.z, _w.x, _w.y, _w.z);
      }
    }
  }
  update(dt) {
    if (G.renderer && G.camera) { G.renderer.getDrawingBufferSize(_s); const sc = _s.y / (2 * Math.tan(THREE.MathUtils.degToRad(G.camera.fov) / 2)); this.sparks.u.uScale.value = this.dust.u.uScale.value = sc; }
    this.sparks.update(dt); this.dust.update(dt); this.crystals.update(dt); this.shells.update(dt); this.bolts.update(dt);
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const T = this.trails[i];
      if (T.owner !== T.rig.equipped) T.live = false;               // arma trocada ou personagem removido
      T.update(dt);
      if (!T.live && T.count === 0 && (T.owner !== T.rig.equipped || T.quiet > 1.5)) {
        if (T.owner.fx) { const k = T.owner.fx.indexOf(T); if (k >= 0) T.owner.fx[k] = null; }
        T.dispose(); this.trails.splice(i, 1);
      }
    }
  }
}
