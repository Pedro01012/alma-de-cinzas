// Animação procedural: locomoção, poses-chave, camadas (carga, bloqueio, golpe, esquiva, morte).
import { JOINTS, SCALARS, makePose, clonePose, setPose, mixPose, addPose } from './rig.js';
import { clamp, lerp, damp, easeInOut } from './util.js';

// ---- construtores de pose (ângulos em rad). Braço direito = -X, esquerdo = +X ----
export const R = (fwd = 0, out = 0, twist = 0) => [-fwd, twist, -out];   // ombro direito: frente, para fora, torção
export const Lf = (fwd = 0, out = 0, twist = 0) => [-fwd, -twist, out];  // ombro esquerdo
export const E = (bend = 0, twist = 0) => [-bend, twist, 0];              // cotovelo
export const Hp = (fwd = 0, out = 0, twist = 0) => [-fwd, twist, 0 + (out || 0)]; // quadril (perna): frente
export const Kn = (bend = 0) => [bend, 0, 0];                              // joelho
export const Ft = (pitch = 0) => [pitch, 0, 0];
export const Sp = (lean = 0, yaw = 0, roll = 0) => [lean, yaw, roll];      // tronco/quadril/cabeça: inclinar à frente, girar à esquerda, rolar

const EASE = {
  lin: (t) => t, io: (t) => t * t * (3 - 2 * t), in: (t) => t * t * t, out: (t) => 1 - Math.pow(1 - t, 3),
  in2: (t) => t * t, out2: (t) => 1 - (1 - t) * (1 - t), snap: (t) => (t < 0.999 ? 0 : 1),
  back: (t) => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};
export { EASE };

// ---- poses-chave compiladas ----
// kf: [[t, parcial, ease?], ...] com t em segundos. Cada quadro é expandido (valores herdados) para facilitar a interpolação.
export function compileKF(kf, dur, ready, keepEnd = false) {
  const frames = []; let cur = clonePose(ready);
  const mask = new Set();
  const list = kf.slice().sort((a, b) => a[0] - b[0]);
  if (!list.length || list[0][0] > 0) list.unshift([0, {}]);
  if (list[list.length - 1][0] < dur) list.push([dur, {}, 'io']);
  for (const [t, part, e] of list) {
    mixPose(cur, part, 1);
    for (const j of JOINTS) if (part[j]) mask.add(j);
    for (const k of SCALARS) if (part[k] !== undefined) mask.add(k);
    frames.push({ t: t / dur, pose: clonePose(cur), e: EASE[e || 'io'] });
  }
  // a última pose volta ao 'pronto' nas juntas mascaradas (keepEnd: queda/morte ficam na última pose em vez de se levantar)
  if (!keepEnd) { const last = frames[frames.length - 1].pose; for (const j of JOINTS) if (mask.has(j)) { last[j] = ready[j].slice(); } for (const k of SCALARS) if (mask.has(k)) last[k] = ready[k]; }
  return { frames, mask, dur };
}
const _tmp = makePose();
export function sampleKF(out, c, t) {
  const f = c.frames; t = clamp(t, 0, 1);
  let i = 0; while (i < f.length - 2 && t >= f[i + 1].t) i++;
  const a = f[i], b = f[i + 1]; const u = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 1, k = b.e(u);
  for (const q of SCALARS) out[q] = lerp(a.pose[q], b.pose[q], k);
  for (const j of JOINTS) { const x = a.pose[j], y = b.pose[j], o = out[j]; o[0] = lerp(x[0], y[0], k); o[1] = lerp(x[1], y[1], k); o[2] = lerp(x[2], y[2], k); }
  return out;
}
export function applyMasked(base, sampled, mask, w) {
  if (w <= 0) return;
  for (const j of mask) {
    if (SCALARS.includes(j)) { base[j] = lerp(base[j], sampled[j], w); continue; }
    const b = base[j], s = sampled[j]; b[0] = lerp(b[0], s[0], w); b[1] = lerp(b[1], s[1], w); b[2] = lerp(b[2], s[2], w);
  }
}

