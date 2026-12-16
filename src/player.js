// Jogador — controle em 3ª pessoa do cavaleiro: andar, correr, pular, rolar, golpes (leve / pesado / corrida / escudo), guarda, troca de arma.
// Convenções: Y para cima; o personagem olha para +Z quando yaw = 0 (frente = (sin yaw, cos yaw)); o lado DIREITO do personagem é −X.
// Aqui só existe o movimento e a máquina de estados; dano causado/recebido e efeitos ficam em combat.js/fx.js (marco M2).
// Sem alocações por quadro: vetores temporários no módulo.
import * as THREE from 'three';
import { G } from './state.js';
import { clamp, damp, dampAngle } from './util.js';
import { Rig } from './rig.js';
import { Animator, rollAnim, deathAnim } from './anim.js';
import { getWeapon, equip } from './weapons.js';

export const ARMAS = ['espada', 'montante', 'lanca', 'adagas', 'martelo', 'arco'];

// parâmetros de movimento e recursos (m, s) — dá para ajustar em jogo por __dev.T
export const T = {
  walk: 3.3, sprint: 6.4, jumpV: 7.6, grav: 24, accel: 13, decel: 16, air: 2.4, turn: 13,
  radius: 0.42, maxSlope: 1.25, dropFall: 0.5, deepWater: 1.2,
  rollDur: 0.62, rollSpeed: 9.4, rollStam: 16, inv: [0.06, 0.42],
  stamMax: 100, stamRegen: 26, stamDelay: 0.75, sprintCost: 9, jumpCost: 10, exhaustAt: 30,
  heavyHold: 0.18, comboGap: 0.55, buffer: 0.4, chargeMax: 1.2,
  hpMax: 100, essMax: 100, respawnAfter: 3.6,
};

const _n = new THREE.Vector3();
// controles lidos a cada quadro (objeto reaproveitado)
const C = { mx: 0, my: 0, sprint: false, jump: false, roll: false, block: false, atkHeld: false, lightTap: false, heavyStart: false, swap: -1, swapDir: 0, lock: false };
const _mv = { x: 0, y: 0 };

export class Player {
  constructor(spawn) {
    this.spawn = { x: spawn.x, z: spawn.z, yaw: spawn.yaw || 0 };
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = this.spawn.yaw;
    this.rig = new Rig('knight'); this.rig.root.name = 'jogador'; G.scene.add(this.rig.root);
    if (this.rig.cape) this.rig.cape.ground = (x, z) => G.world.height(x, z);        // a capa repousa no chão quando o cavaleiro cai
    this.an = new Animator(this.rig);
    this.rollC = rollAnim(); this.deathC = deathAnim('fall');
    // recursos
    this.maxHp = T.hpMax; this.hp = this.maxHp; this.maxStam = T.stamMax; this.stam = this.maxStam; this.maxEss = T.essMax; this.ess = this.maxEss;
    this.stamT = 0; this.exhausted = false; this.hurtT = 0; this.deadT = 0; this.invuln = false;
    // movimento
    this.state = 'free'; this.stT = 0; this.grounded = true; this.guard = false; this.aiming = false; this.sprinting = false; this.moving = false;
    this.dirX = 0; this.dirZ = 1; this.mag = 0; this.speed = 0; this.waterK = 1; this.crouchK = 0; this.landK = 0; this.rollYaw = 0;
    this.wx = 0; this.wz = 0; this.k = T.decel; this.direct = false;      // velocidade horizontal desejada e rapidez com que é alcançada
    // combate
    this.m = null; this.kind = ''; this.mspd = 1; this.combo = 0; this.comboT = 0; this.bufLight = 0; this.bufRoll = 0;
    this.atkArm = false; this.atkT = 0; this.chargeT = 0; this.charging = false; this.hitDone = false;
    this.weapons = ARMAS.slice(); this.weaponId = ''; this.w = null;
    this.setWeapon('espada');
    this.teleport(spawn.x, spawn.z, this.yaw);
  }

