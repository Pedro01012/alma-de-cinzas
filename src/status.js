// Estados alterados (Queimadura, Frio, Congelado…) de qualquer entidade que tenha `st`, `timeK` e `hurtDot`.
// Contrato: e.st = newStatus(); e.timeK = fator de tempo (1 normal, <1 lento, 0 parado) lido no começo do update da entidade;
// e.hurtDot(dano, tipo) tira vida sem empurrão nem hit-stop. A entidade chama tickStatus(e, dt) com o dt REAL (sem o fator de tempo).
// Interações: fogo e gelo se cancelam (o fogo derrete, o gelo apaga).
import { G } from './state.js';

export const newStatus = () => ({ burn: 0, dps: 0, tick: 0, fxT: 0 });

// aplica um estado a `e`; `power` é o dano por segundo da queimadura
export function afflict(e, kind, t, power = 0) {
  const s = e.st; if (!s || !e.alive) return;
  if (kind === 'burn') {
    if (s.burn <= 0) s.tick = 0.4;
    s.burn = Math.max(s.burn, t); s.dps = Math.max(s.dps, power);
  }
}

const _ = { r: 0.34, g: 0.12, b: 0.03 };
export function tickStatus(e, dt) {
  const s = e.st; e.timeK = 1;
  if (s.burn > 0) {
    s.burn -= dt; s.tick -= dt;
    while (s.tick <= 0 && e.alive) { s.tick += 0.5; e.hurtDot(s.dps * 0.5, 'fire'); }
    if (!e.alive) { s.burn = 0; return; }
    if (s.burn <= 0) s.dps = 0;
    s.fxT -= dt;
    if (s.fxT <= 0 && G.fx) { s.fxT = 0.05; G.fx.flame(e.pos.x, e.pos.y, e.pos.z, e.radius * 0.8, e.height); }
    if (e.rig.flashT <= 0.03) e.rig.flash(_.r, _.g, _.b, 0.12);               // brilho de brasa (sem apagar o piscar de um golpe recente)
  }
}
