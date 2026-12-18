// Inimigo humanoide de combate corpo a corpo: percepção, perseguição, ficha de ataque, golpes telegrafados, guarda com escudo,
// poise, atordoamento, morte e corpo que afunda. O comportamento vem da ficha `cfg` (veja legion.js).
// Contrato de entidade (docs/ARQUITETURA.md §9, usado por combat.js):
//   { pos, vel, yaw, radius, height, team:'enemy', alive, aggro, stunned, st, timeK, takeHit(pkt) → 0|1|2|4, stun(t), stagger(t), wake(), hurtDot(d,tipo), update(dt) }
// Campos opcionais da ficha, para chefes (src/enemies/gorthak.js): `passivo` (só acorda por wake()), `semCambalear` (ignora stagger() e golpe pesado),
// `aparado` (s: aparar o faz recuar nesse tempo, sem janela de dano), `danoFixo` (todo golpe tira `dmg`, sem o multiplicador do golpe).
// Sem alocações por quadro: vetores e tabelas temporários no módulo.
import * as THREE from 'three';
import { G } from '../state.js';
import { clamp, lerp, damp, dampAngle, angDiff, mulberry32 } from '../util.js';
import { Rig } from '../rig.js';
import { Animator, deathAnim, staggerAnim } from '../anim.js';
import { stepBody, BODY } from '../body.js';
import { getWeapon, equip, unequip } from '../weapons.js';
import { newStatus, tickStatus, clearStatus, thaw } from '../status.js';
import { receberCinzas } from '../logica/cinzas.js';

let SERIAL = 0;
const HIT_FLASH = { fire: [0.9, 0.38, 0.08], ice: [0.28, 0.52, 0.92], lightning: [0.38, 0.55, 1.0], holy: [0.9, 0.78, 0.35], shadow: [0.32, 0.1, 0.5] };      // piscar ao levar golpe de poder (físico = bege)
const STAG = staggerAnim(), DEATH = [deathAnim('fall'), deathAnim('collapse')];      // animações compiladas uma vez e compartilhadas
const _st = { speed: 0, vF: 0, vS: 0, crouch: 0, air: 0, stride: 1 };

export class Enemy {
  constructor(cfg, x, z, yaw = 0, seed = 0) {
    this.cfg = cfg; this.id = ++SERIAL; this.nome = cfg.nome;
    this.rnd = mulberry32(((seed || this.id) * 2654435761) >>> 0);       // decisões da IA: determinísticas por semente
    this.team = 'enemy'; this.radius = cfg.radius; this.height = cfg.height;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = yaw; this.look = yaw; this.home = { x, z, yaw };
    this.grounded = true; this.wx = 0; this.wz = 0; this.k = 12;
    this.maxHp = cfg.hp; this.hp = cfg.hp; this.hpMin = 0; this.maxPoise = cfg.poise; this.poise = cfg.poise; this.poiseT = 0;
    this.alive = true; this.aggro = false; this.state = 'idle'; this.stT = 0; this.deadT = 0; this.sink = 0; this.recT = 0;
    this.stunT = 0; this.stunned = false; this.stagDur = 0;
    this.st = newStatus(); this.timeK = 1;                              // estados alterados (status.js) e fator de tempo (1 normal, <1 lento, 0 parado)
    this.token = false; this.tokenT = 0; this.atkCool = 0.5 + this.rnd(); this.m = null; this.mi = 0; this.next = 0; this.chain = 0; this.hitSet = []; this.shocked = false;
    this.guarding = false; this.guardT = 0; this.guardCool = 0; this.guardStam = cfg.guardStam || 0; this.seenAtk = -1;
    this.passivo = !!cfg.passivo;                                       // sem percepção: só acorda por wake() (a cena decide)
    this.golpeImparavel = null; this._golpeDaCena = false;              // (e, golpe) → true: a cena decide o golpe que está na janela de acerto, no lugar do combate (o fim do duelo do prólogo); true = este golpe já foi dela
    this.dir = this.rnd() < 0.5 ? -1 : 1; this.dirT = 2 + this.rnd() * 3; this.idleT = 2 + this.rnd() * 4;
    this.rig = new Rig(cfg.kit, { scale: cfg.scale }); this.rig.root.name = 'inimigo-' + cfg.id + '-' + this.id; G.scene.add(this.rig.root);
    this.w = getWeapon(cfg.weapon); equip(this.rig, cfg.weapon, cfg.equip);
    this.an = new Animator(this.rig); this.an.setReady(this.w.ready, this.w.readyMask); this.an.grip = this.rig.equipped.grip2 ? 1 : 0;
    this.pos.set(x, G.world.height(x, z), z); this._sync(0);
  }