  // ---------------------------------------------------------------- utilidades
  teleport(x, z, yaw = this.yaw) {
    this.pos.set(x, G.world.height(x, z), z); this.vel.set(0, 0, 0); this.yaw = yaw; this.grounded = true;
    this.sync(0);
  }
  setWeapon(id) {
    if (this.state === 'dead') return;
    this.weaponId = id; this.w = getWeapon(id); equip(this.rig, id);
    this.an.setReady(this.w.ready, this.w.readyMask);
    this.an.grip = this.rig.equipped.grip2 ? 1 : 0;       // a mão esquerda já aparece no cabo, sem "puxar" ao trocar
    this.an.stopMove(); this.an.setHold(null, 0); this.an.holdW = 0;
    this.m = null; this.kind = ''; this.combo = 0; this.comboT = 0; this.charging = false;
    if (this.state === 'attack') this.state = 'free';
  }
  nextWeapon(d) { const i = this.weapons.indexOf(this.weaponId); this.setWeapon(this.weapons[(i + d + this.weapons.length) % this.weapons.length]); }
  get dead() { return this.state === 'dead'; }
  get alive() { return this.state !== 'dead'; }
  // posição do peito (para alvos/inimigos)
  chest(out) { return out.set(this.pos.x, this.pos.y + 1.3, this.pos.z); }

  // ---------------------------------------------------------------- entrada → controles
  _read(inp, dt) {
    const c = C;
    c.mx = c.my = 0; c.sprint = c.jump = c.roll = c.block = c.atkHeld = c.lightTap = c.heavyStart = c.lock = false; c.swap = -1; c.swapDir = 0;
    if (!inp || inp.uiOpen) { this.atkArm = false; return c; }
    inp.move(_mv); c.mx = _mv.x; c.my = _mv.y;
    const shift = inp.down('ShiftLeft') || inp.down('ShiftRight') || inp.gdown('LS');
    c.sprint = shift;
    c.jump = (inp.hit('Space') && shift) || inp.ghit('A');            // Shift+Espaço = pular (parado ou correndo → salto longo)
    c.roll = (inp.hit('Space') && !shift) || inp.ghit('B');          // Espaço = rolar
    c.block = inp.mdown(2) || inp.gdown('LT');
    c.atkHeld = inp.mdown(0) || inp.gdown('RT');
    c.lock = inp.hit('Tab') || inp.mhit(1) || inp.ghit('RS');
    // ataque: toque no botão esquerdo = leve (ao soltar); segurar = pesado; no controle, RB = leve e RT = pesado
    if (inp.mhit(0)) { this.atkArm = true; this.atkT = 0; }
    if (this.atkArm) {
      this.atkT += dt;
      if (inp.mrel(0) && !inp.mdown(0)) { if (this.atkT < T.heavyHold) c.lightTap = true; this.atkArm = false; }
      else if (inp.mdown(0) && this.atkT >= T.heavyHold) { c.heavyStart = true; this.atkArm = false; }
    }
    if (inp.ghit('RB')) c.lightTap = true;
    if (inp.ghit('RT')) c.heavyStart = true;
    for (let i = 0; i < 6; i++) if (inp.hit('Digit' + (i + 1))) c.swap = i;
    if (inp.wheel) c.swapDir = inp.wheel > 0 ? 1 : -1;                  // roda do mouse: próxima / anterior
    if (inp.ghit('right')) c.swapDir = 1; if (inp.ghit('left')) c.swapDir = -1;
    return c;
  }

  // ---------------------------------------------------------------- atualização
  // inp: Input (ou null = sem controle); camYaw: direção horizontal da câmera
  update(dt, inp, camYaw) {
    const c = this._read(inp, dt), wd = G.world;
    // direção desejada no mundo a partir da câmera: frente = (sin, cos), direita = (−cos, sin); dir é unitária, mag (0..1) é a inclinação do analógico
    const sx = Math.sin(camYaw), cz = Math.cos(camYaw), len = Math.hypot(c.mx, c.my);
    if (len > 0.001) { this.dirX = (sx * c.my - cz * c.mx) / len; this.dirZ = (cz * c.my + sx * c.mx) / len; }
    this.mag = Math.min(1, len); this.moving = this.mag > 0.08;
    // água rasa: anda mais devagar
    const gy0 = wd.height(this.pos.x, this.pos.z), depth = Math.max(0, wd.def.waterLevel - gy0);
    this.waterK = 1 - 0.45 * clamp((depth - 0.35) / 1.0, 0, 1);
    // temporizadores de entrada (buffer)
    this.bufLight = c.lightTap ? T.buffer : Math.max(0, this.bufLight - dt);
    this.bufRoll = c.roll ? T.buffer : Math.max(0, this.bufRoll - dt);
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    if (this.hurtT > 0) this.hurtT -= dt;
    // troca de arma
    if ((c.swap >= 0 || c.swapDir) && this.state === 'free') {
      if (c.swap >= 0) { if (this.weapons[c.swap] && this.weapons[c.swap] !== this.weaponId) this.setWeapon(this.weapons[c.swap]); }
      else this.nextWeapon(c.swapDir);
    }
    // máquina de estados — define a velocidade desejada (wx, wz) e a rapidez com que ela é alcançada (k)
    this.wx = 0; this.wz = 0; this.k = T.decel; this.direct = false;
    switch (this.state) {
      case 'free': this._free(dt, c, camYaw); break;
      case 'roll': this._roll(dt, c); break;
      case 'attack': this._attack(dt, c); break;
      case 'dead': this._dead(dt); break;
    }
    // suaviza a velocidade horizontal
    if (!this.direct) { this.vel.x = damp(this.vel.x, this.wx, this.k, dt); this.vel.z = damp(this.vel.z, this.wz, this.k, dt); }
    this._physics(dt);
    this._resources(dt);
    this.invuln = this.state === 'roll' && this.stT >= T.inv[0] && this.stT <= T.inv[1];
    this.sync(dt);
  }

