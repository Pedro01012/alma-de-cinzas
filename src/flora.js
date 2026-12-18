import { samambaia, cogumelos, serrapilheira } from './realms/sub-bosque.js';
import { Folhagem } from './folhagem.js';
// Vegetação e rochas: geometrias procedurais com cor por vértice, instanciadas por chunk, com 3 níveis de detalhe.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, QUALITY } from './state.js';
import { hash2, mulberry32, noise2, lerp } from './util.js';

const _E = new THREE.Euler(), _Q = new THREE.Quaternion(), _P = new THREE.Vector3(), _S = new THREE.Vector3();
export function M4(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _E.set(rx, ry, rz); _Q.setFromEuler(_E);
  return new THREE.Matrix4().compose(_P.set(x, y, z), _Q, _S.set(sx, sy, sz));
}
const col = (h) => new THREE.Color(h);

// Construtor de malha com degradê vertical de cor
export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  add(geo, m, cLo, cHi, jit = 0.07, seed = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.computeBoundingBox();
    const bb = g.boundingBox, h = Math.max(1e-4, bb.max.y - bb.min.y);
    const pa = g.attributes.position, na = g.attributes.normal;
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
    cLo = cLo.isColor ? cLo : col(cLo); cHi = cHi.isColor ? cHi : col(cHi);
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i); n.fromBufferAttribute(na, i);
      const t = (v.y - bb.min.y) / h;
      c.copy(cLo).lerp(cHi, t);
      const j = 1 + (hash2(Math.round(v.x * 97), Math.round(v.z * 89 + v.y * 31), seed) - 0.5) * jit * 2;
      c.multiplyScalar(j);
      v.applyMatrix4(m); n.applyMatrix3(nm).normalize();
      this.pos.push(v.x, v.y, v.z); this.nor.push(n.x, n.y, n.z); this.col.push(c.r, c.g, c.b);
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
// esfera irregular suave (copas, pedras)
export function blobGeo(r, seed = 1, bump = 0.2, detail = 1, sy = 1) {
  let g = new THREE.IcosahedronGeometry(r, detail);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-3);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = noise2(v.x * 1.3 + seed * 7.1, v.z * 1.3 + v.y * 0.9 + seed * 3.3) * bump + 1;
    p.setXYZ(i, v.x * n, v.y * n * sy, v.z * n);
  }
  g.computeVertexNormals();
  return g;
}
const cyl = (rt, rb, h, seg = 7) => new THREE.CylinderGeometry(rt, rb, h, seg, 1);
const cone = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg, 1);

// ---------- espécies ----------
// Cada construtor recebe (pal, lod) e devolve { geo, glow?, r (colisão), h (altura) }
const PAL = {
  oak: { barkLo: '#3b2a1c', barkHi: '#6b4b2d', leafLo: '#2f5f2a', leafHi: '#9ccb45' },
  pine: { barkLo: '#33261b', barkHi: '#55402c', leafLo: '#1d4a3a', leafHi: '#4d8f62' },
  birch: { barkLo: '#cfc8b8', barkHi: '#f0ebdc', leafLo: '#5d9b3a', leafHi: '#c3e36a' },
  dead: { barkLo: '#2d2824', barkHi: '#6b6258' },
  bush: { leafLo: '#2f5a2a', leafHi: '#86b83e' },
  rock: { lo: '#4f4b46', hi: '#a39d92' },
  reed: { lo: '#4a5a2a', hi: '#a8b45a' },
  willow: { barkLo: '#2d241a', barkHi: '#5e4a35', leafLo: '#44603a', leafHi: '#a8c46a' },
  fey: { barkLo: '#3a2a4a', barkHi: '#8a6aa8', leafLo: '#5a3a8a', leafHi: '#ff9ad8', glow: '#ffb6ec' },
  shroom: { stemLo: '#d8c8b0', stemHi: '#f4e8d4', capLo: '#6a2a8a', capHi: '#ff7ad0', glow: '#ff7ad8' },
  crystal: { lo: '#2a5a8a', hi: '#9af4ff', glow: '#7ae8ff' },
  bone: { lo: '#6a6358', hi: '#e6dfcc' },
  ash: { lo: '#1e1c1c', hi: '#5a5656' },
  spire: { lo: '#120a0a', hi: '#3a2420', glow: '#ff5a1a' },
  marble: { barkLo: '#cdbfa0', barkHi: '#f4ecd8', leafLo: '#e8d8a0', leafHi: '#fff6d0', glow: '#fff1b0' },
  cypress: { barkLo: '#2a2420', barkHi: '#4a4036', leafLo: '#1d3a2a', leafHi: '#3d6a46' },
  gold: { lo: '#8a5a12', hi: '#ffd25a', glow: '#ffc84a' },
  mine: { lo: '#3a2f28', hi: '#7a6a5a' },
};
const ALIAS = { boulder: 'rock', goldpile: 'gold', stalagmite: 'mine' };
function pal(sp, over) { return Object.assign({}, PAL[ALIAS[sp] || sp] || {}, (over && (over[ALIAS[sp] || sp] || over[sp])) || {}); }

