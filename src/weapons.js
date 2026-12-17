// Armas: modelos 3D procedurais + golpes (poses-chave, janelas de acerto, alcance).
import * as THREE from 'three';
import { Builder, M4 } from './flora.js';
import { cyl, cone, box, sph, tor, glowMat, rimify } from './rig.js';
import { compileKF, readyFrom, holdPose, R, Lf, E, Hp, Kn, Ft, Sp } from './anim.js';
import { makePose } from './rig.js';

// ------------- materiais compartilhados -------------
const metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.88, roughness: 0.3 });
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.0, roughness: 0.78 });
const gem = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
gem.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 2.6;'); };
gem.customProgramCacheKey = () => 'gem26';
rimify(metal); rimify(cloth);

// matriz: geometria (x=largura, y=comprimento, z=espessura) -> arma (Y=largura, Z=comprimento, X=espessura)
const ALZ = (x = 0, y = 0, z = 0) => new THREE.Matrix4().set(0, 0, 1, x, 1, 0, 0, y, 0, 1, 0, z, 0, 0, 0, 1);
function bladeShape(len, w, tipFrac = 0.1, curve = 0, belly = 0) {
  const s = new THREE.Shape(); const h = w / 2;
  s.moveTo(-h, 0); s.lineTo(h, 0);
  s.lineTo(h * (1 + belly), len * (1 - tipFrac * 2.2));
  s.quadraticCurveTo(h * 0.7 + curve, len * 0.96, curve, len);
  s.lineTo(-h * (1 + belly) * 0.9 + curve * 0.2, len * (1 - tipFrac * 2.4));
  s.lineTo(-h, 0);
  return s;
}
function blade(len, w, t, o = {}) {
  const g = new THREE.ExtrudeGeometry(bladeShape(len, w, o.tip ?? 0.09, o.curve ?? 0, o.belly ?? 0), { depth: t, bevelEnabled: false, steps: 1 });
  g.translate(0, 0, -t / 2); return g;
}
const GOLD = ['#9a6c1c', '#f6d56e'], STEEL = ['#8c98ac', '#f2f6ff'], DSTEEL = ['#3e4656', '#a8b4c8'], LEATH = ['#2a1a12', '#5a3a28'], WOOD = ['#3a2616', '#7a5232'], IRON = ['#25252d', '#6a6a78'];

function finish(B, extra = {}) {
  const grp = new THREE.Group();
  for (const [k, mat] of [['m', metal], ['c', cloth], ['g', glowMat], ['e', gem]]) {
    const b = B[k]; if (!b || !b.pos.length) continue;
    const mesh = new THREE.Mesh(b.build(), mat); mesh.castShadow = k !== 'g' && k !== 'e'; grp.add(mesh);
  }
  Object.assign(grp.userData, extra); return grp;
}
const newB = () => ({ m: new Builder(), c: new Builder(), g: new Builder(), e: new Builder() });
const alongZ = (rt, rb, len, seg = 8) => ({ geo: cyl(rt, rb, len, seg), rot: Math.PI / 2 });

// ------------- modelos -------------
function addCyl(b, rt, rb, len, z, lo, hi, seg = 8, x = 0, y = 0) { b.add(cyl(rt, rb, len, seg), M4(x, y, z, Math.PI / 2, 0, 0), lo, hi, 0.05); }
function addCone(b, r, len, x, y, z, rx, ry, lo, hi, seg = 6) { b.add(cone(r, len, seg), M4(x, y, z, rx, ry, 0), lo, hi, 0.05); }