  // ---------------------------------------------------------------- livre (andar, correr, pular, guarda)
  _free(dt, c, camYaw) {
    const w = this.w, g = this.grounded;
    const hold = w.blockH || w.drawH;
    this.guard = !!hold && c.block && g && !this.exhausted && !w.ranged;
    this.aiming = !!w.ranged && c.block && g;
    this.sprinting = c.sprint && this.moving && g && !this.guard && !this.aiming && this.stam > 0 && !this.exhausted;
    let sp = (this.sprinting ? T.sprint : T.walk) * w.moveMul * this.waterK;
    if (this.guard || this.aiming) sp *= 0.55;
    this.wx = this.dirX * sp * this.mag; this.wz = this.dirZ * sp * this.mag;
    this.k = g ? (this.moving ? T.accel : T.decel) : T.air;
    // para onde o corpo olha: guarda/mira → para onde a câmera olha; senão → para onde anda
    if (this.guard || this.aiming) this.yaw = dampAngle(this.yaw, camYaw, T.turn, dt);
    else if (this.moving && g) this.yaw = dampAngle(this.yaw, Math.atan2(this.dirX, this.dirZ), T.turn, dt);
    // ações
    if (g && this.bufRoll > 0 && this.stam > 4) { this._startRoll(); return; }
    if (g && c.jump && this.stam >= 4) { this.stam = Math.max(0, this.stam - T.jumpCost); this.stamT = T.stamDelay * 0.6; this.vel.y = T.jumpV; this.grounded = false; this.pos.y += 0.02; return; }
    if (g && this.stam > 0) {
      if (this.bufLight > 0 && !w.ranged) { if (this._startAttack(this._lightKind())) { this.bufLight = 0; return; } }
      if (c.heavyStart && w.heavyC) { if (this._startAttack('heavy')) return; }
    }
    // o toque no botão com o arco não faz nada por enquanto — as flechas entram no M2
  }
  _lightKind() {
    const w = this.w;
    if (this.guard && w.bashC) return 'bash';
    if (this.sprinting && this.speed > 4.4 && w.sprintC) return 'sprint';
    return 'light';
  }

  // ---------------------------------------------------------------- rolagem
  _startRoll() {
    this.stam = Math.max(0, this.stam - T.rollStam); this.stamT = T.stamDelay;
    // direção da rolagem: a da entrada; sem entrada, para onde olha
    this.rollYaw = this.moving ? Math.atan2(this.dirX, this.dirZ) : this.yaw;
    this.yaw = this.rollYaw; this.state = 'roll'; this.stT = 0; this.bufRoll = 0; this.bufLight = 0;
    this.an.stopMove(); this.m = null; this.charging = false; this.guard = false; this.aiming = false; this.sprinting = false;
    this.an.playOvr(this.rollC, 1, false);
  }
  _roll(dt) {
    this.stT += dt; const u = clamp(this.stT / T.rollDur, 0, 1);
    const v = T.rollSpeed * (1 - 0.7 * u) * (0.6 + 0.4 * this.waterK);
    this.vel.x = Math.sin(this.rollYaw) * v; this.vel.z = Math.cos(this.rollYaw) * v; this.direct = true;
    if (this.stT >= T.rollDur) { this.state = 'free'; this.stT = 0; this.an.clearOvr(); }
  }

