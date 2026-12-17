// Estados alterados (Queimadura, Frio, Congelado…) de qualquer entidade que tenha `st`, `timeK`, `hurtDot` e `stagger`.
// Contrato: e.st = newStatus(); e.timeK = fator de tempo (1 normal, 0,55 gelado, 0 congelado) lido no começo do update da entidade;
// e.hurtDot(dano, tipo) tira vida sem empurrão nem hit-stop; e.stagger(t) interrompe o que ela faz por t segundos.
// A entidade chama tickStatus(e, dt) com o dt REAL (sem o fator de tempo) e clearStatus(e) ao morrer ou sumir.
// Interações: fogo derrete o gelo e o frio apaga o fogo.
import { G } from './state.js';

export const newStatus = () => ({ burn: 0, dps: 0, tick: 0, fxT: 0, chill: 0, freeze: 0, shell: null, shock: 0, zapT: 0, fear: 0, fearT: 0 });

// aplica um estado a `e`: 'burn' (t = duração, power = dano por segundo), 'chill' (lento), 'freeze' (parado: ×1,5 de dano físico; golpe pesado estilhaça)
// 'shock' (choque: trava o corpo por t s, com faíscas) ou 'fear' (Medo: dá as costas e foge por t s, sem atacar; Luz)
export function afflict(e, kind, t, power = 0) {
  const s = e.st; if (!s || !e.alive) return;
  if (kind === 'burn') {
    if (s.freeze > 0) { thaw(e, false); return; }                      // o fogo derrete o gelo (e não pega de imediato)
    if (s.chill > 0) s.chill = 0;
    if (s.burn <= 0) s.tick = 0.4;
    s.burn = Math.max(s.burn, t); s.dps = Math.max(s.dps, power);
  } else if (kind === 'chill') {
    if (s.burn > 0) { s.burn = 0; s.dps = 0; if (G.fx) G.fx.puff(e.pos.x, e.pos.y + e.height * 0.6, e.pos.z, 5, 0.7, 0.7, 0.72, 0.5, 0.9, 0.35); }    // o frio apaga o fogo (vapor)
    if (s.freeze <= 0) s.chill = Math.max(s.chill, t);
  } else if (kind === 'freeze') {
    if (s.burn > 0) { s.burn = 0; s.dps = 0; }
    if (s.freeze <= 0) {
      e.stagger(0.3);                                                  // larga o golpe, a guarda e a ficha de ataque; depois do degelo ainda cambaleia um instante
      if (G.fx) s.shell = G.fx.iceShell(e);
    }
    s.freeze = Math.max(s.freeze, t); s.chill = 0;
  } else if (kind === 'shock') {
    if (s.freeze > 0) return;                                          // o gelo isola do choque
    s.shock = Math.max(s.shock, t); e.stagger(t);                      // larga o golpe e a guarda e cambaleia (sem ficar aberto a crítico, ao contrário do atordoamento)
  } else if (kind === 'fear') {
    if (s.freeze > 0) return;                                          // parado no gelo não foge
    s.fear = Math.max(s.fear, t);                                      // quem foge está em `Enemy._chase`
  }
}

// derrete ou estilhaça o gelo; `shatter` = com estilhaços
export function thaw(e, shatter) {
  const s = e.st; if (s.freeze <= 0 && !s.shell) return;
  s.freeze = 0; e.timeK = 1;
  if (G.fx) { G.fx.releaseShell(s.shell); G.fx.shatter(e.pos.x, e.pos.y, e.pos.z, e.radius, e.height, shatter); }
  s.shell = null;
}
// a entidade morreu ou vai sumir: some com o gelo e as chamas
export function clearStatus(e) {
  const s = e.st; if (s.freeze > 0 || s.shell) thaw(e, true);
  s.burn = 0; s.dps = 0; s.chill = 0; s.shock = 0; s.fear = 0;
}

const FIRE = { r: 0.34, g: 0.12, b: 0.03 }, ICE = { r: 0.2, g: 0.42, b: 0.75 }, COLD = { r: 0.08, g: 0.2, b: 0.38 };
export function tickStatus(e, dt) {
  const s = e.st; let k = 1;
  if (s.freeze > 0) {
    s.freeze -= dt; k = 0;
    if (s.freeze <= 0) { thaw(e, false); k = 1; }
    else {
      s.fxT -= dt; if (s.fxT <= 0 && G.fx) { s.fxT = 0.08; G.fx.frost(e.pos.x, e.pos.y, e.pos.z, e.radius * 1.2, e.height); }
      e.rig.flash(ICE.r, ICE.g, ICE.b, 0.12); e.rig.update(dt);       // parado, o Animator não roda: aplica o brilho de gelo aqui (constante, sem tremer)
    }
  } else if (s.chill > 0) {
    s.chill -= dt; k = 0.55;
    s.fxT -= dt; if (s.fxT <= 0 && G.fx) { s.fxT = 0.12; G.fx.frost(e.pos.x, e.pos.y, e.pos.z, e.radius, e.height); }
    if (e.rig.flashT <= 0.03) e.rig.flash(COLD.r, COLD.g, COLD.b, 0.12);
  }
  if (s.shock > 0) {
    s.shock -= dt; s.zapT -= dt;
    if (s.zapT <= 0 && G.fx) { s.zapT = 0.05; G.fx.zap(e.pos.x, e.pos.y, e.pos.z, e.radius, e.height); }
    if (e.rig.flashT <= 0.03) { const a = ((s.shock * 40) | 0) & 1; e.rig.flash(a ? 0.38 : 0.12, a ? 0.55 : 0.2, a ? 0.95 : 0.45, 0.06); }      // pisca em azul-branco
  }
  if (s.fear > 0) {
    s.fear -= dt; s.fearT -= dt;
    if (s.fearT <= 0 && G.fx) { s.fearT = 0.12; G.fx.dazzle(e.pos.x, e.pos.y, e.pos.z, e.height); }                  // estrelinhas na cabeça
  }
  if (s.burn > 0) {
    s.burn -= dt; s.tick -= dt;
    while (s.tick <= 0 && e.alive) { s.tick += 0.5; e.hurtDot(s.dps * 0.5, 'fire'); }
    if (!e.alive) { s.burn = 0; return; }
    if (s.burn <= 0) s.dps = 0;
    s.fxT -= dt;
    if (s.fxT <= 0 && G.fx) { s.fxT = 0.05; G.fx.flame(e.pos.x, e.pos.y, e.pos.z, e.radius * 0.8, e.height); }
    if (e.rig.flashT <= 0.03) e.rig.flash(FIRE.r, FIRE.g, FIRE.b, 0.12);               // brilho de brasa (sem apagar o piscar de um golpe recente)
  }
  e.timeK = k;
}