const MESH = {
  espada(style) { // style 'legion': a mesma espada em ferro escuro, sem ouro e com a joia em brasa (arma dos soldados da Legião)
    const L = style === 'legion', GD = L ? IRON : GOLD, BL = L ? DSTEEL : STEEL;
    const B = newB();
    addCyl(B.c, 0.017, 0.017, 0.25, 0, LEATH[0], LEATH[1], 8);
    for (let i = 0; i < 5; i++) B.m.add(tor(0.019, 0.004, 4, 8), M4(0, 0, -0.09 + i * 0.045), GD[0], GD[1]);
    B.m.add(sph(0.03, 8, 6), M4(0, 0, -0.145), GD[0], GD[1]); B.e.add(sph(0.014, 6, 5), M4(0, 0, -0.172), L ? '#ff5a2a' : '#58c8ff', L ? '#ffd0a0' : '#c8f0ff');
    B.m.add(box(0.03, 0.3, 0.034), M4(0, 0, 0.13), GD[0], GD[1]);
    for (const sd of [-1, 1]) {
      addCone(B.m, 0.018, 0.13, 0, sd * 0.165, 0.18, Math.PI / 2 - sd * 0.55, 0, GD[0], GD[1]);
      addCone(B.m, 0.012, 0.09, 0, sd * 0.2, 0.15, Math.PI / 2 - sd * 0.95, 0, GD[0], GD[1]);
    }
    B.m.add(blade(0.82, 0.062, 0.012, { tip: 0.1 }), ALZ(0, 0, 0.145).clone().setPosition(0, 0, 0.145), BL[0], BL[1], 0.03);
    B.m.add(box(0.016, 0.014, 0.58), M4(0, 0, 0.46), '#5a6678', '#7a8aa0', 0.02);
    return finish(B, { tip: 0.97, base: 0.3, len: 0.97 });
  },
  montante() {
    const B = newB();
    addCyl(B.c, 0.02, 0.02, 0.36, -0.02, LEATH[0], LEATH[1], 8);
    B.m.add(sph(0.045, 8, 6), M4(0, 0, -0.22), '#4a4030', '#a89870'); B.e.add(sph(0.018, 6, 5), M4(0, 0, -0.262), '#58c8ff', '#c8f0ff');
    B.m.add(box(0.04, 0.4, 0.05), M4(0, 0, 0.17), '#3a3a46', '#8a8a9a');
    for (const sd of [-1, 1]) addCone(B.m, 0.026, 0.12, 0, sd * 0.215, 0.14, Math.PI / 2 + sd * 0.7, 0, '#3a3a46', '#8a8a9a');
    B.m.add(blade(1.38, 0.1, 0.018, { tip: 0.08 }), ALZ().clone().setPosition(0, 0, 0.19), DSTEEL[0], DSTEEL[1], 0.03);
    for (let i = 0; i < 6; i++) B.e.add(box(0.02, 0.012, 0.07), M4(0, 0, 0.36 + i * 0.17), '#3a9aff', '#9ae4ff');
    B.m.add(box(0.022, 0.016, 1.0), M4(0, 0, 0.7), '#2a303c', '#4a5668', 0.02);
    return finish(B, { tip: 1.55, base: 0.55, len: 1.55 });
  },
  lanca() {
    const B = newB();
    addCyl(B.c, 0.02, 0.02, 2.0, 0.35, WOOD[0], WOOD[1], 8);
    for (let i = 0; i < 4; i++) B.m.add(tor(0.022, 0.006, 4, 8), M4(0, 0, -0.1 + i * 0.5), '#3a3a46', '#8a8a9a');
    B.m.add(cone(0.028, 0.1, 6), M4(0, 0, -0.68, -Math.PI / 2, 0, 0), '#3a3a46', '#8a8a9a');
    B.m.add(blade(0.38, 0.085, 0.014, { tip: 0.2, belly: 0.25 }), ALZ().clone().setPosition(0, 0, 1.33), STEEL[0], STEEL[1], 0.03);
    B.m.add(cyl(0.032, 0.026, 0.12, 8), M4(0, 0, 1.3, Math.PI / 2, 0, 0), '#3a3a46', '#8a8a9a');
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; B.c.add(cone(0.018, 0.22, 4), M4(Math.cos(a) * 0.035, Math.sin(a) * 0.035, 1.19, Math.PI / 2 + Math.sin(a) * 0.55, 0, 0), '#08080c', '#2a2a38'); }
    return finish(B, { tip: 1.72, base: 1.1, len: 1.72 });
  },
  adaga() {
    const B = newB();
    addCyl(B.c, 0.015, 0.015, 0.14, 0, LEATH[0], LEATH[1], 7);
    B.m.add(sph(0.022, 6, 5), M4(0, 0, -0.085), '#5a1a1a', '#c04040');
    B.m.add(box(0.022, 0.1, 0.024), M4(0, 0, 0.08), '#4a4a58', '#9a9aaa');
    B.m.add(blade(0.34, 0.05, 0.01, { tip: 0.14, curve: 0.03, belly: 0.1 }), ALZ().clone().setPosition(0, 0, 0.09), '#aab4c4', '#f6f8ff', 0.03);
    B.e.add(box(0.004, 0.006, 0.28), M4(0.006, -0.02, 0.26), '#ff2a2a', '#ff8a6a');
    return finish(B, { tip: 0.42, base: 0.15, len: 0.42 });
  },
  martelo() {
    const B = newB();
    addCyl(B.c, 0.024, 0.024, 1.28, 0.25, WOOD[0], WOOD[1], 8);
    for (let i = 0; i < 5; i++) B.m.add(tor(0.027, 0.006, 4, 8), M4(0, 0, -0.1 + i * 0.12), '#2a2a34', '#7a7a88');
    B.m.add(sph(0.04, 6, 5), M4(0, 0, -0.4), '#4a4030', '#a89870');
    B.m.add(box(0.15, 0.38, 0.17), M4(0, 0, 0.98), '#3e4656', '#a8b4c8');
    for (const sd of [-1, 1]) { B.m.add(box(0.17, 0.05, 0.2), M4(0, sd * 0.14, 0.98), GOLD[0], GOLD[1]); B.m.add(box(0.12, 0.04, 0.14), M4(0, sd * 0.21, 0.98), '#2a303c', '#8a96aa'); }
    B.m.add(cone(0.05, 0.18, 6), M4(0, 0, 1.17, Math.PI / 2 * 0 - 0, 0, 0), '#3e4656', '#a8b4c8');
    B.e.add(box(0.008, 0.2, 0.03), M4(0.078, 0, 0.98), '#ffe56a', '#fff6c0'); B.e.add(box(0.008, 0.2, 0.03), M4(-0.078, 0, 0.98), '#ffe56a', '#fff6c0');
    return finish(B, { tip: 1.12, base: 0.84, len: 1.15 });
  },
  arco() { // Arco de Luar: arco recurvo de prata-lunar. Vertical (Y), disparado para +Z; o cabo fica na origem (mão esquerda) e os braços se curvam
    // para trás (−Z, para o arqueiro), onde passa a corda. userData.H = meia-altura; userData.z0 = profundidade das pontas (a corda repousa nelas).
    const B = newB(), H = 0.6, Z0 = -0.12, N = 22, LO = new THREE.Color('#a9b5d2'), HI = new THREE.Color('#f2f6ff');
    const zAt = (u) => { const a = Math.abs(u); return -0.25 * a * a + (a > 0.8 ? 0.13 * Math.pow((a - 0.8) / 0.2, 2) : 0); };      // curva dos braços, u em [-1, 1]; recurva nas pontas
    const rAt = (u) => 0.012 + 0.03 * Math.pow(1 - Math.abs(u), 0.8);                                                                // afina do cabo para as pontas
    for (let i = 0; i < 2 * N; i++) {
      const u0 = i / N - 1, u1 = (i + 1) / N - 1, y0 = u0 * H, y1 = u1 * H, z0 = zAt(u0), z1 = zAt(u1), len = Math.hypot(y1 - y0, z1 - z0), ang = Math.atan2(z1 - z0, y1 - y0);
      if (Math.abs(u0 + u1) < 0.2) continue;                                                                                          // o miolo é o cabo (couro), mais abaixo
      const cc = LO.clone().lerp(HI, Math.abs(u0 + u1) / 2);                                                                        // mais claro nas pontas; cor única por segmento (sem faixas)
      B.m.add(cyl(rAt(u1), rAt(u0), len * 1.02, 6), M4(0, (y0 + y1) / 2, (z0 + z1) / 2, ang, 0, 0), cc, cc, 0.02);
      if (Math.abs(u0) > 0.16 && Math.abs(u0) < 0.88) B.g.add(cyl(0.0055, 0.0055, len * 1.02, 4), M4(0, (y0 + y1) / 2, (z0 + z1) / 2 + rAt(u0) * 0.78, ang, 0, 0), '#9fd6ff', '#dff2ff', 0);      // filete de luz na face
    }
    B.c.add(cyl(0.04, 0.04, 0.2, 8), M4(0, 0, 0), LEATH[0], LEATH[1]);                                                               // cabo de couro
    for (let i = 0; i < 4; i++) B.c.add(tor(0.0415, 0.005, 4, 10), M4(0, -0.075 + i * 0.05, 0, Math.PI / 2, 0, 0), '#4a3220', '#7a5436');
    for (const sd of [-1, 1]) B.m.add(tor(0.046, 0.011, 5, 12), M4(0, sd * 0.115, 0, Math.PI / 2, 0, 0), GOLD[0], GOLD[1]);
    B.m.add(box(0.05, 0.05, 0.05), M4(0, 0, 0.045), STEEL[0], STEEL[1]);                                                              // janela do cabo (onde a flecha repousa)
    B.e.add(sph(0.02, 6, 5), M4(0, 0.17, 0.035), '#9fe0ff', '#ffffff');                                                               // joia da lua
    for (const sd of [-1, 1]) B.e.add(sph(0.018, 6, 5), M4(0, sd * H, Z0), '#bfe4ff', '#ffffff');                                     // pontas luminosas (a corda prende aqui)
    return finish(B, { tip: 0.6, base: -0.6, len: 1.2, H, z0: Z0 });
  },
  flecha(style) { // flecha de luz (style 'brasa': a flecha em brasa dos arqueiros da Legião); eixo +Z, ponta em 0.7, cauda em -0.2
    const E_ = style === 'brasa', B = newB();
    addCyl(B.g, 0.0065, 0.0065, 0.76, 0.18, E_ ? '#ff8a3a' : '#8fcfff', E_ ? '#ffd08a' : '#e6f5ff', 5);
    B.e.add(cone(0.022, 0.12, 5), M4(0, 0, 0.64, Math.PI / 2, 0, 0), E_ ? '#ffb070' : '#cfeaff', E_ ? '#fff0d0' : '#ffffff');
    B.e.add(sph(0.011, 5, 4), M4(0, 0, -0.205), E_ ? '#ffb070' : '#bfe4ff', '#ffffff');
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; B.g.add(box(0.002, 0.036, 0.13), M4(Math.cos(a) * 0.02, Math.sin(a) * 0.02, -0.12, 0, 0, a), E_ ? '#a03c14' : '#5f95d8', E_ ? '#ff9a50' : '#a8d4ff', 0); }
    return finish(B, { tip: 0.7, base: -0.2, len: 0.8 });
  },
  escudo(style) { // placa voltada para +Z; centro em (0,0,0). style 'legion': ferro negro, face carmesim e espetos no lugar do cervo
    const L = style === 'legion', RIM = L ? IRON : GOLD;
    const B = newB();
    const sh = new THREE.Shape(); sh.moveTo(-0.22, 0.28); sh.quadraticCurveTo(0, 0.33, 0.22, 0.28); sh.lineTo(0.23, 0.02); sh.quadraticCurveTo(0.2, -0.22, 0, -0.38); sh.quadraticCurveTo(-0.2, -0.22, -0.23, 0.02); sh.lineTo(-0.22, 0.28);
    const rim = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }); rim.translate(0, 0, -0.03);
    B.m.add(rim, M4(0, 0, 0), RIM[0], RIM[1], 0.03);
    const inner = new THREE.Shape(); const k = 0.88;
    inner.moveTo(-0.22 * k, 0.28 * k); inner.quadraticCurveTo(0, 0.33 * k, 0.22 * k, 0.28 * k); inner.lineTo(0.23 * k, 0.02); inner.quadraticCurveTo(0.2 * k, -0.2 * k, 0, -0.35 * k); inner.quadraticCurveTo(-0.2 * k, -0.2 * k, -0.23 * k, 0.02); inner.lineTo(-0.22 * k, 0.28 * k);
    const face = new THREE.ExtrudeGeometry(inner, { depth: 0.012, bevelEnabled: false }); face.translate(0, 0, 0.0);
    B.m.add(face, M4(0, 0, 0.002), L ? '#4a0e0e' : '#1c3a72', L ? '#8a2a22' : '#3d68b8', 0.04);
    if (L) { // bossa de ferro cercada por seis espetos
      B.m.add(sph(0.055, 8, 6), M4(0, 0.02, 0.03, 0, 0, 0, 1, 1, 0.7), IRON[0], IRON[1]);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.26; B.m.add(cone(0.017, 0.085, 5), M4(Math.cos(a) * 0.12, 0.02 + Math.sin(a) * 0.12, 0.04, Math.PI / 2, 0, 0), IRON[0], IRON[1]); }
    } else {
      B.m.add(sph(0.05, 8, 6), M4(0, 0.02, 0.03, 0, 0, 0, 1, 1, 0.6), GOLD[0], GOLD[1]);
      // cervo (emblema)
      B.m.add(cone(0.02, 0.14, 5), M4(0, -0.1, 0.03, Math.PI, 0, 0, 1, 1, 0.5), GOLD[0], GOLD[1]);
      for (const sd of [-1, 1]) { B.m.add(cyl(0.008, 0.012, 0.15, 5), M4(sd * 0.05, 0.12, 0.03, 0, 0, -sd * 0.4, 1, 1, 0.6), GOLD[0], GOLD[1]); B.m.add(cyl(0.006, 0.008, 0.09, 5), M4(sd * 0.1, 0.17, 0.03, 0, 0, -sd * 0.9, 1, 1, 0.6), GOLD[0], GOLD[1]); }
    }
    B.c.add(box(0.05, 0.3, 0.02), M4(0, 0, -0.045), LEATH[0], LEATH[1]);
    return finish(B, { len: 0.7 });
  },
};

