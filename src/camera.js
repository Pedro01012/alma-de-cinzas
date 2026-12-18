// Câmera de 3ª pessoa: órbita em volta do jogador, colisão com terreno/troncos/água, trava de mira, FOV dinâmico e tremor.
// Convenção: `yaw` é a direção horizontal para onde a câmera OLHA (0 = +Z, π/2 = +X); `pitch` > 0 = câmera acima do alvo olhando para baixo.
// Sem alocações por quadro (vetores temporários no módulo).
import * as THREE from 'three';
import { G } from './state.js';
import { clamp, damp, dampAngle, angDiff } from './util.js';

const _p = new THREE.Vector3();
export const CAM = {
  dist: 4.4, distMin: 2.2, distMax: 7.5, height: 1.5, shoulder: 0.32,   // m
  pitchMin: -0.28, pitchMax: 1.28, pitchDef: 0.2,
  sens: 0.0022,                  // rad por pixel de mouse (× G.settings.sens)
  padSpeed: 2.6,                 // rad/s com o analógico direito inclinado ao máximo
  lockPitch: 0.26,
};

export class CameraRig {
  constructor(cam) {
    this.cam = cam;
    this.yaw = Math.PI; this.pitch = CAM.pitchDef;
    this.dist = CAM.dist; this.want = CAM.dist;       // distância real (após colisão) e desejada (roda do mouse)
    this.target = new THREE.Vector3(); this.look = new THREE.Vector3(); this.pos = new THREE.Vector3();
    this.fov = G.settings.fov; this.aim = 0; this.sprintK = 0;
    this.shakeA = 0; this.t = 0; this.lock = null;     // lock: entidade travada (tem .pos)
    this.titleT = 0;
    // ---- câmera de cena: mistura a pose de seguimento com uma pose de cena (sem alocar por quadro) ----
    this.cenaModo = 0;                                 // 0 = segue o jogador · 1 = vai para a pose de cena e fica nela · 2 = volta para o jogador
    this.cenaDe = { pos: new THREE.Vector3(), look: new THREE.Vector3() };     // de onde a mistura parte
    this.cenaAlvo = { pos: new THREE.Vector3(), look: new THREE.Vector3() };   // a pose de cena (modo 1)
    this.baseP = new THREE.Vector3(); this.baseL = new THREE.Vector3();       // pose mostrada neste quadro, sem tremor
    this.cenaT = 0; this.cenaDur = 0; this.cenaAoFim = null;
  }
  get cenaAtiva() { return this.cenaModo !== 0; }
  // coloca a câmera exatamente atrás do alvo, sem suavização (início do jogo, teleporte)
  snap(p, yaw = this.yaw) {
    this.yaw = yaw; this.pitch = CAM.pitchDef; this.dist = this.want;
    this.target.set(p.pos.x, p.pos.y + CAM.height, p.pos.z);
    this._place(0, p, true);
  }
  shake(a) { this.shakeA = Math.max(this.shakeA, a); }
  // direção horizontal da câmera (frente)
  forward(out) { return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }

  update(dt, p, inp) {
    this.t += dt;
    const S = G.settings;
    // ---- entrada: mouse (pixels) e analógico direito (por segundo) ----
    if (inp && !this.lock) {
      let dx = inp.dx + inp.sim.lx, dy = inp.dy + inp.sim.ly;
      if (inp.pad) { dx += inp.pad.rx * (CAM.padSpeed / CAM.sens) * dt; dy += inp.pad.ry * (CAM.padSpeed / CAM.sens) * dt; }
      const k = CAM.sens * S.sens;
      this.yaw -= dx * k;                                             // mouse à direita → olha para a direita (yaw diminui)
      this.pitch = clamp(this.pitch + dy * k * (S.invertY ? -1 : 1), CAM.pitchMin, CAM.pitchMax);
    }
    if (inp && inp.wheel) this.want = clamp(this.want + inp.wheel * 0.6, CAM.distMin, CAM.distMax);
    // ---- trava de mira: a câmera acompanha o alvo ----
    if (this.lock) {
      const l = this.lock;
      if (l.alive === false) this.lock = null;
      else {
        const dx = l.pos.x - p.pos.x, dz = l.pos.z - p.pos.z, d = Math.hypot(dx, dz);
        this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 7, dt);
        this.pitch = damp(this.pitch, clamp(CAM.lockPitch + 0.05 * Math.max(0, 8 - d) * 0.3, 0.18, 0.5), 5, dt);
      }
    }
    // ---- alvo suavizado (o corpo se move rápido; a câmera não treme) ----
    const T = this.target, ty = p.pos.y + CAM.height - (p.crouchK || 0) * 0.35;
    const kx = Math.min(1, 1 - Math.exp(-22 * dt));
    T.x += (p.pos.x - T.x) * kx; T.z += (p.pos.z - T.z) * kx; T.y += (ty - T.y) * (1 - Math.exp(-12 * dt));
    // ---- FOV: corrida abre, mira fecha ----
    this.sprintK = damp(this.sprintK, p.sprinting ? 1 : 0, 5, dt);
    this.aim = damp(this.aim, p.aiming ? 1 : 0, 9, dt);
    const fov = S.fov + this.sprintK * 6 - this.aim * 14;
    if (Math.abs(fov - this.fov) > 0.01) { this.fov = fov; this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
    this._place(dt, p, false);
  }

