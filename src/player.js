// Jogador — controle em 3ª pessoa do cavaleiro: andar, correr, pular, rolar, golpes (leve / pesado / corrida / escudo), guarda, troca de arma.
// Convenções: Y para cima; o personagem olha para +Z quando yaw = 0 (frente = (sin yaw, cos yaw)); o lado DIREITO do personagem é −X.
// A máquina de estados e o movimento ficam aqui; a regra de dano (setor de golpe, guarda, poise, hit-stop) fica em combat.js, os efeitos em fx.js e os poderes em powers.js.
// Sem alocações por quadro: vetores temporários no módulo.
import * as THREE from 'three';
import { G } from './state.js';
import { clamp, damp, dampAngle, angDiff } from './util.js';
import { Rig } from './rig.js';
import { Animator, rollAnim, deathAnim, staggerAnim } from './anim.js';
import { stepBody } from './body.js';
import { getWeapon, equip, poseBow, bowPose } from './weapons.js';
import { PODERES, ORDEM, castClip } from './powers.js';
import { beberElixir, ELIXIR_CURA } from './logica/progresso.js';

export const ARMAS = ['espada', 'montante', 'lanca', 'adagas', 'martelo', 'arco'];

// parâmetros de movimento e recursos (m, s) — dá para ajustar em jogo por __dev.T
export const T = {
  walk: 3.3, sprint: 6.4, jumpV: 7.6, grav: 24, accel: 13, decel: 16, air: 2.4, turn: 13,
  radius: 0.42, maxSlope: 1.25, dropFall: 0.5, deepWater: 1.2,
  rollDur: 0.62, rollSpeed: 9.4, rollStam: 16, inv: [0.06, 0.42],
  stamMax: 100, stamRegen: 26, stamDelay: 0.75, sprintCost: 9, jumpCost: 10, exhaustAt: 30,
  heavyHold: 0.18, comboGap: 0.55, buffer: 0.4, chargeMax: 1.2,
  hpMax: 100, essMax: 100, respawnAfter: 3.6, drinkDur: 0.8,      // drinkDur: beber um Elixir de Vela (s)
  parryWindow: 0.2, grace: 0.3, hurtDur: 0.5, essPerHit: 4,
  draw: 0.75, nock: 0.32, quick: 0.26, quickPower: 0.4, minPower: 0.25, arrowStam: 6, aimYaw: 0.5,      // arco: tensão total (s), tempo de encaixar a próxima flecha, tiro rápido, flecha fraca, estamina por flecha, giro do corpo ao mirar (rad)
};
const _pt = new THREE.Vector3();

// controles lidos a cada quadro (objeto reaproveitado)
const C = { mx: 0, my: 0, sprint: false, jump: false, roll: false, block: false, atkHeld: false, lightTap: false, heavyStart: false, swap: -1, swapDir: 0, lock: false, cast: '', drink: false };
const _mv = { x: 0, y: 0 };

