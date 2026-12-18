// HUD do prólogo (desenho §5.8): linha do objetivo, aviso "[E] texto" do ponto de interação, dicas de ajuda (`G.ajuda`, ex.: as do duelo),
// Marca da Morte (7 runas), Cinzas, frascos de elixir e barra de chefe. Só a lógica e HTML simples (classes `ui-*`, CSS base em game/style.css):
// o visual final é do GPT, que redesenha pelo CSS. As barras de vida, armas e poderes continuam em `src/hud.js`.
//
// `lerHud2(G, s)` decide o que aparece (puro, sem DOM, com teste no Node); a classe `Hud2` só escreve no DOM quando um valor muda.
// O contêiner entra DENTRO de `#ui .hud`, então some junto com o HUD (no título, nas cenas e no modo câmera livre).
import { MARCA_MAX } from '../logica/progresso.js';

const avisados = new Set();   // ids de ponto cujo `texto()` já lançou erro: um aviso por ponto, não um por quadro

function textoDoPonto(p) {
  if (typeof p.texto !== 'function') return typeof p.texto === 'string' ? p.texto : '';
  try {
    const t = p.texto();
    return typeof t === 'string' ? t : '';
  } catch (err) {
    if (!avisados.has(p.id)) { avisados.add(p.id); console.error(`[hud2] o texto do ponto "${p.id}" lançou erro; o aviso fica vazio`, err); }
    return '';
  }
}

const inteiro = (v, min, max) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

// Lê de G o que o HUD mostra e preenche `s` (reaproveitado, sem alocar por quadro). Devolve `s`.
//   objetivo, dica, ajuda: texto ('' = escondido) · marcaOn, marca · cinzasOn, cinzas · frascosOn, frascosN, frascosMax · chefeOn, chefeNome, chefePct (0..100)
export function lerHud2(G, s) {
  const prog = G.prog;
  const ob = G.objetivo ? G.objetivo.atual : null;
  s.objetivo = ob ? ob.texto : '';
  const ponto = G.interacao ? G.interacao.atual : null;
  s.dica = ponto ? textoDoPonto(ponto) : '';
  s.ajuda = typeof G.ajuda === 'string' ? G.ajuda : '';              // dicas soltas de quem está em cena (hoje as do duelo): `G.ajuda = '...'` mostra, `''` esconde

  const pacto = !!(prog && prog.flags && prog.flags.pacto);
  s.marcaOn = pacto;                                                  // a Marca só existe depois do pacto
  s.marca = pacto ? inteiro(prog.marca, 0, MARCA_MAX) : 0;
  const cinzas = prog ? inteiro(prog.cinzas, 0, Infinity) : 0;
  s.cinzasOn = pacto || cinzas > 0;
  s.cinzas = cinzas;
  const el = prog ? prog.elixires : null;
  const max = el ? inteiro(el.max, 0, 9) : 0;
  s.frascosOn = max > 0;                                              // os frascos só existem depois da primeira Vela
  s.frascosMax = max;
  s.frascosN = el ? inteiro(el.n, 0, max) : 0;

  const c = G.chefe;
  s.chefeOn = !!c;
  s.chefeNome = c && typeof c.nome === 'string' ? c.nome : '';
  s.chefePct = c && c.maxHp > 0 ? inteiro(Math.round(c.hp / c.maxHp * 100), 0, 100) : 0;
  return s;
}

function el(classe, pai, tag = 'div', texto = '') {
  const e = document.createElement(tag);
  e.className = classe;
  if (texto) e.textContent = texto;
  if (pai) pai.appendChild(e);
  return e;
}

