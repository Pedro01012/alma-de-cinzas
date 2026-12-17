// Projéteis (bola de fogo, flecha…): pool fixo, movimento em passos curtos e colisão com chão, troncos e corpos hostis.
// Sem alocação por quadro. O que acontece no impacto e o visual em voo ficam com quem criou o projétil (powers.js):
//   onImpact(p, alvo|null, x, y, z) → devolva false para o projétil seguir (atravessar o corpo); qualquer outra coisa o consome;
//   onFly(p, dt) é chamado a cada quadro enquanto ele voa.
import { G } from './state.js';

const STEP = 0.3;          // m por passo de colisão: nada atravessa um corpo fino
export class Projectiles {
  constructor(onImpact, onFly, n = 24) {
    this.onImpact = onImpact; this.onFly = onFly; this.live = 0;
    this.pool = []; for (let i = 0; i < n; i++) this.pool.push({ i, on: false, kind: '', owner: null, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, life: 0, age: 0, r: 0.2, o: null, hit: [], acc: 0 });
  }
  // cria um projétil; `o` = { r (raio), g (gravidade m/s²), life (s), pierce, …dados do poder }. Devolve null se o pool estiver cheio.
  spawn(kind, owner, x, y, z, vx, vy, vz, o) {
    let p = null; for (let i = 0; i < this.pool.length; i++) if (!this.pool[i].on) { p = this.pool[i]; break; }
    if (!p) return null;
    p.on = true; p.kind = kind; p.owner = owner; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
    p.g = o.g || 0; p.life = o.life || 3; p.age = 0; p.r = o.r || 0.2; p.o = o; p.hit.length = 0; p.acc = 0; this.live++;
    return p;
  }
  clear() { for (const p of this.pool) p.on = false; this.live = 0; }
  update(dt) {
    if (this.live <= 0 || !(dt > 0)) return;
    const wd = G.world;
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i]; if (!p.on) continue;
      p.age += dt; p.life -= dt;
      const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vy, p.vz) * dt / STEP)), sdt = dt / n, list = G.combat ? G.combat.foes(p.owner) : [];
      let done = false;
      for (let s = 0; s < n && !done; s++) {
        p.vy -= p.g * sdt; p.x += p.vx * sdt; p.y += p.vy * sdt; p.z += p.vz * sdt;
        const gy = wd.height(p.x, p.z);
        if (p.y < gy + 0.04) { p.y = gy + 0.04; done = this.onImpact(p, null, p.x, p.y, p.z) !== false; break; }          // chão
        if (p.y < gy + 4 && wd.blockedAt(p.x, p.z, p.r * 0.5)) { done = this.onImpact(p, null, p.x, p.y, p.z) !== false; break; }   // tronco, pedra
        for (let k = 0; k < list.length; k++) {                                                                       // corpos
          const t = list[k]; if (!t || !t.alive || p.hit.indexOf(t) >= 0) continue;
          const dx = t.pos.x - p.x, dz = t.pos.z - p.z, rr = t.radius + p.r;
          if (dx * dx + dz * dz > rr * rr || p.y < t.pos.y - 0.1 || p.y > t.pos.y + t.height + 0.1) continue;
          p.hit.push(t);
          if (this.onImpact(p, t, p.x, p.y, p.z) !== false) { done = true; break; }
        }
      }
      if (!done && p.life <= 0) { this.onImpact(p, null, p.x, p.y, p.z); done = true; }
      if (done) { p.on = false; this.live--; } else if (this.onFly) this.onFly(p, dt);
    }
  }
}