// ------------- definições -------------
const K = (t, p, e) => [t, p, e];
const ready = {
  espada: { sR: R(0.3, 0.25), eR: E(1.1), sL: Lf(0.55, 0.12), eL: E(1.55), hips: Sp(0, -0.14), spine: Sp(0.02, 0.1), hR: Hp(-0.12), hL: Hp(0.14) },
  montante: { sR: R(0.55, -0.18), eR: E(1.05), sL: Lf(0.62, -0.5), eL: E(1.3), hips: Sp(0, -0.18), spine: Sp(0.06, 0.12), hR: Hp(-0.16), hL: Hp(0.18), head: Sp(-0.02) },
  lanca: { sR: R(0.6, -0.2), eR: E(1.15), sL: Lf(0.8, -0.35), eL: E(1.25), hips: Sp(0, -0.2), spine: Sp(0.04, 0.12), hR: Hp(-0.2), hL: Hp(0.22), wr: 0 },
  adagas: { sR: R(0.55, 0.35), eR: E(1.45), sL: Lf(0.55, 0.35), eL: E(1.45), hips: Sp(0.02, 0), spine: Sp(0.12, 0), hR: Hp(-0.12), hL: Hp(0.2), wr: 0.0, wl: 0.0 },
  martelo: { sR: R(0.45, -0.12), eR: E(0.95), sL: Lf(0.5, -0.4), eL: E(1.2), hips: Sp(0, -0.16), spine: Sp(0.1, 0.1), hR: Hp(-0.15), hL: Hp(0.15) },
  arco: { sL: Lf(0.8, 0.35), eL: E(0.5), sR: R(0.2, 0.25), eR: E(0.4), hips: Sp(0, 0.1), spine: Sp(0.02, 0.1) },
};

