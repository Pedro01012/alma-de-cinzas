// Morte do cavaleiro (src/logica/morte.js): runa, Sombra, tela de morte e o ponto onde ele renasce (desenho §5.7).
// Roda em Node puro: o Player de verdade avisa `jogador:morreu` e `jogador:reviveu`; aqui os testes emitem os mesmos avisos.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { novoProgresso } from '../src/logica/progresso.js';
import { Sombra } from '../src/logica/sombra.js';
import { iniciarMorte, definirRetorno, sincronizarRenascer } from '../src/logica/morte.js';
import { prepararG, limparG, morrerEm, renascer } from './_falsos.mjs';

let mundo, morte;
beforeEach(() => { mundo = prepararG(); morte = iniciarMorte(); });
afterEach(() => { morte.parar(); limparG(); });

// o jogador caído há `s` segundos e a tela de morte (um quadro do laço do jogo)
const caido = (s) => { G.player.dead = true; G.player.deadT = s; morte.atualizar(G.player); };

// ---------- antes de tudo: sem pacto não há Marca ----------

test('campo de treino (sem progresso): nada muda, e a tela vem com o texto padrão', () => {
  G.prog = null;
  morrerEm(3, 4);
  assert.deepEqual(mundo.ordem(), []);
  assert.equal(mundo.saves.length, 0);
  assert.equal(G.sombra, null);
  caido(0.9);
  assert.deepEqual(mundo.telas, [{ acao: 'mostrar', args: {} }]);
});

test('campo de treino: morrer não gera erro (o barramento engoliria a falha e só a registraria)', () => {
  G.prog = null;
  const erro = mock.method(console, 'error', () => {});
  try { morrerEm(3, 4); } finally { erro.mock.restore(); }
  assert.equal(erro.mock.callCount(), 0, 'nenhum erro registrado');
});

test('antes do pacto: sem runa, sem Sombra, sem salvamento; as Cinzas ficam; renasce no retorno', () => {
  G.prog = { ...novoProgresso(), cinzas: 50, retorno: { reino: 'valdoria', x: 100, z: 200, yaw: 0.5 } };
  morrerEm(7, 8);
  assert.equal(G.prog.marca, 0);
  assert.equal(G.prog.mortes, 0);
  assert.equal(G.prog.cinzas, 50);
  assert.equal(G.prog.sombra, null);
  assert.equal(G.sombra, null);
  assert.deepEqual(mundo.ordem(), []);
  assert.equal(mundo.saves.length, 0);
  assert.deepEqual(G.player.spawn, { x: 100, z: 200, yaw: 0.5 });
  caido(0.9);
  assert.deepEqual(mundo.telas, [{ acao: 'mostrar', args: {} }]);
});

// ---------- depois do pacto ----------

test('depois do pacto: grava a runa, deixa a Sombra com as Cinzas onde ele caiu e avisa na ordem', () => {
  G.prog.cinzas = 80;
  morrerEm(12, -7);
  assert.equal(G.prog.marca, 1);
  assert.equal(G.prog.mortes, 1);
  assert.equal(G.prog.cinzas, 0);
  assert.deepEqual(G.prog.sombra, { reino: 'valdoria', x: 12, z: -7, cinzas: 80 });
  assert.ok(G.sombra instanceof Sombra, 'a Sombra existe no jogo');
  assert.equal(G.sombra.dados, G.prog.sombra);
  assert.deepEqual(mundo.ordem(), ['morte', 'runa', 'sombra:criada']);
  assert.deepEqual(mundo.avisos('morte'), [{ x: 12, z: -7 }]);
  assert.deepEqual(mundo.avisos('runa'), [{ n: 1 }]);
  assert.deepEqual(mundo.avisos('sombra:criada'), [{ x: 12, z: -7, cinzas: 80 }]);
});

test('os avisos saem com o jogo já no estado final (a Sombra criada, a Marca gravada)', () => {
  let marcaNoAviso = null, sombraNoAviso = null;
  G.events.on('runa', () => { marcaNoAviso = G.prog.marca; });
  G.events.on('sombra:criada', () => { sombraNoAviso = G.sombra; });
  G.prog.cinzas = 10;
  morrerEm(1, 1);
  assert.equal(marcaNoAviso, 1);
  assert.ok(sombraNoAviso, 'quem ouve sombra:criada já encontra G.sombra');
});

