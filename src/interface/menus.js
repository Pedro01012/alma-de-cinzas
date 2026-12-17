// Menus do jogo (desenho §5.1 e §5.8): título, pausa, confirmação e tela de morte.
// Só a lógica e HTML simples (classes `ui-*`, CSS base em game/style.css): o visual final é do GPT, que redesenha pelo CSS.
// As partes puras (o que cada menu oferece, a lista navegável e o texto da morte) não tocam o DOM e têm testes no Node;
// a classe `Menus` liga isso ao DOM e ao teclado (↑ ↓ Enter) e ao mouse. Textos em pt-BR.

// ---------------------------------------------------------------- partes puras

export function opcoesDoTitulo({ temSave = false, sair = false } = {}) {
  const o = [
    { id: 'novoJogo', texto: 'Novo jogo', ativa: true },
    { id: 'continuar', texto: 'Continuar', ativa: !!temSave },        // apagado sem jogo salvo
    { id: 'campoDeTreino', texto: 'Campo de treino', ativa: true },
  ];
  if (sair) o.push({ id: 'sair', texto: 'Sair', ativa: true });       // só no app
  return o;
}

export function opcoesDaPausa({ podeSalvar = false, emCena = false, sair = false } = {}) {
  const o = [{ id: 'retomar', texto: 'Continuar', ativa: true }];
  if (podeSalvar) o.push({ id: 'salvar', texto: 'Salvar', ativa: true });
  if (emCena) o.push({ id: 'pularCena', texto: 'Pular cena', ativa: true });
  o.push({ id: 'voltarAoTitulo', texto: 'Voltar ao título', ativa: true });
  if (sair) o.push({ id: 'sair', texto: 'Sair', ativa: true });
  return o;
}

// A opção marcada de um menu. Nunca fica numa opção apagada; sem nenhuma ligada, nada é marcado.
export class ListaDeOpcoes {
  constructor(opcoes, preferida = null) {
    this.opcoes = opcoes;
    const p = opcoes.findIndex((o) => o.id === preferida && o.ativa !== false);
    this.i = p >= 0 ? p : opcoes.findIndex((o) => o.ativa !== false);
  }
  get indice() { return this.i; }
  get atual() { return this.i >= 0 ? this.opcoes[this.i] : null; }
  // passo +1 (↓) ou −1 (↑): a próxima opção ligada, dando a volta nas pontas
  mover(passo) {
    const n = this.opcoes.length;
    if (this.i < 0 || n === 0) return this.i;
    for (let k = 1; k <= n; k++) {
      const j = (((this.i + passo * k) % n) + n) % n;
      if (this.opcoes[j].ativa !== false) { this.i = j; break; }
    }
    return this.i;
  }
  // marca a opção `i` (o mouse passou por cima); false se não existe ou está apagada
  definir(i) {
    if (!Number.isInteger(i) || i < 0 || i >= this.opcoes.length || this.opcoes[i].ativa === false) return false;
    this.i = i;
    return true;
  }
  ativar() { return this.atual ? this.atual.id : null; }
}

export function textoDaMorte({ runa = null, cobrou = false } = {}) {
  let sub = 'As cinzas se lembram de você';                              // campo de treino e antes do pacto: sem runa
  if (cobrou) sub = 'A Morte cobra: as Cinzas são dela';
  else if (Number.isInteger(runa) && runa > 0) sub = `A Morte grava a ${runa}ª runa`;
  return { titulo: 'Você morreu', sub };
}

// ---------------------------------------------------------------- DOM

const TECLAS = [
  ['W A S D', 'mover'], ['Shift', 'correr'], ['Espaço', 'rolar'], ['Shift + Espaço', 'pular'],
  ['Botão esquerdo', 'golpe leve (segure: pesado)'], ['Botão direito', 'guarda'], ['Q  R  F  C  V', 'poderes: fogo · gelo · raio · sombra · luz'], ['1 – 6', 'trocar de arma'], ['E', 'interagir'], ['X', 'elixir'], ['G', 'Lanterna'], ['M', 'mapa'], ['Esc', 'pausa'],
];

