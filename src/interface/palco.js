// Palco: a interface das cenas (desenho §5.4 e §5.8). HTML simples dentro de #ui, com classes `ui-*`; o CSS base
// fica em game/style.css (bloco "interface das cenas") e o visual final é do GPT, que o redesenha só por ali.
//   fala(quem, texto)      → Promise, resolve quando o jogador fecha a caixa (E, Espaço, clique ou A do controle)
//   faixas(on)             → faixas pretas de cinema (classe `on`)
//   escurecer(dur), clarear(dur) → Promise; dur 0 é instantâneo. O nível é guiado por `update(dt)`, não por CSS:
//                            pausar o jogo congela o fade junto com o resto da cena
//   cam({ pos, alvo, dur }), camJogador(dur) → Promise; pos e alvo são {x,y,z} (ou Vector3), repassados ao CameraRig
//   cartao(tipo, { titulo, texto }) → Promise; 'capitulo' | 'memoria' | 'habilidade' | 'fim'. O 'fim' devolve
//                            'explorar' | 'titulo' (↑ ↓ ou W S escolhem, E confirma, ou o clique numa opção)
//   limpar()               → esconde caixa, cartão e faixas e cancela a fala. NÃO mexe no fade: quem o deixa
//                            certo é o `fim` de cada cena (d.escurecer(0) ou d.clarear(0))
// O evento `fala` é emitido pelo Diretor, não por aqui. `update(dt)` lê as teclas de G.input (nada de ouvinte solto).
import { G } from '../state.js';
import { CaixaDeFala, ATRASO_AVANCAR } from './fala.js';

const TEMPO_CAPITULO = 4;                                   // s do cartão de capítulo se ninguém tocar
const OPCOES_FIM = ['explorar', 'titulo'];
const TEXTO_OPCAO = ['Continuar explorando', 'Voltar ao título'];
const DICA = {
  capitulo: '',
  memoria: 'E — continuar',
  habilidade: 'E — continuar',
  fim: '↑ ↓ escolher — E confirmar',
};

function el(classe, pai, tag = 'div') {
  const e = document.createElement(tag);
  e.className = classe;
  if (pai) pai.appendChild(e);
  return e;
}

// E, Espaço, Enter, clique ou A do controle: o "toque" que avança falas e cartões
function confirmou(inp) {
  return inp.hit('KeyE') || inp.hit('Space') || inp.hit('Enter') || inp.mhit(0) || inp.ghit('A');
}

export class Palco {
  constructor(root, camRig) {
    this.root = root;
    this.camRig = camRig;
    this.caixa = new CaixaDeFala();
    this.nivelFade = 0;                                     // 0 = tela limpa, 1 = preta
    this._fade = { ativo: false, de: 0, para: 0, t: 0, dur: 0, resolver: null };
    this._cartao = null;                                    // { tipo, idade, sel, resolver } enquanto há um cartão
    this._textoFala = '';
    this._visivelFala = null;

    // contêiner próprio, como PRIMEIRO filho de #ui: na ordem do DOM fica atrás do HUD e dos menus (que vêm depois),
    // então a pausa aparece por cima de uma cena e de um fade. Quem monta o DOM de #ui depois deve acrescentar, nunca reescrever.
    this.raiz = el('ui-palco');
    root.insertBefore(this.raiz, root.firstChild);
    this.elFaixas = el('ui-faixas', this.raiz);
    this.elFade = el('ui-fade', this.raiz);
    this.elFala = el('ui-fala', this.raiz);
    this.elQuem = el('ui-fala-quem', this.elFala);
    this.elTexto = el('ui-fala-texto', this.elFala);
    this.elVisivel = el('ui-fala-visivel', this.elTexto, 'span');
    this.elOculto = el('ui-fala-oculto', this.elTexto, 'span');   // o resto da fala, invisível: a caixa já nasce do tamanho final
    this.elDica = el('ui-fala-dica', this.elFala);
    this.elDica.textContent = '▾';
    this.elCartao = el('ui-cartao', this.raiz);
    this.elCartaoTitulo = el('ui-cartao-titulo', this.elCartao);
    this.elCartaoTexto = el('ui-cartao-texto', this.elCartao);
    this.elOpcoes = el('ui-cartao-opcoes', this.elCartao);
    this.elOpcao = OPCOES_FIM.map((_, i) => {
      const o = el('ui-cartao-opcao', this.elOpcoes);       // div (não button): o Espaço não pode "clicar" sozinho num botão com foco
      o.setAttribute('role', 'button');
      o.textContent = TEXTO_OPCAO[i];
      o.addEventListener('mouseenter', () => { if (this._cartao && this._cartao.tipo === 'fim') this._marcar(i); });
      o.addEventListener('click', () => this._escolher(i));
      return o;
    });
    this.elCartaoDica = el('ui-cartao-dica', this.elCartao);
  }

