import { instalarSerra } from './realms/cordilheira.js';
import { TexturasDoReino, soloValdoria, soloFeeria } from './pbr.js';
// Mundo: terreno em quadtree com LOD, colisões 2D, vegetação por chunk, água e props estáticos.
import * as THREE from 'three';
import { G, QUALITY } from './state.js';
import { clamp, smooth, C } from './util.js';
import { Flora } from './flora.js';
import { Ambiente } from './ambiente.js';
import { Water } from './water.js';

const N = 32; // segmentos por chunk (qualquer tamanho)
const MIN_SIZE = 64;

function makeTerrainMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; attribute float trilha; varying float vTrilha;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrilha = trilha; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying float vTrilha;
        float _h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
        float _vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
          return mix(mix(_h(i),_h(i+vec2(1,0)),u.x), mix(_h(i+vec2(0,1)),_h(i+vec2(1,1)),u.x), u.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p = vWP.xz + vWP.y*vec2(.42,-.55);
        float pixel = length(fwidth(p));
        float amplo = _vn(p*.25);
        float medio = _vn(p*1.63 + .82*amplo);
        float grao = _vn(p*8.2);
        float fino = (_vn(p*39.)-.5) * (1.-smoothstep(.012,.066,pixel));
        float perto = 1.-smoothstep(.04,.27,pixel);
        float relevo = .038*medio + .015*grao + .006*fino;
        float tom = .95 + .41*(amplo-.5) + .37*(medio-.5)
                     + perto*(.41*(grao-.5)+.42*fino);
        // Pequenas ilhas de musgo e cascalho nas margens da trilha.
        float estrada = vTrilha + .85*(medio-.5) + .33*(grao-.5);
        float faixa = (1.-smoothstep(3.,5.,estrada)) * perto;
        vec2 uv = p*4.7 + .21*vec2(grao,medio);
        vec2 ilha = floor(uv);
        float pedra = _h(ilha);
        vec2 borda = fract(uv)-.5 + .25*(vec2(_h(ilha+2.),_h(ilha-4.))-.5);
        float cascalho = (1.-smoothstep(.15,.36,length(borda*vec2(.88,1.3))))
                         * smoothstep(.69,.91,pedra)*faixa;
        tom += cascalho*(.53+fino);
        relevo += .022*cascalho;
        float musgo = smoothstep(3.2,4.5,estrada)*(1.-smoothstep(4.5,5.75,estrada));
        diffuseColor.rgb *= mix(1.,tom,exp(-length(vViewPosition)*.003));
        diffuseColor.rgb *= mix(vec3(1.),vec3(.56,.91,.36),musgo*perto*smoothstep(.3,.7,grao));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 ax = cross(dy,normal), ay = cross(normal,dx);
        float det = dot(dx,ax);
        vec3 grad = (ax*dFdx(relevo) + ay*dFdy(relevo)) * sign(det);
        normal = normalize(normal - grad*.72*perto/max(1.e-8,abs(det)));`);
  };
  return mat;
}

// Aproxima a sombra de contato de troncos, pedras e paredes na cor da malha.
// Uma passagem só na geração. Os vértices de borda continuam iguais nos dois setores.
function sombrearBases(ch){
  if(ch.size>MIN_SIZE || !ch.colliders.length)return;
  const passo=ch.size/N, cores=ch.mesh.geometry.attributes.color;
  const sombra=new Float32Array((N+1)**2);
  for(const c of ch.colliders){
    const cx=(c.x-ch.x0)/passo,cz=(c.z-ch.z0)/passo;
    const raio=(c.r??Math.hypot(c.hw,c.hd))+2.7;
    const sn=Math.sin(c.rot||0),cs=Math.cos(c.rot||0);
    for(let j=Math.max(1,Math.ceil(cz-raio/passo));j<=Math.min(N-1,cz+raio/passo);j++)
      for(let i=Math.max(1,Math.ceil(cx-raio/passo));i<=Math.min(N-1,cx+raio/passo);i++){
        const x=(i-cx)*passo,z=(j-cz)*passo;
        const d=c.r!==undefined?Math.hypot(x,z)-c.r:
          Math.hypot(Math.max(0,Math.abs(x*cs+z*sn)-c.hw),Math.max(0,Math.abs(z*cs-x*sn)-c.hd));
        const k=j*(N+1)+i;
        sombra[k]=Math.max(sombra[k],(1-smooth(0,2.7,d))*(c.low?.21:.39));
      }
  }
  for(let k=0;k<sombra.length;k++){
    if(sombra[k]===0)continue;
    const l=1-sombra[k];
    cores.setXYZ(k,cores.getX(k)*l,cores.getY(k)*l,cores.getZ(k)*(1-.8*sombra[k]));
  }
}

class Chunk {
  constructor(key, x0, z0, size) { this.key = key; this.x0 = x0; this.z0 = z0; this.size = size; this.mesh = null; this.flora = null; this.built = false; this.obsolete = false; this.colliders = []; }
}

export class World {
  constructor(def) {
    this.def = def; this.id = def.id;
    this.group = new THREE.Group(); G.scene.add(this.group);
    this.statics = new THREE.Group(); this.group.add(this.statics);
    this.chunks = new Map();
    this.material = makeTerrainMaterial();
    const solo=def.id==='valdoria'?soloValdoria:def.id==='feeria'?soloFeeria:null;
    if (solo && typeof document!=='undefined') {
      this.pbr=new TexturasDoReino(def.id);
      solo(this.pbr,this.material);
    }
    this.flora = new Flora(this);
    this.water = new Water(this);
    this.ambiente = new Ambiente(this.group);
    if(def.id==='valdoria' && G.sky?.uniforms)this.soltarSerra=instalarSerra(this.group,G.sky,G.settings.quality);
    this.colliders = new Map(); this.cell = 8;
    this.queue = []; this.desired = new Set(); this.updTimer = 99; this.lastCam = new THREE.Vector3(1e9, 0, 1e9);
    this.splitK = 1.25 / Math.max(0.6, QUALITY[G.settings.quality].view * 0.9 + 0.1);
    this.rootSize = 4096;
    this.bounds = def.size;
    this.animated = []; // callbacks por frame (props animados)
    this.lights = [];   // fontes de luz de props (tochas etc.)
    this.stats = { chunks: 0, tris: 0 };
  }
  // -------- amostragem --------
  height(x, z) {
    const h=this.def.height(x,z);
    return this.def.piso ? this.def.piso(x,z,h) : h;
  }
  normalAt(x, z, out = new THREE.Vector3()) {
    const e = 0.7;
    const hx = this.height(x + e, z) - this.height(x - e, z), hz = this.height(x, z + e) - this.height(x, z - e);
    return out.set(-hx / (2 * e), 1, -hz / (2 * e)).normalize();
  }
  inWater(x, z, depth = 0.5) { return this.height(x, z) < this.def.waterLevel - depth; }
  // -------- colisões --------
  addCollider(c, chunk) {
    c.cells = [];
    const r = c.r ?? Math.hypot(c.hw, c.hd);
    const x0 = Math.floor((c.x - r) / this.cell), x1 = Math.floor((c.x + r) / this.cell);
    const z0 = Math.floor((c.z - r) / this.cell), z1 = Math.floor((c.z + r) / this.cell);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = i + ',' + j; let a = this.colliders.get(k); if (!a) { a = []; this.colliders.set(k, a); }
      a.push(c); c.cells.push(k);
    }
    if (chunk) chunk.colliders.push(c);
    return c;
  }
  removeCollider(c) {
    for (const k of c.cells) { const a = this.colliders.get(k); if (!a) continue; const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); if (!a.length) this.colliders.delete(k); }
  }
  // empurra (pos.x,pos.z) para fora de colisores; devolve true se houve contato
  resolve(pos, radius) {
    let hit = false;
    const i0 = Math.floor((pos.x - radius - 3) / this.cell), i1 = Math.floor((pos.x + radius + 3) / this.cell);
    const j0 = Math.floor((pos.z - radius - 3) / this.cell), j1 = Math.floor((pos.z + radius + 3) / this.cell);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const a = this.colliders.get(i + ',' + j); if (!a) continue;
      for (const c of a) {
        if (c.dead) continue;
        if (c.r !== undefined) {
          const dx = pos.x - c.x, dz = pos.z - c.z, rr = c.r + radius, d2 = dx * dx + dz * dz;
          if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.0001; pos.x = c.x + dx / d * rr; pos.z = c.z + dz / d * rr; hit = true; }
        } else {
          // caixa orientada
          const cs = Math.cos(-c.rot), sn = Math.sin(-c.rot);
          const dx = pos.x - c.x, dz = pos.z - c.z;
          const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
          const ox = c.hw + radius - Math.abs(lx), oz = c.hd + radius - Math.abs(lz);
          if (ox > 0 && oz > 0) {
            let nx = 0, nz = 0;
            if (ox < oz) nx = (lx < 0 ? -ox : ox); else nz = (lz < 0 ? -oz : oz);
            const cr = Math.cos(c.rot), sr = Math.sin(c.rot);
            pos.x += nx * cr - nz * sr; pos.z += nx * sr + nz * cr; hit = true;
          }
        }
      }
    }
    return hit;
  }
  // teste de bloqueio de um ponto (projéteis): true se dentro de colisor
  blockedAt(x, z, r = 0.2) {
    const k = Math.floor(x / this.cell) + ',' + Math.floor(z / this.cell);
    const a = this.colliders.get(k); if (!a) return false;
    for (const c of a) {
      if (c.dead || c.low) continue;
      if (c.r !== undefined) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < (c.r + r) * (c.r + r)) return true; }
      else { const cs = Math.cos(-c.rot), sn = Math.sin(-c.rot); const dx = x - c.x, dz = z - c.z; if (Math.abs(dx * cs - dz * sn) < c.hw + r && Math.abs(dx * sn + dz * cs) < c.hd + r) return true; }
    }
    return false;
  }
  // -------- chunks --------
  desiredLeaves(cx, cz) {
    const out = [], R = this.rootSize, b = this.bounds + 200, K = this.splitK;
    const rec = (x0, z0, s) => {
      if (x0 > b || z0 > b || x0 + s < -b || z0 + s < -b) return;
      const dx = Math.max(x0 - cx, 0, cx - (x0 + s)), dz = Math.max(z0 - cz, 0, cz - (z0 + s));
      const d = Math.hypot(dx, dz);
      if (s > MIN_SIZE && d < s * K) { const h = s / 2; rec(x0, z0, h); rec(x0 + h, z0, h); rec(x0, z0 + h, h); rec(x0 + h, z0 + h, h); }
      else out.push({ x0, z0, s });
    };
    rec(-R / 2, -R / 2, R);
    return out;
  }
  buildChunkMesh(ch) {
    const def = this.def, size = ch.size, step = size / N, stride = N + 1, B = N + 3;
    const hs = new Float32Array(B * B);
    for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) hs[j * B + i] = def.height(ch.x0 + (i - 1) * step, ch.z0 + (j - 1) * step);
    const nv = stride * stride, total = nv + stride * 4, skirt = 2.5 + size * 0.05;
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    const tc = new THREE.Color(), trilha = new Float32Array(total);
    for (let j = 0; j < stride; j++) for (let i = 0; i < stride; i++) {
      const v = j * stride + i, h = hs[(j + 1) * B + (i + 1)];
      const hx = hs[(j + 1) * B + (i + 2)] - hs[(j + 1) * B + i], hz = hs[(j + 2) * B + (i + 1)] - hs[j * B + (i + 1)];
      let nx = -hx / (2 * step), nz = -hz / (2 * step); const il = 1 / Math.sqrt(nx * nx + 1 + nz * nz); nx *= il; nz *= il; const ny = il;
      pos[v * 3] = i * step; pos[v * 3 + 1] = h; pos[v * 3 + 2] = j * step;
      nor[v * 3] = nx; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz;
      trilha[v] = Math.min(10, def.color(ch.x0 + i * step, ch.z0 + j * step, h, ny, tc, size) ?? 10);
      col[v * 3] = tc.r; col[v * 3 + 1] = tc.g; col[v * 3 + 2] = tc.b;
    }
    // saias para esconder rachaduras entre LODs
    const edges = [[(i) => i, () => 0], [(i) => i, () => N], [() => 0, (j) => j], [() => N, (j) => j]];
    const skirtIdx = [];
    let sv = nv;
    for (let e = 0; e < 4; e++) {
      for (let k = 0; k < stride; k++) {
        const i = e < 2 ? k : (e === 2 ? 0 : N), j = e < 2 ? (e === 0 ? 0 : N) : k;
        const src = j * stride + i;
        trilha[sv] = trilha[src];
        pos[sv * 3] = pos[src * 3]; pos[sv * 3 + 1] = pos[src * 3 + 1] - skirt; pos[sv * 3 + 2] = pos[src * 3 + 2];
        nor[sv * 3] = nor[src * 3]; nor[sv * 3 + 1] = nor[src * 3 + 1]; nor[sv * 3 + 2] = nor[src * 3 + 2];
        col[sv * 3] = col[src * 3]; col[sv * 3 + 1] = col[src * 3 + 1]; col[sv * 3 + 2] = col[src * 3 + 2];
        sv++;
      }
      for (let k = 0; k < N; k++) {
        const i0 = e < 2 ? k : (e === 2 ? 0 : N), j0 = e < 2 ? (e === 0 ? 0 : N) : k;
        const i1 = e < 2 ? k + 1 : i0, j1 = e < 2 ? j0 : k + 1;
        const a = j0 * stride + i0, b = j1 * stride + i1, a2 = nv + e * stride + k, b2 = nv + e * stride + k + 1;
        skirtIdx.push(a, b, a2, b, b2, a2);
      }
    }
    const idx = new Uint32Array(N * N * 6 + skirtIdx.length);
    let p = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * stride + i, b = (j + 1) * stride + i, c = j * stride + i + 1, d = (j + 1) * stride + i + 1;
      idx[p++] = a; idx[p++] = b; idx[p++] = c; idx[p++] = c; idx[p++] = b; idx[p++] = d;
    }
    for (let k = 0; k < skirtIdx.length; k++) idx[p++] = skirtIdx[k];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('trilha', new THREE.BufferAttribute(trilha, 1));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    // limites reais (altura mínima/máxima) para o frustum culling
    let mn = 1e9, mx = -1e9; for (let v = 0; v < nv; v++) { const y = pos[v * 3 + 1]; if (y < mn) mn = y; if (y > mx) mx = y; }
    geo.boundingBox = new THREE.Box3(new THREE.Vector3(0, mn - skirt, 0), new THREE.Vector3(size, mx, size));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(size / 2, (mn + mx) / 2, size / 2), Math.hypot(size / 2, size / 2, (mx - mn) / 2 + skirt));
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.position.set(ch.x0, 0, ch.z0);
    mesh.receiveShadow = true; mesh.castShadow = size <= 64;
    ch.divisoes=N;
    ch.mesh = mesh; this.group.add(mesh); ch.built = true;
    if(mn<def.waterLevel) this.water.registrar(ch,pos,nv,step);
    this.water.margem(ch,pos,idx,N*N*6);
  }
  disposeChunk(ch) {
    this.water.remover(ch);
    this.ambiente.retirar(ch);
    if (ch.margem) { ch.margem.geometry.dispose(); ch.margem = null; }
    if (ch.mesh) { this.group.remove(ch.mesh); ch.mesh.geometry.dispose(); ch.mesh = null; }
    this.flora.dispose(ch);
    for (const c of ch.colliders) this.removeCollider(c);
    ch.colliders.length = 0;
    this.chunks.delete(ch.key);
  }
  updateChunks(cam, force = false) {
    const moved = Math.hypot(cam.x - this.lastCam.x, cam.z - this.lastCam.z);
    if (force || moved > 12) {
      this.lastCam.copy(cam);
      const leaves = this.desiredLeaves(cam.x, cam.z);
      this.desired = new Set(leaves.map((l) => l.x0 + '_' + l.z0 + '_' + l.s));
      for (const l of leaves) {
        const key = l.x0 + '_' + l.z0 + '_' + l.s;
        if (!this.chunks.has(key)) { const ch = new Chunk(key, l.x0, l.z0, l.s); this.chunks.set(key, ch); this.queue.push(ch); }
        else this.chunks.get(key).obsolete = false;
      }
      for (const ch of this.chunks.values()) if (!this.desired.has(ch.key)) ch.obsolete = true;
      this.queue.sort((a, b) => Math.hypot(a.x0 + a.size / 2 - cam.x, a.z0 + a.size / 2 - cam.z) - Math.hypot(b.x0 + b.size / 2 - cam.x, b.z0 + b.size / 2 - cam.z));
    }
  }
  processQueue(budgetMs = 6) {
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < budgetMs) {
      const ch = this.queue.shift();
      if (!this.chunks.has(ch.key) || ch.obsolete) { if (this.chunks.has(ch.key) && ch.obsolete && !ch.built) this.chunks.delete(ch.key); continue; }
      this.buildChunkMesh(ch);
      this.flora.populate(ch);
      if(this.id==='valdoria')sombrearBases(ch);
    }
    // remove chunks obsoletos cuja área já está coberta
    for (const ch of [...this.chunks.values()]) {
      if (!ch.obsolete || !ch.built) continue;
      let covered = true;
      for (const k of this.desired) {
        const [x, z, s] = k.split('_').map(Number);
        if (x < ch.x0 + ch.size && x + s > ch.x0 && z < ch.z0 + ch.size && z + s > ch.z0) { const o = this.chunks.get(k); if (!o || !o.built) { covered = false; break; } }
      }
      if (covered) this.disposeChunk(ch);
      else if (ch.mesh) ch.mesh.position.y = -0.35;
    }
  }
  // carrega tudo ao redor de (x,z) de forma síncrona (tela de carregamento)
  preload(x, z, maxMs = 1e9) {
    this.updateChunks(new THREE.Vector3(x, 0, z), true);
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < maxMs) this.processQueue(40);
    this.processQueue(40);
  }
  update(dt, cam) {
    this.updTimer += dt;
    this.updateChunks(cam);
    this.processQueue(G.loading ? 40 : 3.2);
    this.water.update(dt, cam);
    this.ambiente.atualizar(dt, cam);
    for (const f of this.animated) f(dt, cam);
    this.flora.update(dt, cam);
  }
  dispose() {
    for (const ch of [...this.chunks.values()]) this.disposeChunk(ch);
    this.flora.liberarRecursos();
    this.material.dispose();
    this.pbr?.dispose();
    this.ambiente.dispose();
    this.soltarSerra?.();
    this.water.dispose();
    this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    G.scene.remove(this.group);
    this.colliders.clear();
  }
}