function el(classe, pai, tag = 'div', texto = '') {
  const e = document.createElement(tag);
  e.className = classe;
  if (texto) e.textContent = texto;
  if (pai) pai.appendChild(e);
  return e;
}

// acoes: { novoJogo, continuar, campoDeTreino, sair, retomar, salvar, pularCena, voltarAoTitulo } — funções (podem devolver Promise).
// `sair` só existe no app (a opção Sair some se não houver).
export class Menus {
  constructor(root, acoes = {}) {
    this.acoes = acoes;
    this.raiz = el('ui-menus', root);                       // sempre ANEXADO ao #ui (o Hud reescreve o #ui inteiro ao nascer)
    this._ativa = null;                                     // a tela que recebe o teclado: título, pausa ou confirmação
    this._pedido = null;                                    // { resolver } da confirmação pendente
    this._emAcao = false;                                   // uma ação de menu em andamento: ignora cliques repetidos

    this._titulo = this._tela('ui-tela ui-titulo');
    const topo = el('ui-titulo-topo', this._titulo.el);
    el('ui-titulo-sobre', topo, 'div', 'Uma lenda de cinzas e juramentos');
    el('ui-titulo-nome', topo, 'h1', 'ALMA DE CINZAS');
    const sub = el('ui-titulo-sub', topo);
    el('', sub, 'i'); el('', sub, 'span', 'O PACTO DA MORTE'); el('', sub, 'i');
    const base = el('ui-titulo-base', this._titulo.el);
    this._titulo.lista = el('ui-lista', base); this._titulo.lista.setAttribute('role', 'menu');
    this._titulo.aviso = el('ui-aviso', base); this._titulo.aviso.setAttribute('aria-live', 'polite');
    const teclas = el('ui-teclas', base);
    for (const [k, v] of TECLAS) { const s = el('', teclas, 'span'); el('', s, 'b', k); s.append(v); }

    this._pausa = this._tela('ui-tela ui-pausa');
    el('ui-tela-titulo', this._pausa.el, 'h2', 'Pausado');
    this._pausa.lista = el('ui-lista', this._pausa.el); this._pausa.lista.setAttribute('role', 'menu');
    this._pausa.aviso = el('ui-aviso', this._pausa.el); this._pausa.aviso.setAttribute('aria-live', 'polite');

    this._confirma = this._tela('ui-tela ui-confirma');
    this._confirma.texto = el('ui-confirma-texto', this._confirma.el, 'p');
    this._confirma.lista = el('ui-lista', this._confirma.el); this._confirma.lista.setAttribute('role', 'menu');

    this._morte = el('ui-tela ui-morte', this.raiz);
    this._morteTitulo = el('ui-tela-titulo', this._morte, 'h2');
    this._morteSub = el('ui-morte-sub', this._morte, 'p');

    document.addEventListener('keydown', (e) => this._tecla(e));
  }

  _tela(classe) { return { el: el(classe, this.raiz), lista: null, aviso: null, itens: [], opcoes: null }; }

  // ---- o que o jogo pede ----

  mostrarTitulo({ temSave = false, aviso = null } = {}) {
    this._recolher();
    this._abrir(this._titulo, opcoesDoTitulo({ temSave, sair: typeof this.acoes.sair === 'function' }), temSave ? 'continuar' : 'novoJogo');
    this._avisar(this._titulo, aviso);
  }

  mostrarPausa({ podeSalvar = false, emCena = false } = {}) {
    this._recolher();
    this._abrir(this._pausa, opcoesDaPausa({ podeSalvar, emCena, sair: typeof this.acoes.sair === 'function' }), 'retomar');
    this._avisar(this._pausa, null);
  }

  // esconde título, pausa e confirmação (uma pergunta aberta vira "não")
  ocultar() { this._recolher(); }