export class Player {
  constructor(spawn) {
    this.spawn = { x: spawn.x, z: spawn.z, yaw: spawn.yaw || 0 };
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = this.spawn.yaw;
    this.rig = new Rig('knight'); this.rig.root.name = 'jogador'; G.scene.add(this.rig.root);
    this.team = 'player'; this.radius = T.radius; this.height = 1.85;      // contrato de entidade (docs/ARQUITETURA.md §9)
    if (this.rig.cape) this.rig.cape.ground = (x, z) => G.world.height(x, z);        // a capa repousa no chão quando o cavaleiro cai
    this.an = new Animator(this.rig); this.an.extra = (P) => this._bowPose(P);        // o arco ajusta o braço da corda e a inclinação da mira depois das outras camadas
    this.rollC = rollAnim(); this.deathC = deathAnim('fall'); this.staggerC = staggerAnim();
    // recursos
    this.maxHp = T.hpMax; this.hp = this.maxHp; this.maxStam = T.stamMax; this.stam = this.maxStam; this.maxEss = T.essMax; this.ess = this.maxEss;
    this.stamT = 0; this.exhausted = false; this.hurtT = 0; this.deadT = 0; this.invuln = false;
    this.danoMul = 1; this.hpPiso = 0;       // multiplicador do dano dos golpes (a espada partida dá metade); fração da vida máxima abaixo da qual a vida não desce (o duelo do prólogo)
    // movimento
    this.state = 'free'; this.stT = 0; this.grounded = true; this.guard = false; this.aiming = false; this.sprinting = false; this.moving = false;
    this.dirX = 0; this.dirZ = 1; this.mag = 0; this.speed = 0; this.waterK = 1; this.crouchK = 0; this.landK = 0; this.rollYaw = 0;
    this.wx = 0; this.wz = 0; this.k = T.decel; this.direct = false;      // velocidade horizontal desejada e rapidez com que é alcançada
    // combate
    this.m = null; this.kind = ''; this.mspd = 1; this.combo = 0; this.comboT = 0; this.bufLight = 0; this.bufRoll = 0;
    this.atkArm = false; this.atkT = 0; this.chargeT = 0; this.charging = false; this.hitDone = false;
    this.hitSet = []; this.multiT = 0; this.guardT = 0; this.graceT = 0; this.shocked = false;   // alvos já atingidos neste golpe; tempo de guarda; invulnerabilidade curta após dano
    this.atkId = 0;                                                                                // contador de golpes (os inimigos reagem a cada golpe novo)
    this.target = null;                                                                            // inimigo travado pela mira (Tab / botão do meio)
    // poderes (powers.js): liberados, recargas (s), gesto em curso, alvo do poder, entrada guardada
    this.powers = {}; this.cd = {}; for (const id of ORDEM) { this.powers[id] = true; this.cd[id] = 0; }      // por ora todos liberados; na história cada um vem de um chefe
    this.cm = null; this.castId = ''; this.casted = false; this.castTarget = null; this.bufCast = ''; this.bufCastT = 0; this.essFlash = 0; this.camYaw = 0; this.shadowT = 0; this.healLeft = 0; this.healRate = 0; this.healFx = 0;
    this.drawing = false; this.quick = false; this.drawT = 0; this.nockT = 0; this.drawK = 0; this.shootK = 0; this.aimPit = 0; this.aimFull = false;      // arco: tensionando (tiro rápido?), tempo de tensão, tempo até encaixar outra flecha, tensão 0..1 (visual), coice, inclinação da mira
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
    this.m = null; this.kind = ''; this.combo = 0; this.comboT = 0; this.charging = false; this._bowOff();
    if (this.state === 'attack') this.state = 'free';
  }
  _pickTarget(camYaw) {
    const cb = G.combat; if (!cb) return null;
    return cb.nearest(this.pos.x, this.pos.z, camYaw, 28, 1.2) || cb.nearest(this.pos.x, this.pos.z, camYaw, 9, Math.PI);
  }
  // direção para onde o golpe deve sair: o alvo travado, ou (sem trava) um empurrãozinho para o inimigo mais próximo à frente
  _aimYaw() {
    const t = this.target, cb = G.combat;
    if (t && t.alive) return Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
    if (!cb) return null;
    const e = cb.nearest(this.pos.x, this.pos.z, this.moving ? Math.atan2(this.dirX, this.dirZ) : this.yaw, 4.2, 0.9);
    return e ? Math.atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z) : null;
  }
  nextWeapon(d) { const i = this.weapons.indexOf(this.weaponId); this.setWeapon(this.weapons[(i + d + this.weapons.length) % this.weapons.length]); }
  // Aplica o progresso do jogo (G.prog): só as armas e os poderes que o cavaleiro já tem, a arma em mãos, a vida salva e o dano da espada partida.
  // Copia e filtra, para um save com arma desconhecida, repetida ou lista vazia nunca deixar o cavaleiro sem arma; zera o piso de vida (quem o põe é o duelo).
  aplicarProgresso(prog) {
    const armas = [...new Set(Array.isArray(prog.armas) ? prog.armas : [])].filter((id) => ARMAS.includes(id));
    this.weapons = armas.length ? armas : [ARMAS[0]];
    const poderes = Array.isArray(prog.poderes) ? prog.poderes : [];
    for (const id of ORDEM) this.powers[id] = poderes.includes(id);
    this.setWeapon(this.weapons.includes(prog.armaAtual) ? prog.armaAtual : this.weapons[0]);
    this.hp = Number.isFinite(prog.hp) ? clamp(prog.hp, 1, this.maxHp) : this.maxHp;
    this.hpPiso = 0; this.danoMul = prog.flags && prog.flags.espadaPartida ? 0.5 : 1;
  }
  // Tudo liberado, como no campo de treino e no título: todas as armas e poderes, sem piso de vida nem dano reduzido.
  liberarTudo() {
    this.weapons = ARMAS.slice();
    for (const id of ORDEM) this.powers[id] = true;
    this.hpPiso = 0; this.danoMul = 1;
  }
  get dead() { return this.state === 'dead'; }
  get alive() { return this.state !== 'dead'; }
  // posição do peito (para alvos/inimigos)
  chest(out) { return out.set(this.pos.x, this.pos.y + 1.3, this.pos.z); }

  // ---------------------------------------------------------------- entrada → controles
  _read(inp, dt) {
    const c = C;
    c.mx = c.my = 0; c.sprint = c.jump = c.roll = c.block = c.atkHeld = c.lightTap = c.heavyStart = c.lock = c.drink = false; c.swap = -1; c.swapDir = 0; c.cast = '';
    if (!inp || inp.uiOpen) { this.atkArm = false; return c; }
    inp.move(_mv); c.mx = _mv.x; c.my = _mv.y;
    const shift = inp.down('ShiftLeft') || inp.down('ShiftRight') || inp.gdown('LS');
    c.sprint = shift;
    const lb = inp.gdown('LB');                                          // no controle, LB + botão = poder
    c.jump = (inp.hit('Space') && shift) || (inp.ghit('A') && !lb);   // Shift+Espaço = pular (parado ou correndo → salto longo)
    c.roll = (inp.hit('Space') && !shift) || (inp.ghit('B') && !lb);  // Espaço = rolar
    c.block = inp.mdown(2) || inp.gdown('LT');
    c.atkHeld = inp.mdown(0) || inp.gdown('RT');
    c.lock = inp.hit('Tab') || inp.mhit(1) || inp.ghit('RS');
    c.drink = inp.hit('KeyX') || (inp.ghit('Y') && !lb);                  // Elixir de Vela (no controle, Y; com LB o Y é de poder)
    // ataque: toque no botão esquerdo = leve (ao soltar); segurar = pesado; no controle, RB = leve e RT = pesado
    if (inp.mhit(0)) { this.atkArm = true; this.atkT = 0; }
    if (this.atkArm) {
      this.atkT += dt;
      if (inp.mrel(0) && !inp.mdown(0)) { if (this.atkT < T.heavyHold) c.lightTap = true; this.atkArm = false; }
      else if (inp.mdown(0) && this.atkT >= T.heavyHold) { c.heavyStart = true; this.atkArm = false; }
    }
    if (inp.ghit('RB') && !lb) c.lightTap = true;
    if (inp.ghit('RT')) c.heavyStart = true;
    for (const id of ORDEM) { const pw = PODERES[id]; if (this.powers[id] && (inp.hit(pw.tecla) || (lb && inp.ghit(pw.botao)))) c.cast = id; }
    for (let i = 0; i < 6; i++) if (inp.hit('Digit' + (i + 1))) c.swap = i;
    if (inp.wheel) c.swapDir = inp.wheel > 0 ? 1 : -1;                  // roda do mouse: próxima / anterior
    if (inp.ghit('right')) c.swapDir = 1; if (inp.ghit('left')) c.swapDir = -1;
    return c;
  }

  // ---------------------------------------------------------------- atualização
  // inp: Input (ou null = sem controle); camYaw: direção horizontal da câmera
  update(dt, inp, camYaw) {
    const c = this._read(inp, dt), wd = G.world; this.camYaw = camYaw;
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
    for (const id of ORDEM) if (this.cd[id] > 0) this.cd[id] -= dt;
    if (this.essFlash > 0) this.essFlash -= dt;
    if (this.shadowT > 0) this.shadowT -= dt;
    if (this.healLeft > 0) this._healTick(dt);
    this.bufCastT = c.cast ? T.buffer : Math.max(0, this.bufCastT - dt); if (c.cast) this.bufCast = c.cast; else if (this.bufCastT <= 0) this.bufCast = '';
    // trava de mira (Tab / botão do meio): primeiro o inimigo mais próximo dentro do cone da câmera, senão qualquer um bem perto
    if (c.lock) this.target = this.target ? null : this._pickTarget(camYaw);
    if (this.target && (!this.target.alive || this.state === 'dead' || (this.target.pos.x - this.pos.x) ** 2 + (this.target.pos.z - this.pos.z) ** 2 > 1000)) this.target = null;
    if (G.camRig) G.camRig.lock = this.target;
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
      case 'cast': this._cast(dt, c); break;
      case 'drink': this._drink(dt); break;
      case 'hurt': this._hurt(dt, c); break;
      case 'dead': this._dead(dt); break;
    }
    // suaviza a velocidade horizontal
    if (!this.direct) { this.vel.x = damp(this.vel.x, this.wx, this.k, dt); this.vel.z = damp(this.vel.z, this.wz, this.k, dt); }
    this._physics(dt);
    this._resources(dt);
    if (this.graceT > 0) this.graceT -= dt;
    this.invuln = (this.state === 'roll' && this.stT >= T.inv[0] && this.stT <= T.inv[1]) || this.graceT > 0;
    this.sync(dt);
  }

  // ---------------------------------------------------------------- livre (andar, correr, pular, guarda)
  _free(dt, c, camYaw) {
    const w = this.w, g = this.grounded;
    const hold = w.blockH || w.drawH;
    const guardWas = this.guard;
    this.guard = !!hold && c.block && g && !this.exhausted && !w.ranged;
    if (this.guard) this.guardT = guardWas ? this.guardT + dt : 0; else this.guardT = 99;
    this.aiming = !!w.ranged && (c.block || (this.drawing && this.quick)) && g;
    this.sprinting = c.sprint && this.moving && g && !this.guard && !this.aiming && this.stam > 0 && !this.exhausted;
    let sp = (this.sprinting ? T.sprint : T.walk) * w.moveMul * this.waterK;
    if (this.guard || this.aiming) sp *= 0.55;
    this.wx = this.dirX * sp * this.mag; this.wz = this.dirZ * sp * this.mag;
    this.k = g ? (this.moving ? T.accel : T.decel) : T.air;
    // para onde o corpo olha: guarda/mira → para onde a câmera olha; senão → para onde anda
    if (this.guard || this.aiming) this.yaw = dampAngle(this.yaw, w.ranged ? camYaw - T.aimYaw : camYaw, T.turn, dt);      // com o arco o corpo fica de lado: o ombro esquerdo (e o arco) aponta para a câmera
    else if (this.target && !this.sprinting) this.yaw = dampAngle(this.yaw, Math.atan2(this.target.pos.x - this.pos.x, this.target.pos.z - this.pos.z), T.turn, dt);
    else if (this.moving && g) this.yaw = dampAngle(this.yaw, Math.atan2(this.dirX, this.dirZ), T.turn, dt);
    if (w.ranged) this._bow(dt, c);
    // ações
    if (g && this.bufRoll > 0 && this.stam > 4) { this._startRoll(); return; }
    if (g && this.bufCast) { const id = this.bufCast; this.bufCast = ''; this.bufCastT = 0; if (this._startCast(id)) return; }
    if (g && c.drink && this._startDrink()) return;
    if (g && c.jump && this.stam >= 4) { this.stam = Math.max(0, this.stam - T.jumpCost); this.stamT = T.stamDelay * 0.6; this.vel.y = T.jumpV; this.grounded = false; this.pos.y += 0.02; return; }
    if (g && this.stam > 0) {
      if (this.bufLight > 0 && !w.ranged) { if (this._startAttack(this._lightKind())) { this.bufLight = 0; return; } }
      if (c.heavyStart && w.heavyC) { if (this._startAttack('heavy')) return; }
    }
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
    this.an.stopMove(); this.m = null; this.charging = false; this.guard = false; this.aiming = false; this.sprinting = false; this._bowOff();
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
    this.hitSet.length = 0; this.multiT = m.hit[0]; this.shocked = false; this.atkId++;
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
      if (this.bufCast) { const id = this.bufCast; this.bufCast = ''; this.bufCastT = 0; if (this._startCast(id)) return; }
      if (c.heavyStart && this.w.heavyC && this.kind === 'light' && this._startAttack('heavy')) return;     // leve → pesado
      if (this.kind === 'light' && this.bufLight > 0 && this.stam > 0) { this.combo++; this.bufLight = 0; if (this._startAttack('light')) return; }
    }
    // janela de acerto: a regra de dano está em combat.js; golpes com `multi` (ciclone, redemoinho) limpam os alvos a cada intervalo
    if (tA >= m.hit[0] && tA <= m.hit[1] && !this.charging && G.combat) {
      if (m.multi && tA - this.multiT >= m.multi) { this.hitSet.length = 0; this.multiT = tA; }
      const bonus = this.kind === 'heavy' ? 1 + 0.6 * Math.min(1, this.chargeT / T.chargeMax) : 1;      // segurar o pesado aumenta o dano
      G.combat.melee(this, m, this.w.dano * bonus * this.danoMul, this.hitSet);
    }
    // virar antes do golpe sair: para o alvo (travado ou à frente) ou, sem alvo, para onde o jogador aponta
    if (tA < m.hit[0] - 0.08) {
      const ay = this._aimYaw();
      if (ay !== null) this.yaw = dampAngle(this.yaw, ay, 12, dt);
      else if (this.moving) this.yaw = dampAngle(this.yaw, Math.atan2(this.dirX, this.dirZ), 10, dt);
    }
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

  // ---------------------------------------------------------------- arco (arrows.js)
  // Mira (botão direito / LT) + segurar o botão esquerdo (RT) tensiona a corda; soltar dispara. Toque no botão esquerdo sem mirar = tiro rápido (fraco).
  // Largar a mira no meio da tensão relaxa a corda sem atirar. Dano e velocidade crescem com a tensão; a tensão total (`aimFull`) perfura.
  _bow(dt, c) {
    if (this.nockT > 0) this.nockT -= dt;
    const want = c.block && this.grounded;
    if (want) this.bufLight = 0;                                                       // com a mira levantada o botão esquerdo tensiona/solta; o toque não vira tiro rápido
    if (!this.drawing) {
      if (this.nockT <= 0 && this.stam > 0 && this.grounded) {
        if (want && c.atkHeld) { this.drawing = true; this.quick = false; this.drawT = 0; }
        else if (this.bufLight > 0) { this.bufLight = 0; this.drawing = true; this.quick = true; this.drawT = 0; }
      }
    } else {
      this.drawT += dt;
      if (this.quick) { if (this.drawT >= T.quick) this._shoot(); }
      else if (!want) this._bowOff();
      else if (!c.atkHeld) this._shoot();
    }
    this.aimFull = this.drawing && !this.quick && this.drawT >= T.draw;
    let pit = 0;                                                                       // inclinação da mira: os braços acompanham a altura para onde a flecha vai
    if (this.aiming && G.arrows && G.combat) {
      const t = this.target; if (t && t.alive) t.chest(_pt); else G.arrows.aimPoint(this, _pt);
      pit = clamp(Math.atan2(_pt.y - (this.pos.y + 1.35), Math.hypot(_pt.x - this.pos.x, _pt.z - this.pos.z)), -0.9, 0.9);
    }
    this.aimPit = damp(this.aimPit, pit, 12, dt);
  }
  _shoot() {
    const k = this.quick ? T.quickPower : clamp(this.drawT / T.draw, 0, 1), power = Math.max(T.minPower, k), full = !this.quick && this.drawT >= T.draw;
    this.drawing = false; this.quick = false; this.drawT = 0; this.aimFull = false; this.nockT = T.nock; this.shootK = 1;
    this.stam = Math.max(0, this.stam - T.arrowStam); this.stamT = Math.max(this.stamT, T.stamDelay * 0.7);
    if (G.arrows) G.arrows.fireFromPlayer(this, power, full);
    if (G.camRig) G.camRig.shake(0.05 + 0.1 * power);
  }
  _bowOff() { this.drawing = false; this.quick = false; this.drawT = 0; this.aimFull = false; }
  _bowPose(P) { const w = this.w; if (w.ranged) bowPose(P, w, this.an.holdW, this.drawK, this.aimPit, this.shootK); }      // braço da corda, inclinação da mira e coice (weapons.js)

  // ---------------------------------------------------------------- poderes (powers.js)
  // alvo de um poder: o inimigo travado ou, sem trava, o mais perto do centro da câmera (até 26 m)
  _castTarget() {
    const t = this.target; if (t && t.alive) return t;
    const cb = G.combat; return cb ? cb.nearest(this.pos.x, this.pos.z, this.camYaw, 26, 0.5) : null;
  }
  // começa o gesto de um poder: gasta a Essência e dispara a recarga na hora (interromper o gesto perde os dois)
  _startCast(id) {
    const pw = PODERES[id]; if (!pw || !this.powers[id] || this.cd[id] > 0 || this.state === 'dead') return false;
    if (this.ess < pw.custo) { this.essFlash = 0.5; return false; }
    this.ess -= pw.custo; this.cd[id] = pw.recarga;
    if (pw.inv) this.graceT = Math.max(this.graceT, pw.inv);              // poderes de esquiva: invulnerável desde o começo do gesto
    const cm = castClip(pw, this.w);
    this.an.stopMove(); this.an.play(cm.c, 1); this.an.mspeed = 1;
    this.cm = cm; this.castId = id; this.casted = false; this.castTarget = this._castTarget();
    this.state = 'cast'; this.stT = 0; this.m = null; this.kind = ''; this.charging = false; this.guard = false; this.aiming = false; this.sprinting = false; this.combo = 0; this.comboT = 0; this.bufLight = 0; this._bowOff();
    return true;
  }
  _cast(dt, c) {
    const an = this.an, cm = this.cm; if (!cm || (!an.move && an.finished)) { this.state = 'free'; this.cm = null; return; }
    this.stT += dt;
    if (!this.casted) {                                                          // vira para o alvo (ou para onde a câmera olha) e junta energia na ponta da arma
      const t = this.castTarget;
      this.yaw = dampAngle(this.yaw, t && t.alive ? Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z) : this.camYaw, 14, dt);
      if (G.powers) G.powers.charge(this.castId, this);
      if (an.moveTime >= cm.rel) { this.casted = true; if (G.powers) G.powers.release(this.castId, this); }
    }
    const f = 0.3 * T.walk * this.w.moveMul * this.waterK;                      // anda devagar enquanto lança
    this.wx = this.dirX * f * this.mag; this.wz = this.dirZ * f * this.mag; this.k = 9;
    if (this.casted && this.bufRoll > 0 && this.stam > 4) { an.stopMove(); this.cm = null; this._startRoll(); return; }      // depois de soltar o poder, dá para rolar
    if (this.casted && cm.cancel && this.bufLight > 0 && this.stam > 0 && this.grounded && !this.w.ranged && this.w.lightC.length) {      // e, nos poderes de salto, dar o golpe na hora
      an.stopMove(); this.cm = null; if (this._startAttack(this._lightKind())) this.bufLight = 0; else this.state = 'free';
    }
  }

  // ---------------------------------------------------------------- Elixir de Vela (logica/progresso.js)
  // X (no controle, Y) gasta um frasco de G.prog e cura ELIXIR_CURA de vida em 1 s. Só em `free`, no chão, com frascos e a vida incompleta; senão não acontece nada.
  // Beber leva T.drinkDur: o cavaleiro anda devagar e não golpeia, rola nem lança poder. Um golpe forte o interrompe, mas a cura já começada continua.
  _startDrink() {
    const prog = G.prog;
    if (this.state !== 'free' || !this.grounded || !prog || !prog.elixires || this.hp >= this.maxHp || !beberElixir(prog)) return false;
    this.state = 'drink'; this.stT = 0; this.bufRoll = 0; this.bufLight = 0;
    this.m = null; this.kind = ''; this.charging = false; this.guard = false; this.aiming = false; this.sprinting = false; this.combo = 0; this.comboT = 0; this._bowOff();
    this.an.stopMove();
    this.heal(ELIXIR_CURA, 1);
    if (G.events) G.events.emit('elixir', { restam: prog.elixires.n });
    return true;
  }
  _drink(dt) {
    this.stT += dt;
    const f = 0.5 * T.walk * this.w.moveMul * this.waterK;                        // anda à metade da velocidade
    this.wx = this.dirX * f * this.mag; this.wz = this.dirZ * f * this.mag; this.k = 9;
    if (this.target) this.yaw = dampAngle(this.yaw, Math.atan2(this.target.pos.x - this.pos.x, this.target.pos.z - this.pos.z), T.turn, dt);
    else if (this.moving) this.yaw = dampAngle(this.yaw, Math.atan2(this.dirX, this.dirZ), T.turn, dt);
    if (this.stT >= T.drinkDur) { this.state = 'free'; this.stT = 0; }
  }

  // ---------------------------------------------------------------- dano recebido
  // Pacote de dano vindo de combat.js. Devolve: 0 ignorado (morto ou invulnerável), 1 sofreu o golpe, 2 bloqueou, 3 aparou, 4 morreu.
  takeHit(P) {
    if (this.state === 'dead' || this.invuln) return 0;
    const att = P.from, toAtt = Math.atan2(att.pos.x - this.pos.x, att.pos.z - this.pos.z), blk = this.w.block;
    let dmg = P.dmg, strong = P.stagger >= 2;
    // guarda: de frente para o atacante, dentro do arco da arma
    if (this.guard && blk && blk.arc > 0 && !P.pierceGuard && Math.abs(angDiff(this.yaw, toAtt)) <= blk.arc / 2) {
      if (this.guardT <= T.parryWindow) {                                       // aparar: sem dano, o atacante fica aberto
        this.stam = Math.min(this.maxStam, this.stam + 6); this.graceT = 0.25;
        if (att.stun && !P.proj) att.stun(1.3 + 0.2 * P.stagger);              // (flecha aparada não atordoa o arqueiro, que está longe)
        this.an.hit(angDiff(this.yaw, toAtt), 0.25); this.vel.x -= Math.sin(toAtt) * 2.2; this.vel.z -= Math.cos(toAtt) * 2.2;
        return 3;
      }
      const cost = dmg * blk.stam;
      if (this.stam >= cost) {                                                  // bloqueio: absorve parte do dano e custa estamina
        this.stam -= cost; this.stamT = T.stamDelay + 0.4;
        this._perderVida(dmg * (1 - blk.absorb), 1);
        this.an.hit(angDiff(this.yaw, toAtt), 0.5); this.vel.x -= Math.sin(toAtt) * (1.8 + P.stagger * 0.7); this.vel.z -= Math.cos(toAtt) * (1.8 + P.stagger * 0.7);
        this.graceT = 0.12; if (G.camRig) G.camRig.shake(0.18 + dmg / 80);
        return 2;
      }
      this.stam = 0; this.exhausted = true; this.stamT = 1.4; strong = true;     // guarda quebrada: leva o golpe inteiro e cambaleia
    }
    const applied = this.damage(dmg, toAtt, strong ? 1.4 : 1);
    if (!applied) return 0;
    if (this.state === 'dead') return 4;
    if (strong) this._stagger();
    this.vel.x -= Math.sin(toAtt) * (1.5 + P.stagger * 0.8); this.vel.z -= Math.cos(toAtt) * (1.5 + P.stagger * 0.8); this.graceT = T.grace;
    return 1;
  }
  // golpe forte sem guarda: interrompe tudo por um instante (dá para cancelar com rolagem no fim)
  _stagger() {
    this.state = 'hurt'; this.stT = 0; this.m = null; this.charging = false; this.guard = false; this.aiming = false; this.sprinting = false; this._bowOff();
    this.an.stopMove(); this.an.mspeed = 1; this.an.playOvr(this.staggerC, 1, false);
  }
  _hurt(dt) {
    this.stT += dt; this.wx = this.wz = 0; this.k = 8;
    if (this.stT > T.hurtDur * 0.55 && this.bufRoll > 0 && this.stam > 4) { this.an.clearOvr(); this._startRoll(); return; }
    if (this.stT >= T.hurtDur) { this.state = 'free'; this.stT = 0; this.an.clearOvr(); }
  }
  // cura `amount` de vida em `secs` segundos (Luz de Valerian); sem `secs`, na hora
  heal(amount, secs = 0) {
    if (this.state === 'dead' || !(amount > 0)) return;
    if (secs <= 0) { this.hp = Math.min(this.maxHp, this.hp + amount); return; }
    this.healLeft += amount; this.healRate = this.healLeft / secs;
  }
  _healTick(dt) {
    if (this.state === 'dead' || this.hp >= this.maxHp) { this.healLeft = 0; return; }
    const h = Math.min(this.healLeft, this.healRate * dt, this.maxHp - this.hp);
    this.hp += h; this.healLeft = this.healLeft - h < 0.01 ? 0 : this.healLeft - h;
    if (G.fx && (this.healFx -= dt) <= 0) { this.healFx = 0.05; G.fx.heal(this.pos.x, this.pos.y, this.pos.z); }
  }
  // Tira `amount` de vida sem passar do piso: `hpPiso` (fração da vida máxima) ou o `minimo` fixo, o que for maior. Quem já está abaixo do piso não é curado por isso.
  // Se o golpe levaria a vida ao piso ou abaixo dele (e há um `hpPiso`), avisa `jogador:piso` a cada golpe assim: o duelo do prólogo corta para a cena da espada partida.
  _perderVida(amount, minimo = 0) {
    const piso = Math.max(minimo, this.hpPiso * this.maxHp), antes = this.hp;
    this.hp = Math.max(Math.min(antes, piso), antes - amount);
    if (this.hpPiso > 0 && antes - amount <= piso && G.events) G.events.emit('jogador:piso', {});
  }
  // dano direto (queda, testes). Devolve true se o dano foi aplicado.
  damage(amount, fromYaw = 0, power = 1) {
    if (this.state === 'dead' || this.invuln || amount <= 0) return false;
    this._perderVida(amount); this.hurtT = 0.35;
    this.an.hit(fromYaw - this.yaw, power); this.rig.flash(1, 0.25, 0.18, 0.16);
    if (G.grade) G.grade.uHurt.value = Math.max(G.grade.uHurt.value, Math.min(1, 0.4 + amount / 60));
    if (G.camRig) G.camRig.shake(0.5 + amount / 40);
    if (this.hp <= 0) this.die();
    return true;
  }
  die() {
    if (this.state === 'dead') return;                                            // morrer de novo não conta outra morte
    this.state = 'dead'; this.deadT = 0; this.target = null; this.guard = false; this.aiming = false; this.charging = false; this.m = null; this.graceT = 0; this.healLeft = 0; this._bowOff();
    this.an.stopMove(); this.an.playOvr(this.deathC, 1, true);
    this.vel.x *= 0.4; this.vel.z *= 0.4;
    if (G.events) G.events.emit('jogador:morreu', { x: this.pos.x, z: this.pos.z });
  }
  _dead(dt) {
    this.deadT += dt; this.wx = this.wz = 0; this.k = 6;
    if (this.deadT >= T.respawnAfter) this.respawn();
  }
  // Reabastece o cavaleiro: vida, estamina e Essência cheias, sem cansaço nem cura em curso, poderes prontos. Quem renasce e quem descansa numa Vela usam o mesmo.
  recuperar() {
    this.hp = this.maxHp; this.stam = this.maxStam; this.ess = this.maxEss; this.exhausted = false; this.healLeft = 0;
    for (const id of ORDEM) this.cd[id] = 0;
  }
  respawn() {
    const reviveu = this.state === 'dead';                                       // só quem estava morto "reviveu" (o jogo também usa respawn() para repor o cavaleiro vivo)
    this.recuperar(); this.cm = null; this.bufCast = ''; this.shadowT = 0;
    this.state = 'free'; this.stT = 0; this.m = null; this.an.clearOvr(); this.an.stopMove();
    this.teleport(this.spawn.x, this.spawn.z, this.spawn.yaw);
    if (G.camRig) G.camRig.snap(this, this.spawn.yaw);          // câmera atrás do cavaleiro (yaw da câmera = para onde ela olha)
    this.rig.root.visible = true;
    if (reviveu && G.events) G.events.emit('jogador:reviveu', {});
  }

  // ---------------------------------------------------------------- física (compartilhada com os inimigos: src/body.js)
  _physics(dt) {
    const impact = stepBody(this, dt, T);
    if (impact > 0) {
      this.landK = Math.max(this.landK, clamp((impact - 4) / 10, 0, 1));
      if (impact > 11 && G.camRig) G.camRig.shake(0.3 + (impact - 11) * 0.05);
      if (impact > 19) this.damage((impact - 19) * 6, this.yaw);
    }
    this.speed = Math.hypot(this.vel.x, this.vel.z);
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
    if (this.w.ranged) {
      this.drawK = this.drawing ? clamp(this.drawT / T.draw, 0, 1) : damp(this.drawK, 0, 26, dt); this.shootK = damp(this.shootK, 0, 9, dt);
      poseBow(this.rig, an.holdW, this.aiming && this.nockT <= 0);
    }
    this.rig.updateCape(dt, -vS, vF, v.y, an.pose.spine[0]);
    if (G.fx) G.fx.swing(this.rig, this.state === 'attack' ? this.m : null, an.moveTime);
  }
}
