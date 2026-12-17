// Eventos do jogo (G.events). A lógica avisa, e quem quiser escuta (áudio, efeitos, interface).
// A lógica NUNCA espera resposta de um evento. Um ouvinte que lança é registrado e não derruba os outros.
//
// Formato dos dados de cada evento (desenho §5.9):
//   Cenas e capítulos
//     cena:inicio {id}            cena:fim {id, pulada}
//     fala {quem, texto}          capitulo {id}
//   Mundo
//     reino {de, para}            clima {tipo}
//     musica {faixa}              som {id, x, z}          (sinos, fogo)
//   Objetivo e interação
//     objetivo {texto, alvo}      interacao {id}
//   Velas, Memórias e elixires
//     vela:acesa {id, primeira}   vela:descanso {id}
//     memoria {id, n}             elixir {restam}
//   Cinzas, morte e Marca
//     cinzas {total, delta}       morte {x, z}            runa {n}
//     cobranca {}                 sombra:criada {x, z, cinzas}
//     sombra:recuperada {cinzas}
//   Chefes, ganhos e outros
//     chefe:inicio {id, nome}     chefe:fim {id}
//     poder:novo {id}             arma:partida {id}       arma:reforjada {id}
//     lanterna {acesa}            salvo {motivo}
//   Jogador e duelo (acrescentados pelo plano)
//     jogador:morreu {x, z}       jogador:reviveu {}
//     jogador:piso {}             duelo:fim {}
export const NOMES = [
  'cena:inicio', 'cena:fim', 'fala', 'capitulo',
  'reino', 'clima', 'musica', 'som',
  'objetivo', 'interacao',
  'vela:acesa', 'vela:descanso', 'memoria', 'elixir',
  'cinzas', 'morte', 'runa', 'cobranca', 'sombra:criada', 'sombra:recuperada',
  'chefe:inicio', 'chefe:fim', 'poder:novo', 'arma:partida', 'arma:reforjada', 'lanterna', 'salvo',
  'jogador:morreu', 'jogador:reviveu', 'jogador:piso', 'duelo:fim',
];

export class Eventos {
  constructor() {
    this._ouvintes = new Map();
  }

  // Registra um ouvinte e o devolve (guarde-o para o `off`).
  on(nome, fn) {
    let lista = this._ouvintes.get(nome);
    if (!lista) { lista = []; this._ouvintes.set(nome, lista); }
    lista.push(fn);
    return fn;
  }

  off(nome, fn) {
    const lista = this._ouvintes.get(nome);
    if (!lista) return;
    const i = lista.indexOf(fn);
    if (i >= 0) lista.splice(i, 1);
  }

  emit(nome, dados) {
    const lista = this._ouvintes.get(nome);
    if (!lista || lista.length === 0) return;
    const copia = lista.slice(); // quem se remove durante o emit não faz o seguinte ser pulado
    for (let i = 0; i < copia.length; i++) {
      const fn = copia[i];
      if (lista.indexOf(fn) < 0) continue; // removido por outro ouvinte durante este emit
      try {
        fn(dados);
      } catch (erro) {
        console.error(`[eventos] um ouvinte de "${nome}" lançou:`, erro);
      }
    }
  }
}
