// HUD mínimo e telas de título / pausa / morte. PROVISÓRIO: a interface completa (menus, mapa, diálogos, Marca da Morte…) é da Trilha C (`ui.js`).
// Tudo em DOM dentro de #ui; estilo injetado aqui mesmo para não colidir com `game/style.css`. Textos em pt-BR.
import { G } from './state.js';
import { WEAPONS } from './weapons.js';
import { ARMAS } from './player.js';
import { PODERES, ORDEM } from './powers.js';
import * as THREE from 'three';

const _v = new THREE.Vector3();

// ícones dos poderes (viewBox 24 × 24; usam `currentColor`)
const ICON = {
  fogo: '<path d="M12 2c0 4 5 6 5 12a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2.5-5 .1 2 .9 3 1.9 3C10.6 8 11 5 12 2z"/>',
  gelo: '<g stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"><path d="M12 2v20M4 7l16 10M4 17L20 7M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5"/></g>',
  raio: '<path d="M13.5 2 5 13.5h5.5L9.5 22 19 9.5h-5.8z"/>',
  sombra: '<path d="M15.5 3A9 9 0 1 0 21 14.5 7.2 7.2 0 0 1 15.5 3z"/>',
  luz: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22M4.9 4.9l2.5 2.5M16.6 16.6l2.5 2.5M19.1 4.9l-2.5 2.5M7.4 16.6l-2.5 2.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
};

