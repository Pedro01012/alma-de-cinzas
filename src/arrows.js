// Flechas: as do Arco de Luar (jogador) e as dos arqueiros da Legião. Usam o pool de proj.js; aqui ficam a malha (flecha de luz com rastro), a mira,
// o dano (Combat.arrow), a perfuração das flechas carregadas e as flechas que ficam cravadas no chão e nos troncos (e se apagam sozinhas).
// Contrato (docs/ARQUITETURA.md §7.3): `G.arrows.fireFromPlayer(jogador, tensao 0..1, carregada)` e `G.arrows.shoot(dono, x,y,z, dx,dy,dz, { speed, dmg, stagger, pierce, power, style })`.
// Sem alocação por quadro: malhas, dados e vetores reaproveitados.
import * as THREE from 'three';
import { G } from './state.js';
import { Projectiles } from './proj.js';
import { arrowMesh, bowGrip } from './weapons.js';
import { clamp } from './util.js';

export const ARCO = {
  g: 5.5,                       // gravidade da flecha (m/s²): pequena — é uma flecha de luz
  v0: 26, v1: 50,               // velocidade com a corda pouco / totalmente tensionada (m/s)
  dmg0: 0.45,                   // fração do dano da arma com a tensão mínima (1 na tensão total)
  stagger0: 0.4, stagger1: 1.3, // desequilíbrio (poise) da flecha fraca / forte
  pierce: 2, pierceK: 0.75,     // a flecha carregada atravessa até 2 inimigos, perdendo 25 % do dano em cada um
  r: 0.13, life: 4.5, range: 80,
  stick: 2.8, fade: 0.7,        // tempo que a flecha fica cravada (s) e duração do apagar
};
const N_FLY = 32, N_STUCK = 24, STYLES = ['luz', 'brasa'];
const _t = new THREE.Vector3(), _o = new THREE.Vector3(), _a = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Vector3();
const _so = { r: ARCO.r, g: ARCO.g, life: ARCO.life };      // parâmetros do spawn (os dados de cada flecha ficam em `data`, uma vaga por projétil)

export class Arrows {
  constructor() {
    this.proj = new Projectiles((p, t, x, y, z) => this._impact(p, t, x, y, z), (p, dt) => this._fly(p, dt), N_FLY);
    const proto = {}; for (const s of STYLES) proto[s] = arrowMesh(s);
    const make = (list) => { const o = {}; for (const s of STYLES) { const m = proto[s].clone(true); m.visible = false; G.scene.add(m); o[s] = m; } list.push(o); return o; };
    this.mesh = []; this.data = []; this.stuck = []; this.si = 0;
    for (let i = 0; i < N_FLY; i++) { make(this.mesh); this.data.push({ dmg: 0, stagger: 0, pierce: 0, power: 0, style: 'luz', lx: 0, ly: 0, lz: 0 }); }
    for (let i = 0; i < N_STUCK; i++) this.stuck.push({ m: make([]), t: 0, style: 'luz' });
  }
  update(dt) {
    this.proj.update(dt);
    for (let i = 0; i < this.stuck.length; i++) {
      const s = this.stuck[i]; if (s.t <= 0) continue;
      s.t -= dt; const m = s.m[s.style];
      if (s.t <= 0) m.visible = false; else if (s.t < ARCO.fade) { const k = s.t / ARCO.fade; m.scale.set(k, k, 1); }          // apaga afinando
    }
  }
  clear() {
    this.proj.clear();
    for (let i = 0; i < N_FLY; i++) for (const s of STYLES) this.mesh[i][s].visible = false;
    for (const q of this.stuck) { q.t = 0; for (const s of STYLES) q.m[s].visible = false; }
  }