export const WEAPONS = {
  espada: {
    id: 'espada', nome: 'Lâmina do Cervo', sub: 'Espada Longa e Escudo', desc: 'A espada da casa de Aldren. Equilíbrio entre ataque e guarda; o escudo absorve quase todo o impacto.',
    hands: 'shield', dano: 22, block: { arc: 2.6, absorb: 0.88, stam: 0.8 }, speedMul: 1.0, moveMul: 0.9, icon: '⚔',
    light: [
      { nome: 'Corte Horizontal', dur: 0.64, hit: [0.27, 0.4], dmg: 1.0, reach: 2.6, arc: 2.3, stam: 13, stagger: 1, lunge: 0.7, trail: [0.22, 0.52], kf: [
        K(0.18, { sR: R(1.2, 1.3), eR: E(0.8), spine: Sp(0.05, -0.85), hips: Sp(0, -0.4), sL: Lf(0.75, -0.1), hR: Hp(-0.3), hL: Hp(0.35), hz: -0.05, head: Sp(0, 0.35) }, 'io'),
        K(0.31, { sR: R(1.5, -1.15), eR: E(0.2), spine: Sp(0.12, 0.8), hips: Sp(0, 0.4), hR: Hp(0.45), hL: Hp(-0.3), hz: 0.18, head: Sp(0, -0.4) }, 'in2'),
        K(0.43, { sR: R(1.45, -1.45), eR: E(0.15), spine: Sp(0.12, 0.9), hz: 0.2 }, 'out2')] },
      { nome: 'Corte de Volta', dur: 0.6, hit: [0.24, 0.36], dmg: 1.05, reach: 2.6, arc: 2.3, stam: 13, stagger: 1, lunge: 0.7, trail: [0.2, 0.48], kf: [
        K(0.15, { sR: R(1.3, -1.25), eR: E(0.9), spine: Sp(0.05, 0.85), hips: Sp(0, 0.4), hR: Hp(0.4), hL: Hp(-0.3), hz: 0.05, head: Sp(0, -0.3) }, 'io'),
        K(0.3, { sR: R(1.45, 1.25), eR: E(0.25), spine: Sp(0.1, -0.85), hips: Sp(0, -0.4), hR: Hp(-0.35), hL: Hp(0.4), hz: 0.15, head: Sp(0, 0.4) }, 'in2'),
        K(0.4, { sR: R(1.4, 1.55), spine: Sp(0.1, -0.95) }, 'out2')] },
      { nome: 'Golpe Descendente', dur: 0.82, hit: [0.37, 0.5], dmg: 1.4, reach: 2.8, arc: 1.5, stam: 18, stagger: 2, lunge: 1.0, trail: [0.3, 0.58], kf: [
        K(0.27, { sR: R(3.0, 0.15), eR: E(1.0), spine: Sp(-0.35, -0.1), hips: Sp(-0.1), hR: Hp(-0.4), hL: Hp(0.4), hz: -0.1, sL: Lf(1.0, 0.3), eL: E(1.2) }, 'io'),
        K(0.41, { sR: R(0.9, 0.1), eR: E(0.25), spine: Sp(0.55, 0), hips: Sp(0.2), hR: Hp(0.55), hL: Hp(-0.4), hz: 0.3, hy: -0.12, sL: Lf(0.4, 0.2) }, 'in2'),
        K(0.54, { sR: R(0.8, 0.1), spine: Sp(0.6) }, 'out2')] },
    ],
    heavy: { nome: 'Fenda do Cervo', dur: 1.05, charge: 0.4, hit: [0.5, 0.62], dmg: 2.1, reach: 3.1, arc: 1.5, stam: 28, stagger: 3, lunge: 1.4, trail: [0.42, 0.7], kf: [
      K(0.4, { sR: R(3.1, 0.3), eR: E(1.4), spine: Sp(-0.5), hips: Sp(-0.15), hz: -0.12, hR: Hp(-0.5), hL: Hp(0.45), sL: Lf(1.3, 0.4), eL: E(1.0) }, 'io'),
      K(0.54, { sR: R(0.7, 0.0), eR: E(0.1), spine: Sp(0.75), hips: Sp(0.3), hR: Hp(0.75), hL: Hp(-0.5), hz: 0.4, hy: -0.2, sL: Lf(0.4, 0.2) }, 'in2'),
      K(0.68, { sR: R(0.6, 0.0), spine: Sp(0.8) }, 'out2')] },
    sprint: { nome: 'Investida', dur: 0.7, hit: [0.26, 0.38], dmg: 1.25, reach: 2.8, arc: 1.8, stam: 16, stagger: 2, lunge: 2.4, trail: [0.2, 0.5], kf: [
      K(0.2, { sR: R(1.3, 1.0), eR: E(1.0), spine: Sp(0.2, -0.6), hips: Sp(0, -0.3), hR: Hp(-0.4), hL: Hp(0.5), sL: Lf(0.7, 0.2) }, 'io'),
      K(0.32, { sR: R(1.5, -0.9), eR: E(0.2), spine: Sp(0.4, 0.6), hips: Sp(0, 0.3), hR: Hp(0.7), hL: Hp(-0.6), hz: 0.3 }, 'in2')] },
    bash: { nome: 'Pancada de Escudo', dur: 0.5, hit: [0.17, 0.28], dmg: 0.45, reach: 2.0, arc: 1.5, stam: 14, stagger: 3, lunge: 0.6, kf: [
      K(0.12, { sL: Lf(0.6, 0.2), eL: E(2.2), spine: Sp(-0.1, 0.3), hz: -0.08 }, 'io'),
      K(0.22, { sL: Lf(1.55, -0.1), eL: E(0.5), spine: Sp(0.2, -0.2), hz: 0.2, hR: Hp(0.4), hL: Hp(-0.3) }, 'in2'),
      K(0.34, { sL: Lf(1.5, -0.1), eL: E(0.55) }, 'out2')] },
    blockPose: { sL: Lf(1.0, -0.75), eL: E(1.95), sR: R(0.5, 0.3), eR: E(1.4), spine: Sp(0.1, 0.0), hips: Sp(0, -0.05), head: Sp(0.06) },
  },
  montante: {
    id: 'montante', nome: 'Grande Juramento', sub: 'Montante de Duas Mãos', desc: 'Uma lâmina de mais de um metro e meio, forjada para quebrar linhas de escudos. Lenta, devastadora, abre espaço.',
    hands: 'two', dano: 34, block: { arc: 2.0, absorb: 0.55, stam: 1.3 }, speedMul: 0.9, moveMul: 0.82, icon: '🗡',
    light: [
      { nome: 'Talho Diagonal', dur: 0.9, hit: [0.4, 0.55], dmg: 1.0, reach: 3.3, arc: 2.7, stam: 20, stagger: 2, lunge: 0.9, trail: [0.34, 0.66], kf: [
        K(0.3, { sR: R(2.4, 1.1), sL: Lf(2.3, 0.1), eR: E(1.0), eL: E(1.1), spine: Sp(-0.1, -0.7), hips: Sp(0, -0.4), hR: Hp(-0.35), hL: Hp(0.4), hz: -0.08 }, 'io'),
        K(0.46, { sR: R(1.3, -0.95), sL: Lf(1.3, -1.7), eR: E(0.25), eL: E(0.3), spine: Sp(0.3, 0.8), hips: Sp(0, 0.45), hR: Hp(0.55), hL: Hp(-0.45), hz: 0.25 }, 'in2'),
        K(0.6, { sR: R(1.2, -1.2), sL: Lf(1.2, -2.0), spine: Sp(0.3, 0.95) }, 'out2')] },
      { nome: 'Varredura', dur: 0.95, hit: [0.42, 0.6], dmg: 1.1, reach: 3.4, arc: 3.0, stam: 22, stagger: 2, lunge: 0.9, trail: [0.36, 0.7], kf: [
        K(0.3, { sR: R(1.4, -1.25), sL: Lf(1.4, -2.0), eR: E(0.8), eL: E(0.9), spine: Sp(0.1, 0.9), hips: Sp(0, 0.5), hR: Hp(0.45), hL: Hp(-0.35) }, 'io'),
        K(0.5, { sR: R(1.5, 1.2), sL: Lf(1.5, 0.3), eR: E(0.2), eL: E(0.3), spine: Sp(0.1, -0.95), hips: Sp(0, -0.5), hR: Hp(-0.4), hL: Hp(0.5), hz: 0.25 }, 'in2'),
        K(0.64, { sR: R(1.45, 1.5), sL: Lf(1.45, 0.5), spine: Sp(0.1, -1.1) }, 'out2')] },
      { nome: 'Queda do Juramento', dur: 1.1, hit: [0.55, 0.7], dmg: 1.6, reach: 3.3, arc: 1.7, stam: 28, stagger: 3, lunge: 1.3, trail: [0.46, 0.78], kf: [
        K(0.42, { sR: R(3.1, 0.2), sL: Lf(3.1, -0.4), eR: E(1.1), eL: E(1.1), spine: Sp(-0.5), hips: Sp(-0.15), hR: Hp(-0.5), hL: Hp(0.4), hz: -0.12 }, 'io'),
        K(0.58, { sR: R(0.8, 0.1), sL: Lf(0.8, -0.6), eR: E(0.2), eL: E(0.2), spine: Sp(0.8), hips: Sp(0.3), hR: Hp(0.8), hL: Hp(-0.5), hz: 0.45, hy: -0.25 }, 'in2'),
        K(0.72, { spine: Sp(0.85) }, 'out2')] },
    ],
    heavy: { nome: 'Ciclone', dur: 1.35, charge: 0.4, hit: [0.5, 0.95], multi: 0.22, dmg: 1.3, reach: 3.3, arc: 6.3, stam: 34, stagger: 3, lunge: 0.4, trail: [0.45, 1.0], kf: [
      K(0.4, { sR: R(1.5, -1.1), sL: Lf(1.5, -1.9), eR: E(0.6), eL: E(0.7), spine: Sp(0.15, 0.7), hips: Sp(0, -0.9), hR: Hp(0.3), hL: Hp(-0.3) }, 'io'),
      K(1.0, { sR: R(1.5, 1.0), sL: Lf(1.5, 0.2), eR: E(0.3), eL: E(0.3), spine: Sp(0.15, 0.7), hips: Sp(0, 5.4), hR: Hp(-0.2), hL: Hp(0.3), hy: -0.08 }, 'io'),
      K(1.18, { hips: Sp(0, 6.28) }, 'out2')] },
    sprint: { nome: 'Estocada Pesada', dur: 0.85, hit: [0.36, 0.5], dmg: 1.2, reach: 3.5, arc: 1.2, stam: 22, stagger: 2, lunge: 2.6, trail: [0.3, 0.58], kf: [
      K(0.28, { sR: R(1.0, 0.5), sL: Lf(1.0, -0.3), eR: E(1.7), eL: E(1.6), spine: Sp(0.1, -0.4), hips: Sp(0, -0.35), hz: -0.1 }, 'io'),
      K(0.42, { sR: R(1.5, 0.0), sL: Lf(1.5, -0.6), eR: E(0.1), eL: E(0.1), spine: Sp(0.5, 0.2), hz: 0.4, hR: Hp(0.8), hL: Hp(-0.6) }, 'in2')] },
    blockPose: { sR: R(1.1, -0.35), sL: Lf(1.1, -1.15), eR: E(1.3), eL: E(1.2), spine: Sp(0.05), wr: 0 },
  },
  lanca: {
    id: 'lanca', nome: 'Lança do Corvo', sub: 'Lança de Alcance', desc: 'Penas negras, ponta longa. Mantém o inimigo longe e pune quem se aproxima de dentro.',
    hands: 'two', dano: 20, block: { arc: 1.9, absorb: 0.5, stam: 1.2 }, speedMul: 1.08, moveMul: 0.95, icon: '↟',
    light: [
      { nome: 'Estocada', dur: 0.5, hit: [0.2, 0.3], dmg: 0.95, reach: 3.9, arc: 0.7, stam: 11, stagger: 1, lunge: 1.0, trail: [0.15, 0.36], kf: [
        K(0.15, { sR: R(1.0, 0.25), sL: Lf(1.1, -0.2), eR: E(1.9), eL: E(1.5), spine: Sp(0.05, -0.45), hips: Sp(0, -0.35), hz: -0.1 }, 'io'),
        K(0.26, { sR: R(1.5, 0.05), sL: Lf(1.5, -0.4), eR: E(0.1), eL: E(0.35), spine: Sp(0.35, 0.25), hips: Sp(0, 0.2), hz: 0.35, hR: Hp(0.75), hL: Hp(-0.55) }, 'in2'),
        K(0.34, { hz: 0.38 }, 'out2')] },
      { nome: 'Estocada Dupla', dur: 0.52, hit: [0.2, 0.3], dmg: 1.0, reach: 4.0, arc: 0.7, stam: 11, stagger: 1, lunge: 1.0, trail: [0.15, 0.36], kf: [
        K(0.14, { sR: R(1.2, 0.2), sL: Lf(1.2, -0.25), eR: E(1.8), eL: E(1.5), spine: Sp(0.0, -0.35), hz: -0.08 }, 'io'),
        K(0.25, { sR: R(1.6, 0.0), sL: Lf(1.6, -0.45), eR: E(0.1), eL: E(0.3), spine: Sp(0.35, 0.3), hz: 0.4, hR: Hp(-0.55), hL: Hp(0.75) }, 'in2'),
        K(0.34, { hz: 0.42 }, 'out2')] },
      { nome: 'Varredura de Haste', dur: 0.78, hit: [0.32, 0.46], dmg: 1.2, reach: 3.4, arc: 2.6, stam: 16, stagger: 2, lunge: 0.6, trail: [0.26, 0.54], kf: [
        K(0.24, { sR: R(1.3, 1.3), sL: Lf(1.3, 0.1), eR: E(1.0), eL: E(0.9), spine: Sp(0.1, -0.8), hips: Sp(0, -0.45), hR: Hp(-0.3), hL: Hp(0.4) }, 'io'),
        K(0.38, { sR: R(1.5, -1.0), sL: Lf(1.5, -1.8), eR: E(0.3), eL: E(0.4), spine: Sp(0.15, 0.85), hips: Sp(0, 0.5), hR: Hp(0.5), hL: Hp(-0.4), hz: 0.2 }, 'in2'),
        K(0.5, { spine: Sp(0.15, 0.95) }, 'out2')] },
    ],
    heavy: { nome: 'Mergulho do Corvo', dur: 1.0, charge: 0.4, hit: [0.46, 0.56], dmg: 1.9, reach: 4.6, arc: 0.8, stam: 26, stagger: 3, lunge: 3.2, pierce: true, trail: [0.4, 0.64], kf: [
      K(0.4, { sR: R(0.9, 0.3), sL: Lf(1.0, -0.2), eR: E(2.0), eL: E(1.7), spine: Sp(0.0, -0.5), hips: Sp(0, -0.45), hz: -0.18, hR: Hp(-0.6), hL: Hp(0.4) }, 'io'),
      K(0.52, { sR: R(1.55, 0.0), sL: Lf(1.55, -0.5), eR: E(0.05), eL: E(0.2), spine: Sp(0.6, 0.3), hips: Sp(0.1, 0.25), hz: 0.55, hy: -0.2, hR: Hp(0.95), hL: Hp(-0.7) }, 'in2'),
      K(0.64, { hz: 0.6 }, 'out2')] },
    sprint: { nome: 'Carga', dur: 0.68, hit: [0.24, 0.36], dmg: 1.15, reach: 4.2, arc: 0.8, stam: 15, stagger: 2, lunge: 2.8, kf: [
      K(0.18, { sR: R(1.1, 0.25), sL: Lf(1.2, -0.2), eR: E(1.8), eL: E(1.5), spine: Sp(0.25, -0.3) }, 'io'),
      K(0.3, { sR: R(1.55, 0.0), sL: Lf(1.55, -0.45), eR: E(0.1), eL: E(0.3), spine: Sp(0.5, 0.2), hz: 0.4 }, 'in2')] },
    blockPose: { sR: R(1.2, 0.0), sL: Lf(1.3, -0.7), eR: E(1.1), eL: E(1.0) },
  },
  adagas: {
    id: 'adagas', nome: 'Presas Gêmeas', sub: 'Adagas Duplas', desc: 'Duas lâminas curvas, rubras no fio. Quase sem peso: combos longos, esquivas rápidas e golpes pelas costas devastadores.',
    hands: 'dual', dano: 11, block: { arc: 1.5, absorb: 0.3, stam: 1.6 }, speedMul: 1.3, moveMul: 1.12, icon: '✦', backstab: 3,
    light: [
      { nome: 'Talho Direito', dur: 0.4, hit: [0.14, 0.24], dmg: 1.0, reach: 1.9, arc: 2.1, stam: 8, stagger: 0.6, lunge: 0.6, trail: [0.1, 0.3], kf: [
        K(0.1, { sR: R(1.3, 1.1), eR: E(1.2), spine: Sp(0.1, -0.6), hips: Sp(0, -0.3) }, 'io'),
        K(0.19, { sR: R(1.5, -1.0), eR: E(0.4), spine: Sp(0.18, 0.55), hips: Sp(0, 0.3), hz: 0.15, hR: Hp(0.4), hL: Hp(-0.3) }, 'in2'),
        K(0.26, { sR: R(1.4, -1.2) }, 'out2')] },
      { nome: 'Talho Esquerdo', dur: 0.4, hit: [0.14, 0.24], dmg: 1.0, reach: 1.9, arc: 2.1, stam: 8, stagger: 0.6, lunge: 0.6, side: 'L', trail: [0.1, 0.3], kf: [
        K(0.1, { sL: Lf(1.3, 1.1), eL: E(1.2), spine: Sp(0.1, 0.6), hips: Sp(0, 0.3) }, 'io'),
        K(0.19, { sL: Lf(1.5, -1.0), eL: E(0.4), spine: Sp(0.18, -0.55), hips: Sp(0, -0.3), hz: 0.15, hR: Hp(-0.3), hL: Hp(0.4) }, 'in2'),
        K(0.26, { sL: Lf(1.4, -1.2) }, 'out2')] },
      { nome: 'Cruzado', dur: 0.46, hit: [0.16, 0.28], dmg: 1.2, reach: 1.9, arc: 2.4, stam: 10, stagger: 1, lunge: 0.8, side: 'LR', trail: [0.12, 0.34], kf: [
        K(0.12, { sR: R(1.3, 1.0), sL: Lf(1.3, 1.0), eR: E(1.1), eL: E(1.1), spine: Sp(0.1, 0), hips: Sp(0, 0.0) }, 'io'),
        K(0.22, { sR: R(1.5, -0.9), sL: Lf(1.5, -0.9), eR: E(0.3), eL: E(0.3), spine: Sp(0.25, 0.1), hz: 0.2, hR: Hp(0.5), hL: Hp(-0.3) }, 'in2'),
        K(0.3, {}, 'out2')] },
      { nome: 'Estocada Dupla', dur: 0.5, hit: [0.18, 0.3], dmg: 1.45, reach: 2.0, arc: 1.2, stam: 11, stagger: 1.5, lunge: 1.2, side: 'LR', trail: [0.14, 0.34], kf: [
        K(0.14, { sR: R(1.0, 0.5), sL: Lf(1.0, 0.5), eR: E(2.0), eL: E(2.0), spine: Sp(0.1, 0), hz: -0.08 }, 'io'),
        K(0.24, { sR: R(1.55, 0.05), sL: Lf(1.55, 0.05), eR: E(0.1), eL: E(0.1), spine: Sp(0.45, 0), hz: 0.4, hR: Hp(0.8), hL: Hp(-0.55) }, 'in2'),
        K(0.34, {}, 'out2')] },
    ],
    heavy: { nome: 'Redemoinho de Presas', dur: 0.95, charge: 0.3, hit: [0.2, 0.62], multi: 0.16, dmg: 0.8, reach: 2.1, arc: 6.3, stam: 24, stagger: 1.5, lunge: 0.2, side: 'LR', trail: [0.15, 0.7], kf: [
      K(0.28, { sR: R(1.5, 1.4), sL: Lf(1.5, 1.4), eR: E(0.4), eL: E(0.4), spine: Sp(0.3, 0.0), hips: Sp(0.15, -0.5), hR: Hp(0.3), hL: Hp(-0.3) }, 'io'),
      K(0.7, { hips: Sp(0.15, 5.6), sR: R(1.5, 1.4), sL: Lf(1.5, 1.4), spine: Sp(0.3, 0), hy: -0.08 }, 'io'),
      K(0.84, { hips: Sp(0, 6.28) }, 'out2')] },
    sprint: { nome: 'Salto Mortal', dur: 0.55, hit: [0.17, 0.28], dmg: 1.3, reach: 2.0, arc: 1.6, stam: 12, stagger: 1, lunge: 2.4, side: 'LR', kf: [
      K(0.12, { sR: R(1.3, 1.0), sL: Lf(1.3, 1.0), eR: E(1.1), eL: E(1.1), spine: Sp(0.4, 0) }, 'io'),
      K(0.22, { sR: R(1.5, -0.9), sL: Lf(1.5, -0.9), eR: E(0.3), eL: E(0.3), spine: Sp(0.5, 0), hz: 0.3, hR: Hp(0.7), hL: Hp(-0.4) }, 'in2')] },
    blockPose: { sR: R(1.1, -0.3), sL: Lf(1.1, -0.3), eR: E(1.9), eL: E(1.9), spine: Sp(0.2) },
  },
  martelo: {
    id: 'martelo', nome: 'Martelo Trovejante', sub: 'Martelo de Guerra', desc: 'Roubado do cofre de Grimbolt. Cada golpe pesado faz a terra tremer e solta um trovão.',
    hands: 'two', dano: 38, block: { arc: 2.0, absorb: 0.6, stam: 1.2 }, speedMul: 0.78, moveMul: 0.78, icon: '⚒',
    light: [
      { nome: 'Varredura Pesada', dur: 1.0, hit: [0.46, 0.62], dmg: 1.0, reach: 2.8, arc: 2.4, stam: 24, stagger: 3, lunge: 0.7, trail: [0.4, 0.74], kf: [
        K(0.36, { sR: R(1.4, 1.2), sL: Lf(1.4, 0.0), eR: E(0.9), eL: E(1.0), spine: Sp(0.1, -0.85), hips: Sp(0, -0.5), hR: Hp(-0.3), hL: Hp(0.4) }, 'io'),
        K(0.52, { sR: R(1.5, -1.1), sL: Lf(1.5, -1.9), eR: E(0.3), eL: E(0.4), spine: Sp(0.2, 0.9), hips: Sp(0, 0.5), hz: 0.2, hR: Hp(0.5), hL: Hp(-0.4) }, 'in2'),
        K(0.66, { spine: Sp(0.2, 1.0) }, 'out2')] },
      { nome: 'Martelada', dur: 1.1, hit: [0.52, 0.66], dmg: 1.35, reach: 2.8, arc: 1.5, stam: 28, stagger: 4, lunge: 0.8, shock: 2.4, trail: [0.44, 0.78], kf: [
        K(0.42, { sR: R(3.0, 0.2), sL: Lf(3.0, -0.5), eR: E(1.1), eL: E(1.1), spine: Sp(-0.45), hips: Sp(-0.12), hR: Hp(-0.4), hL: Hp(0.4), hz: -0.1 }, 'io'),
        K(0.58, { sR: R(0.8, 0.1), sL: Lf(0.8, -0.7), eR: E(0.2), eL: E(0.2), spine: Sp(0.85), hips: Sp(0.3), hz: 0.4, hy: -0.25, hR: Hp(0.7), hL: Hp(-0.5) }, 'in2'),
        K(0.72, { spine: Sp(0.9) }, 'out2')] },
    ],
    heavy: { nome: 'Trovão da Terra', dur: 1.5, charge: 0.55, hit: [0.75, 0.86], dmg: 2.4, reach: 3.2, arc: 1.6, stam: 36, stagger: 5, lunge: 0.5, shock: 5.2, thunder: true, trail: [0.65, 0.95], kf: [
      K(0.55, { sR: R(3.2, 0.3), sL: Lf(3.2, -0.6), eR: E(1.4), eL: E(1.3), spine: Sp(-0.7), hips: Sp(-0.2), hR: Hp(-0.6), hL: Hp(0.5), hz: -0.16 }, 'io'),
      K(0.76, { sR: R(0.7, 0.0), sL: Lf(0.7, -0.7), eR: E(0.15), eL: E(0.15), spine: Sp(1.0), hips: Sp(0.4), hz: 0.45, hy: -0.32, hR: Hp(0.9), hL: Hp(-0.6) }, 'in2'),
      K(0.95, { spine: Sp(1.05) }, 'out2')] },
    sprint: { nome: 'Carga Esmagadora', dur: 0.9, hit: [0.4, 0.52], dmg: 1.4, reach: 3.0, arc: 1.8, stam: 24, stagger: 4, lunge: 2.4, kf: [
      K(0.3, { sR: R(1.3, 1.2), sL: Lf(1.3, 0.1), eR: E(1.0), eL: E(1.0), spine: Sp(0.2, -0.7), hips: Sp(0, -0.4) }, 'io'),
      K(0.45, { sR: R(1.5, -1.0), sL: Lf(1.5, -1.8), eR: E(0.3), eL: E(0.4), spine: Sp(0.4, 0.7), hips: Sp(0, 0.4), hz: 0.3 }, 'in2')] },
    blockPose: { sR: R(1.1, -0.3), sL: Lf(1.1, -1.1), eR: E(1.3), eL: E(1.2), spine: Sp(0.05) },
  },
  arco: {
    id: 'arco', nome: 'Arco de Luar', sub: 'Arco Longo', desc: 'Uma flecha de luz para cada vez que a corda é solta. Mantenha o inimigo à distância e mire com calma.',
    hands: 'bow', dano: 26, block: { arc: 0, absorb: 0, stam: 2 }, speedMul: 1.0, moveMul: 1.0, icon: '➶', ranged: true,
    light: [], heavy: null,
    drawPose: { sL: Lf(1.55, 0.0), eL: E(0.05), sR: R(1.4, -1.1), eR: E(2.05), spine: Sp(0.0, 0.35), hips: Sp(0, 0.15), head: Sp(0.04, 0), hR: Hp(-0.2), hL: Hp(0.25) },
    blockPose: null,
  },
};