// Folhagem periférica compartilhada por todas as instâncias da espécie.
function ramos(b, p, copas, seed, quantidade=10) {
  const rng = mulberry32(seed);
  const folhas = blobGeo(1, seed, .32, 0, .75);
  for (const [x,y,z,r] of copas) {
    for(let i=0;i<quantidade;i++) {
      const a=i*2.4+r, h=rng()*1.42-.71;
      const d=.79*r*Math.sqrt(1-h*h);
      const t=r*(.18+rng()*.17);
      b.add(folhas, M4(x+d*Math.cos(a),y+h*r*.72,z+d*Math.sin(a),.13,a,0,t,t*.9,t*.84),
        p.leafLo,p.leafHi,.19,i);
    }
  }
}

// O miolo dá sombra. Nas qualidades com folhas recortadas, os ramos
// chegam às extremidades da copa e a silhueta fica por conta das folhas.
function tronco(b,p,fino){
  const raio=fino?.21:.44, h=fino?4.7:4.35, seg=fino?8:14;
  const geo=new THREE.CylinderGeometry(.12,raio,h,seg,7);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i),t=y/h+.5,x=pos.getX(i),z=pos.getZ(i);
    const a=Math.atan2(z,x);
    const r=1+.119*Math.sin(a*seg*.5+t*2.8)+.55*(1-t)**8;
    pos.setXYZ(i,x*r+Math.sin(7*t)*.095*t,y,z*r-.19*t);
  }
  geo.computeVertexNormals();
  b.add(geo,M4(0,h*.5,0),p.barkLo,p.barkHi,.19,27);
  const ponta=cyl(.023,.177,1,5);
  for(let i=0;i<5;i++){
    const a=i*2.3999, k=fino?.65:1, x=Math.cos(a)*k,z=Math.sin(a)*k;
    // Usa o eixo do segmento para alinhar todas as peças com as bifurcações.
    const unir=(u,v,w,r,s,t,e)=>{
      const eixo=new THREE.Vector3(r-u,s-v,t-w);
      const escala=new THREE.Vector3(e,eixo.length(),e);
      const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),eixo.normalize());
      b.add(ponta,new THREE.Matrix4().compose(new THREE.Vector3((u+r)/2,(v+s)/2,(w+t)/2),q,escala),p.barkLo,p.barkHi,.15,i);
    };
    unir(0,.61*k,0,1.37*x,.06,1.37*z,k*1.43);
    const y=2.31+i*.29+(fino?.51:0);
    unir(0,y,-.11,1.94*x,y+1.34,1.94*z,k);
    unir(x,y+.7,z,1.29*x-.51*z,y+1.7,1.29*z+.51*x,k*.54);
  }
}

const verdeCarvalho=[0x899c4c,0x6c9247,0x91ad54,0xbfc35b,0x72964f];
const verdeBetula=[0xa6bc4a,0x92ab3c,0xaccf63,0xb7c347];
function folhagemCaduca(ch,m,birch,lod,variante){
  const cor=birch?verdeBetula:verdeCarvalho;
  const tom=cor[Math.floor(variante*cor.length)%cor.length];
  const ponto=new THREE.Vector3(), e=m.elements;
  const giro=Math.atan2(e[8],e[10]), k=Math.hypot(e[4],e[5],e[6]);
  function folhas(x,y,z,r,h,a){
    ponto.set(x,y,z).applyMatrix4(m);
    ch.copas.push([ponto.x,ponto.y,ponto.z,r*k,h*k,tom,giro+a]);
  }
  if(lod===0){
    // A copa cresce nas bifurcações do tronco. Cada galho recebe um
    // aglomerado com tamanho e tom próprios para quebrar o contorno circular.
    for(let i=0;i<5;i++){
      const a=i*2.3999;
      const d=(birch?1.24:1.92)*(.96+.17*Math.sin(24*variante+i));
      const y=3.73+i*.29+(birch?.51:0);
      const r=(birch?.94:1.44)*(.96+.15*Math.cos(17*variante+i*4));
      folhas(Math.cos(a)*d,y,Math.sin(a)*d,r,r*(birch?.96:.74),a);
      const ponta=ch.copas[ch.copas.length-1];
      ponta[5]=cor[(i+Math.floor(variante*13))%cor.length];
    }
    folhas(.11,5.56,-.23,birch?1.37:2.05,birch?1.8:1.43,.55);
    folhas(-.41,6.27,-.14,birch?.87:1.33,birch?1.19:1.04,2.17);
  }else if(lod===1){
    if(birch)folhas(0,5.2,0,2.27,2.26,0);
    else folhas(0,4.99,0,3.19,2.49,0);

  }
}