  // ---------------------------------------------------------------- utilidades
  chest(out) { return out.set(this.pos.x, this.pos.y + this.height * 0.62, this.pos.z); }
  get hpFrac() { return this.hp / this.maxHp; }
  _go(s) { this.state = s; this.stT = 0; }
  _drop() { if (this.token && G.combat) G.combat.release(this); this.tokenT = 0; }

  // percebeu o jogador: entra em combate e avisa quem está perto
  wake() {
    if (this.aggro || !this.alive) return;
    this.passivo = false; this.aggro = true; if (this.state === 'idle' || this.state === 'return') this._go('chase');
    this.atkCool = Math.max(this.atkCool, 0.45 + this.rnd() * 0.4);              // tempo de reação: não ataca no mesmo instante em que percebe o jogador
    this.rig.flash(0.7, 0.3, 0.12, 0.22);
    if (G.combat) G.combat.alert(this.pos.x, this.pos.z, this.cfg.alertR, this);
  }

  // atordoado (aparado, guarda quebrada): fica aberto a golpes críticos por `t` segundos
  stun(t) {
    if (!this.alive) return;
    const c = this.cfg;
    if (c.aparado) return this._recuar(c.aparado);                      // chefe: aparar o faz recuar, sem janela de dano
    if (c.semCambalear) return;
    this.stunT = Math.max(this.stunT, t); this.stunned = true;
    this._staggerFor(t);
    this.rig.flash(0.3, 0.5, 0.8, 0.25);
  }
  // interrompe o que faz (golpe, guarda, ficha de ataque) e cambaleia por t s, sem ficar aberto a golpe crítico (≠ stun)
  stagger(t) { if (this.alive && !this.cfg.semCambalear) this._staggerFor(t); }
  // aparado por quem tem `aparado` na ficha: larga o golpe e a ficha de ataque, é empurrado para longe de quem aparou e fica `t` s em recover (não fica atordoado)
  _recuar(t) {
    const c = this.cfg, P = G.player;
    this.guarding = false; this._drop(); this.m = null; this.an.stopMove(); this.an.mspeed = 1;
    this.recT = t; this._go('recover'); this.atkCool = Math.max(this.atkCool, c.cool[0]);
    if (P) {
      const dx = this.pos.x - P.pos.x, dz = this.pos.z - P.pos.z, il = 1 / (Math.hypot(dx, dz) || 1);
      this.vel.x += dx * il * 2.4; this.vel.z += dz * il * 2.4;
      this.an.hit(angDiff(this.yaw, Math.atan2(-dx, -dz)), 0.5);
    }
    this.rig.flash(0.3, 0.5, 0.8, 0.25);
  }
  // A cena tomou o lugar do combate (fim do duelo do prólogo): larga tudo, para onde está e não percebe mais ninguém. wake() o traz de volta.
  pacificar() {
    this.aggro = false; this.passivo = true; this.guarding = false; this._drop(); this.m = null; this.golpeImparavel = null; this.hitSet.length = 0;
    this.an.stopMove(); this.an.mspeed = 1; this.an.clearOvr(); this.wx = this.wz = 0;
    this.home.x = this.pos.x; this.home.z = this.pos.z; this.home.yaw = this.yaw; this.look = this.yaw; this.idleT = 1e9;     // fica olhando para onde olha
    this._go('idle');
  }
  _staggerFor(t) {
    if (this.cfg.semCambalear) return;
    this.guarding = false; this._drop(); this.m = null;
    if (this.state !== 'stagger') { this.an.stopMove(); this.an.mspeed = 1; this.an.playOvr(STAG, 1, true); this._go('stagger'); this.stagDur = t; }
    else this.stagDur = Math.max(this.stagDur - this.stT, t) + this.stT;       // já cambaleando: só estende
  }