// ------------- compilação (lazy) -------------
const compiled = new Map();
export function getWeapon(id) {
  let w = compiled.get(id); if (w) return w;
  const d = WEAPONS[id]; w = { ...d };
  const rd = readyFrom(ready[id === 'adagas' ? 'adagas' : id]); w.ready = rd.pose; w.readyMask = rd.mask;
  const comp = (m) => { if (!m) return null; const c = compileKF(m.kf, m.dur, rd.pose); return { ...m, c, side: m.side || 'R' }; };
  w.lightC = (d.light || []).map(comp); w.heavyC = comp(d.heavy); w.sprintC = comp(d.sprint); w.bashC = comp(d.bash);
  w.blockH = d.blockPose ? holdPose(d.blockPose, rd.pose) : null;
  w.drawH = d.drawPose ? holdPose(d.drawPose, rd.pose) : null;
  compiled.set(id, w); return w;
}

// 2ª empunhadura das armas de duas mãos: trecho [z0,z1] do eixo da arma (origem = mão direita) onde a mão esquerda pode segurar;
// o IK (Rig.reachGrip) escolhe o ponto do trecho mais próximo do ombro esquerdo, então a mão "desliza" pelo cabo como num golpe de verdade
const GRIP2 = { montante: [-0.27, -0.13], lanca: [0.2, 0.75], martelo: [0.16, 0.5] };