  // ---- câmera de cena (o Diretor chama pelo Palco: cam / camJogador) ----
  // Vai para a pose de cena (câmera em `pos`, olhando para `alvo`; ambos {x,y,z}) em `dur` s e fica nela até cenaVoltar/cenaFim.
  // `aoFim()` é chamado ao chegar (na hora se dur <= 0) e SEMPRE: uma chamada nova, cenaVoltar ou cenaFim liberam a anterior.
  // Um corte (dur <= 0) já vale como a pose atual: uma subida chamada logo em seguida parte dele, não da câmera de antes.
  // O seguimento do jogador continua rodando por baixo, então a volta acompanha o jogador vivo.
  cenaPara(pos, alvo, dur, aoFim) {
    this._cenaLiberar();
    this.cenaDe.pos.copy(this.baseP); this.cenaDe.look.copy(this.baseL);
    this.cenaAlvo.pos.set(pos.x, pos.y, pos.z); this.cenaAlvo.look.set(alvo.x, alvo.y, alvo.z);
    this.cenaModo = 1; this.cenaT = 0; this.cenaDur = dur > 0 ? dur : 0; this.cenaAoFim = aoFim || null;
    if (this.cenaDur === 0) {                          // corte: a pose já vale para quem for chamado agora (um corte seguido de uma subida parte dele, sem esperar o quadro)
      this.baseP.copy(this.cenaAlvo.pos); this.baseL.copy(this.cenaAlvo.look);
      this._cenaLiberar();
    }
  }
  // Volta para a câmera do jogador em `dur` s; `aoFim()` ao chegar (na hora se não há cena ou dur <= 0).
  cenaVoltar(dur, aoFim) {
    this._cenaLiberar();
    if (this.cenaModo === 0) { if (aoFim) aoFim(); return; }
    this.cenaDe.pos.copy(this.baseP); this.cenaDe.look.copy(this.baseL);
    this.cenaModo = 2; this.cenaT = 0; this.cenaDur = dur > 0 ? dur : 0; this.cenaAoFim = aoFim || null;
    if (this.cenaDur === 0) this.cenaFim();
  }
  // Corta para a câmera do jogador agora e libera quem esperava (fim de cena, pulo).
  cenaFim() { this.cenaModo = 0; this._cenaLiberar(); }
  _cenaLiberar() { const f = this.cenaAoFim; this.cenaAoFim = null; if (f) f(); }

  // modo título: órbita lenta em volta do personagem
  title(dt, p) {
    this.t += dt; this.titleT += dt;
    this.yaw += dt * 0.07; this.pitch = 0.1 + Math.sin(this.titleT * 0.2) * 0.02;
    this.want = 5.6 * (1 + Math.sin(this.titleT * 0.13) * 0.06);
    this.target.set(p.pos.x, p.pos.y + 1.6, p.pos.z);                 // alvo alto: o cavaleiro fica na metade de baixo do quadro
    this._place(dt, p, false, true);
  }

