// Diretor de cenas (desenho §5.4): cenas são funções assíncronas que esperam falas, fades e NPCs.
//   cena = { id, rodar(d): Promise<void>, fim(d): void }
//   d    = { fala(quem, texto), espera(s), esperaAte(fn), escurecer(dur), clarear(dur), faixas(on), cam(spec),
//            camJogador(dur), cartao(tipo, dados), mover(npc, x, z, opcoes), olhar(npc, alvo), pose(npc, anim) }
//   palco = { fala, escurecer, clarear, faixas, cam, camJogador, cartao, limpar() }   (as que esperam devolvem Promise)
// Garantias: a cena SEMPRE termina por aqui. `fim(d)` roda uma vez, seja a cena terminada, pulada ou com erro,
// e é ele quem deixa o fade final explícito (d.escurecer(0) ou d.clarear(0)); depois vêm palco.limpar() e
// ganchos.sair(). Toda espera de `d` rejeita com PULADO quando o jogador pula; o `d` que o `fim` recebe nunca espera.
export const PULADO = Symbol('pulado');

function adiado() {
  let rejeitar;
  const promessa = new Promise((_, r) => { rejeitar = r; });
  promessa.catch(() => {}); // já tratada: quem corre contra ela ainda a vê rejeitar
  return { promessa, rejeitar };
}

function seguro(onde, fn) {
  try { return fn(); } catch (e) { console.error(`[diretor] ${onde} lançou:`, e); }
  return undefined;
}

export class Diretor {
  constructor(palco, eventos, ganchos = {}) {
    this.palco = palco;
    this.eventos = eventos;
    this.ganchos = ganchos;       // { entrar(), sair() }
    this._cena = null;
    this._fase = null;            // null | 'rodando' | 'fim'
    this._pulado = false;
    this._pulo = adiado();
    this._esperas = [];           // { resta | cond, resolver, rejeitar }
    this.d = this._criarD(false);
    this._dFim = this._criarD(true);
  }

  get ativo() { return this._cena !== null; }

  // Devolve { pulada, erro? } ou { pulada: false, ignorada: true } se já há uma cena tocando (decisão 2 do plano).
  async tocar(cena) {
    if (this._cena) return { pulada: false, ignorada: true };
    if (!cena || typeof cena.rodar !== 'function') return { pulada: false, erro: new TypeError('cena inválida: falta rodar(d)') };
    this._cena = cena;
    this._fase = 'rodando';
    this._pulado = false;
    this._pulo = adiado();
    this._esperas.length = 0;
    let falhou = false;
    let erro;
    seguro('o gancho entrar', () => this.ganchos.entrar?.());
    this.eventos.emit('cena:inicio', { id: cena.id });
    try {
      await cena.rodar(this.d);
    } catch (e) {
      if (e !== PULADO) {
        falhou = true;
        erro = e;
        console.error(`[diretor] a cena "${cena.id}" lançou:`, e);
      }
    }
    const pulada = this._pulado;
    this._fase = 'fim';
    this._esperas.length = 0;
    try {
      cena.fim?.(this._dFim);
    } catch (e) {
      if (!falhou) { falhou = true; erro = e; }
      console.error(`[diretor] o fim da cena "${cena.id}" lançou:`, e);
    }
    seguro('palco.limpar', () => this.palco.limpar());
    seguro('o gancho sair', () => this.ganchos.sair?.());
    this._cena = null;
    this._fase = null;
    this.eventos.emit('cena:fim', { id: cena.id, pulada });
    const r = { pulada };
    if (falhou) r.erro = erro;
    return r;
  }

  // O jogador pulou: toda espera pendente rejeita com PULADO, o resto de `rodar` não executa e `fim` roda.
  pular() {
    if (this._fase !== 'rodando' || this._pulado) return;
    this._pulado = true;
    this._esperas.length = 0;
    this._pulo.rejeitar(PULADO);
  }

  // Esperas por tempo (espera) e por condição (esperaAte, mover). Não aloca quando não há espera.
  update(dt) {
    const l = this._esperas;
    for (let i = 0; i < l.length;) {
      const e = l[i];
      let pronto = false;
      let erro;
      let falhou = false;
      if (e.cond) {
        try { pronto = !!e.cond(); } catch (x) { falhou = true; erro = x; }
      } else {
        e.resta -= dt;
        pronto = e.resta <= 0;
      }
      if (falhou) { l.splice(i, 1); e.rejeitar(erro); } else if (pronto) { l.splice(i, 1); e.resolver(); } else i++;
    }
  }

  _aguardar(item) {
    return Promise.race([
      new Promise((resolver, rejeitar) => { item.resolver = resolver; item.rejeitar = rejeitar; this._esperas.push(item); }),
      this._pulo.promessa,
    ]);
  }

  _criarD(fim) {
    const dir = this;
    // `fim`: dispara sem esperar e sem lançar. `rodar`: espera, mas rejeita com PULADO se pularem; depois do
    // pulo, nada mais chega ao palco (uma cena que engoliu o PULADO não consegue continuar falando).
    const chamar = (fn) => {
      if (fim) { seguro('uma chamada do fim', () => Promise.resolve(fn()).catch(() => {})); return Promise.resolve(); }
      if (dir._pulado) return dir._pulo.promessa;
      let r;
      try { r = fn(); } catch (e) { return Promise.reject(e); }
      return Promise.race([Promise.resolve(r), dir._pulo.promessa]);
    };
    const palco = () => dir.palco;
    const esperaAte = (cond) => {
      if (fim) return Promise.resolve();
      if (dir._pulado) return dir._pulo.promessa;
      try { if (cond()) return Promise.resolve(); } catch (e) { return Promise.reject(e); }
      return dir._aguardar({ cond });
    };
    return {
      fala: (quem, texto) => {
        if (!fim && !dir._pulado) dir.eventos.emit('fala', { quem, texto });
        return chamar(() => palco().fala(quem, texto));
      },
      espera: (s) => {
        if (fim) return Promise.resolve();
        if (dir._pulado) return dir._pulo.promessa;
        if (!(s > 0)) return Promise.resolve();
        return dir._aguardar({ resta: s });
      },
      esperaAte,
      escurecer: (dur) => chamar(() => palco().escurecer(dur)),
      clarear: (dur) => chamar(() => palco().clarear(dur)),
      faixas: (on) => chamar(() => palco().faixas(on)),
      cam: (spec) => chamar(() => palco().cam(spec)),
      camJogador: (dur) => chamar(() => palco().camJogador(dur)),
      cartao: (tipo, dados) => chamar(() => palco().cartao(tipo, dados)),
      olhar: (npc, alvo) => chamar(() => npc.olhar(alvo)),
      pose: (npc, anim) => chamar(() => npc.pose(anim)),
      mover: (npc, x, z, opcoes) => {
        if (fim) { seguro('npc.irPara', () => npc.irPara(x, z, opcoes)); return Promise.resolve(); }
        if (dir._pulado) return dir._pulo.promessa;
        try { npc.irPara(x, z, opcoes); } catch (e) { return Promise.reject(e); }
        return esperaAte(() => npc.chegou);
      },
    };
  }
}
