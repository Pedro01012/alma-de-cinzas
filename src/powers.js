// Poderes do cavaleiro (Q fogo · R gelo · F raio · C sombra · V luz): gastam Essência, têm recarga e saem com um gesto da arma em punho.
// Este módulo define cada poder (custo, recarga, gesto), os efeitos que produzem e os projéteis (proj.js).
// Contrato com o jogador (player.js): `PODERES[id]`, `castClip(poder, arma)` e, no instante `rel` do gesto, `G.powers.release(id, jogador)`;
// enquanto o gesto se prepara, `G.powers.charge(id, jogador)`. O jogador guarda o alvo em `castTarget` (inimigo ou null) e olha para onde o poder vai.
// Dano: sempre por G.combat.power(...) (pacote com `kind`); estados alterados por status.js. Sem alocação por quadro.
import * as THREE from 'three';
import { G } from './state.js';
import { clamp, angDiff, mulberry32 } from './util.js';
import { compileKF, R, Lf, E, Hp, Sp } from './anim.js';
import { Projectiles } from './proj.js';
import { afflict } from './status.js';

const K = (t, p, e) => [t, p, e];

// `kf`: gesto sobre a pose "pronto" da arma (mesmo formato dos golpes de weapons.js); `rel` = segundo do gesto em que o poder sai
export const PODERES = {
  fogo: {
    id: 'fogo', nome: 'Chama da Vela', desc: 'Uma bola de fogo que explode e incendeia.', tecla: 'KeyQ', botao: 'X', custo: 25, recarga: 0.9, cor: [2.6, 1.0, 0.25], css: '#ff8a3a', dur: 0.62, rel: 0.25,
    kf: [
      K(0.14, { sR: R(0.55, 0.65), eR: E(1.7), sL: Lf(0.9, 0.2), eL: E(1.6), spine: Sp(-0.05, -0.5), hips: Sp(0, -0.35), hz: -0.08, hR: Hp(-0.25), hL: Hp(0.25) }, 'io'),
      K(0.25, { sR: R(1.5, 0.05), eR: E(0.1), sL: Lf(1.4, -0.3), eL: E(0.3), spine: Sp(0.3, 0.3), hips: Sp(0, 0.2), hz: 0.3, hR: Hp(0.55), hL: Hp(-0.35) }, 'in2'),
      K(0.4, {}, 'out2')],
  },
  gelo: {
    id: 'gelo', nome: 'Geada de Aelindra', desc: 'Uma onda de cristais: congela quem está perto e deixa os distantes lentos.', tecla: 'KeyR', botao: 'B', custo: 30, recarga: 2.5, cor: [1.3, 2.1, 3.2], css: '#8fd8ff', dur: 0.86, rel: 0.32,
    kf: [                                                                      // ergue a arma com as duas mãos e crava no chão
      K(0.2, { sR: R(3.0, 0.2), eR: E(1.2), sL: Lf(2.6, -0.2), eL: E(1.2), spine: Sp(-0.45), hips: Sp(-0.1), hz: -0.1, hR: Hp(-0.35), hL: Hp(0.35) }, 'io'),
      K(0.32, { sR: R(0.8, 0.1), eR: E(0.25), sL: Lf(0.9, 0.1), eL: E(0.3), spine: Sp(0.75), hips: Sp(0.3), hz: 0.35, hy: -0.22, hR: Hp(0.7), hL: Hp(-0.5) }, 'in2'),
      K(0.52, { spine: Sp(0.8) }, 'out2')],
  },
  raio: {
    id: 'raio', nome: 'Fúria de Grimbolt', desc: 'Um raio do céu que salta entre até três inimigos e os atordoa.', tecla: 'KeyF', botao: 'Y', custo: 35, recarga: 2.0, cor: [1.7, 2.4, 4.2], css: '#a9c4ff', dur: 0.66, rel: 0.26,
    kf: [                                                                      // arma erguida ao céu, depois baixa apontando para o alvo
      K(0.12, { sR: R(3.0, 0.3), eR: E(0.7), sL: Lf(0.5, 0.7), eL: E(1.0), spine: Sp(-0.35, 0.2), hips: Sp(-0.05), hz: -0.05, hR: Hp(-0.2), hL: Hp(0.2) }, 'io'),
      K(0.26, { sR: R(1.5, 0.05), eR: E(0.15), sL: Lf(1.0, -0.4), eL: E(0.5), spine: Sp(0.45, -0.15), hips: Sp(0, -0.1), hz: 0.22, hR: Hp(0.5), hL: Hp(-0.4) }, 'in2'),
      K(0.4, {}, 'out2')],
  },
  sombra: {
    id: 'sombra', nome: 'Passo da Morte', desc: 'Atravessa os golpes e reaparece atrás do alvo: o próximo golpe é pelas costas.', tecla: 'KeyC', botao: 'A', custo: 20, recarga: 1.6, cor: [1.1, 0.35, 2.2], css: '#b27cff', dur: 0.5, rel: 0.12,
    inv: 0.5, cancel: true,                                                   // invulnerável do início do gesto até depois do salto; um toque de ataque cancela a recuperação
    kf: [                                                                      // agacha, some e reaparece já avançando
      K(0.07, { sR: R(0.4, 0.9), eR: E(1.3), sL: Lf(0.5, 0.7), eL: E(1.2), spine: Sp(0.35, 0.35), hips: Sp(0.12, 0.25), hy: -0.2, hR: Hp(0.45), hL: Hp(-0.1) }, 'io'),
      K(0.13, { sR: R(1.4, 0.1), eR: E(0.2), sL: Lf(0.4, -0.5), eL: E(0.9), spine: Sp(0.6, -0.2), hips: Sp(0.1, -0.15), hz: 0.3, hy: -0.15, hR: Hp(0.7), hL: Hp(-0.5) }, 'in2'),
      K(0.32, {}, 'out2')],
  },
  luz: {
    id: 'luz', nome: 'Luz de Valerian', desc: 'Um pulso de luz sagrada: cura o cavaleiro, ofusca quem está perto e fere mortos-vivos e demônios.', tecla: 'KeyV', botao: 'up', custo: 40, recarga: 3.0, cor: [2.8, 2.2, 1.0], css: '#ffe27a', dur: 0.85, rel: 0.34,
    kf: [                                                                      // ergue a arma e o escudo ao alto, abre os braços e solta o pulso com o corpo para a frente
      K(0.2, { sR: R(2.9, 0.75), eR: E(0.5), sL: Lf(2.9, 0.75), eL: E(0.5), spine: Sp(-0.45), hips: Sp(-0.08), hz: -0.08, hy: 0.04, hR: Hp(-0.2), hL: Hp(0.2) }, 'io'),
      K(0.34, { sR: R(1.9, 1.1), eR: E(0.3), sL: Lf(1.9, 1.1), eL: E(0.3), spine: Sp(0.3), hips: Sp(0.05), hz: 0.12, hy: -0.08, hR: Hp(0.35), hL: Hp(-0.2) }, 'in2'),
      K(0.58, {}, 'out2')],
  },
};
export const ORDEM = ['fogo', 'gelo', 'raio', 'sombra', 'luz'];                                    // ordem na interface (Q R F C V)