// ------------- arco em uso -------------
const STRING_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.0, 2.8), toneMapped: false });
const _Y = new THREE.Vector3(0, 1, 0), _sa = new THREE.Vector3(), _sb = new THREE.Vector3(), _su = new THREE.Vector3();
// põe o ponto de encaixe da corda em (0, ny, nz) (coordenadas do arco); as duas pontas ficam fixas
function setString(eq, ny, nz) {
  for (let s = 0; s < 2; s++) {
    const m = eq.string[s]; _sa.set(0, s ? -eq.bowH : eq.bowH, eq.bowZ); _sb.set(0, ny, nz); _su.subVectors(_sa, _sb);
    const len = Math.max(1e-3, _su.length()); _su.multiplyScalar(1 / len); if (_su.y < 0) _su.negate();
    m.position.addVectors(_sa, _sb).multiplyScalar(0.5); m.scale.set(1, len, 1); m.quaternion.setFromUnitVectors(_Y, _su);
  }
}
// pose da corda com a flecha encaixada (antes de tensionar); a tensão leva o braço da corda até a `drawPose` do arco
const NOCK = { sR: R(1.5, -0.25), eR: E(0.5) }, NOCK_J = ['sR', 'eR'];
// Pose do arco por cima das outras camadas do Animator (usar em `an.extra`): `hw` = peso da pose de mira (0..1), `k` = tensão (0..1), `pit` = inclinação da mira
// (rad, + = para cima), `kick` = coice ao soltar (0..1). O braço da corda vai de "flecha encaixada" à tensão total; braços e tronco acompanham a mira.
export function bowPose(P, w, hw, k, pit, kick) {
  if (hw < 0.003 || !w.drawH) return;
  const d = w.drawH.pose, a = hw * (1 - k);
  for (let i = 0; i < NOCK_J.length; i++) { const j = NOCK_J[i], n = NOCK[j], q = d[j], b = P[j]; b[0] += a * (n[0] - q[0]); b[1] += a * (n[1] - q[1]); b[2] += a * (n[2] - q[2]); }
  const p = pit * hw, c = kick * hw;
  P.sL[0] -= p - 0.06 * c; P.sR[0] -= p; P.spine[0] -= p * 0.3;
  P.eR[0] -= 0.7 * c; P.sR[0] += 0.25 * c;                                          // a mão da corda é jogada para trás ao soltar
}
// Arco em uso: chamar a cada quadro DEPOIS de animar o rig e de posicionar a raiz no mundo. Mantém o arco na vertical (contra-gira com o braço),
// liga a corda à mão direita (`nock` 0..1) e mostra a flecha encaixada (`arrow`).
export function poseBow(rig, nock, arrow) {
  const eq = rig.equipped; if (!eq || !eq.bow) return;
  const P = rig.pose, bow = eq.bow;
  bow.rotation.x = Math.max(-0.4, Math.min(1.75, -(P.sL[0] + P.eL[0])));
  let ny = 0, nz = eq.bowZ;
  if (nock > 0.001) {
    bow.updateWorldMatrix(true, false); rig.handR.updateWorldMatrix(true, false);
    _sa.setFromMatrixPosition(rig.handR.matrixWorld); bow.worldToLocal(_sa);
    ny = Math.max(-0.14, Math.min(0.14, _sa.y)) * nock; nz = eq.bowZ + (Math.max(-0.95, Math.min(_sa.z, eq.bowZ)) - eq.bowZ) * nock;
  }
  setString(eq, ny, nz);
  eq.arrow.visible = !!arrow; if (arrow) eq.arrow.position.set(0, ny, nz + 0.2);
}
// posição do cabo do arco (onde a flecha sai) em coordenadas de mundo
export function bowGrip(rig, out) {
  const eq = rig.equipped; if (!eq || !eq.bow) { rig.handL.updateWorldMatrix(true, false); return out.setFromMatrixPosition(rig.handL.matrixWorld); }
  eq.bow.updateWorldMatrix(true, false); return out.setFromMatrixPosition(eq.bow.matrixWorld);
}

