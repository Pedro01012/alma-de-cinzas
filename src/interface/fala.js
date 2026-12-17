// Caixa de fala (desenho §5.4), sem DOM: o texto aparece letra a letra e o jogador avança com um toque.
//   mostrar(quem, texto) → Promise que resolve quando a caixa fecha (toque, cancelar ou uma fala nova por cima)
//   avancar()            → com o texto incompleto, completa; com ele completo, fecha
//   update(dt)           → escreve as letras e conta o tempo desde `mostrar`
// Um toque a menos de ATRASO_AVANCAR s de `mostrar` é ignorado: o E que abriu a fala chega no mesmo instante
// e não pode fechá-la (nem completá-la).
export const CPS = 45;               // caracteres por segundo
export const ATRASO_AVANCAR = 0.25;  // s

export class CaixaDeFala {
  constructor() {
    this._quem = '';
    this._texto = '';
    this._t = 0;          // s desde que o texto começou a aparecer
    this._n = 0;          // letras já visíveis
    this._idade = 0;      // s desde `mostrar`
    this._ativa = false;
    this._resolver = null;
    this._visivel = '';
  }

  get quem() { return this._quem; }
  get visivel() { return this._visivel; }
  get completo() { return this._ativa && this._n >= this._texto.length; }
  get ativa() { return this._ativa; }

  mostrar(quem, texto) {
    this._fechar();                               // uma fala por cima de outra resolve a anterior
    this._quem = String(quem ?? '');
    this._texto = String(texto ?? '');
    this._t = 0;
    this._n = 0;
    this._idade = 0;
    this._visivel = '';
    this._ativa = true;
    return new Promise((resolver) => { this._resolver = resolver; });
  }

  avancar() {
    if (!this._ativa || this._idade < ATRASO_AVANCAR) return;
    if (this._n < this._texto.length) {
      this._n = this._texto.length;
      this._visivel = this._texto;
    } else this._fechar();
  }

  update(dt) {
    if (!this._ativa || !(dt > 0)) return;
    this._idade += dt;
    if (this._n >= this._texto.length) return;
    this._t += dt;
    const n = Math.min(this._texto.length, Math.floor(this._t * CPS));
    if (n !== this._n) {
      this._n = n;
      this._visivel = this._texto.slice(0, n);
    }
  }

  cancelar() { this._fechar(); }

  _fechar() {
    const resolver = this._resolver;
    this._resolver = null;
    this._ativa = false;
    this._quem = '';
    this._texto = '';
    this._visivel = '';
    this._t = 0;
    this._n = 0;
    this._idade = 0;
    if (resolver) resolver();
  }
}
