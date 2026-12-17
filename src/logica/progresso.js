// Regras do progresso do jogo (desenho §5.7): Marca da Morte, Sombra, Cinzas, Velas, Memórias e elixires.
// Puro: sem Three.js e sem `G`. Cada função muda o `p` recebido e devolve o que aconteceu;
// quem chama é que emite os eventos (`runa`, `cobranca`, `sombra:criada`, …).

export const VERSAO = 1;
export const MARCA_MAX = 7;        // na 7ª runa a Morte cobra
export const ELIXIR_MAX = 3;       // frascos que a primeira Vela libera
export const ELIXIR_CURA = 45;     // vida que um frasco devolve (em 1 s)
export const ALIVIO_RUNA = true;   // uma Memória nova ou uma Vela nova apagam uma runa (fácil de desligar)
// O que um jogo salvo pode dizer: um capítulo ou reino fora destas listas é um arquivo que este jogo não entende
// (o `validar` do salvar só confere o tipo). Capítulos na ordem do desenho §5.1; reinos: `src/logica/reinos.js` (Tarefa 14).
export const CAPITULOS_VALIDOS = ['ponte', 'praca', 'duelo', 'limbo', 'vale', 'livre'];
export const REINOS_VALIDOS = ['valdoria', 'limbo'];

// Prog = { v, capitulo, reino, retorno: {reino,x,z,yaw}|null, flags: {}, marca, mortes, cinzas,
//   sombra: {reino,x,z,cinzas}|null, elixires: {n,max}, armas: string[], armaAtual, poderes: string[],
//   velas: string[], ultimaVela: string|null, memorias: string[], objetivo: string|null,
//   hp: number|null, tempoDeJogo, salvoEm }
export function novoProgresso() {
  return {
    v: VERSAO,
    capitulo: 'ponte',
    reino: 'valdoria',
    retorno: null,
    flags: {},
    marca: 0,
    mortes: 0,
    cinzas: 0,
    sombra: null,
    elixires: { n: 0, max: 0 },
    armas: ['espada'],
    armaAtual: 'espada',
    poderes: [],
    velas: [],
    ultimaVela: null,
    memorias: [],
    objetivo: null,
    hp: null,
    tempoDeJogo: 0,
    salvoEm: 0,
  };
}

// Devolve o total de Cinzas. Valor negativo ou inválido é ignorado (um NaN aqui estragaria o jogo salvo).
export function ganharCinzas(p, n) {
  if (Number.isFinite(n) && n > 0) p.cinzas += n;
  return p.cinzas;
}

// A morte de Aldren. Antes do pacto não há Marca: não muda nada.
// Depois do pacto: grava uma runa e leva as Cinzas carregadas para a Sombra, que substitui a antiga
// (as Cinzas dela se perdem). Sem Cinzas, a Sombra antiga fica (castigar sem Cinzas não ensina nada).
// Na 7ª runa a Morte cobra: as Cinzas carregadas e as da Sombra vão embora e a Marca zera.
// Devolve { runa, cobrou, sombra (a criada agora, ou null), perdeu (Cinzas que se foram para sempre) }.
export function morrer(p, onde) {
  if (!p.flags.pacto) return { runa: 0, cobrou: false, sombra: null, perdeu: 0 };
  p.mortes += 1;
  p.marca += 1;
  const runa = p.marca;
  if (p.marca >= MARCA_MAX) {
    const perdeu = p.cinzas + (p.sombra ? p.sombra.cinzas : 0);
    p.marca = 0;
    p.cinzas = 0;
    p.sombra = null;
    return { runa, cobrou: true, sombra: null, perdeu };
  }
  let sombra = null;
  let perdeu = 0;
  if (p.cinzas > 0) {
    if (p.sombra) perdeu = p.sombra.cinzas;
    sombra = { reino: onde.reino, x: onde.x, z: onde.z, cinzas: p.cinzas };
    p.sombra = sombra;
    p.cinzas = 0;
  }
  return { runa, cobrou: false, sombra, perdeu };
}

// Tocar a Sombra devolve as Cinzas dela e a apaga. Devolve as Cinzas recuperadas.
export function recuperarSombra(p) {
  if (!p.sombra) return 0;
  const n = p.sombra.cinzas;
  p.cinzas += n;
  p.sombra = null;
  return n;
}

// Apaga uma runa, se houver e se o alívio estiver ligado.
export function aliviarRuna(p) {
  if (!ALIVIO_RUNA || p.marca <= 0) return false;
  p.marca -= 1;
  return true;
}

// Acender (ou descansar numa Vela já acesa). Vela nova apaga uma runa; a primeira de todas libera os frascos.
// Em qualquer caso a Vela vira a última, e os elixires voltam ao máximo.
export function acenderVela(p, id) {
  const nova = !p.velas.includes(id);
  let aliviou = false;
  if (nova) {
    p.velas.push(id);
    aliviou = aliviarRuna(p);
  }
  p.ultimaVela = id;
  const primeira = nova && p.velas.length === 1;
  if (primeira) p.elixires.max = ELIXIR_MAX;
  descansar(p);
  return { nova, primeira, aliviou };
}

// Enche os elixires até o máximo liberado.
export function descansar(p) {
  p.elixires.n = p.elixires.max;
}

// Memória nova apaga uma runa; a repetida não.
export function ganharMemoria(p, id) {
  const nova = !p.memorias.includes(id);
  let aliviou = false;
  if (nova) {
    p.memorias.push(id);
    aliviou = aliviarRuna(p);
  }
  return { nova, aliviou };
}

// Gasta um frasco. Sem frascos, recusa. (A vida cheia é checada por quem chama.)
export function beberElixir(p) {
  if (p.elixires.n <= 0) return false;
  p.elixires.n -= 1;
  return true;
}