// gesto compilado para cada arma (a pose "pronto" muda de arma para arma)
const clips = new Map();
export function castClip(p, w) {
  const key = p.id + ':' + w.id; let c = clips.get(key);
  if (!c) { c = { c: compileKF(p.kf, p.dur, w.ready), rel: p.rel, dur: p.dur, cancel: !!p.cancel }; clips.set(key, c); }
  return c;
}

const rnd = mulberry32(4242);                                    // só para efeitos e enfeites (a posição dos cristais não afeta o jogo)
const ICE = { reach: 9.5, half: 0.55, speed: 18, dmg: 20, freezeR: 6.5, freezeT: 2.2, chillT: 3.5 };      // onda de gelo: alcance (m), meio ângulo (rad), velocidade (m/s)
const SOMBRA = { range: 13, behind: 1.5, free: 6.5, window: 1.6, daze: 0.8, hide: 0.12 };      // salto: alcance (m), distância atrás do alvo, passo sem alvo, janela do golpe sombrio (s), alvo desorientado (s), tempo invisível (s)
const LUZ = { R: 6.5, heal: 32, healT: 1.2, push: 15, daze: 0.6, fear: 2.5, dmg: 26, ghost: 1.5, reveal: 14, revealT: 5 };      // luz: raio do pulso (m), cura (vida, em s), empurrão (m/s), atordoamento e medo (s), dano sagrado (×1,5 em espectros), revelação (m, s)
const SIDE = [0, 0.6, -0.6, 1.2, -1.2];                                                          // ângulos (rad) tentados em volta das costas do alvo
const RAIO = { dmg: 30, falloff: 0.73, jumps: 2, chainR: 7, wetR: 11, wet: 1.5, shock: 0.9, delay: 0.1 };      // raio: dano do 1º alvo, queda a cada salto, saltos, alcance do salto (m), água ×1,5
const _o = new THREE.Vector3(), _a = new THREE.Vector3();
// ponta da arma (ou a mão, se não houver) em coordenadas de mundo
function tipOf(rig, out) {
  const tr = rig.equipped && rig.equipped.trails[0];
  if (tr) { tr.obj.updateWorldMatrix(true, false); return out.set(0, 0, tr.tip ?? tr.len ?? 0.8).applyMatrix4(tr.obj.matrixWorld); }
  rig.handR.updateWorldMatrix(true, false); return out.setFromMatrixPosition(rig.handR.matrixWorld);
}