  // ---- falas ----
  fala(quem, texto) {
    this._textoFala = String(texto ?? '');
    this.elQuem.textContent = String(quem ?? '');
    this._visivelFala = null;                               // força reescrever a caixa
    const p = this.caixa.mostrar(quem, texto);
    this._pintarFala();
    return p;
  }

  _pintarFala() {
    const c = this.caixa;
    this.elFala.classList.toggle('on', c.ativa);
    this.elFala.classList.toggle('completo', c.completo);
    if (!c.ativa) return;
    const v = c.visivel;
    if (v !== this._visivelFala) {
      this._visivelFala = v;
      this.elVisivel.textContent = v;
      this.elOculto.textContent = this._textoFala.slice(v.length);
    }
  }

  // ---- faixas e fade ----
  faixas(on) { this.elFaixas.classList.toggle('on', !!on); }

  escurecer(dur = 1) { return this._fadePara(1, dur); }
  clarear(dur = 1) { return this._fadePara(0, dur); }

  _fadePara(alvo, dur) {
    const f = this._fade;
    const anterior = f.resolver;                            // um fade novo resolve o que estava andando
    f.resolver = null;
    f.ativo = false;
    this.elFade.classList.toggle('on', alvo === 1);
    let p;
    if (dur > 0) {
      f.de = this.nivelFade; f.para = alvo; f.dur = dur; f.t = 0; f.ativo = true;
      p = new Promise((resolver) => { f.resolver = resolver; });
    } else {
      this._pintarFade(alvo);
      p = Promise.resolve();
    }
    if (anterior) anterior();
    return p;
  }

  _pintarFade(n) {
    this.nivelFade = n;
    this.elFade.style.opacity = n;
  }

  // ---- câmera (o CameraRig chama `aoFim` quando chega; o Palco só repassa) ----
  cam({ pos, alvo, dur = 0 } = {}) { return new Promise((resolver) => { this.camRig.cenaPara(pos, alvo, dur, resolver); }); }
  camJogador(dur = 1) { return new Promise((resolver) => { this.camRig.cenaVoltar(dur, resolver); }); }

  // ---- cartões ----
  cartao(tipo, dados = {}) {
    this._fecharCartao();                                   // um cartão novo resolve o anterior
    this.elCartao.className = `ui-cartao tipo-${tipo} on`;
    this.elCartaoTitulo.textContent = String(dados.titulo ?? '');
    this.elCartaoTexto.textContent = String(dados.texto ?? '');
    this.elCartaoDica.textContent = DICA[tipo] ?? '';
    return new Promise((resolver) => {
      this._cartao = { tipo, idade: 0, sel: 0, resolver };
      this._marcar(0);
    });
  }

  _marcar(i) {
    if (!this._cartao) return;
    this._cartao.sel = i;
    for (let k = 0; k < this.elOpcao.length; k++) this.elOpcao[k].classList.toggle('sel', k === i);
  }

  _escolher(i) {
    const c = this._cartao;
    if (c && c.tipo === 'fim' && c.idade >= ATRASO_AVANCAR) this._fecharCartao(OPCOES_FIM[i]);
  }

  _fecharCartao(resultado) {
    const c = this._cartao;
    if (!c) return;
    this._cartao = null;
    this.elCartao.classList.remove('on');
    c.resolver(resultado);
  }

  // ---- fim de cena ----
  limpar() {
    this.caixa.cancelar();
    this._pintarFala();
    this._fecharCartao();
    this.faixas(false);
  }

  // ---- um quadro (só trabalha enquanto há fala, cartão ou fade) ----
  update(dt) {
    const inp = G.input;
    const c = this.caixa;
    if (c.ativa) {
      c.update(dt);
      if (inp && confirmou(inp)) c.avancar();
      this._pintarFala();
    }
    if (this._cartao) this._andarCartao(dt, inp);
    if (this._fade.ativo) this._andarFade(dt);
  }

  _andarCartao(dt, inp) {
    const c = this._cartao;
    c.idade += dt;
    if (c.tipo === 'capitulo' && c.idade >= TEMPO_CAPITULO) { this._fecharCartao(); return; }
    if (!inp || c.idade < ATRASO_AVANCAR) return;           // o E que abriu o cartão não o fecha
    if (c.tipo === 'fim') {
      if (inp.hit('ArrowUp') || inp.hit('KeyW') || inp.ghit('up')) this._marcar(0);
      if (inp.hit('ArrowDown') || inp.hit('KeyS') || inp.ghit('down')) this._marcar(1);
      if (confirmou(inp)) this._fecharCartao(OPCOES_FIM[c.sel]);
    } else if (confirmou(inp)) this._fecharCartao();
  }

  _andarFade(dt) {
    const f = this._fade;
    f.t += dt;
    const k = Math.min(1, f.t / f.dur);
    this._pintarFade(f.de + (f.para - f.de) * (k * k * (3 - 2 * k)));
    if (k >= 1) {
      f.ativo = false;
      const r = f.resolver;
      f.resolver = null;
      if (r) r();
    }
  }
}
