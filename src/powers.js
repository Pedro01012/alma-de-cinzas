// Poderes do cavaleiro (Q fogo · R gelo · F raio · C sombra · V luz): gastam Essência, têm recarga e saem com um gesto da arma em punho.
// Este módulo define cada poder (custo, recarga, gesto), os efeitos que produzem e os projéteis (proj.js).
// Contrato com o jogador (player.js): `PODERES[id]`, `castClip(poder, arma)` e, no instante `rel` do gesto, `G.powers.release(id, jogador)`;
// enquanto o gesto se prepara, `G.powers.charge(id, jogador)`. O jogador guarda o alvo em `castTarget` (inimigo ou null) e olha para onde o poder vai.
// Dano: sempre por G.combat.power(...) (pacote com `kind`); estados alterados por status.js. Sem alocação por quadro.
import * as THREE from 'three';
import { G } from './state.js';
import { clamp } from './util.js';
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
};
export const ORDEM = ['fogo'];                                    // ordem na interface (Q R F C V)

// gesto compilado para cada arma (a pose "pronto" muda de arma para arma)
const clips = new Map();
export function castClip(p, w) {
  const key = p.id + ':' + w.id; let c = clips.get(key);
  if (!c) { c = { c: compileKF(p.kf, p.dur, w.ready), rel: p.rel, dur: p.dur }; clips.set(key, c); }
  return c;
}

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
  }
  update(dt) { this.proj.update(dt); }
  clear() { this.proj.clear(); }

  // faíscas na ponta da arma enquanto o gesto se prepara
  charge(id, c) {
    const pw = PODERES[id], fx = G.fx; if (!fx) return;
    tipOf(c.rig, _o); fx.charge(_o.x, _o.y, _o.z, pw.cor[0], pw.cor[1], pw.cor[2]);
  }

  release(id, c) {
    switch (id) {
      case 'fogo': return this._fogo(c);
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

  // ---------------------------------------------------------------- projéteis
  _fly(p, dt) {
    if (p.kind === 'fogo' && G.fx) G.fx.fireball(p.x, p.y, p.z, p.vx, p.vy, p.vz);
  }
  _impact(p, t, x, y, z) {
    if (p.kind === 'fogo') { this._explodeFogo(p, x, y, z); return true; }
    return true;
  }
}
