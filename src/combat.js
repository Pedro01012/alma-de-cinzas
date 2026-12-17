// Combate: acerto por setor, pacote de dano, bônus (costas, inimigo aberto), poise/guarda (cada entidade decide em takeHit), empurrão,
// hit-stop, tremor de câmera e efeitos de impacto. Contrato de entidade em docs/ARQUITETURA.md §9:
//   { pos, vel, yaw, radius, height, team:'player'|'enemy', alive, hp, takeHit(pkt) → 0 ignorado | 1 acertou | 2 bloqueou | 3 aparou | 4 matou }
// Sem alocações por quadro: um único pacote é reaproveitado (takeHit é síncrono).
import { G } from './state.js';
import { angDiff } from './util.js';
import { T } from './player.js';

const PKT = { dmg: 0, stagger: 0, kind: 'phys', from: null, m: null, crit: false, back: false, guardBreak: false, pierceGuard: false, proj: false, nx: 0, nz: 1, x: 0, y: 0, z: 0 };      // proj: veio de um projétil (flecha): impacto mais leve, aparar não atordoa o atirador
const _pl = [null];
const MAX_ATTACKERS = 2;               // no máximo 2 inimigos atacando ao mesmo tempo; os outros cercam
const KIND_FX = { fire: 'fogo', ice: 'gelo', lightning: 'raio', holy: 'luz', shadow: 'sombra' };      // efeito de impacto de cada tipo de dano de poder

export class Combat {
  constructor() { this.ents = G.enemies; this.hitstop = 0; this.attackers = 0; }      // G.enemies e combat.ents são o mesmo array
  add(e) { if (this.ents.indexOf(e) < 0) this.ents.push(e); }
  remove(e) { const i = this.ents.indexOf(e); if (i >= 0) this.ents.splice(i, 1); }
  // alvos hostis de quem ataca
  foes(att) { if (att.team === 'player') return this.ents; _pl[0] = G.player; return _pl; }

  // ficha de ataque: quem a tem pode atacar; devolva-a com release()
  claim(e) { if (e.token) return true; if (this.attackers >= MAX_ATTACKERS) return false; this.attackers++; e.token = true; return true; }
  release(e) { if (e.token) { e.token = false; this.attackers = Math.max(0, this.attackers - 1); } }

  // acorda os inimigos num raio em volta de (x, z): o grito de um soldado põe o grupo todo em alerta
  alert(x, z, r, except) {
    const L = this.ents, r2 = r * r;
    for (let i = 0; i < L.length; i++) { const e = L[i]; if (e === except || !e.alive || e.aggro) continue; const dx = e.pos.x - x, dz = e.pos.z - z; if (dx * dx + dz * dz <= r2) e.wake(); }
  }

  // fator de tempo do jogo: depois de um impacto, quase congela por alguns milissegundos (hit-stop)
  tick(dt) { if (this.hitstop > 0) { this.hitstop -= dt; return 0.04; } return 1; }

