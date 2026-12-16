// Rig humanoide procedural: geometria estilizada com cor por vértice, articulações e capa simulada.
// Convenção: o personagem olha para +Z; o lado DIREITO do personagem é -X.
import * as THREE from 'three';
import { Builder, M4 } from './flora.js';
import { clamp, lerp, damp, C } from './util.js';

export const RIM = { uRimCol: { value: new THREE.Color(0.55, 0.65, 0.95) }, uRimK: { value: 0.5 } };
const cyl = (rt, rb, h, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg, 1);
const cone = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg, 1);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const sph = (r, ws = 10, hs = 8) => new THREE.SphereGeometry(r, ws, hs);
const tor = (r, t, rs = 5, ts = 12) => new THREE.TorusGeometry(r, t, rs, ts);
export { cyl, cone, box, sph, tor };

export const JOINTS = ['hips', 'spine', 'head', 'sR', 'eR', 'sL', 'eL', 'hR', 'kR', 'hL', 'kL', 'fR', 'fL'];
const DIM = { hipY: 0.965, hipX: 0.105, spineY: 0.06, shX: 0.28, shY: 0.5, neckY: 0.58, uArm: 0.30, fArm: 0.28, thigh: 0.45, shin: 0.43 };
export { DIM };

// ---------- poses ----------
export const SCALARS = ['hy', 'hz', 'wr', 'wl'];
export function makePose() { const p = { hy: 0, hz: 0, wr: 0, wl: 0 }; for (const j of JOINTS) p[j] = [0, 0, 0]; return p; }
export function clonePose(a) { const p = { hy: a.hy, hz: a.hz, wr: a.wr, wl: a.wl }; for (const j of JOINTS) p[j] = a[j].slice(); return p; }
export function setPose(out, a) { for (const k of SCALARS) out[k] = a[k]; for (const j of JOINTS) { out[j][0] = a[j][0]; out[j][1] = a[j][1]; out[j][2] = a[j][2]; } return out; }
// mistura parcial: para cada chave presente em 'part', aproxima 'base' de part por w
export function mixPose(base, part, w) {
  if (w <= 0) return base;
  for (const k of SCALARS) if (part[k] !== undefined) base[k] = lerp(base[k], part[k], w);
  for (const j of JOINTS) { const v = part[j]; if (!v) continue; const b = base[j]; if (v[0] !== undefined) b[0] = lerp(b[0], v[0], w); if (v[1] !== undefined) b[1] = lerp(b[1], v[1], w); if (v[2] !== undefined) b[2] = lerp(b[2], v[2], w); }
  return base;
}
// soma deslocamentos
export function addPose(base, add, k = 1) {
  for (const s of SCALARS) if (add[s]) base[s] += add[s] * k;
  for (const j of JOINTS) { const v = add[j]; if (!v) continue; const b = base[j]; b[0] += (v[0] || 0) * k; b[1] += (v[1] || 0) * k; b[2] += (v[2] || 0) * k; }
  return base;
}