export class Hud2 {
  // `pai`: o elemento `.hud` do Hud (criado antes, porque o Hud reescreve o #ui inteiro ao nascer)
  constructor(pai) {
    this.raiz = el('ui-hud2', pai);
    this._s = {};          // a leitura de agora
    this._u = {};          // o que está escrito no DOM

    this.objetivo = el('ui-objetivo', this.raiz);
    el('ui-objetivo-rotulo', this.objetivo, 'span', 'Objetivo');
    this.objetivoTexto = el('ui-objetivo-texto', this.objetivo, 'span');

    this.status = el('ui-status', this.raiz);
    this.marca = el('ui-marca', this.status);
    this.marca.setAttribute('role', 'img');
    this.runas = [];
    for (let i = 0; i < MARCA_MAX; i++) this.runas.push(el('ui-runa', this.marca, 'i'));
    this.cinzas = el('ui-cinzas', this.status);
    el('ui-cinzas-rotulo', this.cinzas, 'span', 'Cinzas');
    this.cinzasN = el('ui-cinzas-n', this.cinzas, 'span');
    this.frascos = el('ui-frascos', this.status);
    this.frascos.setAttribute('role', 'img');
    this.frascoEls = [];

    this.dica = el('ui-dica', this.raiz);
    el('ui-dica-tecla', this.dica, 'b', 'E');
    this.dicaTexto = el('ui-dica-texto', this.dica, 'span');

    this.ajuda = el('ui-ajuda', this.raiz);
    this.ajudaTexto = el('ui-ajuda-texto', this.ajuda, 'span');

    this.chefe = el('ui-chefe', this.raiz);
    this.chefeNome = el('ui-chefe-nome', this.chefe);
    this.chefeVida = el('ui-chefe-vida', el('ui-chefe-barra', this.chefe), 'i');
  }

  _mudou(k) { const v = this._s[k]; if (this._u[k] === v) return false; this._u[k] = v; return true; }

  // todo quadro (modo play, cena e pausa); só toca o DOM quando algo muda
  update(G) {
    const s = lerHud2(G, this._s);
    if (this._mudou('objetivo')) { this.objetivoTexto.textContent = s.objetivo; this.objetivo.classList.toggle('on', !!s.objetivo); }
    if (this._mudou('dica')) { this.dicaTexto.textContent = s.dica; this.dica.classList.toggle('on', !!s.dica); }
    if (this._mudou('ajuda')) { this.ajudaTexto.textContent = s.ajuda; this.ajuda.classList.toggle('on', !!s.ajuda); }

    const marcaMudou = this._mudou('marca'), marcaOnMudou = this._mudou('marcaOn');
    if (marcaOnMudou) this.marca.classList.toggle('on', s.marcaOn);
    if (marcaMudou) {
      for (let i = 0; i < this.runas.length; i++) this.runas[i].classList.toggle('on', i < s.marca);
      this.marca.setAttribute('aria-label', `Marca da Morte: ${s.marca} de ${MARCA_MAX} runas`);
    }
    if (this._mudou('cinzasOn')) this.cinzas.classList.toggle('on', s.cinzasOn);
    if (this._mudou('cinzas')) this.cinzasN.textContent = String(s.cinzas);

    if (this._mudou('frascosOn')) this.frascos.classList.toggle('on', s.frascosOn);
    const frascosMaxMudou = this._mudou('frascosMax'), frascosNMudou = this._mudou('frascosN');
    if (frascosMaxMudou) {
      while (this.frascoEls.length < s.frascosMax) this.frascoEls.push(el('ui-frasco', this.frascos, 'i'));
      while (this.frascoEls.length > s.frascosMax) this.frascoEls.pop().remove();
    }
    if (frascosMaxMudou || frascosNMudou) {
      for (let i = 0; i < this.frascoEls.length; i++) this.frascoEls[i].classList.toggle('cheio', i < s.frascosN);
      this.frascos.setAttribute('aria-label', `Elixires de Vela: ${s.frascosN} de ${s.frascosMax}`);
    }

    if (this._mudou('chefeOn')) this.chefe.classList.toggle('on', s.chefeOn);
    if (this._mudou('chefeNome')) this.chefeNome.textContent = s.chefeNome;
    if (this._mudou('chefePct')) this.chefeVida.style.width = s.chefePct + '%';
  }
}