  // free = sem deslocamento de ombro (título, cenas)
  _place(dt, p, instant, free) {
    const wd = G.world, T = this.target, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    // direção do alvo para a câmera: para trás e para cima
    const bx = -fx * cp, by = sp, bz = -fz * cp;
    // ombro: desloca o alvo para a direita da câmera (direita = (−cos, sin)) — mais ao mirar
    const sh = free ? 0 : CAM.shoulder * (1 - this.aim * 0.2) + this.aim * 0.35;
    const ox = -Math.cos(this.yaw) * sh, oz = Math.sin(this.yaw) * sh;
    const tx = T.x + ox, ty = T.y, tz = T.z + oz;
    // ---- colisão da haste (alvo → câmera): terreno, água e troncos ----
    const want = this.want * (1 - this.aim * 0.32);
    let maxD = want; const wl = wd.def.waterLevel;
    for (let i = 1; i <= 9; i++) {
      const k = want * i / 9, x = tx + bx * k, y = ty + by * k, z = tz + bz * k;
      const gy = wd.height(x, z) + 0.34;
      if (y < gy || (y < gy + 5 && wd.blockedAt(x, z, 0.22))) { maxD = Math.max(0.7, k - want / 9 * 0.9); break; }
    }
    // encolhe na hora (para não atravessar), volta devagar
    this.dist = (instant || maxD < this.dist) ? maxD : damp(this.dist, maxD, 2.6, dt);
    const d = this.dist;
    const P = this.pos; P.set(tx + bx * d, ty + by * d, tz + bz * d);
    const gy = wd.height(P.x, P.z) + 0.3;
    if (P.y < gy) P.y = gy;
    if (p && p.pos.y > wl - 0.6 && P.y < wl + 0.3) P.y = wl + 0.3;      // não mergulha a câmera na água
    // ---- pose de seguimento, sem tremor: a câmera em P olhando para (tx, ty + 0.12, tz) ----
    let cx = P.x, cy = P.y, cz = P.z, lx = tx, ly = ty + 0.12, lz = tz, chegou = false;
    // ---- câmera de cena: mistura o ponto de partida com a pose de cena (modo 1) ou com a de seguimento deste quadro (modo 2) ----
    if (this.cenaModo !== 0) {
      if (this.cenaT < this.cenaDur) this.cenaT = Math.min(this.cenaDur, this.cenaT + dt);
      const k = this.cenaDur > 0 ? this.cenaT / this.cenaDur : 1, e = k * k * (3 - 2 * k), d = this.cenaDe;
      if (this.cenaModo === 1) {
        const a = this.cenaAlvo;
        cx = d.pos.x + (a.pos.x - d.pos.x) * e; cy = d.pos.y + (a.pos.y - d.pos.y) * e; cz = d.pos.z + (a.pos.z - d.pos.z) * e;
        lx = d.look.x + (a.look.x - d.look.x) * e; ly = d.look.y + (a.look.y - d.look.y) * e; lz = d.look.z + (a.look.z - d.look.z) * e;
      } else {
        cx = d.pos.x + (cx - d.pos.x) * e; cy = d.pos.y + (cy - d.pos.y) * e; cz = d.pos.z + (cz - d.pos.z) * e;
        lx = d.look.x + (lx - d.look.x) * e; ly = d.look.y + (ly - d.look.y) * e; lz = d.look.z + (lz - d.look.z) * e;
      }
      if (k >= 1) { chegou = true; if (this.cenaModo === 2) this.cenaModo = 0; }
    }
    this.baseP.set(cx, cy, cz); this.baseL.set(lx, ly, lz);
    // ---- tremor ----
    let sx = 0, sy = 0, sz = 0;
    if (this.shakeA > 0.002) {
      const a = this.shakeA, t = this.t * 38;
      sx = Math.sin(t * 1.3) * a * 0.06; sy = Math.sin(t * 1.7 + 1.1) * a * 0.06; sz = Math.sin(t * 1.1 + 2.3) * a * 0.04;
      this.shakeA = damp(this.shakeA, 0, 7, dt);
    }
    this.cam.position.set(cx + sx, cy + sy, cz + sz);
    _p.set(lx + sx * 0.5, ly + sy * 0.5, lz + sz * 0.5);
    this.look.copy(_p);
    this.cam.lookAt(_p);
    if (chegou) this._cenaLiberar();                    // por último: quem for chamado já encontra a pose deste quadro em baseP/baseL
  }
}