  // ---------------------------------------------------------------- golpes
  _startAttack(kind) {
    const w = this.w; let m = null;
    if (kind === 'light') { if (!w.lightC.length) return false; m = w.lightC[this.combo % w.lightC.length]; }
    else if (kind === 'heavy') m = w.heavyC; else if (kind === 'sprint') m = w.sprintC; else if (kind === 'bash') m = w.bashC;
    if (!m || this.stam <= 0) return false;
    this.stam = Math.max(0, this.stam - m.stam); this.stamT = T.stamDelay + 0.35;
    this.mspd = w.speedMul * (this.exhausted ? 0.8 : 1);
    this.an.play(m.c, this.mspd);
    this.m = m; this.kind = kind; this.state = 'attack'; this.chargeT = 0; this.charging = false; this.hitDone = false; this.stT = 0;
    this.sprinting = false; this.guard = false; this.comboT = 0;
    return true;
  }
  _attack(dt, c) {
    const m = this.m, an = this.an, tA = an.moveTime, spd = this.mspd;
    if (!m || (!an.move && an.finished)) return this._endAttack();
    // golpe pesado: segura a pose de preparação enquanto o botão continuar apertado
    this.charging = false;
    if (this.kind === 'heavy' && m.charge !== undefined) {
      if (tA >= m.charge - 0.001 && c.atkHeld && this.chargeT < T.chargeMax && this.stam > 0) {
        an.mspeed = 0; this.chargeT += dt; this.charging = true; this.stam = Math.max(0, this.stam - 5 * dt); this.stamT = T.stamDelay;
      } else an.mspeed = spd;
    }
    const rec = tA >= m.hit[1];
    // cancela a recuperação com rolagem ou encadeia o próximo golpe leve
    if (rec && this.grounded) {
      if (this.bufRoll > 0 && this.stam > 4) { an.stopMove(); this._startRoll(); return; }
      if (c.heavyStart && this.w.heavyC && this.kind === 'light' && this._startAttack('heavy')) return;     // leve → pesado
      if (this.kind === 'light' && this.bufLight > 0 && this.stam > 0) { this.combo++; this.bufLight = 0; if (this._startAttack('light')) return; }
    }
    // virar para onde o jogador aponta (só antes do golpe sair)
    if (tA < m.hit[0] - 0.08 && this.moving) this.yaw = dampAngle(this.yaw, Math.atan2(this.dirX, this.dirZ), 10, dt);
    // avanço (lunge) logo antes da janela de acerto; fora disso, dá só um deslize de passos
    const a0 = Math.max(0, m.hit[0] - 0.2), a1 = m.hit[0] + 0.06;
    if (m.lunge && tA >= a0 && tA <= a1 && !this.charging) {
      const v = m.lunge * spd / (a1 - a0);
      this.wx = Math.sin(this.yaw) * v; this.wz = Math.cos(this.yaw) * v; this.k = 26;
    } else {
      const f = (rec ? 0.38 : 0.12) * T.walk * this.w.moveMul * this.waterK;
      this.wx = this.dirX * f * this.mag; this.wz = this.dirZ * f * this.mag; this.k = 9;
    }
    if (an.finished && !an.move) this._endAttack();
  }
  _endAttack() {
    this.comboT = this.kind === 'light' ? T.comboGap : 0; if (this.kind !== 'light') this.combo = 0;
    this.state = 'free'; this.m = null; this.charging = false; this.an.mspeed = 1;
  }

  // ---------------------------------------------------------------- dano e morte (versão mínima; o combate completo vem no M2)
  damage(amount, fromYaw = 0, power = 1) {
    if (this.state === 'dead' || this.invuln || amount <= 0) return false;
    this.hp = Math.max(0, this.hp - amount); this.hurtT = 0.35;
    this.an.hit(fromYaw - this.yaw, power); this.rig.flash(1, 0.25, 0.18, 0.16);
    if (G.grade) G.grade.uHurt.value = Math.max(G.grade.uHurt.value, Math.min(1, 0.4 + amount / 60));
    if (G.camRig) G.camRig.shake(0.5 + amount / 40);
    if (this.hp <= 0) this.die();
    return true;
  }
  die() {
    this.state = 'dead'; this.deadT = 0; this.guard = false; this.aiming = false; this.charging = false;
    this.an.stopMove(); this.an.playOvr(this.deathC, 1, true);
    this.vel.x *= 0.4; this.vel.z *= 0.4;
  }
  _dead(dt) {
    this.deadT += dt; this.wx = this.wz = 0; this.k = 6;
    if (this.deadT >= T.respawnAfter) this.respawn();
  }
  respawn() {
    this.hp = this.maxHp; this.stam = this.maxStam; this.ess = this.maxEss; this.exhausted = false;
    this.state = 'free'; this.stT = 0; this.m = null; this.an.clearOvr(); this.an.stopMove();
    this.teleport(this.spawn.x, this.spawn.z, this.spawn.yaw);
    if (G.camRig) G.camRig.snap(this, this.spawn.yaw);          // câmera atrás do cavaleiro (yaw da câmera = para onde ela olha)
    this.rig.root.visible = true;
  }

