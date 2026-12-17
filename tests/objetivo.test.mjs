import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Objetivo } from '../src/logica/objetivo.js';
import { Eventos } from '../src/logica/eventos.js';
import { novoProgresso } from '../src/logica/progresso.js';

function montar({ comProg = true } = {}) {
  const eventos = new Eventos();
  const avisos = [];
  eventos.on('objetivo', (d) => avisos.push(d));
  const G = { prog: comProg ? novoProgresso() : null };
  const objetivo = new Objetivo(eventos, () => G.prog);
  return { G, eventos, avisos, objetivo };
}

test('definir guarda o objetivo, avisa com texto e alvo e grava o id no progresso', () => {
  const { G, avisos, objetivo } = montar();
  objetivo.definir({ id: 'praca', texto: 'Chegue à praça de Vale-Claro', alvo: { reino: 'valdoria', x: 10, z: -20 } });
  assert.equal(objetivo.atual.id, 'praca');
  assert.equal(objetivo.atual.texto, 'Chegue à praça de Vale-Claro');
  assert.deepEqual({ ...objetivo.atual.alvo }, { reino: 'valdoria', x: 10, z: -20 });
  assert.equal(G.prog.objetivo, 'praca');
  assert.equal(avisos.length, 1);
  assert.equal(avisos[0].texto, 'Chegue à praça de Vale-Claro');
  assert.equal(avisos[0].alvo.x, 10);
});

test('sem objetivo ao começar', () => {
  const { objetivo } = montar();
  assert.equal(objetivo.atual, null);
});

test('um objetivo por vez: definir outro substitui o primeiro', () => {
  const { G, objetivo } = montar();
  objetivo.definir({ id: 'a', texto: 'Primeiro' });
  objetivo.definir({ id: 'b', texto: 'Segundo' });
  assert.equal(objetivo.atual.id, 'b');
  assert.equal(G.prog.objetivo, 'b');
});

test('o alvo é opcional: o objetivo sem alvo avisa com alvo null', () => {
  const { avisos, objetivo } = montar();
  objetivo.definir({ id: 'a', texto: 'Sem lugar marcado' });
  assert.equal(objetivo.atual.alvo, null);
  assert.equal(avisos[0].alvo, null);
});

test('limpar apaga o objetivo, avisa (texto null) e tira o id do progresso', () => {
  const { G, avisos, objetivo } = montar();
  objetivo.definir({ id: 'a', texto: 'Algo' });
  avisos.length = 0;
  objetivo.limpar();
  assert.equal(objetivo.atual, null);
  assert.equal(G.prog.objetivo, null);
  assert.deepEqual(avisos, [{ texto: null, alvo: null }]);
});

test('limpar sem objetivo não avisa nada', () => {
  const { avisos, objetivo } = montar();
  objetivo.limpar();
  assert.equal(avisos.length, 0);
});

test('sem progresso (campo de treino) definir e limpar funcionam', () => {
  const { objetivo } = montar({ comProg: false });
  objetivo.definir({ id: 'a', texto: 'Algo' });
  assert.equal(objetivo.atual.id, 'a');
  objetivo.limpar();
  assert.equal(objetivo.atual, null);
});

test('limpar com o progresso já descartado não lança (voltar ao título limpa o objetivo antes de zerar G.prog)', () => {
  const { G, objetivo } = montar();
  objetivo.definir({ id: 'a', texto: 'Algo' });
  G.prog = null;
  assert.doesNotThrow(() => objetivo.limpar());
});

test('sem barramento de eventos o objetivo funciona calado', () => {
  const objetivo = new Objetivo();
  objetivo.definir({ id: 'a', texto: 'Algo', alvo: { x: 1, z: 2 } });
  assert.equal(objetivo.atual.id, 'a');
  objetivo.limpar();
  assert.equal(objetivo.atual, null);
});

test('definir sem id ou sem texto lança TypeError e deixa o objetivo anterior como estava', () => {
  const { G, objetivo } = montar();
  objetivo.definir({ id: 'ok', texto: 'Bom' });
  assert.throws(() => objetivo.definir({ texto: 'Sem id' }), TypeError);
  assert.throws(() => objetivo.definir({ id: 'x' }), TypeError);
  assert.throws(() => objetivo.definir({ id: '', texto: 'Vazio' }), TypeError);
  assert.throws(() => objetivo.definir({ id: 'x', texto: '' }), TypeError);
  assert.throws(() => objetivo.definir(null), TypeError);
  assert.equal(objetivo.atual.id, 'ok');
  assert.equal(G.prog.objetivo, 'ok');
});

test('um alvo com x ou z que não é número finito lança TypeError', () => {
  const { objetivo } = montar();
  assert.throws(() => objetivo.definir({ id: 'a', texto: 'Algo', alvo: { x: NaN, z: 0 } }), TypeError);
  assert.throws(() => objetivo.definir({ id: 'a', texto: 'Algo', alvo: { x: 0 } }), TypeError);
  assert.throws(() => objetivo.definir({ id: 'a', texto: 'Algo', alvo: 'a ponte' }), TypeError);
  assert.equal(objetivo.atual, null);
});

test('mudar o objeto que foi passado a definir não muda o objetivo guardado', () => {
  const { objetivo } = montar();
  const alvo = { reino: 'valdoria', x: 1, z: 2 };
  objetivo.definir({ id: 'a', texto: 'Algo', alvo });
  alvo.x = 999;
  assert.equal(objetivo.atual.alvo.x, 1);
});

test('alvoEm devolve o alvo no reino dele, e em qualquer reino quando o alvo não diz o reino', () => {
  const { objetivo } = montar();
  objetivo.definir({ id: 'a', texto: 'No Limbo', alvo: { reino: 'limbo', x: 1, z: 2 } });
  assert.equal(objetivo.alvoEm('limbo').x, 1);
  assert.equal(objetivo.alvoEm('valdoria'), null, 'o alvo de outro reino não guia');
  objetivo.definir({ id: 'b', texto: 'Em qualquer lugar', alvo: { x: 5, z: 6 } });
  assert.equal(objetivo.alvoEm('valdoria').z, 6);
  assert.equal(objetivo.alvoEm('limbo').z, 6);
  objetivo.definir({ id: 'c', texto: 'Sem alvo' });
  assert.equal(objetivo.alvoEm('valdoria'), null);
  objetivo.limpar();
  assert.equal(objetivo.alvoEm('valdoria'), null);
});
