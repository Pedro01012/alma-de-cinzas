// Objetivo atual (desenho §5.5): um ativo por vez, { id, texto, alvo: { reino, x, z } }.
// Aparece na tela (Hud2) e aponta a Lanterna. O jogo salvo guarda só o id (`G.prog.objetivo`): ao Continuar, quem monta o capítulo
// define o objetivo de novo a partir desse id (a tabela id → texto e alvo é dos capítulos, não daqui).
//
// Avisa `objetivo {texto, alvo}` ao definir e `objetivo {texto: null, alvo: null}` ao limpar um objetivo que existia.

const quebrado = (msg) => { throw new TypeError(`Objetivo.definir: ${msg}`); };

export class Objetivo {
  // `eventos`: o barramento G.events (sem ele, calado). `obterProg`: devolve o G.prog de agora, ou null (campo de treino, título).
  constructor(eventos = null, obterProg = null) {
    this._eventos = eventos;
    this._obterProg = obterProg;
    this._atual = null;
  }

  // { id, texto, alvo } (congelado) ou null. É o mesmo objeto entre quadros: pode ser lido todo quadro sem alocar.
  get atual() { return this._atual; }

  // `alvo` é opcional: { x, z } com `reino` (o id do reino onde fica; sem ele vale em qualquer reino).
  definir(o) {
    if (!o || typeof o !== 'object') quebrado('o objetivo precisa ser um objeto { id, texto, alvo? }');
    const { id, texto, alvo } = o;
    if (typeof id !== 'string' || !id) quebrado('falta o id (texto)');
    if (typeof texto !== 'string' || !texto) quebrado(`"${id}" precisa de texto`);
    let copia = null;
    if (alvo !== undefined && alvo !== null) {
      if (typeof alvo !== 'object' || !Number.isFinite(alvo.x) || !Number.isFinite(alvo.z)) quebrado(`o alvo de "${id}" precisa de x e z numéricos`);
      if (alvo.reino !== undefined && alvo.reino !== null && typeof alvo.reino !== 'string') quebrado(`o reino do alvo de "${id}" precisa ser o id do reino (texto)`);
      copia = Object.freeze({ reino: alvo.reino ?? null, x: alvo.x, z: alvo.z });
    }
    this._atual = Object.freeze({ id, texto, alvo: copia });
    const prog = this._obterProg ? this._obterProg() : null;
    if (prog) prog.objetivo = id;
    if (this._eventos) this._eventos.emit('objetivo', { texto, alvo: copia });
  }

  limpar() {
    if (!this._atual) return;
    this._atual = null;
    const prog = this._obterProg ? this._obterProg() : null;
    if (prog) prog.objetivo = null;
    if (this._eventos) this._eventos.emit('objetivo', { texto: null, alvo: null });
  }

  // O alvo que guia quem está em `reino`: o alvo do objetivo, se ele fica nesse reino (ou não diz o reino); senão null.
  alvoEm(reino) {
    const a = this._atual ? this._atual.alvo : null;
    if (!a) return null;
    return a.reino === null || a.reino === reino ? a : null;
  }
}