const BUILD = {
  samambaia,
  cogumelos(){return cogumelos(new Builder(),M4);},
  flores() {
    const b = new Builder(), rng = mulberry32(236);
    const talo = cyl(.014,.025,1,3), flor = blobGeo(1,23,.27,0,.74);
    for (let i=0;i<11;i++) {
      const a=i*2.4, r=rng()*.96, x=Math.cos(a)*r, z=Math.sin(a)*r, h=.37+rng()*.48;
      b.add(talo, M4(x,h*.5,z,0,0,0,1,h,1),0x304b1a,0x91af45);
      b.add(flor, M4(x,h,z,0,a,0,.084,.092,.084),i%3?0xad659c:0xe8a116,i%3?0xfecbfc:0xffed94);
    }
    return {geo:b.build(),r:0,h:1};
  },

  oak(p, lod, cartoes) {
    const b = new Builder(), L = lod;
    if(L===0)tronco(b,p,false);
    else b.add(cyl(0.26, 0.44, 3.6, 5), M4(0, 1.8, 0), p.barkLo, p.barkHi, 0.06);
    const d = L === 0 ? 1 : 0;
    const blobs = L === 2 ? [[0, 5, 0, 2.7]] : [[0, 4.9, 0, 2.5], [1.5, 4.2, 0.5, 1.8], [-1.4, 4.4, -0.6, 1.9], [0.3, 6.1, -0.3, 1.6], [-0.4, 4.0, 1.5, 1.6]];
    blobs.forEach((s, i) => b.add(blobGeo(s[3]*(cartoes?.55:1), i + 3, 0.22, cartoes?0:d, 0.82), M4(s[0], s[1], s[2], 0, i, 0), p.leafLo, cartoes?0x527335:p.leafHi, 0.1, i));
    if (L===0 && !cartoes) ramos(b,p,blobs,55,5);
    return { geo: b.build(), r: 0.5, h: 7 };
  },
  pine(p, lod, agulhas) {
    const b = new Builder(), L = lod, seg = L === 0 ? 9 : 6;
    b.add(cyl(0.2, 0.34, 2.2, 5), M4(0, 1.1, 0), p.barkLo, p.barkHi);
    const tiers = L === 2 ? [[2.4, 5, 3.2]] : [[2.3, 2.8, 2.5], [1.9, 2.5, 4.0], [1.5, 2.2, 5.4], [1.05, 2.0, 6.7], [0.6, 1.5, 7.8]];
    if (agulhas) b.add(cyl(.049,.203,6.42,6),M4(0,5.17,0),p.barkLo,p.barkHi);
    else tiers.forEach((t, i) => b.add(cone(t[0], t[1], seg), M4(0, t[2], 0, 0, i * 0.6, 0), p.leafLo, p.leafHi, 0.09, i));
    if (L===0 && !agulhas) {
      const ramo=cone(.31,1.3,5);
      for (const [r,h,y] of tiers) for(let j=0;j<9;j++) {
        const a=j*2.4+y;
        b.add(ramo,M4(Math.sin(a)*r*.71,y-h*.31,Math.cos(a)*r*.71,-.88,a,0,r*.7,h*.64,r*.85),
          p.leafLo,p.leafHi,.16,j);
      }
    }
    return { geo: b.build(), r: 0.45, h: 9 };
  },
  birch(p, lod, cartoes) {
    const b = new Builder(), L = lod, d = L === 0 ? 1 : 0;
    if(L===0)tronco(b,p,true);
    else b.add(cyl(0.12, 0.2, 4.6, 6), M4(0, 2.3, 0, 0, 0, 0.05), p.barkLo, p.barkHi, 0.05);
    const bl = L === 2 ? [[0, 5.2, 0, 1.8]] : [[0, 5.2, 0, 1.6], [0.9, 4.4, 0.4, 1.2], [-0.8, 4.6, -0.3, 1.25], [0.1, 6.2, 0, 1.1]];
    bl.forEach((s, i) => b.add(blobGeo(s[3]*(cartoes?.55:1), i + 11, 0.2, cartoes?0:d, 0.85), M4(s[0], s[1], s[2]), p.leafLo, cartoes?0x527335:p.leafHi, 0.1, i));
    if (L===0 && !cartoes) ramos(b,p,bl,71,5);
    return { geo: b.build(), r: 0.3, h: 7 };
  },
  dead(p, lod) {
    const b = new Builder(), L = lod;
    b.add(cyl(0.12, 0.38, 3.2, 6), M4(0, 1.6, 0, 0, 0, 0.08), p.barkLo, p.barkHi, 0.08);
    if (L < 2) {
      b.add(cyl(0.06, 0.14, 2.2, 5), M4(0.7, 3.2, 0, 0, 0, -0.8), p.barkLo, p.barkHi);
      b.add(cyl(0.05, 0.12, 1.8, 5), M4(-0.55, 3.4, 0.2, 0.4, 0, 0.9), p.barkLo, p.barkHi);
      b.add(cyl(0.04, 0.09, 1.2, 5), M4(0.2, 3.6, -0.6, -0.8, 0, 0.2), p.barkLo, p.barkHi);
      b.add(cyl(0.03, 0.07, 1.1, 4), M4(1.2, 3.9, 0, 0, 0, -1.3), p.barkLo, p.barkHi);
    }
    return { geo: b.build(), r: 0.35, h: 5 };
  },
  bush(p, lod) {
    const b = new Builder(), d = lod === 0 ? 1 : 0;
    [[0, 0.5, 0, 0.8], [0.6, 0.4, 0.3, 0.6], [-0.5, 0.4, -0.3, 0.65]].forEach((s, i) => b.add(blobGeo(s[3], i + 21, 0.25, d, 0.8), M4(s[0], s[1], s[2]), p.leafLo, p.leafHi, 0.1, i));
    return { geo: b.build(), r: 0.0, h: 1.2 };
  },
  rock(p, lod) {
    const b = new Builder();
    b.add(blobGeo(1, 5, 0.42, lod === 0 ? 1 : 0, 0.72), M4(0, 0.35, 0, 0, 0, 0, 1, 1, 1), p.lo, p.hi, 0.12);
    if (lod === 0) b.add(blobGeo(0.55, 9, 0.4, 0, 0.8), M4(0.9, 0.2, 0.4), p.lo, p.hi, 0.1, 3);
    return { geo: b.build(), r: 0.9, h: 1.3 };
  },
  boulder(p, lod) {
    const b = new Builder();
    b.add(blobGeo(2.2, 12, 0.35, lod === 0 ? 1 : 0, 0.85), M4(0, 1.2, 0), p.lo, p.hi, 0.1);
    b.add(blobGeo(1.2, 15, 0.35, 0, 0.9), M4(2.0, 0.6, 0.8), p.lo, p.hi, 0.1, 2);
    return { geo: b.build(), r: 2.4, h: 3.5 };
  },
  reed(p) {
    const b = new Builder();
    for (let i = 0; i < 7; i++) { const a = i * 0.9; b.add(cone(0.05, 1.6 + (i % 3) * 0.3, 3), M4(Math.cos(a) * 0.25, 0.85, Math.sin(a) * 0.25, 0.1 * Math.cos(a), 0, 0.1 * Math.sin(a)), p.lo, p.hi, 0.1, i); }
    return { geo: b.build(), r: 0, h: 2 };
  },
  willow(p, lod) {
    const b = new Builder(), d = lod === 0 ? 1 : 0;
    b.add(cyl(0.3, 0.5, 3, 6), M4(0, 1.5, 0, 0, 0, 0.1), p.barkLo, p.barkHi);
    b.add(blobGeo(2.6, 3, 0.2, d, 0.7), M4(0, 4.1, 0), p.leafLo, p.leafHi, 0.1);
    if (lod === 0) {
      ramos(b,p,[[0,4.1,0,2.4]],323);
      const ramo=blobGeo(1,19,.28,0), rng=mulberry32(34);
      for(let i=0;i<25;i++){
        const a=i*2.4, x=Math.cos(a)*2.17, z=Math.sin(a)*2.17;
        const h=.68+rng()*.91;
        b.add(ramo,M4(x*.9,3.95-h*.75,z*.9,0,a,.13,.38,h,.34),p.leafLo,p.leafHi,.16,i);
      }
    }
    return { geo: b.build(), r: 0.5, h: 6.5 };
  },
  fey(p, lod, cartoes) {
    const b = new Builder(), g = new Builder(), d = lod === 0 ? 1 : 0;
    b.add(cyl(0.45, 1.0, 6.5, 8), M4(0, 3.2, 0, 0, 0, 0.06), p.barkLo, p.barkHi, 0.06);
    b.add(cyl(0.2, 0.4, 3.2, 6), M4(1.6, 6.2, 0, 0, 0, -1.0), p.barkLo, p.barkHi);
    b.add(cyl(0.2, 0.4, 3.0, 6), M4(-1.5, 6.0, 0.4, 0.3, 0, 1.0), p.barkLo, p.barkHi);
    if(lod===0) {
      // Contorno lobado e raízes radiais, com pingentes nas extremidades dos ramos.
      for(let i=0;i<7;i++) {
        const a=i*2.4, c=Math.cos(a),s=Math.sin(a);
        const comp=2.6+.64*Math.sin(7*a);
        b.add(cyl(.32,.06,comp,5),M4(c*1.18,.38,s*1.18,0,-a,1.04),p.barkLo,p.barkHi,.16,i);
        b.add(cyl(.17,.34,4,6),M4(c*1.65,5.74,s*1.65,0,-a,-.93),p.barkLo,p.barkHi,.14,i);
        b.add(cyl(.023,.013,2.3,4),M4(c*3.21,6.15,s*3.21),p.barkHi,p.leafHi);
        g.add(blobGeo(.105,i,.11,0,2.6),M4(c*3.21,5,s*3.21),p.glow,p.glow);
      }
    }
    if(cartoes) {
      b.add(blobGeo(2.96,31,.32,1,.84),M4(0,9,0),p.leafLo,p.leafHi);
    } else [[0, 9.2, 0, 4.3], [3.1, 8.0, 0.8, 3.0], [-3.0, 8.2, -0.8, 3.2], [0.4, 11.2, -0.5, 2.9]].forEach((s, i) => b.add(blobGeo(s[3], i + 31, 0.18, d, 0.75), M4(s[0], s[1], s[2]), p.leafLo, p.leafHi, 0.1, i));
    if (lod === 0) for (let i = 0; i < 9; i++) { const a = i * 2.4, rr = 2.6 + (i % 3) * 0.9; g.add(blobGeo(0.2, i, 0.1, 0), M4(Math.cos(a) * rr, 6.4 + (i % 4) * 1.1, Math.sin(a) * rr), p.glow, p.glow, 0); }
    return { geo: b.build(), glow: lod === 0 ? g.build() : null, r: 1.0, h: 13 };
  },
  shroom(p, lod) {
    const b = new Builder(), g = new Builder();
    b.add(cyl(0.38, 0.55, 3.6, 7), M4(0, 1.8, 0), p.stemLo, p.stemHi);
    const cap = new THREE.SphereGeometry(2.1, lod === 0 ? 14 : 8, lod === 0 ? 8 : 5, 0, Math.PI * 2, 0, Math.PI * 0.5);
    b.add(cap, M4(0, 3.5, 0, 0, 0, 0, 1, 0.75, 1), p.capLo, p.capHi, 0.05);
    if (lod === 0) for (let i = 0; i < 10; i++) { const a = i * 0.63 + 0.3, rr = 0.75 + (i % 3) * 0.35; g.add(blobGeo(0.14, i, 0.1, 0), M4(Math.cos(a) * rr, 3.5 + 1.28 * Math.cos(rr * 0.5) - rr * 0.08, Math.sin(a) * rr), p.glow, p.glow, 0); }
    return { geo: b.build(), glow: lod === 0 ? g.build() : null, r: 0.6, h: 5.5 };
  },
  crystal(p, lod) {
    const b = new Builder(), g = new Builder();
    const oct = new THREE.OctahedronGeometry(1, 0);
    [[0, 1.6, 0, 0.55, 2.4, 0], [0.9, 1.1, 0.3, 0.38, 1.7, 0.4], [-0.8, 0.9, -0.3, 0.34, 1.5, -0.35], [0.2, 0.7, 0.9, 0.28, 1.1, 0.6]].forEach((s, i) => {
      b.add(oct, M4(s[0], s[1], s[2], 0.08 * i, i, s[5] * 0.3, s[3], s[4], s[3]), p.lo, p.hi, 0.06, i);
    });
    if (lod === 0) g.add(oct, M4(0, 1.6, 0, 0, 0, 0, 0.3, 1.8, 0.3), p.glow, p.glow, 0);
    return { geo: b.build(), glow: lod === 0 ? g.build() : null, r: 0.8, h: 3.2 };
  },
  bone(p, lod) {
    const b = new Builder();
    b.add(cyl(0.1, 0.3, 3.4, 5), M4(0, 1.7, 0, 0, 0, 0.1), p.lo, p.hi);
    [[0.7, 3.2, 0, -0.8, 2.2], [-0.6, 3.0, 0.2, 0.9, 2], [0.1, 3.6, 0.5, 0.2, 1.6]].forEach((s, i) => b.add(cyl(0.04, 0.12, s[4], 4), M4(s[0], s[1], s[2], 0.2 * i, 0, s[3]), p.lo, p.hi, 0.05, i));
    return { geo: b.build(), r: 0.3, h: 5 };
  },
  ash(p, lod) {
    const b = new Builder();
    b.add(cyl(0.18, 0.46, 4.4, 6), M4(0, 2.2, 0, 0, 0, 0.06), p.lo, p.hi);
    [[0.9, 3.8, 0, -0.9, 2.6], [-0.8, 4.0, 0.3, 1.0, 2.4], [0.2, 4.6, -0.8, 0.5, 1.8], [-0.2, 4.7, 0.9, -0.5, 2]].forEach((s, i) => b.add(cyl(0.05, 0.16, s[4], 4), M4(s[0], s[1], s[2], 0.25 * i, i, s[3]), p.lo, p.hi, 0.06, i));
    return { geo: b.build(), r: 0.4, h: 6.5 };
  },
  spire(p, lod) {
    const b = new Builder(), g = new Builder();
    b.add(cone(1.5, 7.5, 6), M4(0, 3.7, 0, 0, 0.3, 0.04), p.lo, p.hi, 0.12);
    b.add(cone(0.9, 4.4, 5), M4(1.6, 2.2, 0.5, 0, 1, -0.15), p.lo, p.hi, 0.12, 2);
    if (lod === 0) { g.add(cone(0.12, 6, 3), M4(0.1, 3.2, 1.2, 0, 0, 0.02), p.glow, p.glow, 0); g.add(cone(0.1, 3, 3), M4(-0.9, 1.6, -0.5, 0, 0, 0), p.glow, p.glow, 0); }
    return { geo: b.build(), glow: lod === 0 ? g.build() : null, r: 1.4, h: 7.5 };
  },
  marble(p, lod) {
    const b = new Builder(), g = new Builder(), d = lod === 0 ? 1 : 0;
    b.add(cyl(0.3, 0.55, 4, 7), M4(0, 2, 0), p.barkLo, p.barkHi);
    [[0, 5.6, 0, 2.6], [1.7, 4.8, 0.4, 1.8], [-1.6, 5.0, -0.5, 1.9]].forEach((s, i) => b.add(blobGeo(s[3], i + 41, 0.18, d, 0.8), M4(s[0], s[1], s[2]), p.leafLo, p.leafHi, 0.06, i));
    if (lod === 0) for (let i = 0; i < 8; i++) { const a = i * 0.8, rr = 2 + (i % 3) * 0.7; g.add(blobGeo(0.13, i, 0.1, 0), M4(Math.cos(a) * rr, 4.6 + (i % 4) * 0.8, Math.sin(a) * rr), p.glow, p.glow, 0); }
    return { geo: b.build(), glow: lod === 0 ? g.build() : null, r: 0.6, h: 8 };
  },
  cypress(p, lod) {
    const b = new Builder();
    b.add(cyl(0.18, 0.3, 1.4, 5), M4(0, 0.7, 0), p.barkLo, p.barkHi);
    b.add(cone(1.1, 6.8, lod === 0 ? 8 : 5), M4(0, 4.7, 0), p.leafLo, p.leafHi, 0.1);
    return { geo: b.build(), r: 0.4, h: 8 };
  },
  goldpile(p, lod) {
    const b = new Builder(), g = new Builder();
    b.add(blobGeo(1.6, 8, 0.25, 1, 0.45), M4(0, 0.4, 0), p.lo, p.hi, 0.12);
    if (lod === 0) for (let i = 0; i < 12; i++) { const a = i * 0.9, rr = 0.2 + (i % 5) * 0.28; g.add(cyl(0.18, 0.18, 0.05, 8), M4(Math.cos(a) * rr, 0.75 - rr * 0.35 + (i % 3) * 0.08, Math.sin(a) * rr, 0.3 * i, i, 0.2 * i), p.glow, p.glow, 0); }
    return { geo: b.build(), glow: lod === 0 ? g.build() : null, r: 1.3, h: 1.6 };
  },
  stalagmite(p, lod) {
    const b = new Builder();
    b.add(cone(0.9, 4.2, 6), M4(0, 2.1, 0, 0, 0.4, 0.03), p.lo, p.hi, 0.1);
    b.add(cone(0.5, 2.4, 5), M4(0.9, 1.2, 0.4, 0, 1, -0.1), p.lo, p.hi, 0.1, 2);
    return { geo: b.build(), r: 0.9, h: 4.2 };
  },
};
export const SPECIES = Object.keys(BUILD);