  // ---------------------------------------------------------------- disparo
  // dispara uma flecha de `owner` de (ox,oy,oz) na direção unitária (dx,dy,dz). o = { speed, dmg, stagger, pierce, power 0..1, style 'luz' | 'brasa' }
  shoot(owner, ox, oy, oz, dx, dy, dz, o) {
    const p = this.proj.spawn('flecha', owner, ox, oy, oz, dx * o.speed, dy * o.speed, dz * o.speed, _so); if (!p) return null;
    const d = this.data[p.i], st = o.style || 'luz';
    d.dmg = o.dmg; d.stagger = o.stagger; d.pierce = o.pierce | 0; d.power = o.power; d.style = st; d.lx = ox; d.ly = oy; d.lz = oz; p.o = d;
    this._place(this.mesh[p.i][st], ox, oy, oz, dx, dy, dz); this.mesh[p.i][st].visible = true;
    if (G.fx) G.fx.arrowShot(ox, oy, oz, dx, dy, dz, o.power, st);
    return p;
  }
  // direção (unitária, em `out`) que leva uma flecha de velocidade `v`, saindo de `o`, até `a`, compensando a gravidade (arco baixo; sem solução → 45°)
  solve(o, a, v, out) {
    const dx = a.x - o.x, dz = a.z - o.z, H = a.y - o.y, D = Math.hypot(dx, dz) || 1e-3, g = ARCO.g, v2 = v * v, disc = v2 * v2 - g * (g * D * D + 2 * H * v2);
    const tn = disc >= 0 ? (v2 - Math.sqrt(disc)) / (g * D) : 1, c = 1 / Math.sqrt(1 + tn * tn);
    return out.set(dx / D * c, tn * c, dz / D * c);
  }
  // o jogador solta a corda: a flecha sai do cabo do arco para onde a mira da câmera aponta (ou para o alvo travado, com antecipação do movimento dele)
  fireFromPlayer(p, power, full) {
    if (!G.camera || !G.combat) return null;
    const v = ARCO.v0 + (ARCO.v1 - ARCO.v0) * power, t = p.target, w = p.w;
    G.camera.getWorldDirection(_r); bowGrip(p.rig, _o);
    if (t && t.alive) {
      t.chest(_a); const lead = Math.min(0.9, Math.hypot(_a.x - _o.x, _a.z - _o.z) / v);
      _a.x += t.vel.x * lead; _a.z += t.vel.z * lead;
    } else this.aimPoint(p, _a);
    if ((_a.x - _o.x) * _r.x + (_a.z - _o.z) * _r.z < 0.8) _a.set(_o.x + _r.x * 12, _o.y + _r.y * 12, _o.z + _r.z * 12);       // alvo atrás ou colado no arco: segue o olhar da câmera
    this.solve(_o, _a, v, _d);
    return this.shoot(p, _o.x + _d.x * 0.4, _o.y + _d.y * 0.4, _o.z + _d.z * 0.4, _d.x, _d.y, _d.z,
      { speed: v, dmg: w.dano * (ARCO.dmg0 + (1 - ARCO.dmg0) * power), stagger: ARCO.stagger0 + (ARCO.stagger1 - ARCO.stagger0) * power, pierce: full ? ARCO.pierce : 0, power, style: 'luz' });
  }

  // ---------------------------------------------------------------- mira
  // Ponto para onde a mira da câmera aponta: o primeiro inimigo à frente do cavaleiro (com folga: a flecha vai ao tronco do corpo), senão o terreno,
  // senão 60 m adiante. Escreve em `out` e devolve a distância ao longo do raio (a partir da câmera).
  aimPoint(p, out) {
    const cam = G.camera, list = G.combat.ents; cam.getWorldDirection(_r);
    const ox = cam.position.x, oy = cam.position.y, oz = cam.position.z, dx = _r.x, dy = _r.y, dz = _r.z;
    const t0 = Math.max(1.5, (p.pos.x - ox) * dx + (p.pos.y + 1.3 - oy) * dy + (p.pos.z - oz) * dz + 0.5);      // só conta o que está à frente do cavaleiro (não o que está atrás dele, entre ele e a câmera)
    let best = ARCO.range, found = false;
    for (let i = 0; i < list.length; i++) {
      const e = list[i]; if (!e.alive) continue;
      const t = (e.pos.x - ox) * dx + (e.pos.y + e.height * 0.55 - oy) * dy + (e.pos.z - oz) * dz;               // projeção do centro do alvo no raio
      if (t < t0 || t >= best) continue;
      const cx = ox + dx * t - e.pos.x, cz = oz + dz * t - e.pos.z, cy = oy + dy * t, rr = e.radius + 0.3;
      if (cx * cx + cz * cz > rr * rr || cy < e.pos.y - 0.25 || cy > e.pos.y + e.height + 0.25) continue;
      best = t; found = true; out.set(e.pos.x + cx * 0.25, clamp(cy, e.pos.y + 0.3, e.pos.y + e.height - 0.12), e.pos.z + cz * 0.25);
    }
    if (found) return best;
    const wd = G.world; let prev = t0;
    for (let t = t0; t <= ARCO.range; t += t < 30 ? 1 : 2) {                                                      // terreno: passos de 1–2 m e refino por bisseção
      if (oy + dy * t < wd.height(ox + dx * t, oz + dz * t)) {
        let lo = prev, hi = t; for (let k = 0; k < 4; k++) { const m = (lo + hi) / 2; if (oy + dy * m < wd.height(ox + dx * m, oz + dz * m)) hi = m; else lo = m; }
        out.set(ox + dx * hi, oy + dy * hi, oz + dz * hi); return hi;
      }
      prev = t;
    }
    out.set(ox + dx * 60, oy + dy * 60, oz + dz * 60); return 60;
  }