// ------------- instâncias de malha -------------
// Monta o modelo da arma na mão correta do rig. Devolve { objs: [], tips: [{obj, tip, base}] }
// opts.style: variante visual ('legion'); opts.trail: cor [r,g,b] da trilha da lâmina
export function equip(rig, id, opts = {}) {
  unequip(rig);
  const d = WEAPONS[id]; const out = { id, objs: [], trails: [], trailColor: opts.trail || null };
  const mount = (obj, parent, rx = 0, ry = 0, rz = 0, x = 0, y = 0, z = 0) => { obj.rotation.set(rx, ry, rz); obj.position.set(x, y, z); parent.add(obj); out.objs.push(obj); return obj; };
  const wr = rig.wpnR, wl = rig.wpnL;
  if (id === 'espada') {
    const s = MESH.espada(opts.style); mount(s, wr); out.trails.push({ obj: s, ...s.userData, hand: 'R' });
    const sh = MESH.escudo(opts.style); mount(sh, rig.j.eL, 0, 0, 0, 0.06, -0.15, 0.0); sh.rotation.set(0, Math.PI / 2, 0); sh.position.set(0.075, -0.17, 0.0);
  } else if (id === 'adagas') {
    const a = MESH.adaga(); mount(a, wr); out.trails.push({ obj: a, ...a.userData, hand: 'R' });
    const b = MESH.adaga(); mount(b, wl); out.trails.push({ obj: b, ...b.userData, hand: 'L' });
  } else if (id === 'arco') {
    const b = MESH.arco(); mount(b, wl, 0, 0, 0, 0, 0, 0.0);
    // corda: dois segmentos finos presos às pontas e ao ponto de encaixe (a mão direita o arrasta ao tensionar — ver poseBow); flecha de luz encaixada (some quando não há)
    const sgeo = () => new THREE.CylinderGeometry(0.0045, 0.0045, 1, 4, 1), str = [new THREE.Mesh(sgeo(), STRING_MAT), new THREE.Mesh(sgeo(), STRING_MAT)];
    for (const m of str) { m.frustumCulled = false; b.add(m); }
    const arrow = MESH.flecha(); arrow.visible = false; b.add(arrow);
    Object.assign(out, { bow: b, string: str, arrow, bowH: b.userData.H, bowZ: b.userData.z0 }); setString(out, 0, out.bowZ);
    const q = new THREE.Group(); const qb = newB(); qb.c.add(cyl(0.07, 0.06, 0.5, 8), M4(0, 0, 0, 0.2, 0, 0.35), '#3a2616', '#6a4a30'); for (let i = 0; i < 5; i++) qb.c.add(box(0.004, 0.1, 0.03), M4(-0.02 + i * 0.012, 0.3 + i * 0.01, 0), '#f4f0e0', '#ffffff');
    const qm = finish(qb); mount(qm, rig.j.spine, 0, 0, 0, 0.0, 0.3, -0.17);
  } else {
    const m = MESH[id](); mount(m, wr); out.trails.push({ obj: m, ...m.userData, hand: 'R' });
    if (GRIP2[id]) out.grip2 = { obj: m, z0: GRIP2[id][0], z1: GRIP2[id][1] };
  }
  rig.equipped = out; return out;
}
export function unequip(rig) {
  if (!rig.equipped) return;
  for (const o of rig.equipped.objs) { o.parent && o.parent.remove(o); o.traverse((c) => { if (c.isMesh) c.geometry.dispose(); }); }
  rig.equipped = null;
}
export function arrowMesh(style) { return MESH.flecha(style); }
export function weaponMesh(id) { return MESH[id](); }