export class Powers {
  constructor() {
    this.proj = new Projectiles((p, t, x, y, z) => this._impact(p, t, x, y, z), (p, dt) => this._fly(p, dt));
    this.blinkT = 0; this.auraT = 0; this.revealT = 0; this.revealX = 0; this.revealZ = 0;
    this.chains = []; for (let i = 0; i < 4; i++) this.chains.push({ on: false, att: null, t: 0, sx: 0, sy: 0, sz: 0, tgt: null, dmg: 0, jumps: 0, first: false, hit: [] });      // raios em curso (reaproveitados)
    this.waves = []; for (let i = 0; i < 3; i++) this.waves.push({ on: false, att: null, ox: 0, oy: 0, oz: 0, a: 0, t: 0, f: 0, hit: [] });      // ondas de gelo em curso (reaproveitadas)
  }
  update(dt) {
    this.proj.update(dt); this._waves(dt); this._chains(dt);
    if (this.blinkT > 0 && (this.blinkT -= dt) <= 0) this._show();
    if (this.revealT > 0) this.revealT -= dt;
    const P = G.player;
    if (P && P.shadowT > 0 && G.fx && (this.auraT -= dt) <= 0) { this.auraT = 0.05; tipOf(P.rig, _o); G.fx.wisp(_o.x, _o.y, _o.z); }      // golpe sombrio pronto: fiapos de sombra na arma
  }
  _show() { this.blinkT = 0; if (G.player) G.player.rig.root.visible = true; }
  clear() { this._show(); this.revealT = 0; this.proj.clear(); for (const w of this.waves) { w.on = false; w.hit.length = 0; } for (const ch of this.chains) { ch.on = false; ch.tgt = null; ch.hit.length = 0; } }

  // faíscas na ponta da arma enquanto o gesto se prepara
  charge(id, c) {
    const pw = PODERES[id], fx = G.fx; if (!fx) return;
    tipOf(c.rig, _o); fx.charge(_o.x, _o.y, _o.z, pw.cor[0], pw.cor[1], pw.cor[2]);
  }

  release(id, c) {
    switch (id) {
      case 'fogo': return this._fogo(c);
      case 'gelo': return this._gelo(c);
      case 'raio': return this._raio(c);
      case 'sombra': return this._sombra(c);
      case 'luz': return this._luz(c);
    }
  }