test('salva na hora da morte (fechar o jogo na tela de morte não apaga a runa)', () => {
  G.prog.cinzas = 80;
  morrerEm(12, -7);
  assert.equal(mundo.saves.length, 1, 'sem esperar o renascer');
  assert.equal(mundo.saves[0].motivo, 'morte');
  assert.equal(mundo.saves[0].prog.marca, 1);
  assert.equal(mundo.saves[0].prog.cinzas, 0);
  assert.deepEqual(mundo.saves[0].prog.sombra, { reino: 'valdoria', x: 12, z: -7, cinzas: 80 });
  renascer();
  assert.equal(mundo.saves.length, 1, 'renascer não grava de novo: já está gravado');
});

test('um salvamento que falha não derruba a morte', async () => {
  G.jogo.salvarAgora = () => Promise.reject(new Error('disco cheio'));
  const erro = mock.method(console, 'error', () => {});
  try {
    assert.doesNotThrow(() => morrerEm(1, 1));
    await new Promise((r) => setImmediate(r));
    assert.equal(erro.mock.callCount(), 1, 'o erro é registrado, não perdido');
  } finally { erro.mock.restore(); }
  assert.equal(G.prog.marca, 1);
});

test('uma nova Sombra substitui a antiga e solta a antiga', () => {
  G.prog.cinzas = 80;
  morrerEm(1, 1); renascer();
  const velha = G.sombra, espia = mock.method(velha, 'dispose');
  G.prog.cinzas = 30;
  morrerEm(5, 5);
  assert.notEqual(G.sombra, velha);
  assert.equal(espia.mock.callCount(), 1);
  assert.deepEqual(G.prog.sombra, { reino: 'valdoria', x: 5, z: 5, cinzas: 30 }, 'as 80 da antiga se perderam');
  assert.equal(G.sombra.dados, G.prog.sombra);
  assert.equal(G.scene.children.filter((o) => o.name === 'sombra').length, 1, 'só uma Sombra na cena');
});

test('morrer sem Cinzas mantém a Sombra antiga, e ainda grava a runa', () => {
  G.prog.cinzas = 80;
  morrerEm(1, 1); renascer();
  const velha = G.sombra;
  morrerEm(9, 9);
  assert.equal(G.sombra, velha);
  assert.equal(G.prog.marca, 2);
  assert.deepEqual(mundo.avisos('runa'), [{ n: 1 }, { n: 2 }]);
  assert.equal(mundo.avisos('sombra:criada').length, 1, 'não nasceu outra');
});

test('na 7ª runa a Morte cobra: Cinzas e Sombra vão embora e a Marca zera', () => {
  G.prog.marca = 6; G.prog.cinzas = 40;
  G.prog.sombra = { reino: 'valdoria', x: 1, z: 1, cinzas: 100 };
  G.sombra = new Sombra(G.prog.sombra);
  const velha = G.sombra, espia = mock.method(velha, 'dispose');
  morrerEm(3, 3);
  assert.deepEqual(mundo.ordem(), ['morte', 'runa', 'cobranca']);
  assert.deepEqual(mundo.avisos('runa'), [{ n: 7 }]);
  assert.deepEqual(mundo.avisos('cobranca'), [{}]);
  assert.equal(G.prog.marca, 0);
  assert.equal(G.prog.cinzas, 0);
  assert.equal(G.prog.sombra, null);
  assert.equal(G.sombra, null);
  assert.equal(espia.mock.callCount(), 1, 'a Sombra velha sai da cena');
  assert.equal(mundo.saves[0].prog.marca, 0, 'a cobrança também vai para o arquivo');
  caido(0.9);
  assert.deepEqual(mundo.telas, [{ acao: 'mostrar', args: { runa: 7, cobrou: true } }]);
});