// ---------- materiais ----------
const windU = { uTime: { value: 0 }, uWind: { value: 1 } };
function floraMaterial(sway = 1) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = windU.uTime; sh.uniforms.uWind = windU.uWind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
        #else
          vec3 ip = vec3(0.0);
        #endif
        float sw = ${sway.toFixed(2)} * uWind * pow(max(position.y, 0.0), 1.4) * 0.011;
        transformed.x += sin(uTime * 1.3 + ip.x * 0.31 + ip.z * 0.17 + position.y * 0.4) * sw;
        transformed.z += cos(uTime * 1.1 + ip.z * 0.29 + ip.x * 0.13) * sw * 0.7;`);
  };
  return m;
}
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
glowMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 3.2;'); };

function grassGeo(denso) {
  // tufo de 4 ou 7 lâminas com 3 fileiras
  const pos = [], nor = [], col = [], idx = [];
  const lo = new THREE.Color('#31501f'), hi = new THREE.Color('#b8d85a');
  for (let b = 0; b < (denso ? 7 : 4); b++) {
    const a = b * 2.4 + 0.4, ca = Math.cos(a), sa = Math.sin(a), off = .108 + .055*(b%4), h = .39 + (b % 4) * .12, w = .057, lean = 0.22 + (b % 3) * 0.08;
    const base = pos.length / 3, ox = ca * off, oz = sa * off;
    const rows = [[0, w], [h * 0.5, w * 0.7], [h, 0.0]];
    rows.forEach((r, k) => {
      const t = k / 2, bend = lean * t * t;
      const px = -sa * r[1], pz = ca * r[1];
      pos.push(ox + px + ca * bend, r[0], oz + pz + sa * bend);
      nor.push(0, 1, 0); const c = lo.clone().lerp(hi, t); col.push(c.r, c.g, c.b);
      if (r[1] > 0) { pos.push(ox - px + ca * bend, r[0], oz - pz + sa * bend); nor.push(0, 1, 0); col.push(c.r, c.g, c.b); }
    });
    // vértices: 0,1 (base), 2,3 (meio), 4 (ponta)
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeBoundingSphere();
  return g;
}
function grassMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = windU.uTime; sh.uniforms.uWind = windU.uWind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip = instanceMatrix[3].xyz;
        vec3 wp0 = (modelMatrix * vec4(ip, 1.0)).xyz;
        float gd = distance(wp0, cameraPosition);
        float shrink = 1.0 - smoothstep(34.0, 62.0, gd);
        float sw = uWind * pow(position.y, 1.6) * 0.5;
        transformed.x += (sin(uTime * 1.9 + wp0.x * 0.55 + wp0.z * 0.31) + sin(uTime * 3.1 + wp0.z * 0.9) * 0.35) * sw * 0.32;
        transformed.z += cos(uTime * 1.6 + wp0.z * 0.5 + wp0.x * 0.2) * sw * 0.2;
        transformed.y *= shrink; transformed.xz *= mix(0.4, 1.0, shrink);`);
  };
  return m;
}