const CSS = `
#ui{font-family:Georgia,'Times New Roman',serif;color:#eadfc6;user-select:none}
#ui .hud{position:absolute;inset:0;transition:opacity .5s}
#ui .hud.off{opacity:0}
#ui .bars{position:absolute;left:30px;bottom:28px;display:flex;flex-direction:column;gap:7px}
#ui .bar{position:relative;height:12px;background:rgba(8,8,12,.62);border:1px solid rgba(216,192,138,.55);box-shadow:0 2px 8px #000a,inset 0 0 6px #000c;transition:width .25s}
#ui .bar i{position:absolute;left:0;top:0;bottom:0;display:block;transition:width .08s linear}
#ui .bar u{position:absolute;left:0;top:0;bottom:0;display:block;background:rgba(255,255,255,.35);transition:width .6s .25s}
#ui .bar.hp i{background:linear-gradient(#e85a5e,#a3181f)}
#ui .bar.st i{background:linear-gradient(#e6e7a0,#8aa34a)}
#ui .bar.es i{background:linear-gradient(#9ee0ff,#2f6fd0)}
#ui .bar.hp{height:15px}
#ui .bar.ex i{background:linear-gradient(#a05a3a,#6a2e1c)}
#ui .bar.es.bad{border-color:#ff5a5a;box-shadow:0 0 10px #ff5a5a,inset 0 0 6px #000c}
#ui .pw{position:absolute;left:30px;bottom:100px;display:flex;gap:8px}
#ui .pw .p{position:relative;width:38px;height:38px;border:1px solid rgba(216,192,138,.55);background:rgba(8,8,12,.62);box-shadow:0 2px 8px #000a,inset 0 0 8px #000c;overflow:hidden}
#ui .pw .p svg{position:absolute;left:7px;top:4px;width:24px;height:24px;fill:currentColor}
#ui .pw .p b{position:absolute;left:3px;top:1px;font-size:10px;font-weight:normal;color:#d8c08a;text-shadow:0 1px 2px #000}
#ui .pw .p em{position:absolute;left:0;right:0;bottom:1px;text-align:center;font-style:normal;font-size:10px;color:#9ee0ff;text-shadow:0 1px 2px #000}
#ui .pw .p u{position:absolute;left:0;right:0;bottom:0;height:0;background:rgba(0,0,0,.66)}
#ui .pw .p.no{opacity:.5}
#ui .pw .p.no em{color:#e86a6a}
#ui .arm{position:absolute;right:30px;bottom:28px;text-align:right;text-shadow:0 2px 6px #000}
#ui .arm b{display:block;font-size:20px;letter-spacing:.06em;color:#f0e2bd;font-weight:normal}
#ui .arm span{display:block;font-size:12px;opacity:.7;letter-spacing:.12em;text-transform:uppercase;margin-top:2px}
#ui .slots{display:flex;gap:6px;justify-content:flex-end;margin-top:8px}
#ui .slots em{width:22px;height:22px;line-height:22px;text-align:center;font-style:normal;font-size:12px;border:1px solid rgba(216,192,138,.4);background:rgba(8,8,12,.5);color:#d8c08a99}
#ui .slots em.on{border-color:#f0d78a;color:#1a1208;background:#e8cf86;box-shadow:0 0 10px #e8cf8688}
#ui .cross{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;border:1px solid #fff9;opacity:0;transition:opacity .2s}
#ui .cross.on{opacity:.8}
#ui .cross::before{content:'';position:absolute;left:50%;top:50%;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;border:2px solid #dcecffdd;box-shadow:0 0 6px #9cc8ff66;opacity:calc(.2 + var(--d,0)*.8);transform:scale(calc(1 - var(--d,0)*.52))}
#ui .cross.full::before{border-color:#ffe08a;box-shadow:0 0 12px #ffd35ccc,inset 0 0 7px #ffd35c88}
#ui .scr{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;pointer-events:auto;transition:opacity .6s}
#ui .scr.off{opacity:0;pointer-events:none}
#ui .skip{margin-top:26px;padding:9px 28px;border:1px solid rgba(216,192,138,.55);color:#d8c08a;font-size:14px;letter-spacing:.16em;text-transform:uppercase;cursor:pointer}
#ui .skip:hover{background:rgba(216,192,138,.16);color:#fff3d2}
#ui .skip.off{display:none}
#ui .title{justify-content:space-between;padding:7vh 0 3.2vh;box-sizing:border-box;background:radial-gradient(ellipse at 50% 60%,rgba(5,6,10,0) 30%,rgba(5,6,10,.7) 100%),linear-gradient(rgba(5,6,10,.6),rgba(5,6,10,0) 38%,rgba(5,6,10,0) 70%,rgba(5,6,10,.78));cursor:pointer}
#ui .title .k{font-size:clamp(11px,1.3vw,16px);letter-spacing:.5em;text-transform:uppercase;opacity:.75;margin-bottom:1.2vh;text-shadow:0 2px 10px #000}
#ui .title h1{margin:0;font-weight:normal;font-size:clamp(42px,8.2vw,120px);letter-spacing:.14em;line-height:1;color:#f3e6c4;text-shadow:0 0 28px rgba(240,190,90,.45),0 4px 18px #000}
#ui .title .s{display:flex;align-items:center;justify-content:center;gap:18px;margin-top:2.2vh;font-size:clamp(12px,1.6vw,20px);letter-spacing:.46em;color:#d8c08a;text-shadow:0 2px 8px #000}
#ui .title .s i{display:block;width:clamp(40px,10vw,150px);height:1px;background:linear-gradient(90deg,transparent,#d8c08a,transparent)}
#ui .title .go{margin-bottom:3.4vh;font-size:clamp(14px,1.7vw,22px);letter-spacing:.3em;text-transform:uppercase;animation:pulso 2.4s ease-in-out infinite;text-shadow:0 2px 10px #000}
#ui .title .keys{display:flex;flex-wrap:wrap;gap:6px 26px;justify-content:center;padding:0 5vw;font-size:clamp(11px,1.05vw,14px);opacity:.8;text-shadow:0 1px 6px #000}
#ui .title .keys b{display:inline-block;min-width:1.4em;padding:1px 7px;margin-right:6px;border:1px solid rgba(216,192,138,.6);border-radius:3px;background:rgba(8,8,12,.55);color:#f0e2bd;font-weight:normal}
#ui .pause{background:rgba(5,6,10,.55)}
#ui .pause h2,#ui .dead h2{margin:0;font-weight:normal;letter-spacing:.3em;text-transform:uppercase;font-size:clamp(26px,4vw,56px);text-shadow:0 4px 18px #000}
#ui .pause p{letter-spacing:.24em;text-transform:uppercase;opacity:.75;margin-top:2.4vh;font-size:clamp(12px,1.3vw,17px)}
#ui .dead{background:radial-gradient(ellipse at 50% 50%,rgba(40,0,4,.15),rgba(10,0,2,.85));pointer-events:none}
#ui .dead h2{color:#b31d26;letter-spacing:.42em;font-size:clamp(30px,5.4vw,78px)}
#ui .dead p{opacity:.65;letter-spacing:.3em;text-transform:uppercase;margin-top:2vh;font-size:clamp(11px,1.2vw,16px)}
#ui .foes{position:absolute;inset:0;pointer-events:none;overflow:hidden}
#ui .fb{position:absolute;left:0;top:0;width:70px;margin:-8px 0 0 -35px;will-change:transform}
#ui .fb.off{display:none}
#ui .fb b{display:block;height:5px;background:rgba(8,8,12,.72);border:1px solid rgba(216,192,138,.55);box-shadow:0 1px 4px #000a}
#ui .fb b i{display:block;height:100%;background:linear-gradient(#e85a5e,#a3181f)}
#ui .fb.stun b i{background:linear-gradient(#cdeaff,#5aa0e0)}
#ui .fb.ice b{border-color:rgba(160,220,255,.9);box-shadow:0 0 7px #8fd8ffcc}
#ui .fb.ice b i{background:linear-gradient(#f2fbff,#74bdf5)}
#ui .fb em{display:none;margin-top:3px;font-style:normal;font-size:10px;letter-spacing:.14em;text-align:center;text-transform:uppercase;text-shadow:0 1px 3px #000;white-space:nowrap}
#ui .fb.lock em{display:block}
#ui .fb.lock::before{content:'';position:absolute;left:50%;top:-17px;width:8px;height:8px;margin-left:-6px;border:2px solid #f0d78a;transform:rotate(45deg);box-shadow:0 0 8px #f0d78a99}
@keyframes pulso{0%,100%{opacity:.35}50%{opacity:1}}
`;