// ---- locomoção ----
export function locomotion(out, o) {
  // o: { phase, vF, vS, speed, run (0..1), armSwing, t, crouch, air }
  const { phase, vF, vS, speed, run, armSwing = 0.6, t = 0 } = o;
  const mv = clamp(speed / 1.4, 0, 1);                           // 0..1 quão "em movimento"
  const amp = lerp(0.42, 0.95, run) * mv;
  const fw = speed > 0.05 ? vF / speed : 0, sw = speed > 0.05 ? vS / speed : 0;
  const s = Math.sin(phase), c = Math.cos(phase), s2 = Math.sin(phase + Math.PI), c2 = Math.cos(phase + Math.PI);
  const kneeAmp = lerp(0.55, 1.35, run) * mv;
  const air = o.air || 0;
  // pernas
  out.hR = [-s * amp * fw, 0, sw * Math.max(0, s) * 0.3 * mv]; out.hL = [-s2 * amp * fw, 0, sw * Math.min(0, s2) * 0.3 * mv - sw * 0.0];
  out.hR[2] = -sw * Math.abs(s) * 0.26 * mv * 0 + (sw > 0 ? -0.18 * sw * Math.max(0, -s) : 0.18 * -sw * Math.max(0, s));
  out.hL[2] = (sw > 0 ? 0.18 * sw * Math.max(0, -s2) : -0.18 * sw * Math.max(0, s2));
  out.kR = [(Math.max(0, c + 0.1) * kneeAmp + 0.06 * mv) * (0.5 + 0.5 * Math.abs(fw) + 0.5 * Math.abs(sw)), 0, 0];
  out.kL = [(Math.max(0, c2 + 0.1) * kneeAmp + 0.06 * mv) * (0.5 + 0.5 * Math.abs(fw) + 0.5 * Math.abs(sw)), 0, 0];
  out.fR = [s * 0.25 * mv * fw - out.kR[0] * 0.15, 0, 0]; out.fL = [s2 * 0.25 * mv * fw - out.kL[0] * 0.15, 0, 0];
  // braços (balanço oposto)
  const as = armSwing * (0.55 + 0.9 * run) * mv * fw;
  out.sR = [s * as, 0, -0.06]; out.sL = [-s * as, 0, 0.06];
  out.eR = [-0.18 - run * 0.55 * mv, 0, 0]; out.eL = [-0.18 - run * 0.55 * mv, 0, 0];
  // tronco
  const bob = lerp(0.03, 0.055, run) * mv;
  out.hy = -(1 - Math.cos(2 * phase)) * 0.5 * bob - 0.012 * mv - o.crouch * 0.25 - air * 0;
  out.hz = 0;
  out.hips = [0, -s * 0.11 * mv * fw + sw * -0.08 * mv, s * 0.03 * mv];
  out.spine = [0.03 + run * 0.2 * mv * (fw > 0 ? 1 : 0.3) + o.crouch * 0.4, s * 0.11 * mv * fw + sw * 0.06 * mv, -s * 0.02 * mv];
  out.head = [-0.03 - run * 0.1 * mv, 0, 0];
  // respiração e sutilezas em idle
  const br = Math.sin(t * 1.7) * (1 - mv);
  out.spine[0] += br * 0.018; out.head[0] -= br * 0.012; out.sR[0] += br * 0.01; out.sL[0] += br * 0.01;
  out.hips[1] += Math.sin(t * 0.7) * 0.012 * (1 - mv);
  // ar (queda/salto): pernas ligeiramente dobradas
  if (air > 0) { out.hR[0] = lerp(out.hR[0], -0.5, air); out.hL[0] = lerp(out.hL[0], 0.15, air); out.kR[0] = lerp(out.kR[0], 0.9, air); out.kL[0] = lerp(out.kL[0], 0.5, air); out.sR[2] -= 0.3 * air; out.sL[2] += 0.3 * air; }
  return out;
}