  // ---------------------------------------------------------------- Chama da Vela
  _fogo(c) {
    const v = tipOf(c.rig, _o), t = c.castTarget, SP = 21;
    let dx, dy, dz;
    if (t && t.alive) {                                                       // mira no peito do alvo, com antecipação do movimento dele
      t.chest(_a); const d = Math.hypot(_a.x - v.x, _a.z - v.z), lead = Math.min(0.5, d / SP) * 0.7;
      dx = _a.x + t.vel.x * lead - v.x; dy = _a.y - v.y; dz = _a.z + t.vel.z * lead - v.z;
    } else { dx = Math.sin(c.yaw); dy = 0.0; dz = Math.cos(c.yaw); }
    const il = 1 / (Math.hypot(dx, dy, dz) || 1);
    dx *= il; dy *= il; dz *= il;
    this.proj.spawn('fogo', c, v.x + dx * 0.3, v.y + dy * 0.3, v.z + dz * 0.3, dx * SP, dy * SP, dz * SP, { r: 0.3, life: 1.7, dmg: 24 });
    if (G.fx) { G.fx.flash(v.x, v.y, v.z, 1.1, 3.4, 1.6, 0.5); G.fx.spark(v.x, v.y, v.z, dx, dy, dz, 10, 6, 2.6, 1.0, 0.25, 0.08); }
    if (G.camRig) G.camRig.shake(0.22);
  }
  _explodeFogo(p, x, y, z) {
    const att = p.owner, R_ = 2.4, list = G.combat.foes(att), fx = G.fx;
    if (fx) fx.explode(x, y, z, R_);
    if (G.camRig) G.camRig.shake(0.45);
    for (let i = list.length - 1; i >= 0; i--) {
      const t = list[i]; if (!t || !t.alive) continue;
      const dx = t.pos.x - x, dz = t.pos.z - z, d = Math.hypot(dx, dz);
      if (d - t.radius > R_ || y < t.pos.y - 1.2 || y > t.pos.y + t.height + 1.2) continue;
      const il = 1 / (d || 1), k = 1 - 0.45 * clamp(d / R_, 0, 1);
      const res = G.combat.power(att, t, p.o.dmg * k, 'fire', 1.2, t.pos.x, t.pos.y + t.height * 0.55, t.pos.z, dx * il, dz * il);
      if (res && t.alive) afflict(t, 'burn', 4, 6 * k);
    }
  }