  // ---------------------------------------------------------------- voo e impacto
  // a malha fica com o centro da flecha em (x,y,z), apontando para (dx,dy,dz) (unitária); a origem do modelo é 0,25 m à frente da cauda
  _place(m, x, y, z, dx, dy, dz) {
    m.position.set(x - dx * 0.25, y - dy * 0.25, z - dz * 0.25); _t.set(x + dx, y + dy, z + dz); m.lookAt(_t);
  }
  _fly(p, dt) {
    const d = p.o, v = Math.hypot(p.vx, p.vy, p.vz) || 1;
    this._place(this.mesh[p.i][d.style], p.x, p.y, p.z, p.vx / v, p.vy / v, p.vz / v);
    if (G.fx) G.fx.arrowTrail(d.lx, d.ly, d.lz, p.x, p.y, p.z, d.power, d.style);
    d.lx = p.x; d.ly = p.y; d.lz = p.z;
  }
  _impact(p, t, x, y, z) {
    const d = p.o, fx = G.fx, st = d.style, v = Math.hypot(p.vx, p.vy, p.vz) || 1, ux = p.vx / v, uy = p.vy / v, uz = p.vz / v, hl = Math.hypot(ux, uz) || 1;
    if (t) {                                                                                      // corpo
      const head = y > t.pos.y + t.height * 0.8;
      const res = G.combat.arrow(p.owner, t, d.dmg, d.stagger, x, y, z, ux / hl, uz / hl, head);
      if (res === 0) return false;                                                                // ignorada (rolagem do jogador, alvo morto): a flecha segue
      if (fx) fx.arrowBody(x, y, z, ux, uy, uz, st, head);
      if (d.pierce > 0 && res !== 2 && res !== 3) { d.pierce--; d.dmg *= ARCO.pierceK; return false; }      // carregada: atravessa e perde força
      this.mesh[p.i][st].visible = false; return true;
    }
    this.mesh[p.i][st].visible = false;                                                           // chão, tronco ou fim da vida
    const wd = G.world, gy = wd.height(x, z), ground = y <= gy + 0.06;
    if (!ground && !wd.blockedAt(x, z, p.r * 0.5)) return true;                                   // acabou o alcance no ar: some
    if (ground && gy < wd.def.waterLevel) { if (fx) fx.puff(x, wd.def.waterLevel, z, 5, 0.8, 0.9, 1.0, 0.4, 1.4, 0.5); return true; }      // caiu na água: respinga e afunda
    if (fx) fx.arrowHit(x, y, z, ux, uy, uz, ground, st);
    const s = this.stuck[this.si]; this.si = (this.si + 1) % N_STUCK;
    for (const k of STYLES) s.m[k].visible = false;                                              // cravada: a ponta entra 0,3 m na superfície
    s.style = st; s.t = ARCO.stick; const m = s.m[st]; m.visible = true; m.scale.set(1, 1, 1);
    m.position.set(x - ux * 0.4, y - uy * 0.4, z - uz * 0.4); _t.set(x + ux, y + uy, z + uz); m.lookAt(_t);
    return true;
  }
}