// ---------- material ----------
function rimify(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRimCol = RIM.uRimCol; sh.uniforms.uRimK = RIM.uRimK;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimCol; uniform float uRimK;')
      .replace('#include <opaque_fragment>', `
        float rimF = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.4); // 'normal' existe também em material flat-shaded (vNormal não) e já vem virada para o observador nas faces traseiras da capa
        outgoingLight += uRimCol * rimF * uRimK * (0.35 + 0.65 * saturate(length(outgoingLight)));
        // joelho suave: o reflexo do sol baixo em metal fino (frisos dourados) passava de 4× e virava um anel laranja estourado com bloom
        float hiL = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        if (hiL > 1.2) outgoingLight *= (1.2 + (hiL - 1.2) * 0.22) / hiL;
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'rim4';
  return mat;
}
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
glowMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 3.0;'); };
glowMat.customProgramCacheKey = () => 'glow3';
export { glowMat, rimify };

// ---------- descrição dos kits ----------
const col = (h) => new THREE.Color(h);
const PART = ['hips', 'spine', 'head', 'sR', 'eR', 'sL', 'eL', 'hR', 'kR', 'hL', 'kL', 'fR', 'fL', 'handR', 'handL'];
function newParts() { const P = {}; for (const n of PART) P[n] = { m: new Builder(), c: new Builder(), g: new Builder() }; return P; }

const HAIR = (P, o) => {
  const h = o.hair; if (!h) return;
  P.head.c.add(new THREE.SphereGeometry(0.138, 12, 10), M4(0, 0.145, -0.012, 0, 0, 0, 1, 1.02, 1.02), h[0], h[1]);
  if (o.hairLong) {
    P.head.c.add(cyl(0.11, 0.06, 0.42, 8), M4(0, -0.06, -0.085, 0.08, 0, 0, 1, 1, 0.55), h[0], h[1]);
    P.spine.c.add(cyl(0.07, 0.02, 0.34, 7), M4(0, 0.36, -0.12, 0.05, 0, 0), h[0], h[1]);
  }
};

// cabeças -----------------------------------------------------------------
const HEADS = {
  helm(P, o) { // cavaleiro: elmo aberto com crista e penacho
    const h = P.head, m = o.m, t = o.t;
    h.m.add(sph(0.132, 14, 10), M4(0, 0.135, 0.0, 0, 0, 0, 0.94, 1.1, 1.05), m[0], m[1]);
    h.m.add(cyl(0.122, 0.108, 0.1, 12), M4(0, 0.035, 0.006, 0, 0, 0, 0.98, 1, 1.05), m[0], m[1]);
    h.c.add(box(0.15, 0.034, 0.06), M4(0, 0.138, 0.098), '#07070b', '#101018');
    h.c.add(box(0.034, 0.1, 0.05), M4(0, 0.098, 0.112), '#07070b', '#101018');
    h.m.add(box(0.19, 0.016, 0.05), M4(0, 0.172, 0.108, -0.12, 0, 0), t[0], t[1]);
    h.m.add(box(0.026, 0.06, 0.25), M4(0, 0.255, -0.01, 0.12, 0, 0), t[0], t[1]);
    if (o.plume) { h.c.add(cone(0.055, 0.42, 7), M4(0, 0.29, -0.2, -1.32, 0, 0), o.plume[0], o.plume[1]); h.c.add(cone(0.04, 0.3, 6), M4(0.0, 0.3, -0.16, -1.1, 0.0, 0), o.plume[1], o.plume[1]); }
  },
  greathelm(P, o) { // legionário: elmo fechado com chifres curtos
    const h = P.head, m = o.m, t = o.t;
    h.m.add(box(0.27, 0.3, 0.27), M4(0, 0.14, 0), m[0], m[1]);
    h.m.add(box(0.2, 0.05, 0.28), M4(0, 0.31, 0), m[1], m[1]);
    h.c.add(box(0.2, 0.03, 0.06), M4(0, 0.15, 0.135), '#050507', '#050507');
    h.c.add(box(0.03, 0.14, 0.06), M4(0, 0.12, 0.135), '#050507', '#050507');
    if (o.eyes) { h.g.add(box(0.02, 0.018, 0.02), M4(-0.05, 0.152, 0.14), o.eyes, o.eyes); h.g.add(box(0.02, 0.018, 0.02), M4(0.05, 0.152, 0.14), o.eyes, o.eyes); }
    if (o.horns) { h.m.add(cone(0.035, 0.22, 6), M4(-0.16, 0.26, 0, 0, 0, 0.9), '#cfc7b0', '#f0e8d4'); h.m.add(cone(0.035, 0.22, 6), M4(0.16, 0.26, 0, 0, 0, -0.9), '#cfc7b0', '#f0e8d4'); }
    if (o.plume) h.c.add(box(0.05, 0.18, 0.28), M4(0, 0.38, -0.05, 0.2, 0, 0), o.plume[0], o.plume[1]);
  },
  horned(P, o) { // capitão/Gorthak: elmo com chifres de lobo
    HEADS.greathelm(P, { ...o, horns: false, plume: null });
    const h = P.head;
    h.m.add(cone(0.05, 0.42, 6), M4(-0.17, 0.3, 0, 0.1, 0, 0.7), '#d8d0bc', '#f4eee0'); h.m.add(cone(0.05, 0.42, 6), M4(0.17, 0.3, 0, 0.1, 0, -0.7), '#d8d0bc', '#f4eee0');
    h.c.add(cone(0.1, 0.3, 6), M4(0, 0.4, -0.08, -0.5, 0, 0), '#5a2a1a', '#8a3a24');
  },
  hood(P, o) {
    const h = P.head, c = o.c;
    h.c.add(sph(0.15, 12, 10), M4(0, 0.13, -0.01, 0, 0, 0, 1, 1.1, 1.12), c[0], c[1]);
    h.c.add(cone(0.15, 0.26, 8), M4(0, 0.21, -0.14, -1.3, 0, 0, 1, 1, 0.8), c[0], c[1]);
    h.c.add(sph(0.1, 10, 8), M4(0, 0.125, 0.06), '#08080a', '#0d0d12');
    if (o.eyes) { h.g.add(sph(0.016, 6, 5), M4(-0.04, 0.135, 0.125), o.eyes, o.eyes); h.g.add(sph(0.016, 6, 5), M4(0.04, 0.135, 0.125), o.eyes, o.eyes); }
  },
  skull(P, o) {
    const h = P.head, b = o.bone || ['#b8b09a', '#efe8d4'];
    h.c.add(sph(0.12, 12, 10), M4(0, 0.15, 0, 0, 0, 0, 0.92, 1.0, 1.05), b[0], b[1]);
    h.c.add(box(0.1, 0.05, 0.09), M4(0, 0.045, 0.04), b[0], b[1]);
    h.c.add(sph(0.032, 6, 5), M4(-0.045, 0.15, 0.1), '#0a0a0a', '#0a0a0a'); h.c.add(sph(0.032, 6, 5), M4(0.045, 0.15, 0.1), '#0a0a0a', '#0a0a0a');
    if (o.eyes) { h.g.add(sph(0.017, 6, 5), M4(-0.045, 0.15, 0.115), o.eyes, o.eyes); h.g.add(sph(0.017, 6, 5), M4(0.045, 0.15, 0.115), o.eyes, o.eyes); }
    if (o.crown) h.m.add(cyl(0.12, 0.11, 0.06, 8), M4(0, 0.26, 0), '#8a7a4a', '#d8c070');
  },
  goblin(P, o) {
    const h = P.head, s = o.s;
    h.c.add(sph(0.15, 12, 10), M4(0, 0.15, 0.01, 0, 0, 0, 1.05, 0.95, 1), s[0], s[1]);
    h.c.add(cone(0.04, 0.12, 6), M4(0, 0.14, 0.16, 1.57, 0, 0), s[0], s[1]);
    h.c.add(cone(0.05, 0.26, 5), M4(-0.19, 0.2, -0.02, 0, 0, 1.6), s[0], s[1]); h.c.add(cone(0.05, 0.26, 5), M4(0.19, 0.2, -0.02, 0, 0, -1.6), s[0], s[1]);
    h.g.add(sph(0.022, 6, 5), M4(-0.06, 0.18, 0.13), '#ffd03a', '#ffd03a'); h.g.add(sph(0.022, 6, 5), M4(0.06, 0.18, 0.13), '#ffd03a', '#ffd03a');
    h.c.add(box(0.12, 0.02, 0.04), M4(0, 0.1, 0.15), '#e8e0c0', '#e8e0c0');
  },
  imp(P, o) {
    const h = P.head, s = o.s;
    h.c.add(sph(0.14, 12, 10), M4(0, 0.15, 0.0, 0, 0, 0, 1, 0.95, 1.02), s[0], s[1]);
    h.c.add(cone(0.035, 0.24, 6), M4(-0.09, 0.3, 0, 0.1, 0, 0.35), '#2a1010', '#6a2418'); h.c.add(cone(0.035, 0.24, 6), M4(0.09, 0.3, 0, 0.1, 0, -0.35), '#2a1010', '#6a2418');
    h.c.add(cone(0.03, 0.18, 5), M4(-0.17, 0.17, -0.02, 0, 0, 1.4), s[0], s[1]); h.c.add(cone(0.03, 0.18, 5), M4(0.17, 0.17, -0.02, 0, 0, -1.4), s[0], s[1]);
    h.g.add(sph(0.02, 6, 5), M4(-0.055, 0.17, 0.125), '#ffe040', '#ffe040'); h.g.add(sph(0.02, 6, 5), M4(0.055, 0.17, 0.125), '#ffe040', '#ffe040');
    h.c.add(box(0.1, 0.02, 0.04), M4(0, 0.09, 0.13), '#1a0808', '#1a0808');
  },
  demon(P, o) {
    const h = P.head, s = o.s;
    h.c.add(sph(0.14, 12, 10), M4(0, 0.14, 0.01, 0, 0, 0, 1, 1.05, 1.15), s[0], s[1]);
    h.c.add(box(0.16, 0.07, 0.12), M4(0, 0.04, 0.09), s[0], s[1]);
    h.c.add(cone(0.05, 0.5, 7), M4(-0.11, 0.28, -0.03, -0.3, 0, 0.55), '#150a0a', '#5a1e14'); h.c.add(cone(0.05, 0.5, 7), M4(0.11, 0.28, -0.03, -0.3, 0, -0.55), '#150a0a', '#5a1e14');
    h.c.add(cone(0.035, 0.3, 6), M4(-0.19, 0.2, 0.0, 0.2, 0, 1.0), '#150a0a', '#5a1e14'); h.c.add(cone(0.035, 0.3, 6), M4(0.19, 0.2, 0.0, 0.2, 0, -1.0), '#150a0a', '#5a1e14');
    h.g.add(sph(0.026, 6, 5), M4(-0.06, 0.16, 0.16), '#ffd040', '#ff8a20'); h.g.add(sph(0.026, 6, 5), M4(0.06, 0.16, 0.16), '#ffd040', '#ff8a20');
    h.g.add(box(0.1, 0.012, 0.03), M4(0, 0.07, 0.17), '#ff6a20', '#ff6a20');
  },
  antler(P, o) { // cavaleiro feérico: elmo liso com galhada
    const h = P.head, m = o.m;
    h.m.add(sph(0.125, 14, 10), M4(0, 0.14, 0, 0, 0, 0, 0.9, 1.15, 1.0), m[0], m[1]);
    h.c.add(box(0.012, 0.15, 0.05), M4(0, 0.12, 0.118), '#1a1030', '#1a1030');
    if (o.eyes) { h.g.add(box(0.03, 0.012, 0.02), M4(-0.04, 0.15, 0.115), o.eyes, o.eyes); h.g.add(box(0.03, 0.012, 0.02), M4(0.04, 0.15, 0.115), o.eyes, o.eyes); }
    for (const sd of [-1, 1]) {
      h.m.add(cyl(0.012, 0.02, 0.3, 5), M4(sd * 0.07, 0.34, -0.02, -0.2, 0, -sd * 0.35), '#cfc0e8', '#ffffff');
      h.m.add(cyl(0.008, 0.014, 0.18, 5), M4(sd * 0.14, 0.4, -0.03, -0.2, 0, -sd * 0.9), '#cfc0e8', '#ffffff');
      h.m.add(cyl(0.007, 0.012, 0.14, 5), M4(sd * 0.1, 0.5, -0.04, -0.3, 0, sd * 0.2), '#cfc0e8', '#ffffff');
    }
  },
  crown(P, o) { // deusa-fada: cabelos longos e coroa de galhos luminosos
    const h = P.head;
    h.c.add(sph(0.125, 14, 10), M4(0, 0.14, 0, 0, 0, 0, 0.92, 1.08, 1.0), o.s[0], o.s[1]);
    h.c.add(box(0.07, 0.012, 0.01), M4(-0.04, 0.155, 0.118), '#2a1a2a', '#2a1a2a'); h.c.add(box(0.07, 0.012, 0.01), M4(0.04, 0.155, 0.118), '#2a1a2a', '#2a1a2a');
    if (o.eyes) { h.g.add(sph(0.014, 6, 5), M4(-0.045, 0.14, 0.116), o.eyes, o.eyes); h.g.add(sph(0.014, 6, 5), M4(0.045, 0.14, 0.116), o.eyes, o.eyes); }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, r = 0.13;
      h.g.add(cone(0.012, 0.16 + (i % 2) * 0.1, 5), M4(Math.cos(a) * r, 0.29, Math.sin(a) * r, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35), o.glow || '#fff3b0', '#ffffff');
    }
    h.g.add(tor(0.13, 0.008, 4, 16), M4(0, 0.265, 0, Math.PI / 2, 0, 0), o.glow || '#fff3b0', '#ffffff');
  },
  bare(P, o) {
    const h = P.head;
    h.c.add(sph(0.124, 14, 10), M4(0, 0.14, 0, 0, 0, 0, 0.92, 1.08, 1.0), o.s[0], o.s[1]);
    h.c.add(box(0.05, 0.012, 0.01), M4(-0.04, 0.155, 0.118), '#2a1a1a', '#2a1a1a'); h.c.add(box(0.05, 0.012, 0.01), M4(0.04, 0.155, 0.118), '#2a1a1a', '#2a1a1a');
    h.c.add(sph(0.012, 5, 4), M4(-0.04, 0.138, 0.119), '#1a1210', '#1a1210'); h.c.add(sph(0.012, 5, 4), M4(0.04, 0.138, 0.119), '#1a1210', '#1a1210');
    h.c.add(box(0.03, 0.045, 0.03), M4(0, 0.108, 0.125), o.s[0], o.s[1]);
    h.c.add(box(0.05, 0.01, 0.01), M4(0, 0.07, 0.118), '#8a4a40', '#8a4a40');
    if (o.beard) h.c.add(cone(0.1, 0.34, 8), M4(0, 0.0, 0.06, Math.PI, 0, 0, 1, 1, 0.7), o.beard[0], o.beard[1]);
    if (o.bald) h.c.add(sph(0.01, 3, 3), M4(0, 0, 0), '#000', '#000');
  },
  hat(P, o) { HEADS.bare(P, o); P.head.c.add(cyl(0.2, 0.2, 0.02, 12), M4(0, 0.215, 0), '#6a5230', '#8a6a40'); P.head.c.add(cyl(0.11, 0.12, 0.12, 10), M4(0, 0.27, 0), '#6a5230', '#8a6a40'); },
};

// corpo humanoide ----------------------------------------------------------
function humanoid(P, o) {
  const m = o.m, c = o.c, t = o.t || ['#8a6a20', '#e8c860'], sk = o.s || ['#d9a47f', '#e8b890'], lt = o.l || ['#3a2818', '#5a4230'];
  const bw = o.bulk || 1, lw = o.bulkLeg || bw, bone = o.torso === 'bone';
  const TG = (o.glowRunes || o.glow || o.glowTrim) ? 'g' : 'm'; // frisos são metal; só brilham em personagens mágicos
  const T = o.torso || 'plate', A = o.arms || T, Lg = o.legs || T;
  const skin = bone ? o.bone || ['#b8b09a', '#efe8d4'] : sk;
  // --- quadril ---
  if (o.skirt === 'gown') {
    P.hips.c.add(cyl(0.14 * bw, 0.31, 0.98, 14), M4(0, -0.5, 0, 0, 0, 0, 1, 1, 0.9), c[0], c[1]);
    if (o.trimGown) P.hips.g.add(cyl(0.312, 0.312, 0.025, 14), M4(0, -0.98, 0, 0, 0, 0, 1, 1, 0.9), o.trimGown, o.trimGown);
  } else if (o.skirt === 'robe') {
    P.hips.c.add(cyl(0.15 * bw, 0.36, 0.96, 12), M4(0, -0.5, 0, 0, 0, 0, 1, 1, 0.95), c[0], c[1]);
  } else {
    P.hips.c.add(cyl(0.165 * bw, 0.15 * bw, 0.2, 10), M4(0, 0, 0, 0, 0, 0, 1, 1, 0.78), bone ? skin[0] : c[0], bone ? skin[1] : c[1]);
  }
  if (!bone && o.skirt !== 'robe' && o.skirt !== 'gown') {
    P.hips.c.add(cyl(0.172 * bw, 0.172 * bw, 0.045, 10), M4(0, 0.085, 0, 0, 0, 0, 1, 1, 0.8), lt[0], lt[1]);
    P.hips.m.add(box(0.055, 0.05, 0.02), M4(0, 0.085, 0.14 * bw), t[0], t[1]);
  }
  if (o.skirt === 'tabard') {
    P.hips.c.add(box(0.25 * bw, 0.5, 0.02), M4(0, -0.3, 0.13 * bw, 0.04, 0, 0), o.tab ? o.tab[0] : c[0], o.tab ? o.tab[1] : c[1]);
    P.hips.c.add(box(0.25 * bw, 0.46, 0.02), M4(0, -0.28, -0.12 * bw, -0.04, 0, 0), o.tab ? o.tab[0] : c[0], o.tab ? o.tab[1] : c[1]);
    P.hips[TG].add(box(0.25 * bw, 0.018, 0.026), M4(0, -0.545, 0.131 * bw, 0.04, 0, 0), t[0], t[1]);
    if (o.emblem) P.hips.g.add(cone(0.05, 0.14, 4), M4(0, -0.27, 0.146 * bw, 0, 0.785, 0, 1, 1, 0.3), o.emblem, o.emblem);
  }
  if (o.skirt === 'loin') {
    P.hips.c.add(box(0.2 * bw, 0.3, 0.02), M4(0, -0.18, 0.12 * bw), lt[0], lt[1]);
    P.hips.c.add(box(0.2 * bw, 0.26, 0.02), M4(0, -0.16, -0.11 * bw), lt[0], lt[1]);
  }
  if (Lg === 'plate' && !o.skirt) P.hips.m.add(box(0.07, 0.2, 0.2), M4(-0.16 * bw, -0.1, 0, 0, 0, 0.2), m[0], m[1]), P.hips.m.add(box(0.07, 0.2, 0.2), M4(0.16 * bw, -0.1, 0, 0, 0, -0.2), m[0], m[1]);
  // --- tronco ---
  if (T === 'plate') {
    P.spine.c.add(cyl(0.15 * bw, 0.145 * bw, 0.2, 10), M4(0, 0.09, 0, 0, 0, 0, 1, 1, 0.8), c[0], c[1]);
    P.spine.m.add(cyl(0.215 * bw, 0.168 * bw, 0.38, 10), M4(0, 0.37, 0, 0, 0, 0, 1, 1, 0.74), m[0], m[1]);
    P.spine.m.add(sph(0.2 * bw, 12, 8), M4(0, 0.4, 0.04, 0, 0, 0, 1, 0.92, 0.6), m[0], m[1]);
    P.spine[TG].add(cyl(0.2 * bw, 0.2 * bw, 0.02, 10), M4(0, 0.2, 0, 0, 0, 0, 1, 1, 0.76), t[0], t[1]);
    P.spine[TG].add(cyl(0.178 * bw, 0.178 * bw, 0.016, 10), M4(0, 0.555, 0, 0, 0, 0, 1, 1, 0.74), t[0], t[1]);
    if (o.emblem) P.spine.g.add(cone(0.045, 0.14, 4), M4(0, 0.42, 0.125 * bw, 0, 0.785, 0, 1, 1, 0.25), o.emblem, o.emblem);
  } else if (T === 'cloth' || T === 'robe') {
    P.spine.c.add(cyl(0.15 * bw, 0.145 * bw, 0.22, 10), M4(0, 0.1, 0, 0, 0, 0, 1, 1, 0.8), c[0], c[1]);
    P.spine.c.add(cyl(0.2 * bw, 0.155 * bw, 0.36, 10), M4(0, 0.38, 0, 0, 0, 0, 1, 1, 0.72), c[0], c[1]);
    if (o.vest) P.spine.c.add(cyl(0.205 * bw, 0.16 * bw, 0.3, 10), M4(0, 0.35, 0.01, 0, 0, 0, 1.01, 1, 0.75), o.vest[0], o.vest[1]);
    if (T === 'robe') P.spine.c.add(cyl(0.12 * bw, 0.2 * bw, 0.14, 10), M4(0, 0.54, -0.01), c[1], c[1]);
    if (o.apron) { P.spine.c.add(box(0.26 * bw, 0.46, 0.02), M4(0, 0.25, 0.115 * bw), o.apron[0], o.apron[1]); P.hips.c.add(box(0.26 * bw, 0.4, 0.02), M4(0, -0.16, 0.13 * bw), o.apron[0], o.apron[1]); }
  } else if (T === 'bare') {
    P.spine.c.add(cyl(0.15 * bw, 0.145 * bw, 0.2, 10), M4(0, 0.09, 0, 0, 0, 0, 1, 1, 0.82), sk[0], sk[1]);
    P.spine.c.add(cyl(0.225 * bw, 0.16 * bw, 0.4, 10), M4(0, 0.38, 0, 0, 0, 0, 1, 1, 0.78), sk[0], sk[1]);
    P.spine.c.add(sph(0.1 * bw, 8, 6), M4(-0.1 * bw, 0.44, 0.08, 0, 0, 0, 1, 0.8, 0.6), sk[1], sk[1]); P.spine.c.add(sph(0.1 * bw, 8, 6), M4(0.1 * bw, 0.44, 0.08, 0, 0, 0, 1, 0.8, 0.6), sk[1], sk[1]);
    if (o.harness) P.spine.c.add(box(0.1, 0.5, 0.01), M4(0.0, 0.36, 0.14 * bw, 0, 0, 0.5), lt[0], lt[1]), P.spine.c.add(box(0.1, 0.5, 0.01), M4(0.0, 0.36, 0.14 * bw, 0, 0, -0.5), lt[0], lt[1]);
  } else if (bone) {
    P.spine.c.add(cyl(0.03, 0.03, 0.55, 6), M4(0, 0.28, -0.04), skin[0], skin[1]);
    for (let i = 0; i < 5; i++) { const y = 0.22 + i * 0.075; P.spine.c.add(tor(0.14 - i * 0.008, 0.016, 4, 10), M4(0, y, 0.0, Math.PI / 2 + 0.15, 0, 0, 1, 0.82, 1), skin[0], skin[1]); }
    P.spine.c.add(cyl(0.12, 0.11, 0.08, 8), M4(0, 0.06, 0, 0, 0, 0, 1, 1, 0.7), skin[0], skin[1]);
    if (o.rust) P.spine.m.add(cyl(0.2, 0.16, 0.24, 8), M4(0, 0.4, 0, 0, 0, 0, 1, 1, 0.62), o.rust[0], o.rust[1]);
  }
  // pescoço
  if (!o.skirt || o.skirt === 'tabard' || o.skirt === 'loin') P.spine.c.add(cyl(0.065, 0.075, 0.1, 8), M4(0, 0.575, 0), bone ? skin[0] : sk[0], bone ? skin[1] : sk[1]);
  else P.spine.c.add(cyl(0.062, 0.07, 0.1, 8), M4(0, 0.575, 0), sk[0], sk[1]);
  if (T === 'plate' || o.gorget) P.spine.m.add(cyl(0.1 * bw, 0.14 * bw, 0.07, 10), M4(0, 0.56, 0), m[0], m[1]);
  // --- ombros e braços (R = -x, L = +x) ---
  for (const side of ['R', 'L']) {
    const sx = side === 'R' ? -1 : 1, S = 's' + side, E = 'e' + side;
    const sleeveC = A === 'plate' || A === 'cloth' || A === 'robe';
    // ombro
    if (o.pauldron === 'round') {
      P[S].m.add(sph(0.125 * bw, 12, 8), M4(sx * 0.02, 0.03, 0, 0, 0, 0, 1, 0.72, 1.05), m[0], m[1]);
      P[S][TG].add(tor(0.118 * bw, 0.012, 4, 14), M4(sx * 0.02, 0.0, 0, Math.PI / 2, 0, 0, 1, 1, 0.8), t[0], t[1]);
    } else if (o.pauldron === 'spike') {
      P[S].m.add(sph(0.13 * bw, 10, 8), M4(sx * 0.03, 0.03, 0, 0, 0, 0, 1, 0.7, 1.05), m[0], m[1]);
      P[S].m.add(cone(0.05, 0.22, 6), M4(sx * 0.1, 0.14, 0, 0, 0, -sx * 0.7), m[0], '#9a9aa8');
      P[S].m.add(cone(0.035, 0.14, 6), M4(sx * 0.02, 0.15, -0.08, -0.5, 0, -sx * 0.2), m[0], '#9a9aa8');
    } else if (o.pauldron === 'fur') {
      P[S].c.add(sph(0.14 * bw, 10, 8), M4(sx * 0.03, 0.04, 0, 0, 0, 0, 1, 0.75, 1.1), o.fur ? o.fur[0] : '#5a4636', o.fur ? o.fur[1] : '#8a7258');
      P[S].m.add(sph(0.1 * bw, 8, 6), M4(sx * 0.04, 0.07, 0, 0, 0, 0, 1, 0.7, 1.0), m[0], m[1]);
    } else if (o.pauldron === 'skull') {
      P[S].m.add(sph(0.14 * bw, 10, 8), M4(sx * 0.03, 0.03, 0, 0, 0, 0, 1, 0.75, 1.1), m[0], m[1]);
      P[S].c.add(sph(0.075, 8, 6), M4(sx * 0.12, 0.1, 0.02, 0, 0, 0, 1, 0.9, 1), '#cfc7b0', '#f0e8d4');
      P[S].m.add(cone(0.04, 0.26, 6), M4(sx * 0.14, 0.2, -0.03, 0, 0, -sx * 0.5), '#cfc7b0', '#f4eee0');
    }
    // braço superior
    if (A === 'bone') P[S].c.add(cyl(0.026, 0.024, 0.3, 6), M4(0, -0.15, 0), skin[0], skin[1]);
    else if (A === 'bare') P[S].c.add(cyl(0.07 * bw, 0.058 * bw, 0.3, 8), M4(0, -0.15, 0), sk[0], sk[1]);
    else {
      P[S].c.add(cyl(0.062 * bw, 0.054 * bw, 0.3, 8), M4(0, -0.15, 0), c[0], c[1]);
      if (A === 'plate') P[S].m.add(cyl(0.066 * bw, 0.058 * bw, 0.14, 8), M4(0, -0.19, 0), m[0], m[1]);
    }
    // antebraço + mão
    if (A === 'bone') { P[E].c.add(cyl(0.024, 0.02, 0.28, 6), M4(0, -0.14, 0), skin[0], skin[1]); P[E].c.add(sph(0.04, 6, 5), M4(0, -0.29, 0, 0, 0, 0, 0.9, 1.1, 0.8), skin[0], skin[1]); }
    else if (A === 'bare') { P[E].c.add(cyl(0.056 * bw, 0.046 * bw, 0.28, 8), M4(0, -0.14, 0), sk[0], sk[1]); P[E].c.add(sph(0.056, 8, 6), M4(0, -0.295, 0), sk[0], sk[1]); if (o.bracer) P[E].m.add(cyl(0.062 * bw, 0.056 * bw, 0.14, 8), M4(0, -0.18, 0), o.bracer[0], o.bracer[1]); }
    else {
      P[E].c.add(cyl(0.05 * bw, 0.043 * bw, 0.28, 8), M4(0, -0.14, 0), c[0], c[1]);
      if (A === 'plate') { P[E].m.add(cyl(0.058 * bw, 0.048 * bw, 0.2, 8), M4(0, -0.15, 0), m[0], m[1]); P[E].m.add(sph(0.062, 8, 6), M4(0, -0.295, 0, 0, 0, 0, 1, 1.05, 1.05), m[0], m[1]); P[E].m.add(sph(0.056, 8, 6), M4(0, 0, 0), m[0], m[1]); }
      else { P[E].c.add(sph(0.054, 8, 6), M4(0, -0.295, 0), sk[0], sk[1]); if (o.bracer) P[E].c.add(cyl(0.056, 0.048, 0.12, 8), M4(0, -0.2, 0), o.bracer[0], o.bracer[1]); }
    }
  }
  // --- pernas ---
  for (const side of ['R', 'L']) {
    const sx = side === 'R' ? -1 : 1, H = 'h' + side, K = 'k' + side, F = 'f' + side;
    if (o.skirt === 'gown' || o.skirt === 'robe') { P[F].c.add(box(0.1, 0.05, 0.22), M4(0, -0.02, 0.05), '#1a1410', '#2a2018'); continue; }
    if (Lg === 'bone') {
      P[H].c.add(cyl(0.03, 0.026, 0.45, 6), M4(0, -0.225, 0), skin[0], skin[1]); P[K].c.add(cyl(0.026, 0.022, 0.43, 6), M4(0, -0.215, 0), skin[0], skin[1]); P[K].c.add(sph(0.04, 6, 5), M4(0, 0, 0.01), skin[0], skin[1]);
      P[F].c.add(box(0.06, 0.04, 0.2), M4(0, -0.02, 0.05), skin[0], skin[1]);
      continue;
    }
    if (Lg === 'bare') { P[H].c.add(cyl(0.085 * lw, 0.064 * lw, 0.45, 8), M4(0, -0.225, 0), sk[0], sk[1]); P[K].c.add(cyl(0.064 * lw, 0.05 * lw, 0.43, 8), M4(0, -0.215, 0), sk[0], sk[1]); P[F].c.add(box(0.11 * lw, 0.06, 0.24), M4(0, -0.02, 0.06), lt[0], lt[1]); continue; }
    P[H].c.add(cyl(0.088 * lw, 0.066 * lw, 0.45, 8), M4(0, -0.225, 0), c[0], c[1]);
    if (Lg === 'plate') { P[H].m.add(cyl(0.094 * lw, 0.07 * lw, 0.3, 8), M4(0, -0.17, 0.0), m[0], m[1]); P[K].m.add(sph(0.075, 8, 6), M4(0, 0, 0.02), m[0], m[1]); P[K].m.add(cyl(0.066 * lw, 0.052 * lw, 0.34, 8), M4(0, -0.22, 0), m[0], m[1]); P[K].c.add(cyl(0.062 * lw, 0.05 * lw, 0.43, 8), M4(0, -0.215, 0), c[0], c[1]); }
    else { P[K].c.add(cyl(0.064 * lw, 0.05 * lw, 0.43, 8), M4(0, -0.215, 0), c[0], c[1]); if (o.boots) P[K].c.add(cyl(0.068 * lw, 0.058 * lw, 0.22, 8), M4(0, -0.31, 0), lt[0], lt[1]); }
    P[F].m.add(box(0.11 * lw, 0.062, 0.27), M4(0, -0.025, 0.07), Lg === 'plate' ? m[0] : lt[0], Lg === 'plate' ? m[1] : lt[1]);
    P[F].m.add(sph(0.056 * lw, 8, 6), M4(0, -0.02, 0.17, 0, 0, 0, 1, 0.55, 0.9), Lg === 'plate' ? m[0] : lt[0], Lg === 'plate' ? m[1] : lt[1]);
  }
  HEADS[o.head || 'bare'](P, { ...o, s: sk });
  HAIR(P, o);
  if (o.eyes && (o.head === 'helm')) { P.head.g.add(box(0.03, 0.01, 0.01), M4(-0.04, 0.138, 0.128), o.eyes, o.eyes); P.head.g.add(box(0.03, 0.01, 0.01), M4(0.04, 0.138, 0.128), o.eyes, o.eyes); }
  if (o.extra) o.extra(P, o);
}

// ---------- kits ----------
const STEEL = ['#6d7686', '#cbd5e3'], DARK = ['#2d2f38', '#7a7e8c'], BLUE = ['#1b3768', '#3260ac'], ASH = ['#38312e', '#5c4e48'], GOLD = ['#a8791f', '#f6d56e'];
export const KITS = {
  knight: { m: STEEL, c: BLUE, t: GOLD, s: ['#d9a47f', '#e8b890'], l: ['#3a2818', '#5a4230'], torso: 'plate', pauldron: 'round', head: 'helm', skirt: 'tabard', tab: ['#183060', '#2a58a2'], plume: ['#7a1c24', '#c8404a'], cape: { c: ['#10244a', '#2a58a2'], trim: '#e8c860' }, emblem: '#f6d56e', scale: 1 },
  legion: { m: DARK, c: ASH, t: ['#6a1414', '#b83a2a'], s: ['#b78d70', '#c9a283'], torso: 'plate', arms: 'cloth', pauldron: 'spike', head: 'greathelm', skirt: 'tabard', tab: ['#2e2826', '#4a3c36'], eyes: '#ff4a2a', plume: ['#5a0e0e', '#a82020'], emblem: '#c43a2a', scale: 1.03, boots: true },
  captain: { m: ['#2a2c34', '#6c707e'], c: ['#2a2220', '#4a3a34'], t: ['#7a1818', '#d04a3a'], s: ['#b78d70', '#c9a283'], torso: 'plate', pauldron: 'fur', fur: ['#3a2a22', '#7a6050'], head: 'horned', skirt: 'tabard', tab: ['#3a1a18', '#6a2a24'], eyes: '#ff4a2a', cape: { c: ['#3a0e0e', '#7a1c1c'], trim: '#c43a2a' }, bulk: 1.08, scale: 1.12, emblem: '#c43a2a' },
  gorthak: { m: ['#201f26', '#5a5c6a'], c: ['#241c1a', '#3e3028'], t: ['#7a1818', '#e05a3a'], s: ['#a98368', '#bd987a'], torso: 'plate', pauldron: 'skull', head: 'horned', skirt: 'tabard', tab: ['#3a1210', '#74221c'], eyes: '#ff3a1a', cape: { c: ['#2a1a16', '#5a4234'], trim: '#a02820', fur: true }, bulk: 1.18, scale: 1.55, emblem: '#ff4a2a', glowRunes: '#ff4a2a' },
  brute: { m: ['#3a3430', '#7a6c60'], c: ['#4a3a30', '#6e5646'], t: ['#5a3a1a', '#a86a2a'], s: ['#a08068', '#b8957a'], torso: 'bare', harness: true, arms: 'bare', legs: 'cloth', pauldron: 'none', head: 'greathelm', skirt: 'loin', l: ['#2e2218', '#54402c'], bulk: 1.4, bulkLeg: 1.2, scale: 1.28, eyes: '#ff6a2a', bracer: ['#3a3430', '#7a6c60'], boots: true },
  archer: { m: ['#4a3a2a', '#8a6e4a'], c: ['#3a4a2a', '#5a7040'], t: ['#5a3a1a', '#a86a2a'], s: ['#c19a7a', '#d4ac8a'], torso: 'cloth', arms: 'cloth', legs: 'cloth', pauldron: 'none', head: 'hood', vest: ['#5a4228', '#7a5a3a'], bracer: ['#4a3220', '#7a5a38'], boots: true, scale: 0.98, eyes: '#ffb43a' },
  skeleton: { m: ['#6a5a48', '#a89478'], c: ['#6a5a48', '#a89478'], bone: ['#a8a088', '#ece4cc'], torso: 'bone', head: 'skull', eyes: '#5affc8', rust: ['#5a4a3a', '#8a6a4a'], scale: 1.0, crown: false },
  goblin: { m: ['#4a3a2a', '#7a6248'], c: ['#5a4a32', '#8a7050'], t: ['#7a5a1a', '#d4a82a'], s: ['#5c8a32', '#86b552'], l: ['#3a2a1a', '#6a5030'], torso: 'cloth', arms: 'bare', legs: 'bare', head: 'goblin', skirt: 'loin', scale: 0.74, vest: ['#6a4a2a', '#8a6a3a'] },
  imp: { m: ['#3a1a14', '#7a3a2a'], c: ['#5a1a14', '#a8382a'], s: ['#b83a2a', '#e0583a'], l: ['#2a1010', '#4a2018'], torso: 'bare', arms: 'bare', legs: 'bare', head: 'imp', skirt: 'loin', scale: 0.78,
    extra(P, o) { for (const sd of [-1, 1]) { P.spine.c.add(cone(0.12, 0.62, 4), M4(sd * 0.2, 0.52, -0.16, -0.25, 0, -sd * 1.15, 0.35, 1, 1), '#4a1010', '#c8382a'); P.spine.c.add(cyl(0.012, 0.012, 0.5, 4), M4(sd * 0.22, 0.56, -0.16, 0, 0, -sd * 1.0), '#2a0808', '#2a0808'); } P.hips.c.add(cyl(0.012, 0.03, 0.5, 5), M4(0, -0.1, -0.2, -0.9, 0, 0), '#b83a2a', '#e0583a'); P.hips.g.add(cone(0.04, 0.1, 4), M4(0, -0.33, -0.43, -2.0, 0, 0), '#ff8a20', '#ffd050'); } },
  demon: { m: ['#1a0e0e', '#4a2420'], c: ['#240e0c', '#5a1e18'], t: ['#7a2410', '#ff7a2a'], s: ['#5a1a14', '#8a2a1c'], l: ['#1a0a0a', '#3a1610'], torso: 'plate', arms: 'bare', legs: 'bare', pauldron: 'spike', head: 'demon', skirt: 'loin', bulk: 1.25, bulkLeg: 1.15, scale: 2.0, glowRunes: '#ff6a1a',
    extra(P, o) { for (const sd of [-1, 1]) { P.spine.c.add(cone(0.14, 1.3, 4), M4(sd * 0.3, 0.7, -0.22, -0.15, 0, -sd * 1.25, 0.4, 1, 1), '#1a0808', '#6a1c14'); P.spine.c.add(cyl(0.02, 0.025, 1.2, 4), M4(sd * 0.34, 0.76, -0.22, 0, 0, -sd * 1.1), '#0a0404', '#2a0e0a'); } P.spine.g.add(sph(0.05, 6, 5), M4(0, 0.4, 0.14), '#ff7a20', '#ffd060'); } },
  fae: { m: ['#8a82a8', '#e4def4'], c: ['#3a2c58', '#6a52a0'], t: ['#7a5aa8', '#d8a8ff'], s: ['#c8b8d8', '#e0d0ea'], torso: 'plate', pauldron: 'round', head: 'antler', skirt: 'tabard', tab: ['#2a2048', '#5a42a0'], eyes: '#ff9ae8', cape: { c: ['#2a2048', '#6a52a0'], trim: '#e8b8ff' }, scale: 1.08, emblem: '#ff9ae8', slim: true },
  aelindra: { m: ['#cfe8d8', '#ffffff'], c: ['#e8f4ec', '#ffffff'], t: ['#b8e0c8', '#fff3b0'], s: ['#e6d0c0', '#f4e4d6'], torso: 'cloth', arms: 'bare', skirt: 'gown', trimGown: '#fff3b0', head: 'crown', hair: ['#6a9a5a', '#b8e8a0'], hairLong: true, eyes: '#aaffcc', glow: '#fff3b0', scale: 1.55,
    extra(P, o) { for (const sd of [-1, 1]) { P.spine.g.add(cone(0.2, 1.1, 4), M4(sd * 0.26, 0.72, -0.14, -0.1, 0, -sd * 1.2, 0.2, 1, 1), '#aaffcc', '#fff6c8'); P.spine.g.add(cone(0.15, 0.7, 4), M4(sd * 0.22, 0.4, -0.14, -0.1, 0, -sd * 2.0, 0.2, 1, 1), '#d8aaff', '#fff6c8'); } } },
  valerian: { m: ['#8a9cb8', '#e8f0ff'], c: ['#2a3a5a', '#5a78a8'], t: ['#7a9ac8', '#d8ecff'], s: ['#b8c8e0', '#e0ecff'], torso: 'plate', pauldron: 'round', head: 'helm', skirt: 'tabard', tab: ['#1c2842', '#3e5888'], eyes: '#8affff', plume: ['#1a2a4a', '#4a6aa8'], cape: { c: ['#14203a', '#3a5890'], trim: '#a8d0ff', torn: true }, scale: 1.2, bulk: 1.08, emblem: '#a8e8ff', glowRunes: '#9affff' },
  grimbolt: { m: ['#8a6a1a', '#ffd85a'], c: ['#4a2a6a', '#8a52b8'], t: ['#a8791f', '#f6d56e'], s: ['#6e9a3a', '#98c258'], l: ['#3a2a1a', '#6a5030'], torso: 'cloth', arms: 'bare', legs: 'bare', head: 'goblin', skirt: 'loin', scale: 0.95, vest: ['#7a2a8a', '#b04ad0'],
    extra(P, o) { P.head.m.add(cyl(0.12, 0.15, 0.1, 8), M4(0, 0.31, 0), '#a8791f', '#ffd85a'); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; P.head.m.add(cone(0.03, 0.09, 4), M4(Math.cos(a) * 0.125, 0.4, Math.sin(a) * 0.125), '#a8791f', '#ffd85a'); } } },
  death: { m: ['#1a1a22', '#3a3a48'], c: ['#0c0c12', '#202030'], t: ['#a8791f', '#f6d56e'], s: ['#b8b098', '#ece4cc'], bone: ['#a8a088', '#ece4cc'], torso: 'robe', arms: 'bone', skirt: 'robe', head: 'skull', eyes: '#ffe8a0', scale: 1.28, shy: true,
    extra(P, o) { P.head.c.add(sph(0.17, 12, 10), M4(0, 0.15, -0.025, 0, 0, 0, 1, 1.1, 1.1), '#08080c', '#12121a'); P.head.c.add(cone(0.16, 0.3, 8), M4(0, 0.28, -0.17, -1.35, 0, 0, 1, 1, 0.9), '#08080c', '#14141c'); P.head.c.add(cyl(0.2, 0.22, 0.1, 10), M4(0, 0.06, -0.02), '#0c0c12', '#202030'); P.spine.c.add(box(0.5, 0.06, 0.3), M4(0, 0.5, 0), '#0c0c12', '#202030'); } },
  aveline: { m: ['#e8e0d0', '#ffffff'], c: ['#f0e8da', '#ffffff'], t: ['#d8b06a', '#fff0c0'], s: ['#e8c8b0', '#f8e0cc'], torso: 'cloth', arms: 'bare', skirt: 'gown', trimGown: '#e8c880', head: 'bare', hair: ['#3a2418', '#6a4630'], hairLong: true, scale: 0.96, vest: ['#7a8a5a', '#98aa74'] },
  hermit: { m: ['#5a4a3a', '#8a7058'], c: ['#5a4a38', '#86705a'], s: ['#c8a082', '#dab494'], torso: 'robe', skirt: 'robe', head: 'bare', beard: ['#c8c4bc', '#f4f0ea'], hair: ['#c8c4bc', '#f4f0ea'], scale: 0.97 },
  smith: { m: ['#4a4038', '#7a6a5a'], c: ['#6a4a34', '#8a6444'], s: ['#c79a7c', '#dab093'], l: ['#3a2418', '#5a3a28'], torso: 'cloth', arms: 'bare', legs: 'cloth', head: 'bare', hair: ['#5a2a1a', '#8a4a2a'], apron: ['#3a2a1e', '#58402c'], boots: true, bulk: 1.12, scale: 0.98, bracer: ['#3a2a1e', '#58402c'] },
  priest: { m: ['#2a2420', '#4a4038'], c: ['#2c2622', '#4a4038'], s: ['#d4aa8a', '#e4bea0'], torso: 'robe', skirt: 'robe', head: 'bare', bald: true, hair: ['#8a8478', '#bab4a6'], scale: 1.0 },
  boy: { m: ['#6a5a4a', '#9a8268'], c: ['#6a7a4a', '#8a9a62'], s: ['#d8aa8a', '#ecc0a0'], l: ['#4a3426', '#6a5036'], torso: 'cloth', arms: 'cloth', legs: 'cloth', head: 'bare', hair: ['#6a4a2a', '#9a7040'], boots: true, scale: 0.62 },
  fisher: { m: ['#4a5a6a', '#7a8ea0'], c: ['#3a5068', '#5a7898'], s: ['#c79a7c', '#dab093'], l: ['#3a2a1a', '#5a4430'], torso: 'cloth', arms: 'cloth', legs: 'cloth', head: 'hat', vest: ['#5a4630', '#7a6444'], boots: true, scale: 0.98, beard: ['#9a8a7a', '#c4b8a8'] },
  spectre: { m: ['#4a4a70', '#9a9ad0'], c: ['#161628', '#34345a'], s: ['#6a6a90', '#aaaadc'], torso: 'robe', skirt: 'robe', head: 'hood', eyes: '#8affea', scale: 1.1, arms: 'bone', bone: ['#8a8ab0', '#c8c8f0'] },
};

// ---------- cache de geometria por kit ----------
const geoCache = new Map();
function kitGeo(name) {
  let g = geoCache.get(name); if (g) return g;
  const kit = KITS[name]; const P = newParts();
  humanoid(P, { ...kit, m: kit.m || STEEL, c: kit.c || BLUE });
  g = {};
  for (const k of PART) { g[k] = {}; for (const mk of ['m', 'c', 'g']) { const b = P[k][mk]; g[k][mk] = b.pos.length ? b.build() : null; } }
  geoCache.set(name, g); return g;
}

// ---------- capa: tecido simulado em espaço de mundo ----------
// Verlet com passo variável + restrições de distância (estrutura, largura e dobra) + arrasto do ar na normal do tecido (a capa abre ao correr) +
// colisão com esferas do corpo e com o chão. A fileira de cima é presa aos ombros; sem alocação por quadro.
const _cm = new THREE.Matrix4(), _cv = new THREE.Vector3();
// esferas do corpo: [articulação, x, y, z, raio] no espaço local da articulação (m, antes da escala do rig)
const CAPE_BODY = [['spine', 0, 0.40, -0.02, 0.15], ['spine', 0, 0.18, -0.02, 0.17], ['hips', 0, 0.02, -0.01, 0.19],
  ['hR', 0, -0.20, -0.01, 0.13], ['hL', 0, -0.20, -0.01, 0.13], ['hR', 0, -0.38, -0.01, 0.115], ['hL', 0, -0.38, -0.01, 0.115],
  ['kR', 0, -0.20, 0, 0.095], ['kL', 0, -0.20, 0, 0.095]];
let capeSeed = 1;
class Cape {
  constructor(spec, rig, width = 0.5, len = 0.95) {
    this.rig = rig; this.rows = 9; this.cols = 5; this.width = width; this.len = len; this.spec = spec;
    const R = this.rows, C = this.cols, n = R * C;
    this.pos = new Float32Array(n * 3);                          // posição no espaço local da raiz (é o que vai para a malha)
    this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3);   // mundo: atual e anterior
    this.anc = new Float32Array(C * 3);                          // âncoras nos ombros (mundo)
    this.sph = new Float32Array(CAPE_BODY.length * 4);           // esferas do corpo (mundo): x, y, z, raio
    this.cen = new THREE.Vector3(); this.ready = false; this.dtPrev = 1 / 60;
    this.t = (capeSeed++ * 3.7) % 10;                            // fase do vento: determinística
    this.useArgs = false;                                        // true = usa a velocidade passada em update() como vento (folha de contato, onde o personagem não sai do lugar)
    this.ground = null;                                          // (x, z) => altura do chão; o dono (jogador) define
    const geo = new THREE.BufferGeometry(); const colA = new Float32Array(n * 3), idx = [];
    const c0 = col(spec.c[1]), c1 = col(spec.c[0]), ct = col(spec.trim || '#fff'), tmp = new THREE.Color();
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const i = r * C + c, t = r / (R - 1);
      tmp.copy(c0).lerp(c1, t); if (spec.trim && r >= R - 1) tmp.copy(ct);
      const edge = (c === 0 || c === C - 1) ? 0.9 : 1.0;
      colA[i * 3] = tmp.r * edge; colA[i * 3 + 1] = tmp.g * edge; colA[i * 3 + 2] = tmp.b * edge;
    }
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < C - 1; c++) { const a = r * C + c, b = a + 1, d = a + C, e = d + 1; idx.push(a, d, b, b, d, e); }
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(colA, 3)); geo.setIndex(idx);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.4, -0.4), 2.2);
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
    rimify(this.mat);
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false; rig.root.add(this.mesh);
  }
  // âncoras (ombros) e esferas do corpo em coordenadas de mundo, a partir das articulações já posicionadas
  _frame(S) {
    const j = this.rig.j, C = this.cols, W = this.width, sm = j.spine.matrixWorld;
    for (let c = 0; c < C; c++) {
      _cv.set((c / (C - 1) - 0.5) * W, 0.5, -0.13).applyMatrix4(sm);
      this.anc[c * 3] = _cv.x; this.anc[c * 3 + 1] = _cv.y; this.anc[c * 3 + 2] = _cv.z;
    }
    for (let k = 0; k < CAPE_BODY.length; k++) {
      const b = CAPE_BODY[k]; _cv.set(b[1], b[2], b[3]).applyMatrix4(j[b[0]].matrixWorld);
      this.sph[k * 4] = _cv.x; this.sph[k * 4 + 1] = _cv.y; this.sph[k * 4 + 2] = _cv.z; this.sph[k * 4 + 3] = (b[4] + 0.02) * S;
    }
  }
  // pendura a capa reta atrás do corpo e a assenta
  _reset(S) {
    const R = this.rows, C = this.cols, p = this.p, q = this.q, e = this.rig.root.matrixWorld.elements;
    const bx = -e[8], bz = -e[10], bl = Math.hypot(bx, bz) || 1;       // "para trás" do personagem (eixo Z local negativo), no plano do chão
    const seg = this.len / (R - 1) * S;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const i = (r * C + c) * 3, u = c / (C - 1) - 0.5, k = r / (R - 1), sp = 1 + k * 0.28;
      const lat = u * this.width * (sp - 1) * S;                          // a capa alarga para baixo: desloca ao longo do eixo X local
      p[i] = this.anc[c * 3] + bx / bl * 0.05 * r * S + lat * e[0];
      p[i + 1] = this.anc[c * 3 + 1] - r * seg;
      p[i + 2] = this.anc[c * 3 + 2] + bz / bl * 0.05 * r * S + lat * e[2];
      q[i] = p[i]; q[i + 1] = p[i + 1]; q[i + 2] = p[i + 2];
    }
    for (let it = 0; it < 24; it++) this._solve(S, it >= 20);
    for (let i = 0; i < p.length; i++) this.q[i] = p[i];
    this.ready = true;
  }
  _link(a, b, rest, wa, wb) {
    const p = this.p, ia = a * 3, ib = b * 3, dx = p[ib] - p[ia], dy = p[ib + 1] - p[ia + 1], dz = p[ib + 2] - p[ia + 2];
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l < 1e-6) return;
    const f = (l - rest) / l; p[ia] += dx * f * wa; p[ia + 1] += dy * f * wa; p[ia + 2] += dz * f * wa; p[ib] -= dx * f * wb; p[ib + 1] -= dy * f * wb; p[ib + 2] -= dz * f * wb;
  }
  // uma passada de restrições + colisões (a fileira 0 é fixa nas âncoras)
  _solve(S, collide) {
    const R = this.rows, C = this.cols, p = this.p, seg = this.len / (R - 1) * S;
    for (let c = 0; c < C; c++) { const i = c * 3; p[i] = this.anc[i]; p[i + 1] = this.anc[i + 1]; p[i + 2] = this.anc[i + 2]; }
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < C; c++) this._link(r * C + c, (r + 1) * C + c, seg, r === 0 ? 0 : 0.5, r === 0 ? 1 : 0.5);                 // estrutura (comprimento)
    for (let r = 1; r < R; r++) { const rest = this.width * (1 + 0.28 * r / (R - 1)) / (C - 1) * S; for (let c = 0; c < C - 1; c++) this._link(r * C + c, r * C + c + 1, rest, 0.5, 0.5); }  // largura
    for (let r = 0; r < R - 2; r++) for (let c = 0; c < C; c++) this._link(r * C + c, (r + 2) * C + c, seg * 2 * 0.985, r === 0 ? 0 : 0.15, r === 0 ? 0.3 : 0.15); // dobra (evita quinas)
    if (!collide) return;
    const sph = this.sph, ns = CAPE_BODY.length, gy0 = this.rig.root.position.y + 0.55 * S;
    for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) {
      const i = (r * C + c) * 3;
      for (let k = 0; k < ns; k++) {
        const dx = p[i] - sph[k * 4], dy = p[i + 1] - sph[k * 4 + 1], dz = p[i + 2] - sph[k * 4 + 2], rr = sph[k * 4 + 3], d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1e-4, f = rr / d; p[i] = sph[k * 4] + dx * f; p[i + 1] = sph[k * 4 + 1] + dy * f; p[i + 2] = sph[k * 4 + 2] + dz * f; }
      }
      if (this.ground && p[i + 1] < gy0) { const gy = this.ground(p[i], p[i + 2]) + 0.03; if (p[i + 1] < gy) { p[i + 1] = gy; this.q[i] += (p[i] - this.q[i]) * 0.5; this.q[i + 2] += (p[i + 2] - this.q[i + 2]) * 0.5; } }  // chão com atrito
    }
  }
  update(dt, vx, vz, vy) {
    // vx, vz, vy: velocidade no espaço local do personagem (x esquerda, z frente) — só usadas com useArgs (a física real usa o movimento de mundo)
    if (!(dt > 0)) return;
    const rig = this.rig, root = rig.root;
    const S = rig.scale, R = this.rows, C = this.cols, p = this.p, q = this.q;
    dt = Math.min(dt, 1 / 30); this.t += dt;
    root.updateWorldMatrix(true, true);
    this._frame(S);
    const ox = this.cen.x, oy = this.cen.y, oz = this.cen.z;
    this.cen.set(this.anc[6], this.anc[7], this.anc[8]);                 // âncora central
    if (!this.ready || Math.hypot(this.cen.x - ox, this.cen.y - oy, this.cen.z - oz) > 2 * S) this._reset(S);
    // ar: vento suave + (opcional) vento virtual de uma corrida em que o personagem não sai do lugar
    const t = this.t, e = root.matrixWorld.elements;
    let wx = Math.sin(t * 0.9) * 0.45 + Math.sin(t * 2.3) * 0.2, wy = 0, wz = Math.cos(t * 0.7) * 0.35;
    if (this.useArgs) { wx -= vx * e[0] + vy * e[4] + vz * e[8]; wy -= vx * e[1] + vy * e[5] + vz * e[9]; wz -= vx * e[2] + vy * e[6] + vz * e[10]; }
    const g = 9.8 * S, kn = 3.2, kt = 0.3, damp = Math.pow(0.994, dt * 60), ratio = dt / this.dtPrev, idt = 1 / this.dtPrev;
    for (let r = 1; r < R; r++) {
      const rU = (r - 1) * C, rD = Math.min(R - 1, r + 1) * C;
      for (let c = 0; c < C; c++) {
        const i = (r * C + c) * 3, a = (rU + c) * 3, b = (rD + c) * 3, cl = (r * C + Math.max(0, c - 1)) * 3, cr = (r * C + Math.min(C - 1, c + 1)) * 3;
        const lx = p[b] - p[a], ly = p[b + 1] - p[a + 1], lz = p[b + 2] - p[a + 2], hx = p[cr] - p[cl], hy = p[cr + 1] - p[cl + 1], hz = p[cr + 2] - p[cl + 2];
        let nx = hy * lz - hz * ly, ny = hz * lx - hx * lz, nz = hx * ly - hy * lx; const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        const fl = Math.sin(t * 3.1 + r * 0.9 + c * 1.7) * 0.3 * (r / (R - 1));
        const vxp = (p[i] - q[i]) * idt, vyp = (p[i + 1] - q[i + 1]) * idt, vzp = (p[i + 2] - q[i + 2]) * idt;
        const rx = clamp(wx + fl - vxp, -9, 9), ry = clamp(wy - vyp, -3.5, 3.5), rz = clamp(wz + fl * 0.5 - vzp, -9, 9), dn = rx * nx + ry * ny + rz * nz;   // ar relativo limitado: em queda livre a capa não vira paraquedas
        const ax = kn * dn * nx + kt * (rx - dn * nx), ay = -g + kn * dn * ny + kt * (ry - dn * ny), az = kn * dn * nz + kt * (rz - dn * nz);
        const nxp = p[i] + (p[i] - q[i]) * damp * ratio + ax * dt * dt, nyp = p[i + 1] + (p[i + 1] - q[i + 1]) * damp * ratio + ay * dt * dt, nzp = p[i + 2] + (p[i + 2] - q[i + 2]) * damp * ratio + az * dt * dt;
        q[i] = p[i]; q[i + 1] = p[i + 1]; q[i + 2] = p[i + 2]; p[i] = nxp; p[i + 1] = nyp; p[i + 2] = nzp;
      }
    }
    for (let it = 0; it < 5; it++) this._solve(S, it >= 2);
    this.dtPrev = dt;
    // mundo -> espaço local da raiz (a malha é filha da raiz)
    _cm.copy(root.matrixWorld).invert();
    const pos = this.pos;
    for (let i = 0; i < R * C * 3; i += 3) { _cv.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(_cm); pos[i] = _cv.x; pos[i + 1] = _cv.y; pos[i + 2] = _cv.z; }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

// ---------- Rig ----------
const _S = new THREE.Vector3(), _P = new THREE.Vector3(), _A = new THREE.Vector3(), _E = new THREE.Vector3(), _U = new THREE.Vector3(), _F = new THREE.Vector3(), _Q = new THREE.Vector3();
export class Rig {
  constructor(kitName, opts = {}) {
    const kit = KITS[kitName]; if (!kit) throw new Error('kit desconhecido: ' + kitName);
    this.kitName = kitName; this.kit = kit;
    this.root = new THREE.Group(); this.root.rotation.order = 'YXZ';
    this.j = {}; this.mats = []; this.parts = [];
    this.scale = (opts.scale ?? 1) * (kit.scale || 1);
    const mk = (name, parent, x, y, z, order) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = order; parent.add(g); this.j[name] = g; return g; };
    const D = DIM;
    mk('hips', this.root, 0, D.hipY, 0, 'YXZ'); mk('spine', this.j.hips, 0, D.spineY, 0, 'YXZ'); mk('head', this.j.spine, 0, D.neckY, 0, 'YXZ');
    mk('sR', this.j.spine, -D.shX * (kit.bulk || 1), D.shY, 0, 'XZY'); mk('sL', this.j.spine, D.shX * (kit.bulk || 1), D.shY, 0, 'XZY');
    mk('eR', this.j.sR, 0, -D.uArm, 0, 'XYZ'); mk('eL', this.j.sL, 0, -D.uArm, 0, 'XYZ');
    mk('hR', this.j.hips, -D.hipX * (kit.bulk ? 1 + (kit.bulk - 1) * 0.5 : 1), -0.02, 0, 'XZY'); mk('hL', this.j.hips, D.hipX * (kit.bulk ? 1 + (kit.bulk - 1) * 0.5 : 1), -0.02, 0, 'XZY');
    mk('kR', this.j.hR, 0, -D.thigh, 0, 'XYZ'); mk('kL', this.j.hL, 0, -D.thigh, 0, 'XYZ');
    mk('fR', this.j.kR, 0, -D.shin, 0, 'XYZ'); mk('fL', this.j.kL, 0, -D.shin, 0, 'XYZ');
    this.handR = new THREE.Group(); this.handR.position.set(0, -D.fArm - 0.02, 0); this.j.eR.add(this.handR);
    this.handL = new THREE.Group(); this.handL.position.set(0, -D.fArm - 0.02, 0); this.j.eL.add(this.handL);
    this.wpnR = new THREE.Group(); this.wpnR.rotation.order = 'ZYX'; this.handR.add(this.wpnR);
    this.wpnL = new THREE.Group(); this.wpnL.rotation.order = 'ZYX'; this.handL.add(this.wpnL);
    this.back = new THREE.Group(); this.back.position.set(0, 0.3, -0.17); this.j.spine.add(this.back);
    this.root.scale.setScalar(this.scale);
    // materiais próprios (permitem piscar ao receber dano)
    const geo = kitGeo(kitName);
    const mMetal = rimify(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: kit.metalness ?? 0.5, roughness: kit.rough ?? 0.42 }));
    const mCloth = rimify(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.82 }));
    mMetal.emissive = new THREE.Color(0, 0, 0); mCloth.emissive = new THREE.Color(0, 0, 0);
    this.mats.push(mMetal, mCloth);
    this.matMetal = mMetal; this.matCloth = mCloth;
    const parentOf = { handR: this.handR, handL: this.handL };
    for (const k of PART) {
      const target = parentOf[k] || this.j[k]; const gg = geo[k];
      for (const [mk2, mat] of [['m', mMetal], ['c', mCloth], ['g', glowMat]]) {
        if (!gg[mk2]) continue;
        const mesh = new THREE.Mesh(gg[mk2], mat); mesh.castShadow = mk2 !== 'g'; mesh.receiveShadow = false; target.add(mesh); this.parts.push(mesh);
      }
    }
    if (kit.cape) { this.cape = new Cape(kit.cape, this, 0.46 * (kit.bulk || 1), kit.cape.torn ? 1.05 : 0.95); }
    this.pose = makePose();
    this.vel = new THREE.Vector3(); this.flashT = 0; this.flashCol = new THREE.Color(1, 1, 1);
    this.ghost = !!opts.ghost; this.opacity = 1;
    if (this.ghost) this.setOpacity(opts.opacity ?? 0.5);
    this.tint = null;
  }
  setOpacity(o) {
    this.opacity = o;
    for (const m of this.mats) { m.transparent = o < 0.999; m.opacity = o; m.depthWrite = o > 0.7; }
    if (this.cape) { this.cape.mat.transparent = o < 0.999; this.cape.mat.opacity = o; }
    this.root.traverse((c) => { if (c.isMesh && c.material === glowMat) c.visible = o > 0.05; });
  }
  // aplica a pose às articulações
  apply(p = this.pose) {
    const j = this.j;
    j.hips.position.y = DIM.hipY + p.hy; j.hips.position.z = p.hz;
    for (const n of JOINTS) { const r = p[n], o = j[n]; o.rotation.set(r[0], r[1], r[2]); }
    this.wpnR.rotation.z = p.wr; this.wpnL.rotation.z = p.wl;
  }
  flash(r, g, b, t = 0.12) { this.flashT = t; this.flashCol.setRGB(r, g, b); this.flashMax = t; }
  update(dt) {
    if (this.flashT > 0) {
      this.flashT -= dt; const k = Math.max(0, this.flashT / (this.flashMax || 0.12));
      for (const m of this.mats) m.emissive.copy(this.flashCol).multiplyScalar(k * 0.9);
    }
  }
  // movimento da capa (velocidade em espaço local do personagem)
  updateCape(dt, vxLocal, vzLocal, vy) { if (this.cape) this.cape.update(dt, vxLocal, vzLocal, vy); }
  // IK do braço esquerdo: leva a mão até a 2ª empunhadura da arma de duas mãos (equipped.grip2 = {obj, z0, z1}); w = peso 0..1.
  // Chamar depois de apply() e de qualquer ajuste de raiz. Resolve ombro (X·Z·Y) e cotovelo em forma fechada, sem alocar.
  reachGrip(w = 1) {
    const g = this.equipped && this.equipped.grip2; if (!g || w <= 0) return;
    const { spine, sL, eL } = this.j, L1 = DIM.uArm, L2 = DIM.fArm + 0.02;
    g.obj.updateWorldMatrix(true, false); sL.updateWorldMatrix(true, false);
    _P.setFromMatrixPosition(sL.matrixWorld); g.obj.worldToLocal(_P);              // ombro esquerdo no espaço da arma
    _P.set(0, 0, clamp(_P.z, g.z0, g.z1)).applyMatrix4(g.obj.matrixWorld);         // ponto do cabo mais próximo do ombro
    spine.worldToLocal(_P);                                                         // alvo no espaço do tronco
    _S.copy(sL.position); _A.subVectors(_P, _S);                                   // ombro -> alvo
    let d = _A.length(); if (d < 1e-4) return; _A.multiplyScalar(1 / d); d = Math.min(d, (L1 + L2) * 0.998);
    const x = (d * d + L1 * L1 - L2 * L2) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
    _Q.set(0.6, -1, -0.25); _Q.addScaledVector(_A, -_Q.dot(_A)).normalize();      // cotovelo aponta para baixo e para fora
    _E.copy(_S).addScaledVector(_A, x).addScaledVector(_Q, h);                      // posição do cotovelo
    _U.subVectors(_E, _S).normalize();                                              // braço
    _F.copy(_S).addScaledVector(_A, d).sub(_E).normalize();                         // antebraço
    const phi = Math.asin(clamp(_U.x, -1, 1)), th = Math.atan2(-_U.z, -_U.y);       // u = Rx(th)·Rz(phi)·(0,-1,0)
    const cs = Math.cos(th), sn = Math.sin(th), cp = Math.cos(phi), sp = Math.sin(phi);
    const y1 = _F.y * cs + _F.z * sn, z1 = -_F.y * sn + _F.z * cs;                  // Rx(-th)·f
    const gx = _F.x * cp + y1 * sp, gy = -_F.x * sp + y1 * cp, r = Math.hypot(gx, z1); // Rz(-phi)·(...)
    const tw = r > 1e-4 ? Math.atan2(gx, z1) : 0, bend = Math.atan2(r, -gy);       // torção do braço põe o antebraço no plano do cotovelo
    sL.rotation.set(lerp(sL.rotation.x, th, w), lerp(sL.rotation.y, tw, w), lerp(sL.rotation.z, phi, w));
    eL.rotation.set(lerp(eL.rotation.x, -bend, w), lerp(eL.rotation.y, 0, w), lerp(eL.rotation.z, 0, w));
  }
  setVisible(v) { this.root.visible = v; }
  dispose() { for (const m of this.mats) m.dispose(); if (this.cape) { this.cape.mesh.geometry.dispose(); this.cape.mat.dispose(); } }
}