// ---- Animator ----
export class Animator {
  constructor(rig) {
    this.rig = rig; this.pose = rig.pose; this.loco = makePose(); this.ready = makePose(); this.readyMask = new Set();
    this.phase = Math.random() * 6; this.t = Math.random() * 10; this.speedSm = 0; this.run = 0; this.crouch = 0; this.air = 0;
    this.move = null; this.mt = 0; this.mspeed = 1; this.mw = 0; this.sample = makePose();
    this.hold = null; this.holdW = 0; this.holdTarget = 0;
    this.ovr = null; this.ovrT = 0; this.ovrW = 0; this.ovrDur = 0; this.ovrHold = false;
    this.flinch = makePose(); this.flinchK = 0; this.flinchRoll = 0;
    this.armSwing = 0.5; this.rootRoll = 0; this.rootPitch = 0; this.extra = null;
    this.grip = 0; this.gripT = 0; // peso do IK da mão esquerda na arma de duas mãos (Rig.reachGrip)
    this.finished = false;
  }
  setReady(pose, mask) { this.ready = pose; this.readyMask = mask || new Set(JOINTS); }
  // golpes: toca uma animação de poses-chave compilada
  play(c, speed = 1) { this.move = c; this.mt = 0; this.mspeed = speed; this.finished = false; }
  stopMove() { this.move = null; this.mw = 0; }
  get moveTime() { return this.move ? this.mt * this.move.dur : 0; }
  setHold(c, w) { this.hold = c; this.holdTarget = w; }
  // sobreposição de corpo inteiro (rolar, morrer, cambalear)
  playOvr(c, speed = 1, holdEnd = false) { this.ovr = c; this.ovrT = 0; this.ovrSpeed = speed; this.ovrHold = holdEnd; this.ovrW = 0; this.ovrDone = false; }
  clearOvr() { this.ovr = null; this.ovrW = 0; }
  hit(dirYaw, power = 1) { this.flinchK = 1 * power; this.flinchRoll = dirYaw; }
  update(dt, st) {
    this.t += dt;
    const target = st.speed || 0;
    this.speedSm = damp(this.speedSm, target, 14, dt);
    this.run = damp(this.run, clamp((st.speed - 2.2) / 4.0, 0, 1), 8, dt);
    this.crouch = damp(this.crouch, st.crouch || 0, 10, dt);
    this.air = damp(this.air, st.air || 0, 12, dt);
    // fase do passo proporcional à velocidade real
    this.phase += dt * Math.max(0.0, this.speedSm) * 3.35 * (st.stride || 1);
    const L = this.loco;
    locomotion(L, { phase: this.phase, vF: st.vF || 0, vS: st.vS || 0, speed: this.speedSm, run: this.run, armSwing: this.armSwing, t: this.t, crouch: this.crouch, air: this.air });
    // pose "pronto": braços seguram a arma; tronco/cabeça somam; pernas só parado
    const P = this.pose; setPose(P, L);
    if (this.ready) {
      const rd = this.ready, mv = clamp(this.speedSm / 1.4, 0, 1);
      for (const j of this.readyMask) {
        if (SCALARS.includes(j)) { if (j === 'wr' || j === 'wl') P[j] = rd[j]; continue; }
        const b = P[j], r = rd[j];
        if ((j[0] === 's' && j !== 'spine') || j[0] === 'e') { b[0] = lerp(b[0], r[0], 0.93); b[1] = lerp(b[1], r[1], 0.93); b[2] = lerp(b[2], r[2], 0.93); }
        else if (j === 'spine' || j === 'head' || j === 'hips') { b[0] += r[0]; b[1] += r[1]; b[2] += r[2]; }
        else { const w = 1 - mv; b[0] = lerp(b[0], r[0], w); b[1] = lerp(b[1], r[1], w); b[2] = lerp(b[2], r[2], w); }
      }
      if (this.readyMask.has('sR')) { P.sR[0] += Math.sin(this.phase) * 0.05 * this.run; P.eR[0] -= Math.sin(this.phase * 2) * 0.04 * this.run; }
    }
    // segurar (bloqueio, mira, carga)
    this.holdW = damp(this.holdW, this.holdTarget, 16, dt);
    if (this.hold && this.holdW > 0.002) {
      const h = this.hold; for (const j of h.mask) { if (SCALARS.includes(j)) { P[j] = lerp(P[j], h.pose[j], this.holdW); continue; } const b = P[j], v = h.pose[j]; b[0] = lerp(b[0], v[0], this.holdW); b[1] = lerp(b[1], v[1], this.holdW); b[2] = lerp(b[2], v[2], this.holdW); }
    }
    // golpe
    if (this.move) {
      const c = this.move; this.mt += (dt * this.mspeed) / c.dur;
      const sec = this.mt * c.dur; const wIn = clamp(sec / 0.07, 0, 1), wOut = clamp((c.dur - sec) / 0.1, 0, 1);
      this.mw = Math.min(wIn, 1) * 1; // entrada rápida
      sampleKF(this.sample, c, this.mt);
      applyMasked(P, this.sample, c.mask, this.mw * (this.mt < 1 ? 1 : 0));
      if (this.mt >= 1) { this.move = null; this.finished = true; }
    }
    // sobreposição de corpo inteiro
    this.rootRoll = 0; this.rootPitch = 0;
    if (this.ovr) {
      const c = this.ovr; this.ovrT += (dt * this.ovrSpeed) / c.dur; const u = clamp(this.ovrT, 0, 1);
      const wIn = clamp(this.ovrT * c.dur / 0.06, 0, 1), wOut = this.ovrHold ? 1 : clamp((1 - this.ovrT) * c.dur / 0.12, 0, 1);
      this.ovrW = Math.min(wIn, wOut);
      sampleKF(this.sample, c, u);
      for (const j of JOINTS) { const b = P[j], v = this.sample[j], w = this.ovrW; b[0] = lerp(b[0], v[0], w); b[1] = lerp(b[1], v[1], w); b[2] = lerp(b[2], v[2], w); }
      for (const q of SCALARS) P[q] = lerp(P[q], this.sample[q], this.ovrW);
      if (c.lift) P.hy += c.lift(u) * this.ovrW;
      if (c.spin) this.rootPitch = c.spin(u) * this.ovrW;
      if (this.ovrT >= 1 && !this.ovrDone) { this.ovrDone = true; if (!this.ovrHold) this.ovr = null; }
    }
    // reação a dano (aditiva)
    if (this.flinchK > 0.001) {
      const k = this.flinchK; this.flinchK = damp(this.flinchK, 0, 9, dt);
      P.spine[0] += -0.32 * k; P.head[0] += -0.25 * k; P.hips[0] += 0.1 * k; P.sR[0] += 0.3 * k; P.sL[0] += 0.3 * k; P.hz -= 0.05 * k;
      P.spine[2] += Math.sin(this.flinchRoll) * 0.12 * k;
    }
    if (this.extra) this.extra(P, this);
    // arrasto de cabeça: acompanha o olhar
    this.rig.apply(P);
    if (this.rootPitch) this.rig.j.hips.rotation.x += this.rootPitch;
    // arma de duas mãos: a mão esquerda segue a empunhadura (some ao morrer)
    this.gripT = this.rig.equipped && this.rig.equipped.grip2 && !(this.ovr && this.ovrHold) ? 1 : 0;
    this.grip = damp(this.grip, this.gripT, 14, dt);
    if (this.grip > 0.004) this.rig.reachGrip(this.grip);
    this.rig.update(dt);
  }
}