  // ---------------------------------------------------------------- atualização
  update(dt) {
    if (!this.alive) return this._corpse(dt);
    tickStatus(this, dt); if (!this.alive) return;
    dt *= this.timeK; if (!(dt > 0)) return;                          // lento ou congelado: o inimigo vive em câmera lenta (ou para)
    const c = this.cfg, P = G.player, pos = this.pos;
    const tx = P.pos.x - pos.x, tz = P.pos.z - pos.z, d = Math.hypot(tx, tz), toP = Math.atan2(tx, tz);
    if (!this.aggro && d > c.dormant) { this.rig.root.visible = d < c.hide; return; }      // longe e sossegado: não gasta CPU
    this.rig.root.visible = true; this.stT += dt;
    // temporizadores
    if (this.stunT > 0) { this.stunT -= dt; if (this.stunT <= 0) this.stunned = false; }
    this.poiseT += dt;
    if (this.poiseT > c.poiseDelay && this.poise < this.maxPoise) this.poise = Math.min(this.maxPoise, this.poise + c.poiseRegen * dt);
    if (this.atkCool > 0) this.atkCool -= dt;
    if (this.guardCool > 0) this.guardCool -= dt;
    if (c.shield && !this.guarding && this.guardStam < c.guardStam) this.guardStam = Math.min(c.guardStam, this.guardStam + 10 * dt);
    if (this.token) { this.tokenT += dt; if (this.tokenT > 7 && this.state !== 'attack') this._drop(); }
    // percepção: cone à frente + um raio de "ouvido" em volta
    if (!this.aggro) { if (!this.passivo && P.alive && (d < c.sense || (d < c.sight && Math.abs(angDiff(this.yaw, toP)) < c.fov * 0.5))) this.wake(); }
    else if (!P.alive || d > c.lose) { this.aggro = false; this.guarding = false; this._drop(); if (this.state !== 'stagger') { this.m = null; this.an.stopMove(); this._go('return'); } }
    // máquina de estados: define a velocidade desejada (wx, wz) e a rapidez com que é alcançada (k)
    this.wx = 0; this.wz = 0; this.k = 12;
    switch (this.state) {
      case 'idle': this._idle(dt); break;
      case 'chase': this._chase(dt, d, toP); break;
      case 'attack': this._attack(dt, d, toP); break;
      case 'recover': this._recover(dt, d, toP); break;
      case 'stagger': this._stagger(dt); break;
      case 'return': this._return(dt); break;
    }
    this.vel.x = damp(this.vel.x, this.wx, this.k, dt); this.vel.z = damp(this.vel.z, this.wz, this.k, dt);
    stepBody(this, dt, BODY);
    this._sync(dt);
  }