export class Flora {
  constructor(world) {
    this.world = world; this.def = world.def.flora || null;
    this.geoCache = new Map(); this.mat = floraMaterial(1); this.matLow = floraMaterial(0.4);
    this.q = QUALITY[G.settings.quality] || QUALITY.alto;
    this.folhas=this.q.grass>=.65?new Folhagem(windU.uTime,world.pbr):null;
    this.grassG=this.folhas?.relva ?? grassGeo(false);
    this.grassM=this.folhas?.capim ?? grassMaterial();
  }
  getSpecies(sp, lod) {
    const k = sp + lod;
    let v = this.geoCache.get(k);
    if (!v) { v = BUILD[sp](pal(sp, this.def?.palette), lod, !!(sp==='fey'?this.folhas:this.folhas?.agulhas) && (lod===0||lod===1&&this.q.grass>=1)); this.geoCache.set(k, v); }
    return v;
  }
  populate(ch) {
    const def = this.def; if (!def) return;
    const lod = ch.size <= 64 ? 0 : ch.size <= 128 ? 1 : ch.size <= 256 ? 2 : 3;
    if (lod > 2) return;
    const world = this.world, group = new THREE.Group(); group.matrixAutoUpdate = false;
    const x0 = ch.x0, z0 = ch.z0, x1 = x0 + ch.size, z1 = z0 + ch.size;
    const m = new THREE.Matrix4(), cc = new THREE.Color();
    const seed = def.seed || 1;
    if (this.folhas && (lod===0 || (lod===1 && this.q.grass>=1))) ch.copas=[];
    if(ch.copas && this.folhas.agulhas) ch.pinheiros=[];
    def.species.forEach((s, si) => {
      const cell = s.cell, keep = (s.keep || [1, 0.6, 0.25])[lod] * this.q.trees;
      if (lod > (s.maxLod ?? 2) || keep <= 0) return;
      const ix0 = Math.floor(x0 / cell), ix1 = Math.ceil(x1 / cell), iz0 = Math.floor(z0 / cell), iz1 = Math.ceil(z1 / cell);
      const items = [];
      for (let ix = ix0; ix < ix1; ix++) for (let iz = iz0; iz < iz1; iz++) {
        if (hash2(ix, iz, seed + si * 131 + 7) > keep) continue;
        const px = (ix + 0.1 + hash2(ix, iz, seed + si * 17 + 1) * 0.8) * cell, pz = (iz + 0.1 + hash2(ix, iz, seed + si * 17 + 2) * 0.8) * cell;
        if (px < x0 || px >= x1 || pz < z0 || pz >= z1) continue;
        // Descarta células fora da mata antes das cinco consultas de relevo.
        if(s.regiao && !s.regiao(px,pz))continue;
        const h = world.height(px, pz);
        const e = 1.2, ny = 1 / Math.hypot((world.height(px + e, pz) - world.height(px - e, pz)) / (2 * e), 1, (world.height(px, pz + e) - world.height(px, pz - e)) / (2 * e));
        const wgt = s.w(px, pz, h, ny);
        if (wgt <= 0 || hash2(ix, iz, seed + si * 29 + 5) > wgt) continue;
        items.push([px, h, pz, ix, iz]);
      }
      if (!items.length) return;
      if(s.sp==='serrapilheira'){
        const malha=serrapilheira(ch,items);
        if(malha)group.add(malha);
        return;
      }
      // Três planos cruzados no lugar de uma malha por pétala.
      if(s.sp==='flores' && this.folhas?.flores) {
        const flores=new THREE.InstancedMesh(this.folhas.relva,this.folhas.flores,items.length);
        flores.name='Flores do campo';
        flores.receiveShadow=true;
        items.forEach(([x,y,z,i,j],k)=>{
          const t=hash2(i,j,seed+31), altura=.79+.54*t;
          const gama=hash2(i,j,seed+44);
          m.makeRotationY(6.28*gama).scale(_S.set(.72,altura,.72)).setPosition(x,y-.048,z);
          flores.setMatrixAt(k,m);
          flores.setColorAt(k,cc.setRGB(.88+.22*t,.88+.14*gama,1.1-.27*t));
        });
        flores.computeBoundingSphere();
        flores.boundingSphere.radius+=.4;
        group.add(flores);
        return;
      }
      const sp = this.getSpecies(s.sp, lod);
      const sc = s.scale || [0.85, 1.3], lodBoost = lod === 2 ? 1.5 : lod === 1 ? 1.1 : 1;
      const mk = (geo, mat, withShadow) => {
        const im = new THREE.InstancedMesh(geo, mat, items.length);
        im.castShadow = withShadow; im.receiveShadow = true; im.frustumCulled = true;
        return im;
      };
      const mesh = mk(sp.geo, lod === 2 ? this.matLow : this.mat, lod === 0 && s.shadow !== false);
      const gmesh = sp.glow ? mk(sp.glow, glowMat, false) : null;
      items.forEach((it, i) => {
        const r1 = hash2(it[3], it[4], seed + 3), r2 = hash2(it[3], it[4], seed + 4), r3 = hash2(it[3], it[4], seed + 5);
        const scl = lerp(sc[0], sc[1], r1) * lodBoost * (s.big && r3 > 0.93 ? 1.9 : 1);
        m.compose(_P.set(it[0], it[1] - 0.15 * scl, it[2]), _Q.setFromEuler(_E.set((r2 - 0.5) * 0.08, r2 * 6.283, (r3 - 0.5) * 0.08)), _S.set(scl * (0.9 + r3 * 0.2), scl, scl * (0.9 + r2 * 0.2)));
        if (ch.copas) {
          const x=it[0], y=it[1], z=it[2], k=scl;
          if (s.sp==='pine' && ch.pinheiros) ch.pinheiros.push([x,y-.15*k,z,k,k,0xd7f4de,r2*6.283]);
          if(s.sp==='fey') {
            ch.copas.push([x,y+9.7*k,z,4.06*k,3.57*k,0xffdcf7,r2*6.283]);
            for(let j=0;j<3;j++) {
              const a=r2*6.283+j*2.0944;
              ch.copas.push([x+Math.sin(a)*2.96*k,y+(7.82+j*.48)*k,z+Math.cos(a)*2.96*k,2.71*k,2.14*k,j===1?0xabbdff:0xeec9fa,a]);
            }
          }
          if(s.sp==='oak'||s.sp==='birch')folhagemCaduca(ch,m,s.sp==='birch',lod,r3);
          if (s.sp==='willow') ch.copas.push([x,y+3.59*k,z,3.19*k,2.51*k,0x83b146]);
          if (s.sp==='bush' && lod===0) ch.copas.push([x,y+.41*k,z,1.19*k,.78*k,0x73a83e]);
        }
        mesh.setMatrixAt(i, m); if (gmesh) gmesh.setMatrixAt(i, m);
        cc.setHSL(0, 0, 0.9 + r2 * 0.2); if (s.tint) cc.lerp(s.tint, r3 * 0.25); mesh.setColorAt(i, cc);
        if (lod === 0 && sp.r > 0.01) world.addCollider({ x: it[0], z: it[2], r: sp.r * scl * 0.9 }, ch);
      });
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere(); group.add(mesh);
      if (gmesh) { gmesh.instanceMatrix.needsUpdate = true; gmesh.computeBoundingSphere(); group.add(gmesh); }
    });
    // grama (apenas chunks próximos)
    if (lod === 0 && def.grass) {
      const g = def.grass, target = Math.floor((g.count || 1700) * this.q.grass);
      const rng = mulberry32(hash2(Math.floor(x0), Math.floor(z0), seed + 99) * 1e9);
      const items = [];
      for (let k = 0; k < target * 1.6 && items.length < target; k++) {
        const px = x0 + rng() * ch.size, pz = z0 + rng() * ch.size, h = world.height(px, pz);
        if (h < world.def.waterLevel + 0.25) continue;
        const e = 1.2, ny = 1 / Math.hypot((world.height(px + e, pz) - world.height(px - e, pz)) / (2 * e), 1, (world.height(px, pz + e) - world.height(px, pz - e)) / (2 * e));
        const w = g.w(px, pz, h, ny);
        if (w <= 0 || rng() > w) continue;
        items.push([px, h, pz, rng(), rng()]);
      }
      if (items.length) {
        const gm = new THREE.InstancedMesh(this.grassG, this.grassM, items.length);
        gm.castShadow = false; gm.receiveShadow = this.q.grass>=1;
        const lo = g.lo || new THREE.Color('#fff'), hi = g.hi || lo;
        items.forEach((it, i) => {
          const sc = .76 + it[3] * .79;
          const altura = this.grassM.normalMap ? .36 + it[4] * .32 : .8 + it[4] * .6;
          m.compose(_P.set(it[0], it[1] - 0.04, it[2]), _Q.setFromEuler(_E.set(0, it[4] * 6.283, 0)), _S.set(sc, sc * altura, sc));
          gm.setMatrixAt(i, m);
          cc.copy(lo).lerp(hi, it[3]); gm.setColorAt(i, cc);
        });
        gm.instanceMatrix.needsUpdate = true; gm.instanceColor.needsUpdate = true; gm.computeBoundingSphere();
        gm.boundingSphere.radius += 2; group.add(gm);
      }
    }
    // props de POI do chunk (definidos pelo reino)
    if (lod <= 1 && world.def.chunkProps) world.def.chunkProps(world, ch, group, lod);
    if (lod<=1 && this.folhas && def.semear) this.folhas.plantar(group,def.semear(ch,world));
    this.folhas?.montar(ch,group);
    world.ambiente.instalar(ch,group);
    ch.flora = group; world.group.add(group);
  }
  dispose(ch) {
    if (!ch.flora) return;
    ch.flora.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      else if(o.userData.ownGeo)o.geometry.dispose();
      if(o.userData.ownMat)o.material.dispose();
    });
    this.world.group.remove(ch.flora); ch.flora = null;
  }
  liberarRecursos() {
    this.folhas?.dispose();
    if(!this.folhas) { this.grassG.dispose(); this.grassM.dispose(); }
    for (const {geo,glow} of this.geoCache.values()) { geo.dispose(); glow?.dispose(); }
    this.geoCache.clear();
    this.mat.dispose();
    this.matLow.dispose();
  }
  update(dt) { windU.uTime.value += dt; }
}
