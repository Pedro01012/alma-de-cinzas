// As falas do prólogo, num lugar só. Copiadas palavra por palavra de docs/ROTEIRO.md (§8.1 a §8.4 e a Memória 1 do §7):
// o teste tests/falas.test.mjs confere cada uma contra o roteiro, então uma fala que não está lá não passa (desenho §6.16: sem falas novas).
// Onde o roteiro não tem fala (acender a vela, chegar à Árvore Morta) a cena fica sem fala; o Eremita é o Ato II e fica de fora.
//
// Formato: FALAS[cena] = [[quem, texto], …], na ordem do roteiro. `quem` é o nome que a caixa de fala mostra.
// As cenas e os capítulos que usam cada uma: ponte (abertura, tela preta), praca (até "Já fiz."), praca_fim (depois do duelo),
// pacto (o Limbo), vale_tobias, vale_hilda e vale_anselmo (Vale-Claro, depois).
export const FALAS = {
  // §8.1 — a ponte (a voz de Aldren; por ora só texto sobre a tela preta)
  ponte: [
    ['Aldren', 'Prometi voltar antes da primeira geada.'],
    ['Aldren', 'Voltei depois da última vela.'],
  ],

  // §8.2 — a praça, até o duelo
  praca: [
    ['Corvino', 'Por ordem da Legião de Cinzas e em nome da luz que nos resta: Aveline, herbolária de Vale-Claro, é acusada de bruxaria.'],
    ['Corvino', 'Curou o que só Deus deveria curar. Que as cinzas dela paguem pelas dos outros.'],
    ['Aldren', 'Soltem-na.'],
    ['Gorthak', 'Sir Aldren. Disseram que estava na fronteira. Disseram também que era um homem sensato.'],
    ['Aldren', 'Quarenta pessoas. Ela se ofereceu por quarenta. Eu peço por uma.'],
    ['Gorthak', 'Peça com o aço, então. Um duelo. Vença, e ela caminha para casa.'],
    ['Aveline', 'Aldren. Não faça isso.'],
    ['Aldren', 'Já fiz.'],
  ],

  // §8.2 — a praça, depois do duelo (a cena final)
  praca_fim: [
    ['Gorthak', 'Era uma boa lâmina. Pena a mão.'],
    ['Aveline', 'Olhe para mim. Aldren. Olhe para mim.'],
    ['Aveline', 'Eu não tenho medo do escuro. Tenho medo de que ninguém acenda a vela.'],
    ['Aveline', 'Acende a vela, meu bem…'],
    ['Gorthak', 'Enterrem o cavaleiro com ela. E guardem as cinzas — o patrão as quer.'],
  ],

  // §8.3 — o Limbo, o pacto
  pacto: [
    ['Morte', 'Sir Aldren de Valdoria. Sente-se. Ninguém precisa — mas é costume.'],
    ['Aldren', 'Onde ela está?'],
    ['Morte', 'Essa é a pergunta mais comum e a mais difícil.'],
    ['Morte', 'Aveline não chegou até mim.'],
    ['Aldren', 'Como assim?'],
    ['Morte', 'A alma dela não atravessou. Está presa no único lugar onde eu não posso entrar: Elísia.'],
    ['Aldren', 'Então me deixe entrar.'],
    ['Morte', 'Eu não deixo ninguém entrar. Eu apenas busco. Mas você morreu agora há pouco. Ainda há fio em você. Isso é… útil.'],
    ['Morte', 'Posso emprestar-lhe esse fio. Você leva a minha Lanterna e vai buscá-la, reino por reino.'],
    ['Aldren', 'Qual o preço?'],
    ['Morte', 'Uma vida pela outra. Quando o fio acabar, eu cobro. A sua — ou a dela.'],
    ['Aldren', 'Aceito.'],
    ['Morte', 'Você nem perguntou o que acontece se falhar.'],
    ['Aldren', 'Não me interessa.'],
    ['Morte', 'É por isso que gosto de cavaleiros. E é por isso que raramente lhes desejo boa sorte.'],
    ['Morte', 'Essa chama é a última da vela que ela deixava na janela. É a única coisa que ainda liga vocês dois. Cuide dela como cuidou da vela.'],
    ['Morte', 'Cada vez que cair, eu gravo uma runa. Sete runas, e cobro o que você carrega. É só justo que você saiba.'],
    ['Morte', 'Ele vai com você. Não fala. Mas ouve.'],
  ],

  // §8.4 — Vale-Claro, depois
  vale_tobias: [
    ['Tobias', 'Você tá vivo! Disseram que a Legião tinha levado seu corpo.'],
    ['Aldren', 'Levaram o resto. Onde estão as cinzas dela?'],
    ['Tobias', 'O homem do machado levou. Numa urna. Disse que ia pra uma fortaleza, lá no norte.'],
    ['Tobias', 'Era dela. Eu guardei. Achei que… você devia guardar agora.'],
  ],
  vale_hilda: [
    ['Hilda', 'Cavaleiro sem lâmina é só um homem de armadura. Dê cá — e fale menos, que o ferro não gosta de conversa.'],
  ],
  vale_anselmo: [
    ['Padre Anselmo', 'Eu devia ter gritado, cavaleiro. Em vez disso, rezei baixo.'],
    ['Aldren', 'Ainda dá tempo de rezar alto.'],
    ['Padre Anselmo', 'Para quem?'],
    ['Aldren', 'Para quem estiver ouvindo.'],
  ],
};

// Os cartões de habilidade (palco.cartao 'habilidade'). Não são falas: resumem o que a Morte acabou de dizer (§8.3) e o que o poder faz (src/powers.js),
// e o que a primeira Vela libera (elixires).
export const CARTOES = {
  marca: {
    titulo: 'A Marca da Morte',
    texto: 'Sete runas na mão esquerda; só a primeira está nítida. A cada queda, uma nova é gravada. Na sétima, a Morte cobra o que você carrega.',
  },
  passo: {
    titulo: 'Passo da Morte',
    texto: 'Tecla C. Atravessa os golpes e reaparece atrás do alvo: o próximo golpe é pelas costas.',
  },
  // A primeira Vela (§8.4, a janela de Aveline): libera os três frascos. Os números são os de src/logica/progresso.js (ELIXIR_MAX, ELIXIR_CURA).
  elixires: {
    titulo: 'Elixires de Vela',
    texto: 'Três frascos, tecla X: cada um devolve 45 de vida. Toda Vela acesa, ou descansada, enche os três de novo.',
  },
};

// §7 — as Memórias de Aveline. Só a primeira entra no prólogo: o cartão mostra o trecho da cena e o primeiro verso da canção.
// A chave é o id que `ganharMemoria(prog, id)` grava em `prog.memorias`.
export const MEMORIAS = {
  fita_azul: {
    titulo: 'A Fita Azul',
    texto: 'Ela prende a fita no cabelo do menino: "Pronto. Agora você parece um cavaleiro. Só falta ser tão teimoso quanto o meu."',
    verso: [
      'Acende a vela, meu bem,',
      'que a noite vem devagar.',
      'Quem tem um lar no escuro',
      'nunca precisa chamar.',
    ],
  },
};
