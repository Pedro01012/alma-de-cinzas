import { test } from 'node:test';
import assert from 'node:assert/strict';
import { opcoesDoTitulo, opcoesDaPausa, ListaDeOpcoes, textoDaMorte } from '../src/interface/menus.js';

const ids = (opcoes) => opcoes.map((o) => o.id);

// ---------------------------------------------------------------- o que cada menu oferece

test('o título oferece Novo jogo, Continuar e Campo de treino, nessa ordem', () => {
  assert.deepEqual(ids(opcoesDoTitulo({ temSave: true })), ['novoJogo', 'continuar', 'campoDeTreino']);
});

test('o título só mostra Sair quando há como sair (no app)', () => {
  assert.deepEqual(ids(opcoesDoTitulo({ temSave: true, sair: true })), ['novoJogo', 'continuar', 'campoDeTreino', 'sair']);
});

test('Continuar fica apagado sem jogo salvo e ligado com jogo salvo', () => {
  const continuar = (temSave) => opcoesDoTitulo({ temSave }).find((o) => o.id === 'continuar');
  assert.equal(continuar(false).ativa, false);
  assert.equal(continuar(true).ativa, true);
});

test('as outras opções do título estão sempre ligadas', () => {
  for (const o of opcoesDoTitulo({ temSave: false, sair: true }).filter((x) => x.id !== 'continuar')) assert.equal(o.ativa, true, o.id);
});

test('os textos do título são os do desenho', () => {
  assert.deepEqual(opcoesDoTitulo({ temSave: true, sair: true }).map((o) => o.texto), ['Novo jogo', 'Continuar', 'Campo de treino', 'Sair']);
});

test('a pausa sempre tem Continuar e Voltar ao título', () => {
  const pausa = ids(opcoesDaPausa({}));
  assert.deepEqual(pausa, ['retomar', 'voltarAoTitulo']);
  assert.equal(opcoesDaPausa({})[0].texto, 'Continuar');
});

test('a pausa só oferece Salvar quando se pode salvar', () => {
  assert.ok(!ids(opcoesDaPausa({ podeSalvar: false })).includes('salvar'));
  assert.deepEqual(ids(opcoesDaPausa({ podeSalvar: true })), ['retomar', 'salvar', 'voltarAoTitulo']);
});

test('a pausa só oferece Pular cena em cena, logo depois de Continuar e do Salvar', () => {
  assert.ok(!ids(opcoesDaPausa({ emCena: false })).includes('pularCena'));
  assert.deepEqual(ids(opcoesDaPausa({ emCena: true })), ['retomar', 'pularCena', 'voltarAoTitulo']);
  assert.deepEqual(ids(opcoesDaPausa({ podeSalvar: true, emCena: true })), ['retomar', 'salvar', 'pularCena', 'voltarAoTitulo']);
});

test('a pausa só mostra Sair no app, no fim', () => {
  assert.deepEqual(ids(opcoesDaPausa({ podeSalvar: true, emCena: true, sair: true })), ['retomar', 'salvar', 'pularCena', 'voltarAoTitulo', 'sair']);
});

// ---------------------------------------------------------------- a lista navegável

const lista3 = () => [{ id: 'a', texto: 'A', ativa: true }, { id: 'b', texto: 'B', ativa: false }, { id: 'c', texto: 'C', ativa: true }];

test('a lista começa na primeira opção ligada', () => {
  const l = new ListaDeOpcoes([{ id: 'a', texto: 'A', ativa: false }, { id: 'b', texto: 'B', ativa: true }]);
  assert.equal(l.atual.id, 'b');
});

test('a lista começa na opção preferida, se ela está ligada', () => {
  assert.equal(new ListaDeOpcoes(lista3(), 'c').atual.id, 'c');
  assert.equal(new ListaDeOpcoes(lista3(), 'b').atual.id, 'a', 'a preferida apagada não vale');
  assert.equal(new ListaDeOpcoes(lista3(), 'x').atual.id, 'a', 'a preferida que não existe não vale');
});

test('mover pula as opções apagadas e dá a volta nas duas pontas', () => {
  const l = new ListaDeOpcoes(lista3());
  assert.equal(l.atual.id, 'a');
  l.mover(1); assert.equal(l.atual.id, 'c');
  l.mover(1); assert.equal(l.atual.id, 'a', 'depois da última volta à primeira');
  l.mover(-1); assert.equal(l.atual.id, 'c', 'antes da primeira vai à última');
  l.mover(-1); assert.equal(l.atual.id, 'a');
});

test('definir marca a opção sob o mouse, mas ignora uma apagada', () => {
  const l = new ListaDeOpcoes(lista3());
  assert.equal(l.definir(2), true);
  assert.equal(l.atual.id, 'c');
  assert.equal(l.definir(1), false);
  assert.equal(l.atual.id, 'c', 'a apagada não é marcada');
  assert.equal(l.definir(9), false);
  assert.equal(l.definir(-1), false);
});

test('ativar devolve o id da opção marcada', () => {
  const l = new ListaDeOpcoes(lista3(), 'c');
  assert.equal(l.ativar(), 'c');
});

test('com todas as opções apagadas nada é marcado, ativar não devolve nada e mover não trava', () => {
  const l = new ListaDeOpcoes([{ id: 'a', texto: 'A', ativa: false }, { id: 'b', texto: 'B', ativa: false }]);
  assert.equal(l.atual, null);
  assert.equal(l.ativar(), null);
  assert.doesNotThrow(() => { l.mover(1); l.mover(-1); });
  assert.equal(l.atual, null);
});

test('uma lista vazia também não trava', () => {
  const l = new ListaDeOpcoes([]);
  assert.equal(l.atual, null);
  assert.equal(l.ativar(), null);
  assert.doesNotThrow(() => l.mover(1));
});

test('uma opção sem o campo ativa conta como ligada', () => {
  const l = new ListaDeOpcoes([{ id: 'a', texto: 'A' }]);
  assert.equal(l.ativar(), 'a');
});

// ---------------------------------------------------------------- tela de morte

test('sem runa (campo de treino, antes do pacto) a tela diz que o cavaleiro morreu', () => {
  assert.deepEqual(textoDaMorte({}), { titulo: 'Você morreu', sub: 'As cinzas se lembram de você' });
});

test('com runa a tela diz qual runa a Morte grava', () => {
  assert.equal(textoDaMorte({ runa: 3 }).sub, 'A Morte grava a 3ª runa');
  assert.equal(textoDaMorte({ runa: 1 }).sub, 'A Morte grava a 1ª runa');
});

test('quando a Morte cobra, a tela diz que as Cinzas são dela', () => {
  assert.equal(textoDaMorte({ runa: 7, cobrou: true }).sub, 'A Morte cobra: as Cinzas são dela');
  assert.equal(textoDaMorte({ cobrou: true }).sub, 'A Morte cobra: as Cinzas são dela');
});
