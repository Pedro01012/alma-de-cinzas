// Gatilhos de área (decisão 5 do plano): pontos do mundo que disparam SOZINHOS, uma vez, quando o cavaleiro chega a `raio` metros
// (a cena da Praça a 30 m do centro, o pacto a 6 m da mesa, o fim do prólogo a 40 m da Árvore Morta). Diferem dos pontos de [E]
// (interacao.js) por não esperarem tecla nenhuma. Só rodam em jogo (o laço do jogo os atualiza no modo play): em cena, na pausa e no título não disparam.
//
// gatilho = { id, x, z, raio, pode?: () => boolean, usar: () => void | false | Promise }
//   - `pode()` é consultado a cada quadro dentro do raio: falso segura o gatilho armado.
//   - O gatilho sai da lista ANTES de `usar()`: um `usar()` que mexe no jogo e passa pelo quadro de novo não o repete.
//   - `usar()` devolvendo `false` (e só false, de forma síncrona) diz "não deu agora": o gatilho volta à lista e tenta no quadro seguinte
//     (ex.: a cena foi ignorada porque outra estava tocando). Qualquer outra resposta, ou um erro, consome o gatilho.
//   - No máximo um gatilho por quadro (um `usar()` pode registrar, remover ou limpar gatilhos), na ordem do registro.
// A troca de reino e o descarte do mundo chamam `limpar()`: quem precisa de gatilho num reino registra de novo na chegada.

const quebrado = (msg) => { throw new TypeError(`Gatilhos.registrar: ${msg}`); };

export class Gatilhos {
  constructor() {
    this._lista = [];
    this._geracao = 0;           // limpar() muda: um `false` que chega depois da limpeza não rearma um gatilho de um mundo que já se foi
    this._avisados = new Set();  // ids cujo pode() já lançou erro: um aviso por gatilho, não um por quadro
  }

  get lista() { return this._lista; }   // a lista viva (só leitura): quem conta ou depura usa `.length`

  registrar(g) {
    if (!g || typeof g !== 'object') quebrado('o gatilho precisa ser um objeto');
    if (typeof g.id !== 'string' || !g.id) quebrado('falta o id (texto)');
    if (!Number.isFinite(g.x) || !Number.isFinite(g.z)) quebrado(`"${g.id}" precisa de x e z numéricos`);
    if (!Number.isFinite(g.raio) || !(g.raio > 0)) quebrado(`"${g.id}" precisa de raio maior que zero`);
    if (typeof g.usar !== 'function') quebrado(`"${g.id}" precisa de usar()`);
    if (g.pode !== undefined && typeof g.pode !== 'function') quebrado(`"${g.id}": o pode precisa ser função`);
    const i = this._lista.findIndex((q) => q.id === g.id);
    if (i >= 0) this._lista[i] = g; else this._lista.push(g);   // mesmo id troca o gatilho, mantendo o lugar na fila
    return g;
  }

  remover(id) {
    const i = this._lista.findIndex((q) => q.id === id);
    if (i >= 0) this._lista.splice(i, 1);
  }

  // Tira todos (troca de reino, voltar ao título, jogo novo).
  limpar() {
    this._lista.length = 0;
    this._avisados.clear();
    this._geracao++;
  }

  // Todo quadro de jogo, com a posição do cavaleiro. Não aloca.
  update(px, pz) {
    const lista = this._lista;
    for (let i = 0; i < lista.length; i++) {
      const g = lista[i];
      const dx = g.x - px, dz = g.z - pz;
      if (!(dx * dx + dz * dz <= g.raio * g.raio)) continue;      // fora do raio (e posição inválida também cai aqui)
      if (g.pode && !this._pode(g)) continue;
      this._disparar(g);
      return;                                                     // usar() pode ter mexido na lista: o resto fica para o quadro seguinte
    }
  }

  _pode(g) {
    try { return !!g.pode(); } catch (err) {
      if (!this._avisados.has(g.id)) { this._avisados.add(g.id); console.error(`[gatilhos] o pode() do gatilho "${g.id}" lançou erro; o gatilho fica parado`, err); }
      return false;
    }
  }

  _disparar(g) {
    const i = this._lista.indexOf(g);
    if (i >= 0) this._lista.splice(i, 1);
    const geracao = this._geracao;
    let r;
    try { r = g.usar(); } catch (err) {
      console.error(`[gatilhos] o usar() do gatilho "${g.id}" lançou erro; o gatilho foi consumido`, err);
      return;
    }
    if (r && typeof r.then === 'function') {                      // usar() assíncrono: o erro tardio é avisado, e só a resposta síncrona rearma
      r.then(undefined, (err) => console.error(`[gatilhos] o usar() do gatilho "${g.id}" falhou`, err));
      return;
    }
    if (r === false && geracao === this._geracao && !this._lista.some((q) => q.id === g.id)) this._lista.push(g);
  }
}
