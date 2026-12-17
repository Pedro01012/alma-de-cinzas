// Entrada: teclado + mouse (pointer lock) + controle (Gamepad API). Também aceita entrada simulada (testes).
import { G } from './state.js';

export class Input {
  constructor(el) {
    this.el = el;
    this.keys = new Set(); this.hits = new Set(); this.rels = new Set();
    this.mb = new Set(); this.mhits = new Set(); this.mrels = new Set();
    this.dx = 0; this.dy = 0; this.wheel = 0;
    this.locked = false;
    this.pad = null; this.padPrev = {}; this.padHits = new Set(); this.padDown = new Set();
    this.sim = { x: 0, y: 0, lx: 0, ly: 0 };
    this.uiOpen = false;           // quando um menu está aberto, o jogo ignora os controles
    this.lastDevice = 'kb';
    addEventListener('keydown', (e) => {
      if (e.repeat) { if (this.captureKey(e)) e.preventDefault(); return; }
      this.keys.add(e.code); this.hits.add(e.code); this.lastDevice = 'kb';
      if (this.captureKey(e)) e.preventDefault();
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); this.rels.add(e.code); });
    addEventListener('blur', () => { this.keys.clear(); this.mb.clear(); });
    el.addEventListener('mousedown', (e) => { this.mb.add(e.button); this.mhits.add(e.button); this.lastDevice = 'kb'; if (e.button === 1) e.preventDefault(); });
    addEventListener('mouseup', (e) => { this.mb.delete(e.button); this.mrels.add(e.button); });
    addEventListener('mousemove', (e) => { if (this.locked) { this.dx += e.movementX; this.dy += e.movementY; } });
    addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === el;
      if (!this.locked && (G.mode === 'play' || G.mode === 'cutscene') && !G.paused && G.onLockLost) G.onLockLost();
    });
  }
  captureKey(e) { return ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'AltLeft', 'F5'].includes(e.code) || (e.code === 'KeyW' && e.ctrlKey); }
  lock() { if (!this.locked && this.el.requestPointerLock) { try { const p = this.el.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignorar */ } } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  // --- consultas ---
  down(c) { return this.keys.has(c); }
  hit(c) { return this.hits.has(c); }
  rel(c) { return this.rels.has(c); }
  mdown(b) { return this.mb.has(b); }
  mhit(b) { return this.mhits.has(b); }
  mrel(b) { return this.mrels.has(b); }
  gdown(n) { return this.padDown.has(n); }
  ghit(n) { return this.padHits.has(n); }
  // eixos de movimento (x: direita, y: frente) combinando teclado e analógico
  move(out) {
    let x = 0, y = 0;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    x += this.sim.x; y += this.sim.y;
    if (this.pad) { x += this.pad.lx; y += -this.pad.ly; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    out.x = x; out.y = y; return out;
  }
  look(out) {
    let x = this.dx, y = this.dy;
    if (this.pad) { x += this.pad.rx * 14; y += this.pad.ry * 10; }
    x += this.sim.lx; y += this.sim.ly;
    out.x = x; out.y = y; return out;
  }
  // chamado no começo de cada quadro
  poll() {
    this.padHits.clear();
    const gp = (navigator.getGamepads && navigator.getGamepads()) || [];
    let p = null; for (const g of gp) if (g && g.connected) { p = g; break; }
    if (!p) { this.pad = null; this.padDown.clear(); return; }
    const dz = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
    this.pad = { lx: dz(p.axes[0] || 0), ly: dz(p.axes[1] || 0), rx: dz(p.axes[2] || 0), ry: dz(p.axes[3] || 0) };
    const names = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'back', 'start', 'LS', 'RS', 'up', 'down', 'left', 'right'];
    names.forEach((n, i) => {
      const b = p.buttons[i]; const d = b && (b.pressed || b.value > 0.5);
      if (d && !this.padPrev[n]) { this.padHits.add(n); this.lastDevice = 'pad'; }
      if (d) this.padDown.add(n); else this.padDown.delete(n);
      this.padPrev[n] = d;
    });
    if (Math.abs(this.pad.lx) + Math.abs(this.pad.ly) > 0.3) this.lastDevice = 'pad';
  }
  // chamado no fim de cada quadro
  endFrame() {
    this.hits.clear(); this.rels.clear(); this.mhits.clear(); this.mrels.clear();
    this.dx = 0; this.dy = 0; this.wheel = 0;
  }
  // ---- simulação (testes automatizados) ----
  press(code) { this.keys.add(code); this.hits.add(code); }
  release(code) { this.keys.delete(code); this.rels.add(code); }
  tap(code) { this.hits.add(code); this.keys.add(code); this._tapRel = (this._tapRel || []); this._tapRel.push(code); }
  flushTaps() { if (this._tapRel) { for (const c of this._tapRel) { this.keys.delete(c); this.rels.add(c); } this._tapRel = null; } }
  click(b = 0) { this.mb.add(b); this.mhits.add(b); this._clkRel = (this._clkRel || []); this._clkRel.push(b); }
  flushClicks() { if (this._clkRel) { for (const b of this._clkRel) { this.mb.delete(b); this.mrels.add(b); } this._clkRel = null; } }
}