  _idle(dt) {
    this.idleT -= dt;
    if (this.idleT <= 0) { this.idleT = 3 + this.rnd() * 5; this.look = this.home.yaw + (this.rnd() - 0.5) * 2.2; }     // olha em volta de vez em quando
    this.yaw = dampAngle(this.yaw, this.look, 1.6, dt);
  }
  _return(dt) {
    const h = this.home, dx = h.x - this.pos.x, dz = h.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 1.2) { this.look = h.yaw; this._go('idle'); return; }
    this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), this.cfg.turn, dt);
    this.wx = Math.sin(this.yaw) * this.cfg.walk; this.wz = Math.cos(this.yaw) * this.cfg.walk;
  }

  // guarda reativa: quando o jogador começa um golpe por perto, levanta o escudo (com chance) por tempo suficiente para o golpe passar
  _guardLogic(dt, d) {
    const c = this.cfg, P = G.player;
    if (!c.shield) return;
    if (P.state === 'attack' && P.m && P.atkId !== this.seenAtk) {
      this.seenAtk = P.atkId;
      if (!this.guarding && d < 4.8 && this.guardCool <= 0 && this.rnd() < c.guardChance) { this.guarding = true; this.guardT = (P.m.hit[1] - P.an.moveTime) + 0.35 + this.rnd() * 0.5; }
    }
    if (this.guarding) {
      this.guardT -= dt;
      if (this.guardT <= 0 || !P.alive) { this.guarding = false; this.guardCool = c.guardCool; if (this.rnd() < c.counter) this.atkCool = Math.min(this.atkCool, 0.05); }   // baixou o escudo: às vezes contra-ataca na hora
    }
  }

  _chase(dt, d, toP) {
    const c = this.cfg, P = G.player, gap = d - P.radius, il = 1 / (d || 1), ux = (P.pos.x - this.pos.x) * il, uz = (P.pos.z - this.pos.z) * il;
    if (this.st.fear > 0) {                                         // Medo (Luz de Valerian): larga a guarda e a ficha de ataque, dá as costas e foge
      this.guarding = false; this._drop(); this.yaw = dampAngle(this.yaw, toP + Math.PI, c.turn * 0.6, dt);
      const s = c.run * 0.9; this.wx = -ux * s; this.wz = -uz * s; this.k = 9; return;
    }
    this.yaw = dampAngle(this.yaw, toP, c.turn, dt);
    this._guardLogic(dt, d);
    if (this.guarding) {                                            // escudo erguido: avança devagar até a distância de combate
      const s = gap > 2.6 ? c.walk * 0.5 : 0; this.wx = ux * s; this.wz = uz * s; return;
    }
    if (!this.token && this.atkCool <= 0 && gap < c.engage && G.combat.claim(this)) { this.tokenT = 0; this._planAttack(); }
    if (this.token) {
      const m = this.w.lightC[this.next], reach = m.reach * c.reachMul;
      if (gap <= reach && Math.abs(angDiff(this.yaw, toP)) < 0.5) { this._startAttack(this.next); return; }
      const s = lerp(c.walk, c.run, clamp((gap - 2.2) / 3.5, 0, 1));
      this.wx = ux * s; this.wz = uz * s;
    } else {                                                        // sem ficha de ataque: cerca o jogador mantendo a distância do anel
      this.dirT -= dt; if (this.dirT <= 0) { this.dir = this.rnd() < 0.7 ? -this.dir : this.dir; this.dirT = 2 + this.rnd() * 3; }
      const radial = clamp((d - c.ring) * 1.1, -c.back, c.run * 0.8);
      this.wx = ux * radial - uz * this.dir * c.circle; this.wz = uz * radial + ux * this.dir * c.circle;
      this.k = 9;
    }
  }

  _planAttack() { const r = this.rnd(); this.next = r < 0.5 ? 0 : r < 0.78 ? 2 : 1; this.chain = this.rnd() < this.cfg.chain ? 1 : 0; }
  _startAttack(i) {
    const m = this.w.lightC[i % this.w.lightC.length], c = this.cfg;
    this.m = m; this.mi = i; this.an.play(m.c, c.windSpeed); this.an.mspeed = c.windSpeed; this.hitSet.length = 0; this.shocked = false; this._golpeDaCena = false;
    this._go('attack'); this.guarding = false;
    this.rig.flash(0.7, 0.3, 0.1, 0.2);                            // brilho curto: o sinal de que o golpe vem aí
  }
  _attack(dt, d, toP) {
    const c = this.cfg, m = this.m, an = this.an, tA = an.moveTime;
    if (!m || (!an.move && an.finished)) return this._endAttack();
    // a preparação é lenta (dá para ler e reagir), o golpe em si é rápido
    an.mspeed = tA < m.hit[0] - 0.05 ? c.windSpeed : c.strikeSpeed;
    if (tA < m.hit[0] * 0.6) this.yaw = dampAngle(this.yaw, toP, c.turn * 0.8, dt);           // ainda mira durante o começo da preparação
    if (tA >= m.hit[0] && tA <= m.hit[1]) {
      if (this.golpeImparavel && !this._golpeDaCena && this.golpeImparavel(this, m)) this._golpeDaCena = true;     // a cena bateu: o resto da janela de acerto não bate de novo
      if (!this._golpeDaCena) G.combat.melee(this, m, c.danoFixo ? c.dmg / m.dmg : c.dmg, this.hitSet);
    }
    // avanço logo antes da janela de acerto
    const a0 = Math.max(0, m.hit[0] - 0.2), a1 = m.hit[0] + 0.06;
    if (m.lunge && tA >= a0 && tA <= a1) { const v = m.lunge * c.lunge * an.mspeed / (a1 - a0); this.wx = Math.sin(this.yaw) * v; this.wz = Math.cos(this.yaw) * v; this.k = 26; }
    // golpe seguinte do combo, se o jogador ainda está ao alcance
    if (tA >= m.hit[1] && this.chain > 0) {
      const P = G.player, nm = this.w.lightC[(this.mi + 1) % this.w.lightC.length];
      this.chain--;
      if (P.alive && d - P.radius <= nm.reach * c.reachMul + 0.3 && Math.abs(angDiff(this.yaw, toP)) < 1.0) { this._startAttack(this.mi + 1); return; }
    }
    if (an.finished && !an.move) this._endAttack();
  }
  _endAttack() {
    const c = this.cfg;
    this.m = null; this.an.stopMove(); this.an.mspeed = 1; this._drop();
    this.atkCool = lerp(c.cool[0], c.cool[1], this.rnd()); this.recT = lerp(c.recover[0], c.recover[1], this.rnd());
    this._go('recover');
  }
  _recover(dt, d, toP) {
    const c = this.cfg, P = G.player, gap = d - P.radius, il = 1 / (d || 1);
    this.yaw = dampAngle(this.yaw, toP, c.turn * 0.6, dt);
    this._guardLogic(dt, d);
    if (gap < 1.7 && !this.guarding) { const s = c.walk * 0.7; this.wx = -(P.pos.x - this.pos.x) * il * s; this.wz = -(P.pos.z - this.pos.z) * il * s; }       // dá um passo atrás
    if (this.stT >= this.recT) this._go(this.aggro ? 'chase' : 'return');
  }
  _stagger(dt) {
    this.wx = 0; this.wz = 0; this.k = 6;
    if (this.stT >= this.stagDur) { this.an.clearOvr(); this._go(this.aggro ? 'recover' : 'return'); this.recT = 0.3; this.atkCool = Math.min(this.atkCool, 0.35); }
  }

  // ---------------------------------------------------------------- dano recebido
  // Devolve: 0 ignorado (morto), 1 sofreu o golpe, 2 bloqueou com o escudo, 4 morreu. (3 = aparou só existe para o jogador.)
  takeHit(P) {
    if (!this.alive) return 0;
    const c = this.cfg, att = P.from, toAtt = Math.atan2(att.pos.x - this.pos.x, att.pos.z - this.pos.z);
    let dmg = P.dmg, blocked = false;
    const rs = c.res && c.res[P.kind]; if (rs !== undefined) dmg *= rs;                 // resistências da ficha (`res: { fire: 0.5, phys: 0.2 … }`)
    if (this.st.freeze > 0 && P.kind === 'phys') {                                    // congelado: golpe leve vale ×1,5; golpe pesado (stagger ≥ 3) estilhaça o gelo (×2,4 no total)
      dmg *= 1.5;
      if (P.stagger >= 3) { dmg *= 1.6; thaw(this, true); }
    }
    if (this.guarding && !P.pierceGuard && Math.abs(angDiff(this.yaw, toAtt)) <= c.guardArc * 0.5) {
      if (P.guardBreak || this.guardStam < dmg * c.guardCost) {                  // guarda quebrada: leva o golpe e fica aberto
        this.guarding = false; this.guardStam = c.guardStam * 0.5; this.guardCool = 1.3; dmg *= 0.7;
        this.stun(1.1 + 0.15 * P.stagger);
      } else { this.guardStam -= dmg * c.guardCost; dmg *= 1 - c.absorb; blocked = true; }
    }
    this.hp = Math.max(this.hpMin, this.hp - dmg);                                    // `hpMin`: a cena segura a vida de um chefe acima de um piso (o duelo do prólogo)
    if (!this.aggro) this.wake();
    const a = this.m && this.state === 'attack' && this.an.moveTime < this.m.hit[0] ? 1.35 : 1;      // quem está preparando o golpe aguenta menos
    if (blocked) {
      this.rig.flash(0.35, 0.45, 0.6, 0.07); this.an.hit(angDiff(this.yaw, toAtt), 0.25);
      this.vel.x += P.nx * 1.2; this.vel.z += P.nz * 1.2; this.poise -= P.stagger * c.poiseDmg * 0.3 * a; this.poiseT = 0;
      if (this.hp <= 0) { this.die(P); return 4; }
      return 2;
    }
    this.poise -= P.stagger * c.poiseDmg * a; this.poiseT = 0;
    if (this.state !== 'attack') this.atkCool = Math.max(this.atkCool, 0.4);       // levou um golpe: respira antes de revidar
    const hf = HIT_FLASH[P.kind]; if (hf) this.rig.flash(hf[0], hf[1], hf[2], 0.09); else this.rig.flash(0.6, 0.45, 0.32, 0.09);
    this.an.hit(angDiff(this.yaw, toAtt), 0.5 + 0.2 * P.stagger);
    const kb = this.st.freeze > 0 ? 0 : 1.2 + P.stagger * 0.9;                       // congelado não é empurrado (a velocidade ficaria guardada até o degelo)
    this.vel.x += P.nx * kb; this.vel.z += P.nz * kb;
    if (this.hp <= 0) { this.die(P); return 4; }
    if (this.state !== 'stagger' && !c.semCambalear && (this.poise <= 0 || P.stagger >= 3)) { this.poise = this.maxPoise * 0.6; this._staggerFor(0.7 + 0.1 * P.stagger); }
    return 1;
  }
  // dano contínuo (queimadura): sem empurrão, poise nem hit-stop
  hurtDot(dmg, kind = 'fire') {
    if (!this.alive) return;
    const r = this.cfg.res && this.cfg.res[kind]; this.hp = Math.max(this.hpMin, this.hp - dmg * (r === undefined ? 1 : r));
    if (!this.aggro) this.wake();
    if (this.hp <= 0) this.die(null);
  }
  die(P) {
    const vivo = this.alive;                                                          // só quem estava vivo paga as Cinzas: nenhum caminho de morte paga duas vezes
    clearStatus(this);
    this.alive = false; this.aggro = false; this.hp = 0; this.guarding = false; this._drop(); this.m = null; this.deadT = 0; this.state = 'dead';
    this.an.stopMove(); this.an.mspeed = 1; this.an.playOvr(DEATH[this.rnd() < 0.5 ? 0 : 1], 1, true);
    if (P) { this.vel.x += P.nx * 2.4; this.vel.z += P.nz * 2.4; }
    this.rig.flash(0.7, 0.2, 0.12, 0.2);
    if (G.fx) G.fx.puff(this.pos.x, this.pos.y + 0.3, this.pos.z, 7, 0.45, 0.4, 0.33, 0.55, 1.2, 0.35);
    if (vivo && this.cfg.cinzas) receberCinzas(this.cfg.cinzas);                      // Cinzas da ficha (sem `cinzas`, não dá); no campo de treino não há progresso e nada acontece
  }
  // corpo: desliza até parar, fica deitado e depois afunda no chão até sumir
  _corpse(dt) {
    const c = this.cfg; this.deadT += dt;
    if (this.deadT < 1.4) { this.vel.x = damp(this.vel.x, 0, 6, dt); this.vel.z = damp(this.vel.z, 0, 6, dt); stepBody(this, dt, BODY); }
    if (this.deadT < 2.4) this._sync(dt);
    if (this.deadT > c.corpse) {
      this.sink += dt * 0.55; this.rig.root.position.y = this.pos.y - this.sink;
      if (this.sink > 1.5) this.dispose();
    }
  }
  dispose() {
    clearStatus(this); G.scene.remove(this.rig.root); unequip(this.rig); this.rig.dispose();
    if (G.combat) G.combat.remove(this);
  }

  // ---------------------------------------------------------------- animação e malha
  _sync(dt) {
    const an = this.an, v = this.vel, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    _st.speed = Math.hypot(v.x, v.z); _st.vF = v.x * sy + v.z * cy; _st.vS = -v.x * cy + v.z * sy; _st.air = this.grounded ? 0 : 1;
    an.hold = this.w.blockH; an.holdTarget = this.guarding ? 1 : 0;
    an.update(dt, _st);
    const r = this.rig.root; r.position.copy(this.pos); r.rotation.y = this.yaw;
    if (G.fx) G.fx.swing(this.rig, this.state === 'attack' ? this.m : null, an.moveTime);
  }
}