// ---- construtor utilitário de "pose parcial" com máscara ----
export function holdPose(partial, ready) {
  const pose = clonePose(ready); mixPose(pose, partial, 1);
  const mask = new Set(); for (const j of JOINTS) if (partial[j]) mask.add(j); for (const k of SCALARS) if (partial[k] !== undefined) mask.add(k);
  return { pose, mask };
}
// pose de partida (parcial → completa)
export function readyFrom(partial) { const p = makePose(); mixPose(p, partial, 1); const mask = new Set(); for (const j of JOINTS) if (partial[j]) mask.add(j); for (const k of SCALARS) if (partial[k] !== undefined) mask.add(k); return { pose: p, mask }; }

// ---- animações de corpo inteiro comuns ----
export function rollAnim() {
  // cambalhota para frente: giro do quadril com membros recolhidos
  const ready = makePose();
  const c = compileKF([
    [0, { hy: -0.15, spine: Sp(0.5), sR: R(0.8, 0.2), sL: Lf(0.8, 0.2), eR: E(1.3), eL: E(1.3), hR: Hp(0.9), hL: Hp(0.9), kR: Kn(1.4), kL: Kn(1.4), head: Sp(0.3) }, 'io'],
    [0.12, { hy: -0.5, spine: Sp(1.2), head: Sp(0.8), sR: R(1.2, 0.3), sL: Lf(1.2, 0.3), eR: E(1.7), eL: E(1.7), hR: Hp(1.6), hL: Hp(1.6), kR: Kn(2.1), kL: Kn(2.1) }, 'out'],
    [0.46, { hy: -0.5, spine: Sp(1.2), head: Sp(0.8), hR: Hp(1.6), hL: Hp(1.6), kR: Kn(2.1), kL: Kn(2.1) }, 'lin'],
    [0.62, { hy: -0.2, spine: Sp(0.5), head: Sp(0.1), hR: Hp(0.5), hL: Hp(0.2), kR: Kn(0.8), kL: Kn(0.6), sR: R(0.5, 0.2), sL: Lf(0.5, 0.2), eR: E(1.1), eL: E(1.1) }, 'out'],
  ], 0.62, ready);
  c.spin = (u) => { const k = clamp((u - 0.1) / 0.62, 0, 1); return -(k * k * (3 - 2 * k)) * Math.PI * 2; };
  c.lift = (u) => 0.42 * Math.sin(clamp((u - 0.1) / 0.62, 0, 1) * Math.PI); // o corpo sobe no meio da cambalhota (não atravessa o chão)
  return c;
}
export function deathAnim(kind = 'fall') {
  const ready = makePose();
  if (kind === 'collapse') { // cai de joelhos e para frente
    return compileKF([
      [0, {}, 'io'],
      [0.35, { hy: -0.4, hR: Hp(0.4), hL: Hp(-0.2), kR: Kn(1.5), kL: Kn(1.8), spine: Sp(0.5), head: Sp(0.5), sR: R(0.2, 0.3), sL: Lf(0.2, 0.3), eR: E(0.4), eL: E(0.4) }, 'out'],
      [0.9, { hy: -0.74, hz: 0.3, hR: Hp(1.35), hL: Hp(1.1), kR: Kn(2.0), kL: Kn(2.0), spine: Sp(1.2), head: Sp(0.4), hips: Sp(0.4) }, 'in2'],
      [1.4, { hy: -0.76, hz: 0.5, spine: Sp(1.0), hips: Sp(0.6), head: Sp(0.1), sR: R(1.9, 0.5), sL: Lf(1.9, 0.5), eR: E(0.1), eL: E(0.1) }, 'out'],
    ], 1.4, ready, true);
  }
  return compileKF([ // tomba para trás
    [0, {}, 'io'],
    [0.25, { hips: Sp(-0.2), spine: Sp(-0.3), head: Sp(-0.3), sR: R(0.3, 0.7), sL: Lf(0.3, 0.7), eR: E(0.5), eL: E(0.5), hR: Hp(0.3), kR: Kn(0.5) }, 'out'],
    [0.7, { hy: -0.55, hz: -0.5, hips: Sp(-1.1), spine: Sp(-0.1), head: Sp(-0.2), hR: Hp(0.7), hL: Hp(0.3), kR: Kn(1.2), kL: Kn(0.9), sR: R(0.6, 1.0), sL: Lf(0.6, 1.0), eR: E(0.4), eL: E(0.4) }, 'in2'],
    [1.1, { hy: -0.85, hz: -0.7, hips: Sp(-1.5), spine: Sp(0.0), head: Sp(0.0), hR: Hp(0.2), hL: Hp(0.0), kR: Kn(0.3), kL: Kn(0.1), sR: R(0.0, 0.9), sL: Lf(0.0, 0.9), eR: E(0.2), eL: E(0.2) }, 'out'],
  ], 1.1, ready, true);
}
export function staggerAnim() {
  const ready = makePose();
  return compileKF([
    [0, {}, 'io'], [0.16, { hips: Sp(0.2, 0.2), spine: Sp(-0.4, 0.3), head: Sp(-0.35), sR: R(0.4, 0.9), sL: Lf(0.4, 0.9), eR: E(0.6), eL: E(0.6), hR: Hp(-0.2), kR: Kn(0.3), hz: -0.1 }, 'out'],
    [0.5, { hips: Sp(0.1, 0.1), spine: Sp(-0.2, 0.1), head: Sp(-0.15), sR: R(0.4, 0.7), sL: Lf(0.4, 0.7), eR: E(0.5), eL: E(0.5), hz: -0.05 }, 'io'],
  ], 0.7, ready);
}
