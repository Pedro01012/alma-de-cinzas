// HUD mínimo e telas de título / pausa / morte. PROVISÓRIO: a interface completa (menus, mapa, diálogos, Marca da Morte…) é da Trilha C (`ui.js`).
// Tudo em DOM dentro de #ui; estilo injetado aqui mesmo para não colidir com `game/style.css`. Textos em pt-BR.
import { G } from './state.js';
import { WEAPONS } from './weapons.js';
import { ARMAS } from './player.js';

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
#ui .arm{position:absolute;right:30px;bottom:28px;text-align:right;text-shadow:0 2px 6px #000}
#ui .arm b{display:block;font-size:20px;letter-spacing:.06em;color:#f0e2bd;font-weight:normal}
#ui .arm span{display:block;font-size:12px;opacity:.7;letter-spacing:.12em;text-transform:uppercase;margin-top:2px}
#ui .slots{display:flex;gap:6px;justify-content:flex-end;margin-top:8px}
#ui .slots em{width:22px;height:22px;line-height:22px;text-align:center;font-style:normal;font-size:12px;border:1px solid rgba(216,192,138,.4);background:rgba(8,8,12,.5);color:#d8c08a99}
#ui .slots em.on{border-color:#f0d78a;color:#1a1208;background:#e8cf86;box-shadow:0 0 10px #e8cf8688}
#ui .cross{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;border:1px solid #fff9;opacity:0;transition:opacity .2s}
#ui .cross.on{opacity:.8}
#ui .scr{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;pointer-events:auto;transition:opacity .6s}
#ui .scr.off{opacity:0;pointer-events:none}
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
@keyframes pulso{0%,100%{opacity:.35}50%{opacity:1}}
`;

const KEYS = [
  ['W A S D', 'mover'], ['Shift', 'correr'], ['Espaço', 'rolar'], ['Shift + Espaço', 'pular'],
  ['Botão esquerdo', 'golpe leve (segure: pesado)'], ['Botão direito', 'guarda'], ['1 – 6', 'trocar de arma'], ['Esc', 'pausa'],
];

export class Hud {
  constructor(root) {
    this.root = root; this.last = {};
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    root.innerHTML = `
      <div class="hud off">
        <div class="cross"></div>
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
      <div class="scr pause off"><h2>Pausado</h2><p>Clique para continuar</p></div>
      <div class="scr dead off"><h2>Você morreu</h2><p>As cinzas se lembram de você</p></div>`;
    const q = (s) => root.querySelector(s);
    this.hud = q('.hud'); this.title = q('.title'); this.pauseEl = q('.pause'); this.deadEl = q('.dead'); this.cross = q('.cross');
    this.hp = q('.bar.hp'); this.st = q('.bar.st'); this.es = q('.bar.es');
    this.hpI = this.hp.querySelector('i'); this.hpU = this.hp.querySelector('u'); this.stI = this.st.querySelector('i'); this.stU = this.st.querySelector('u'); this.esI = this.es.querySelector('i');
    this.armN = q('.arm b'); this.armS = q('.arm span'); this.slots = root.querySelectorAll('.slots em');
    this.onStart = null; this.onResume = null;
    this.title.addEventListener('click', () => { if (this.onStart) this.onStart(); });
    this.pauseEl.addEventListener('click', () => { if (this.onResume) this.onResume(); });
  }
  show(el, on) { el.classList.toggle('off', !on); }
  showTitle(on) { this.show(this.title, on); }
  showPause(on) { this.show(this.pauseEl, on); }
  showHud(on) { this.show(this.hud, on); }
  _set(k, v, fn) { if (this.last[k] !== v) { this.last[k] = v; fn(v); } }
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
  }
}