  // Acerta quem estiver no setor do golpe `m` (alcance, arco). Chamar a cada quadro enquanto a janela de acerto está aberta;
  // hitSet (array reaproveitado) impede acertar o mesmo alvo duas vezes no mesmo golpe.
  melee(att, m, base, hitSet) {
    const list = this.foes(att), ax = att.pos.x, az = att.pos.z, half = m.arc / 2;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (!t || !t.alive || hitSet.indexOf(t) >= 0) continue;
      const dx = t.pos.x - ax, dz = t.pos.z - az, d = Math.hypot(dx, dz);
      if (d - t.radius > m.reach) continue;
      if (t.pos.y > att.pos.y + att.height || t.pos.y + t.height < att.pos.y - 0.3) continue;        // alto/baixo demais
      if (m.arc < 6.2) {
        const slack = d > t.radius ? Math.asin(Math.min(1, t.radius / d)) : Math.PI;                 // alvos grandes contam pela borda
        if (Math.abs(angDiff(att.yaw, Math.atan2(dx, dz))) > half + slack) continue;
      }
      hitSet.push(t);
      this._strike(att, t, m, base, dx, dz, d);
    }
    if (m.shock && !att.shocked) { att.shocked = true; this._shock(att, m, base); }
  }

  _strike(att, t, m, base, dx, dz, d) {
    const P = PKT, il = 1 / (d || 1), nx = dx * il, nz = dz * il;
    let mult = 1, crit = false, back = false, shadow = false;
    if (att.team === 'player') {
      back = Math.sin(t.yaw) * nx + Math.cos(t.yaw) * nz > 0.35;                                      // o alvo olha para longe do atacante
      if (back) { mult = att.weaponId === 'adagas' ? 3 : 1.5; crit = true; }
      if (t.stunned) { mult = Math.max(mult, 2); crit = true; }                                        // inimigo aberto (aparado/atordoado)
      if (att.shadowT > 0) {                                                                           // Passo da Morte: o 1º golpe depois do salto é sempre pelas costas e mais forte
        mult = Math.max(mult, (att.weaponId === 'adagas' ? 3 : 1.5) * 1.5); crit = true; back = true; att.shadowT = 0; shadow = true;
      }
    }
    P.dmg = base * m.dmg * mult; P.stagger = m.stagger; P.kind = 'phys'; P.from = att; P.m = m; P.crit = crit; P.back = back;
    P.guardBreak = m.stagger >= 3 || att.kind === 'bash'; P.pierceGuard = !!m.pierceGuard; P.nx = nx; P.nz = nz;
    P.x = t.pos.x - nx * t.radius * 0.8; P.y = t.pos.y + t.height * 0.62; P.z = t.pos.z - nz * t.radius * 0.8;
    const res = t.takeHit(P);
    this._feedback(att, t, res, P);
    if (shadow) {                                                                                        // golpe sombrio: clarão e faíscas violeta com fumaça escura, e o alvo pisca em violeta
      if (G.fx) G.fx.hit('sombra', P.x, P.y, P.z, nx, nz);
      if (t.alive && t.rig) t.rig.flash(0.24, 0.07, 0.8, 0.14);
    }
    return res;
  }

  // onda de choque (martelo): dano e empurrão em área à frente de quem bate
  _shock(att, m, base) {
    const fx = att.pos.x + Math.sin(att.yaw) * m.reach * 0.7, fz = att.pos.z + Math.cos(att.yaw) * m.reach * 0.7, R = m.shock;
    if (G.fx) { G.fx.hit('terra', fx, att.pos.y + 0.1, fz, 0, 0); G.fx.puff(fx, att.pos.y + 0.2, fz, 10, 0.55, 0.45, 0.32, 0.9, 3.2, 0.45); if (m.thunder) G.fx.flash(fx, att.pos.y + 0.6, fz, 3.0, 1.5, 1.7, 2.6); }
    if (G.camRig && att.team === 'player') G.camRig.shake(m.thunder ? 0.9 : 0.5);
    const list = this.foes(att), P = PKT;
    for (let i = 0; i < list.length; i++) {
      const t = list[i]; if (!t || !t.alive) continue;
      const dx = t.pos.x - fx, dz = t.pos.z - fz, d = Math.hypot(dx, dz);
      if (d - t.radius > R) continue;
      const il = 1 / (d || 1), k = 1 - 0.5 * Math.min(1, d / R);
      P.dmg = base * m.dmg * 0.55 * k; P.stagger = m.stagger; P.kind = 'phys'; P.from = att; P.m = m; P.crit = false; P.back = false; P.guardBreak = true; P.pierceGuard = true;
      P.nx = dx * il; P.nz = dz * il; P.x = t.pos.x; P.y = t.pos.y + t.height * 0.5; P.z = t.pos.z;
      this._feedback(att, t, t.takeHit(P), P);
    }
  }

  // flecha (arrows.js): dano físico à distância. Escudo e guarda valem (não fura a guarda); cabeça (`head`) vale mais; do jogador, alvo de costas ou aberto vale mais.
  // Devolve o resultado de takeHit (0 = ignorada: a flecha segue).
  arrow(att, t, dmg, stagger, x, y, z, nx, nz, head) {
    const P = PKT; let mult = head ? 1.5 : 1, back = false;
    if (att.team === 'player') {
      back = Math.sin(t.yaw) * nx + Math.cos(t.yaw) * nz > 0.35;
      if (back) mult *= 1.25;
      if (t.stunned) mult = Math.max(mult, 1.5);
    }
    P.dmg = dmg * mult; P.stagger = stagger; P.kind = 'phys'; P.from = att; P.m = null; P.crit = head || back; P.back = back; P.guardBreak = false; P.pierceGuard = false; P.proj = true;
    P.nx = nx; P.nz = nz; P.x = x; P.y = y; P.z = z;
    const res = t.takeHit(P); this._feedback(att, t, res, P); P.proj = false; return res;
  }

  // golpe de poder (fogo, gelo, raio…): sem setor de golpe e, por padrão, não é detido pelo escudo. Devolve o resultado de takeHit.
  power(att, t, dmg, kind, stagger, x, y, z, nx, nz, pierce = true) {
    const P = PKT; P.dmg = dmg; P.stagger = stagger; P.kind = kind; P.from = att; P.m = null; P.crit = false; P.back = false; P.guardBreak = false; P.pierceGuard = pierce;
    P.nx = nx; P.nz = nz; P.x = x; P.y = y; P.z = z;
    const res = t.takeHit(P); this._feedback(att, t, res, P); return res;
  }

  _feedback(att, t, res, P) {
    if (res === 0) return;                                                                              // ignorado (rolagem, morto)
    const fx = G.fx, cam = G.camRig, pl = att === G.player || t === G.player, pw = Math.min(2, P.dmg / 22), el = KIND_FX[P.kind] || null;
    let stop = 0.035 + Math.min(0.07, P.dmg * 0.0018), shake = 0.12 + P.dmg * 0.006;
    if (el) { stop = Math.min(stop, 0.04); shake = Math.min(shake, 0.18); }                              // poderes: impacto mais leve que o de um golpe de arma
    if (res === 2) { if (fx) fx.hit('aco', P.x, P.y, P.z, P.nx, P.nz); stop = 0.05; shake = 0.15; }
    else if (res === 3) { if (fx) fx.hit('aparar', P.x, P.y, P.z, P.nx, P.nz); stop = 0.14; shake = 0.4; }
    else if (res === 4) { if (fx) fx.hit(el || 'carne', P.x, P.y, P.z, P.nx, P.nz, 1.8); stop = el ? 0.08 : 0.13; shake = el ? 0.3 : 0.55; }
    else if (fx) fx.hit(el || 'carne', P.x, P.y, P.z, P.nx, P.nz, pw + (P.crit ? 0.8 : 0));
    if (P.proj) { stop *= 0.5; shake *= 0.5; }                                                                // flecha: impacto mais leve que o de um golpe
    if (pl) { this.hitstop = Math.max(this.hitstop, stop); if (cam && (t !== G.player || res === 3)) cam.shake(shake); }
    if (att === G.player && !el && (res === 1 || res === 4)) att.ess = Math.min(att.maxEss, att.ess + T.essPerHit);              // acertar recarrega a Essência
    else if (t === G.player && res === 3) t.ess = Math.min(t.maxEss, t.ess + T.essPerHit * 2);                              // aparar, mais ainda
  }

  // empurra corpos que se sobrepõem (inimigos entre si e contra o jogador); chamar uma vez por quadro depois de atualizar todos
  separate() {
    const L = this.ents, P = G.player;
    for (let i = 0; i < L.length; i++) {
      const a = L[i]; if (!a.alive) continue;
      for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.alive) this._push(a, b, 0.5); }
      if (P && P.alive) this._push(a, P, 0.7);                   // o inimigo cede mais que o jogador
    }
  }
  _push(a, b, wa) {
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, r = a.radius + b.radius, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return;
    const d = Math.sqrt(d2) || 1e-3, o = (r - d), nx = dx / d, nz = dz / d, wb = 1 - wa;
    a.pos.x -= nx * o * wa; a.pos.z -= nz * o * wa; b.pos.x += nx * o * wb; b.pos.z += nz * o * wb;
  }

  // o inimigo vivo mais próximo dentro de um cone à frente (trava de mira)
  nearest(x, z, yaw, maxD, cone) {
    let best = null, bd = 1e9;
    for (let i = 0; i < this.ents.length; i++) {
      const e = this.ents[i]; if (!e.alive) continue;
      const dx = e.pos.x - x, dz = e.pos.z - z, d = Math.hypot(dx, dz);
      if (d > maxD || Math.abs(angDiff(yaw, Math.atan2(dx, dz))) > cone) continue;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
}