  // ---------------------------------------------------------------- Geada de Aelindra
  // onda em leque à frente do cavaleiro: cristais brotam do chão acompanhando a frente; quem ela alcança leva dano de gelo e
  // fica congelado (perto) ou lento (longe). A onda fica em `waves` e avança em `_waves`.
  _gelo(c) {
    const t = c.castTarget; let a = c.yaw;
    if (t && t.alive) a = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z);
    let w = null; for (const q of this.waves) if (!q.on) { w = q; break; }
    if (!w) w = this.waves[0];
    w.on = true; w.att = c; w.ox = c.pos.x; w.oy = c.pos.y; w.oz = c.pos.z; w.a = a; w.t = 0; w.f = 0; w.hit.length = 0;
    const fx = G.fx, cr = fx && fx.crystals;
    if (cr) for (let d = 1.4; d < ICE.reach + 0.6; d += 1.25) {                                      // fileiras de cristais, cada vez maiores e mais abertas
      const n = clamp(Math.round(2 * ICE.half * d / 1.35), 1, 9);
      for (let i = 0; i < n; i++) {
        const dd = d + (rnd() - 0.5) * 0.7, off = n > 1 ? ((i + 0.5) / n * 2 - 1) * ICE.half + (rnd() - 0.5) * 0.12 : 0, an = a + off;
        const x = w.ox + Math.sin(an) * dd, z = w.oz + Math.cos(an) * dd;
        cr.add(x, G.world.height(x, z) - 0.06, z, 0.8 + 0.12 * dd + rnd() * 0.75, 0.32 + rnd() * 0.26, 0.12 + rnd() * 0.3, (rnd() - 0.5) * 0.5, an + (rnd() - 0.5) * 0.7, dd / ICE.speed, 1.2 + rnd() * 0.5);
      }
    }
    if (fx) {
      tipOf(c.rig, _o);
      fx.flash(_o.x, _o.y, _o.z, 1.2, 1.4, 2.4, 3.4);
      fx.spark(c.pos.x + Math.sin(a) * 0.9, c.pos.y + 0.15, c.pos.z + Math.cos(a) * 0.9, Math.sin(a), 0.5, Math.cos(a), 16, 5, 1.3, 2.2, 3.2, 0.07);
      fx.puff(c.pos.x + Math.sin(a) * 1.2, c.pos.y + 0.2, c.pos.z + Math.cos(a) * 1.2, 8, 0.78, 0.9, 1.0, 0.8, 1.8, 0.4);
    }
    if (G.camRig) G.camRig.shake(0.3);
  }
  _waves(dt) {
    const fx = G.fx;
    for (let k = 0; k < this.waves.length; k++) {
      const w = this.waves[k]; if (!w.on) continue;
      const f0 = w.f; w.t += dt; w.f = Math.min(ICE.reach, ICE.speed * w.t);
      if (fx) {                                                                                      // neblina e brilho na frente da onda
        const n = Math.min(6, Math.ceil((w.f - f0) * (0.35 + 0.5 * w.f)));
        for (let i = 0; i < n; i++) {
          const d = f0 + rnd() * (w.f - f0 + 0.2), an = w.a + (rnd() * 2 - 1) * ICE.half, x = w.ox + Math.sin(an) * d, z = w.oz + Math.cos(an) * d;
          fx.iceMist(x, G.world.height(x, z), z);
        }
      }
      const list = G.combat.foes(w.att);
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i]; if (!e || !e.alive || w.hit.indexOf(e) >= 0) continue;
        const dx = e.pos.x - w.ox, dz = e.pos.z - w.oz, d = Math.hypot(dx, dz);
        if (d - e.radius > w.f || Math.abs(e.pos.y - w.oy) > 3) continue;
        if (Math.abs(angDiff(w.a, Math.atan2(dx, dz))) > ICE.half + Math.atan2(e.radius, Math.max(d, 0.6))) continue;
        w.hit.push(e);
        const il = 1 / (d || 1), res = G.combat.power(w.att, e, ICE.dmg, 'ice', 1.5, e.pos.x, e.pos.y + e.height * 0.5, e.pos.z, dx * il, dz * il);
        if (res && e.alive) { if (d < ICE.freezeR) afflict(e, 'freeze', ICE.freezeT); else afflict(e, 'chill', ICE.chillT); }
      }
      if (w.f >= ICE.reach) w.on = false;
    }
  }

  // ---------------------------------------------------------------- Fúria de Grimbolt
  // um raio cai do céu no alvo (o travado ou o mais próximo da mira) e salta, com um breve atraso, para o inimigo mais próximo que ainda não levou
  // (até 2 saltos, cada um com 73 % do dano). Quem leva o raio entra em choque (trava por 0,9 s). Em água o raio faz ×1,5 e salta mais longe.
  _raio(c) {
    const t = c.castTarget, fx = G.fx; let ch = null;
    for (let i = 0; i < this.chains.length; i++) if (!this.chains[i].on) { ch = this.chains[i]; break; }
    if (!ch) ch = this.chains[0];
    ch.att = c; ch.hit.length = 0; ch.jumps = RAIO.jumps; ch.dmg = RAIO.dmg; ch.first = true; ch.t = 0;
    if (fx) { tipOf(c.rig, _o); fx.flash(_o.x, _o.y, _o.z, 0.9, 1.6, 2.4, 4.0); }
    if (t && t.alive) {
      ch.on = true; ch.tgt = t; ch.sx = t.pos.x + (rnd() - 0.5) * 3; ch.sy = t.pos.y + 32; ch.sz = t.pos.z + (rnd() - 0.5) * 3;
      this._zap(ch);
    } else {                                                                                       // sem alvo: o raio cai no chão à frente
      ch.on = false; ch.tgt = null;
      const x = c.pos.x + Math.sin(c.yaw) * 12, z = c.pos.z + Math.cos(c.yaw) * 12, y = G.world.height(x, z);
      if (fx) {
        fx.lightning(x + (rnd() - 0.5) * 3, y + 32, z + (rnd() - 0.5) * 3, x, y + 0.1, z, true);
        fx.flash(x, y + 0.4, z, 1.7, 0.9, 1.4, 3.0); fx.spark(x, y + 0.2, z, 0, 1, 0, 24, 7, 1.4, 2.2, 4.0, 0.05); fx.puff(x, y + 0.2, z, 6, 0.45, 0.4, 0.33, 0.6, 1.5, 0.4);
      }
      if (G.camRig) G.camRig.shake(0.25);
    }
  }
  _chains(dt) {
    for (let k = 0; k < this.chains.length; k++) { const ch = this.chains[k]; if (!ch.on) continue; ch.t -= dt; if (ch.t <= 0) this._zap(ch); }
  }
  // o raio atinge `ch.tgt`, vindo de (sx,sy,sz); em seguida agenda o salto
  _zap(ch) {
    const e = ch.tgt, fx = G.fx;
    if (!e || !e.alive) { ch.on = false; return; }
    e.chest(_a);
    const wet = G.world.inWater(e.pos.x, e.pos.z);
    if (fx) { fx.lightning(ch.sx, ch.sy, ch.sz, _a.x, _a.y, _a.z, ch.first); fx.flash(_a.x, _a.y, _a.z, ch.first ? 1.7 : 1.1, 0.9, 1.4, 3.0); }
    if (G.camRig) G.camRig.shake(ch.first ? 0.32 : 0.16);
    ch.hit.push(e);
    const dx = e.pos.x - ch.att.pos.x, dz = e.pos.z - ch.att.pos.z, il = 1 / (Math.hypot(dx, dz) || 1);
    const res = G.combat.power(ch.att, e, ch.dmg * (wet ? RAIO.wet : 1), 'lightning', 2, e.pos.x, _a.y, e.pos.z, dx * il, dz * il);
    if (res && e.alive) afflict(e, 'shock', RAIO.shock);
    if (ch.jumps > 0) {                                                                              // salta para o mais próximo que ainda não levou
      const list = G.combat.foes(ch.att), R_ = wet ? RAIO.wetR : RAIO.chainR; let best = null, bd = R_ * R_;
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i]; if (!o || !o.alive || ch.hit.indexOf(o) >= 0) continue;
        const ox = o.pos.x - e.pos.x, oz = o.pos.z - e.pos.z, d2 = ox * ox + oz * oz; if (d2 < bd) { bd = d2; best = o; }
      }
      if (best) { ch.sx = _a.x; ch.sy = _a.y; ch.sz = _a.z; ch.tgt = best; ch.dmg *= RAIO.falloff; ch.jumps--; ch.t = RAIO.delay; ch.first = false; return; }
    }
    ch.on = false; ch.tgt = null;
  }

  // ---------------------------------------------------------------- Passo da Morte
  // o cavaleiro vira fumaça e reaparece atrás do alvo (travado ou o mais próximo da mira, até 13 m), de frente para ele; o alvo fica desorientado por
  // 0,8 s e o primeiro golpe depois do salto é um golpe pelas costas garantido (combat.js lê `shadowT`). Sem alvo, dá um passo de 6,5 m à frente.
  // Passa por cima de golpes: o jogador fica invulnerável (PODERES.sombra.inv) desde o início do gesto.
  _spot(x, z, r) { _o.set(x, 0, z); return !G.world.inWater(x, z, 1.1) && !G.world.resolve(_o, r); }      // lugar livre: sem água funda e sem tocar em colisores
  _sombra(c) {
    const t = c.castTarget, ox = c.pos.x, oy = c.pos.y, oz = c.pos.z, fx = G.fx; let nx = ox, nz = oz, ok = false, behind = false;
    if (t && t.alive) {
      const dx = t.pos.x - ox, dz = t.pos.z - oz, d = Math.hypot(dx, dz), R_ = t.radius + SOMBRA.behind;
      if (d <= SOMBRA.range + t.radius) for (let i = 0; i < SIDE.length && !ok; i++) {                  // atrás do alvo; se não couber, um pouco para o lado
        const a = t.yaw + Math.PI + SIDE[i], x = t.pos.x + Math.sin(a) * R_, z = t.pos.z + Math.cos(a) * R_;
        if (this._spot(x, z, c.radius)) { nx = x; nz = z; ok = true; behind = true; }
      }
      if (!ok) {                                                                                        // longe demais ou sem espaço: vai o mais perto possível pela reta
        const ux = dx / (d || 1), uz = dz / (d || 1);
        for (let s = Math.min(SOMBRA.range, Math.max(0, d - R_)); s > 1 && !ok; s -= 1) { const x = ox + ux * s, z = oz + uz * s; if (this._spot(x, z, c.radius)) { nx = x; nz = z; ok = true; } }
      }
    } else {
      for (let s = SOMBRA.free; s > 1.2 && !ok; s -= 0.8) { const x = ox + Math.sin(c.yaw) * s, z = oz + Math.cos(c.yaw) * s; if (this._spot(x, z, c.radius)) { nx = x; nz = z; ok = true; } }
    }
    if (fx) fx.shadowPuff(ox, oy, oz);
    if (ok) {
      if (fx) fx.shadowTrail(ox, oy, oz, nx, G.world.height(nx, nz), nz);
      c.teleport(nx, nz, t && t.alive ? Math.atan2(t.pos.x - nx, t.pos.z - nz) : c.yaw);
      if (fx) fx.shadowPuff(c.pos.x, c.pos.y, c.pos.z);
      c.shadowT = SOMBRA.window; this.blinkT = SOMBRA.hide; c.rig.root.visible = false;
      if (behind && t.stagger) t.stagger(SOMBRA.daze);
    }
    if (G.camRig) G.camRig.shake(0.14);
  }

  // ---------------------------------------------------------------- Luz de Valerian
  // pulso de luz em volta do cavaleiro: cura-o aos poucos (Player.heal); quem está a até 6,5 m é empurrado, atordoado e posto em fuga (estado Medo);
  // mortos-vivos e demônios (cfg.tags 'undead' | 'demon') levam dano sagrado em vez de fugir ('ghost' leva ×1,5). A luz também revela, por alguns
  // segundos, o que alcança: `revealed(x, z)` (espectros e passagens escondidas consultam isso).
  _luz(c) {
    const fx = G.fx, list = G.combat.foes(c);
    c.heal(LUZ.heal, LUZ.healT);
    this.revealT = LUZ.revealT; this.revealX = c.pos.x; this.revealZ = c.pos.z;
    if (fx) fx.holyPulse(c.pos.x, c.pos.y, c.pos.z, LUZ.R);
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i]; if (!e || !e.alive) continue;
      const dx = e.pos.x - c.pos.x, dz = e.pos.z - c.pos.z, d = Math.hypot(dx, dz);
      if (d - e.radius > LUZ.R || Math.abs(e.pos.y - c.pos.y) > 3) continue;
      const il = 1 / (d || 1), nx = dx * il, nz = dz * il, k = 1 - 0.4 * clamp(d / LUZ.R, 0, 1), tags = e.cfg.tags, unholy = !!tags && (tags.indexOf('undead') >= 0 || tags.indexOf('demon') >= 0);
      e.wake();
      if (unholy) G.combat.power(c, e, LUZ.dmg * k * (tags.indexOf('ghost') >= 0 ? LUZ.ghost : 1), 'holy', 2, e.pos.x, e.pos.y + e.height * 0.55, e.pos.z, nx, nz);
      if (!e.alive) continue;
      if (e.st.freeze <= 0) { e.vel.x += nx * LUZ.push * k; e.vel.z += nz * LUZ.push * k; }          // congelado não é empurrado (a velocidade ficaria guardada até o degelo)
      e.stagger(unholy ? LUZ.daze + 0.4 : LUZ.daze);
      if (!unholy) afflict(e, 'fear', LUZ.fear);
      if (fx) fx.flash(e.pos.x, e.pos.y + e.height * 0.85, e.pos.z, 0.9, 2.2, 1.8, 0.8);
    }
    if (G.camRig) G.camRig.shake(0.3);
  }
  // a luz do último pulso alcança este ponto? `pad` alarga a área (raio do corpo)
  revealed(x, z, pad = 0) { const dx = x - this.revealX, dz = z - this.revealZ, R_ = LUZ.reveal + pad; return this.revealT > 0 && dx * dx + dz * dz <= R_ * R_; }

  // ---------------------------------------------------------------- projéteis
  _fly(p, dt) {
    if (p.kind === 'fogo' && G.fx) G.fx.fireball(p.x, p.y, p.z, p.vx, p.vy, p.vz);
  }
  _impact(p, t, x, y, z) {
    if (p.kind === 'fogo') { this._explodeFogo(p, x, y, z); return true; }
    return true;
  }
}