test('sete mortes seguidas: a cobrança só vem na sétima', () => {
  const marcas = [];
  for (let i = 1; i <= 7; i++) {
    G.prog.cinzas = 10;
    morrerEm(i, i);
    marcas.push(G.prog.marca);
    renascer();
  }
  assert.deepEqual(marcas, [1, 2, 3, 4, 5, 6, 0]);
  assert.deepEqual(mundo.avisos('runa').map((r) => r.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(mundo.avisos('cobranca').length, 1);
  assert.equal(G.prog.mortes, 7);
  assert.equal(G.prog.cinzas, 0);
  assert.equal(G.prog.sombra, null);
  assert.equal(G.sombra, null);
});

// ---------- a tela de morte ----------

test('a tela vem 0,8 s depois da queda, com o texto da runa, e só uma vez', () => {
  G.prog.cinzas = 80;
  morrerEm(0, 0);
  caido(0.5);
  caido(0.79);
  caido(0.8);
  assert.equal(mundo.telas.length, 0, 'até 0,8 s a queda ainda toca');
  caido(0.81);
  assert.deepEqual(mundo.telas, [{ acao: 'mostrar', args: { runa: 1, cobrou: false } }]);
  caido(1.5); caido(3);
  assert.equal(mundo.telas.length, 1);
});

test('renascer esconde a tela na hora e depois não mexe mais nela', () => {
  G.prog.cinzas = 80;
  morrerEm(0, 0);
  caido(1);
  renascer();
  assert.deepEqual(mundo.telas.at(-1), { acao: 'ocultar' });
  morte.atualizar(G.player); morte.atualizar(G.player);
  assert.equal(mundo.telas.length, 2, 'mostrar, ocultar: nada mais');
});

test('uma segunda morte mostra a tela de novo, com a runa nova', () => {
  G.prog.cinzas = 5;
  morrerEm(0, 0); caido(1); renascer();
  G.prog.cinzas = 5;
  morrerEm(1, 1); caido(1);
  assert.deepEqual(mundo.telas.filter((t) => t.acao === 'mostrar').map((t) => t.args), [{ runa: 1, cobrou: false }, { runa: 2, cobrou: false }]);
});

test('a tela de morte do campo de treino some quando o jogador renasce', () => {
  G.prog = null;
  morrerEm(0, 0); caido(1);
  renascer();
  assert.deepEqual(mundo.telas, [{ acao: 'mostrar', args: {} }, { acao: 'ocultar' }]);
});

test('depois de renascer, uma tela de morte sem queda nova não repete o texto da runa velha', () => {
  G.prog.cinzas = 80;
  morrerEm(0, 0); caido(1);                                // a tela da runa 1
  renascer();
  caido(1);                                                // cai sem `jogador:morreu` (não deveria acontecer): o texto é o padrão, não o da morte anterior
  assert.deepEqual(mundo.telas.filter((t) => t.acao === 'mostrar').map((t) => t.args), [{ runa: 1, cobrou: false }, {}]);
});

// ---------- onde ele renasce ----------

test('o ponto de renascer segue o retorno do progresso', () => {
  G.prog.retorno = { reino: 'valdoria', x: 100, z: 200, yaw: 0.5 };
  morrerEm(7, 8);
  assert.deepEqual(G.player.spawn, { x: 100, z: 200, yaw: 0.5 });
});

test('retorno sem yaw mantém o giro que o jogador já tinha; sem retorno, nada muda', () => {
  G.prog.retorno = { reino: 'valdoria', x: 5, z: 6 };
  morrerEm(0, 0);
  assert.deepEqual(G.player.spawn, { x: 5, z: 6, yaw: 3 });
  G.player.spawn = { x: 1, z: 2, yaw: 3 }; G.prog.retorno = null;
  morrerEm(0, 0);
  assert.deepEqual(G.player.spawn, { x: 1, z: 2, yaw: 3 });
});

test('retorno com x ou z inválido (arquivo estragado) não mexe no ponto de renascer', () => {
  for (const ruim of [{ x: NaN, z: 6 }, { x: 5, z: undefined }, { x: '5', z: 6 }, { x: Infinity, z: 6 }, { x: 5, z: null }]) {
    G.player.spawn = { x: 1, z: 2, yaw: 3 };
    G.prog.retorno = { reino: 'valdoria', yaw: 0.5, ...ruim };
    morrerEm(0, 0);
    assert.deepEqual(G.player.spawn, { x: 1, z: 2, yaw: 3 }, JSON.stringify(ruim));
    renascer();
  }
});

// ---------- fora do jogo ----------

test('renascer num jogo que já não é o mesmo não salva nem mexe no progresso novo', () => {
  G.prog.cinzas = 80;
  morrerEm(1, 1);
  const novo = novoProgresso();
  G.prog = novo;                                           // voltou ao título e começou outro jogo
  renascer();
  assert.deepEqual(novo, novoProgresso(), 'o jogo novo está intacto');
  assert.equal(mundo.saves.length, 1, 'só o salvamento do jogo antigo, feito na morte');
});

test('renascer no título (sem progresso) não lança e esconde a tela', () => {
  G.prog.cinzas = 80;
  morrerEm(1, 1); caido(1);
  G.prog = null;
  assert.doesNotThrow(() => renascer());
  assert.deepEqual(mundo.telas.at(-1), { acao: 'ocultar' });
});

test('parar() solta os ouvintes: depois dele a morte não é mais tratada', () => {
  morte.parar();
  G.prog.cinzas = 80;
  morrerEm(1, 1);
  assert.equal(G.prog.marca, 0);
  assert.equal(mundo.saves.length, 0);
  assert.equal(G.sombra, null);
});

// ---------- definirRetorno / sincronizarRenascer ----------

test('definirRetorno: grava uma cópia em prog.retorno e acerta o ponto de renascer', () => {
  const ponto = { reino: 'limbo', x: 1, z: 2, yaw: 3, outro: 'x' };
  const r = definirRetorno(ponto);
  assert.deepEqual(G.prog.retorno, { reino: 'limbo', x: 1, z: 2, yaw: 3 });
  assert.notEqual(G.prog.retorno, ponto, 'cópia: o marcador de quem chamou não vira o retorno');
  assert.equal(r, G.prog.retorno);
  assert.deepEqual(G.player.spawn, { x: 1, z: 2, yaw: 3 });
});

test('definirRetorno: sem reino usa o de agora; sem yaw, 0', () => {
  G.reino = 'limbo';
  definirRetorno({ x: 4, z: 5 });
  assert.deepEqual(G.prog.retorno, { reino: 'limbo', x: 4, z: 5, yaw: 0 });
});

test('definirRetorno: ponto sem x ou z lança e não muda nada', () => {
  G.prog.retorno = null;
  assert.throws(() => definirRetorno({ x: 'a', z: 1 }), TypeError);
  assert.throws(() => definirRetorno({ x: 1 }), TypeError);
  assert.throws(() => definirRetorno(null), TypeError);
  assert.equal(G.prog.retorno, null);
  assert.deepEqual(G.player.spawn, { x: 1, z: 2, yaw: 3 });
});

test('definirRetorno: sem progresso não faz nada', () => {
  G.prog = null;
  assert.equal(definirRetorno({ x: 1, z: 1 }), null);
  assert.deepEqual(G.player.spawn, { x: 1, z: 2, yaw: 3 });
});

test('sincronizarRenascer: sem jogador ou sem progresso não lança', () => {
  G.player = null;
  assert.doesNotThrow(() => sincronizarRenascer());
  G.prog = null;
  assert.doesNotThrow(() => sincronizarRenascer());
});

// ---------- ponta a ponta ----------

test('morrer com Cinzas, renascer longe e tocar a Sombra devolve as Cinzas', () => {
  G.prog.cinzas = 80;
  G.prog.retorno = { reino: 'valdoria', x: 0, z: 0, yaw: 0 };
  morrerEm(30, 40); renascer();
  assert.equal(G.prog.cinzas, 0, 'caiu sem nada nas mãos');
  G.player.pos.set(0, 0, 0);
  G.sombra.update(0.016, G.player);
  assert.equal(G.prog.cinzas, 0, 'longe da Sombra não toca');
  G.player.pos.set(31, 0, 40);
  G.sombra.update(0.016, G.player);
  assert.equal(G.prog.cinzas, 80);
  assert.equal(G.prog.sombra, null);
  assert.equal(G.sombra, null);
});