const KEYS = [
  ['W A S D', 'mover'], ['Shift', 'correr'], ['Espaço', 'rolar'], ['Shift + Espaço', 'pular'],
  ['Botão esquerdo', 'golpe leve (segure: pesado)'], ['Botão direito', 'guarda'], ['Q  R  F  C  V', 'poderes: fogo · gelo · raio · sombra · luz'], ['1 – 6', 'trocar de arma'], ['M', 'mapa'], ['Esc', 'pausa'],
];

const clampN = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export class Hud {
  constructor(root) {
    this.root = root; this.last = {};
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    root.innerHTML = `
      <div class="hud off">
        <div class="cross"></div>
        <div class="foes"></div>
        <div class="pw">${ORDEM.map((id) => `<div class="p" style="color:${PODERES[id].css}"><svg viewBox="0 0 24 24">${ICON[id]}</svg><b>${PODERES[id].tecla.replace('Key', '')}</b><em>${PODERES[id].custo}</em><u></u></div>`).join('')}</div>
        <div class="bars">
          <div class="bar hp"><u></u><i></i></div>
          <div class="bar st"><u></u><i></i></div>
          <div class="bar es"><i></i></div>
        </div>
        <div class="arm"><b></b><span></span><div class="slots">${ARMAS.map((_, i) => `<em>${i + 1}</em>`).join('')}</div></div>
      </div>
      <div class="scr title off">
        <div class="top">
          <div class="k">Uma lenda de cinzas e juramentos</div>
          <h1>ALMA DE CINZAS</h1>
          <div class="s"><i></i><span>O PACTO DA MORTE</span><i></i></div>
        </div>
        <div class="bot">
          <div class="go">Clique para começar</div>
          <div class="keys">${KEYS.map(([k, v]) => `<span><b>${k}</b>${v}</span>`).join('')}</div>
        </div>
      </div>
      <div class="scr pause off"><h2>Pausado</h2><p>Clique para continuar</p><div class="skip off">Pular cena</div></div>
      <div class="scr dead off"><h2>Você morreu</h2><p>As cinzas se lembram de você</p></div>`;
    const q = (s) => root.querySelector(s);
    this.hud = q('.hud'); this.title = q('.title'); this.pauseEl = q('.pause'); this.deadEl = q('.dead'); this.cross = q('.cross');
    this.hp = q('.bar.hp'); this.st = q('.bar.st'); this.es = q('.bar.es');
    this.hpI = this.hp.querySelector('i'); this.hpU = this.hp.querySelector('u'); this.stI = this.st.querySelector('i'); this.stU = this.st.querySelector('u'); this.esI = this.es.querySelector('i');
    this.armN = q('.arm b'); this.armS = q('.arm span'); this.slots = root.querySelectorAll('.slots em');
    this.foesEl = q('.foes'); this.fb = []; this.fbN = 0;
    this.pw = [...root.querySelectorAll('.pw .p')].map((el) => ({ el, u: el.querySelector('u') }));
    this.skipEl = q('.skip');
    this.onStart = null; this.onResume = null; this.onSkip = null;
    this.title.addEventListener('click', () => { if (this.onStart) this.onStart(); });
    this.pauseEl.addEventListener('click', () => { if (this.onResume) this.onResume(); });
    this.skipEl.addEventListener('click', (e) => { e.stopPropagation(); if (this.onSkip) this.onSkip(); });   // não retoma por cima: o pulo já retoma
  }
  show(el, on) { el.classList.toggle('off', !on); }
  showTitle(on) { this.show(this.title, on); }
  showPause(on, cena = false) { this.show(this.pauseEl, on); this.skipEl.classList.toggle('off', !cena); }   // `cena`: há uma cena tocando, então o menu oferece pular
  showHud(on) { this.show(this.hud, on); }
  _set(k, v, fn) { if (this.last[k] !== v) { this.last[k] = v; fn(v); } }
  // barras de vida flutuantes dos inimigos em combate (até 8, a 30 m) e marca do alvo travado; chamar depois de a câmera se mover
  foes(cam, list, lock) {
    const p = G.player, w = this.root.clientWidth || innerWidth, h = this.root.clientHeight || innerHeight; let n = 0;
    cam.updateMatrixWorld();
    for (let i = 0; i < list.length && n < 8; i++) {
      const e = list[i]; if (!e.alive || !(e.aggro || e === lock)) continue;
      const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z; if (dx * dx + dz * dz > 900) continue;
      _v.set(e.pos.x, e.pos.y + e.height + 0.32, e.pos.z).project(cam);
      if (_v.z > 1 || Math.abs(_v.x) > 1.08 || Math.abs(_v.y) > 1.08) continue;
      let f = this.fb[n];
      if (!f) { const el = document.createElement('div'); el.className = 'fb off'; el.innerHTML = '<b><i></i></b><em></em>'; this.foesEl.appendChild(el); f = this.fb[n] = { el, i: el.firstChild.firstChild, em: el.lastChild, x: 0, y: 0, hp: -1, stun: null, ice: null, lock: null, nome: '', on: false }; }
      const x = Math.round((_v.x * 0.5 + 0.5) * w), y = Math.round((-_v.y * 0.5 + 0.5) * h);
      if (x !== f.x || y !== f.y) { f.x = x; f.y = y; f.el.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
      const hp = Math.round(e.hp / e.maxHp * 100); if (hp !== f.hp) { f.hp = hp; f.i.style.width = hp + '%'; }
      if (f.stun !== e.stunned) { f.stun = e.stunned; f.el.classList.toggle('stun', e.stunned); }
      const ice = e.st.freeze > 0; if (f.ice !== ice) { f.ice = ice; f.el.classList.toggle('ice', ice); }
      const lk = e === lock; if (f.lock !== lk) { f.lock = lk; f.el.classList.toggle('lock', lk); }
      if (lk && f.nome !== e.nome) { f.nome = e.nome; f.em.textContent = e.nome; }
      if (!f.on) { f.on = true; f.el.classList.remove('off'); }
      n++;
    }
    for (let i = n; i < this.fbN; i++) { const f = this.fb[i]; if (f.on) { f.on = false; f.el.classList.add('off'); } }
    this.fbN = Math.max(n, this.fbN);
  }
  // chamado a cada quadro com o jogador
  update(p) {
    if (!p) return;
    this.show(this.deadEl, p.dead && p.deadT > 0.8);
    // larguras proporcionais ao máximo (a vida cresce com melhorias): 2,4 px por ponto
    this._set('hpW', p.maxHp, (v) => { this.hp.style.width = v * 2.4 + 'px'; });
    this._set('stW', p.maxStam, (v) => { this.st.style.width = v * 2.4 + 'px'; });
    this._set('esW', p.maxEss, (v) => { this.es.style.width = v * 1.6 + 'px'; });
    const hp = Math.round(p.hp / p.maxHp * 1000) / 10, st = Math.round(p.stam / p.maxStam * 1000) / 10, es = Math.round(p.ess / p.maxEss * 1000) / 10;
    this._set('hp', hp, (v) => { this.hpI.style.width = v + '%'; this.hpU.style.width = v + '%'; });
    this._set('st', st, (v) => { this.stI.style.width = v + '%'; this.stU.style.width = v + '%'; });
    this._set('es', es, (v) => { this.esI.style.width = v + '%'; });
    this._set('ex', p.exhausted, (v) => { this.st.classList.toggle('ex', v); });
    this._set('w', p.weaponId, () => {
      const d = WEAPONS[p.weaponId]; this.armN.textContent = d.nome; this.armS.textContent = d.sub;
      this.slots.forEach((e, i) => e.classList.toggle('on', ARMAS[i] === p.weaponId));
    });
    this._set('aim', !!p.aiming, (v) => { this.cross.classList.toggle('on', v); });
    this._set('draw', Math.round(p.drawK * 30), (v) => { this.cross.style.setProperty('--d', (v / 30).toFixed(3)); });        // arco: o anel fecha com a tensão e fica dourado na tensão total
    this._set('full', !!p.aimFull, (v) => { this.cross.classList.toggle('full', v); });
    this._set('essbad', p.essFlash > 0, (v) => { this.es.classList.toggle('bad', v); });
    for (let i = 0; i < ORDEM.length; i++) {                                         // poderes: recarga (cortina escura que desce) e falta de Essência
      const id = ORDEM[i], pw = PODERES[id], w = this.pw[i];
      this._set('pc' + id, Math.round(clampN(p.cd[id] / pw.recarga) * 20), (v) => { w.u.style.height = v * 5 + '%'; });
      this._set('pn' + id, p.ess < pw.custo, (v) => { w.el.classList.toggle('no', v); });
    }
  }
}