  // ---------------------------------------------------------------- física: gravidade, inclinação, água, colisores, limites do mundo
  _physics(dt) {
    const wd = G.world, p = this.pos, v = this.vel;
    // inclinação: em terreno íngreme demais não sobe; desliza pela curva de nível
    if (this.grounded) {
      wd.normalAt(p.x, p.z, _n);
      const tan = Math.hypot(_n.x, _n.z) / Math.max(_n.y, 1e-3);
      if (tan > T.maxSlope) {
        const l = Math.hypot(_n.x, _n.z) || 1, ux = -_n.x / l, uz = -_n.z / l;          // direção morro acima
        const up = v.x * ux + v.z * uz; if (up > 0) { v.x -= ux * up; v.z -= uz * up; }
      }
    }
    // horizontal (com tentativa por eixo quando a água funda ou o limite do mundo bloqueia)
    let nx = p.x + v.x * dt, nz = p.z + v.z * dt;
    const d0 = wd.def.waterLevel - wd.height(p.x, p.z);
    if (this._blocked(nx, nz, d0)) {
      if (!this._blocked(nx, p.z, d0)) nz = p.z; else if (!this._blocked(p.x, nz, d0)) nx = p.x; else { nx = p.x; nz = p.z; }
      if (nx === p.x) v.x = 0;
      if (nz === p.z) v.z = 0;
    }
    p.x = nx; p.z = nz;
    wd.resolve(p, T.radius);
    // vertical
    const gy = wd.height(p.x, p.z);
    if (this.grounded) {
      if (p.y - gy > T.dropFall) { this.grounded = false; v.y = 0; } else { p.y = gy; v.y = 0; }
    }
    if (!this.grounded) {
      v.y -= T.grav * dt; p.y += v.y * dt;
      if (p.y <= gy && v.y <= 0) {
        const impact = -v.y; p.y = gy; v.y = 0; this.grounded = true;
        this.landK = Math.max(this.landK, clamp((impact - 4) / 10, 0, 1));
        if (impact > 11 && G.camRig) G.camRig.shake(0.3 + (impact - 11) * 0.05);
        if (impact > 19) this.damage((impact - 19) * 6, this.yaw);
      }
    }
    this.speed = Math.hypot(v.x, v.z);
  }

  // limite do mundo ou água funda demais (só bloqueia quando a nova posição é mais funda que a atual)
  _blocked(x, z, d0) {
    const wd = G.world, lim = wd.def.size - 8;
    if (x > lim || x < -lim || z > lim || z < -lim) return true;
    const d = wd.def.waterLevel - wd.height(x, z);
    return d > T.deepWater && d > d0;
  }

  // ---------------------------------------------------------------- estamina
  _resources(dt) {
    if (this.sprinting && this.speed > 3.5) { this.stam = Math.max(0, this.stam - T.sprintCost * dt); this.stamT = Math.max(this.stamT, 0.4); }
    if (this.stamT > 0) this.stamT -= dt;
    else if (!this.sprinting && !this.charging && this.state !== 'dead') this.stam = Math.min(this.maxStam, this.stam + T.stamRegen * (this.guard ? 0.45 : 1) * (this.exhausted ? 0.8 : 1) * dt);
    if (this.stam <= 0) { this.stam = 0; if (!this.exhausted) { this.exhausted = true; this.stamT = Math.max(this.stamT, 0.9); } }
    else if (this.exhausted && this.stam >= T.exhaustAt) this.exhausted = false;
    if (G.grade && G.grade.uHurt.value > 0) G.grade.uHurt.value = Math.max(0, G.grade.uHurt.value - dt * 1.6);
  }

  // ---------------------------------------------------------------- animação e malha
  sync(dt) {
    const an = this.an, v = this.vel, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const vF = v.x * sy + v.z * cy, vS = -v.x * cy + v.z * sy;                 // vS > 0 = para a direita do personagem
    // guarda/mira: pose segurada
    const hold = this.w.blockH || this.w.drawH;
    an.hold = hold; an.holdTarget = (this.guard || this.aiming) && hold ? 1 : 0;
    this.landK = damp(this.landK, 0, 5, dt); this.crouchK = this.landK;
    an.update(dt, { speed: Math.hypot(v.x, v.z), vF, vS, crouch: this.landK * 0.8, air: this.grounded ? 0 : 1, stride: 1 });
    this.rig.root.position.copy(this.pos); this.rig.root.rotation.y = this.yaw;
    this.rig.updateCape(dt, -vS, vF, v.y, an.pose.spine[0]);
  }
}