  // pergunta sim/não por cima da tela aberta; o padrão é "Não". Devolve Promise<boolean>.
  confirmar(texto) {
    if (this._pedido) this._responder(false);
    const sob = this._ativa;
    if (sob) sob.el.classList.add('inerte');                // a tela de baixo não recebe mouse enquanto a pergunta está aberta
    this._confirma.texto.textContent = texto;
    this._abrir(this._confirma, [{ id: 'sim', texto: 'Sim', ativa: true }, { id: 'nao', texto: 'Não', ativa: true }], 'nao');
    return new Promise((resolver) => { this._pedido = { resolver, sob }; });
  }

  mostrarMorte({ runa = null, cobrou = false } = {}) {
    const t = textoDaMorte({ runa, cobrou });
    this._morteTitulo.textContent = t.titulo;
    this._morteSub.textContent = t.sub;
    this._morte.classList.add('on');
  }

  ocultarMorte() { this._morte.classList.remove('on'); }

  // ---- por dentro ----

  _abrir(tela, opcoes, preferida) {
    tela.opcoes = new ListaDeOpcoes(opcoes, preferida);
    tela.lista.textContent = '';
    tela.itens = opcoes.map((o, i) => {
      const item = el('ui-opcao', tela.lista, 'div', o.texto);
      item.setAttribute('role', 'menuitem');
      item.dataset.id = o.id;
      if (o.ativa === false) { item.classList.add('apagada'); item.setAttribute('aria-disabled', 'true'); }
      item.addEventListener('mousemove', () => { if (tela.opcoes.definir(i)) this._marcar(tela); });
      item.addEventListener('click', (e) => { e.stopPropagation(); if (tela.opcoes.definir(i)) { this._marcar(tela); this._ativar(tela); } });
      return item;
    });
    this._marcar(tela);
    tela.el.classList.add('on');
    this._ativa = tela;
  }

  _marcar(tela) { tela.itens.forEach((item, i) => item.classList.toggle('sel', i === tela.opcoes.indice)); }

  _avisar(tela, texto) { tela.aviso.textContent = texto || ''; tela.aviso.classList.toggle('on', !!texto); }

  _recolher() {
    if (this._pedido) this._responder(false);
    for (const t of [this._titulo, this._pausa, this._confirma]) t.el.classList.remove('on', 'inerte');
    this._ativa = null;
  }

  _responder(sim) {
    const pedido = this._pedido;
    if (!pedido) return;
    this._pedido = null;
    this._confirma.el.classList.remove('on');
    if (pedido.sob) { pedido.sob.el.classList.remove('inerte'); this._ativa = pedido.sob; } else this._ativa = null;
    pedido.resolver(sim);
  }

  _ativar(tela) {
    const id = tela.opcoes.ativar();
    if (!id) return;
    if (tela === this._confirma) { this._responder(id === 'sim'); return; }
    if (this._emAcao) return;
    const acao = this.acoes[id];
    if (typeof acao !== 'function') return;
    this._emAcao = true;
    let r;
    try { r = acao(); } catch (e) { console.error(`[menus] a ação "${id}" lançou:`, e); this._emAcao = false; return; }
    Promise.resolve(r)
      .then((resultado) => { if (id === 'salvar') this._avisar(tela, resultado ? 'Jogo salvo.' : 'Não foi possível salvar.'); })
      .catch((e) => console.error(`[menus] a ação "${id}" lançou:`, e))
      .finally(() => { this._emAcao = false; });
  }

  _tecla(e) {
    const tela = this._ativa;
    if (!tela || !tela.opcoes) return;
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      tela.opcoes.mover(e.code === 'ArrowUp' ? -1 : 1);
      this._marcar(tela);
      e.preventDefault();
    } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      if (!e.repeat) this._ativar(tela);
      e.preventDefault();
    } else if (e.code === 'Escape' && tela === this._confirma) {
      this._responder(false);                              // Esc na pergunta é "não"; na pausa não faz nada (o Esc que abre a pausa não a fecha)
      e.preventDefault();
    }
  }
}
