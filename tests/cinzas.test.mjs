// Cinzas ganhas no jogo (src/logica/cinzas.js): soma no progresso e avisa `cinzas {total, delta}`.
// Roda em Node puro: o estado global é falso (tests/_falsos.mjs).
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { receberCinzas } from '../src/logica/cinzas.js';
import { prepararG, limparG } from './_falsos.mjs';

let mundo;
beforeEach(() => { mundo = prepararG(); });
afterEach(() => limparG());

test('receberCinzas: soma ao progresso e avisa cinzas {total, delta}', () => {
  G.prog.cinzas = 10;
  assert.equal(receberCinzas(35), 35);
  assert.equal(G.prog.cinzas, 45);
  assert.deepEqual(mundo.avisos('cinzas'), [{ total: 45, delta: 35 }]);
});

test('receberCinzas: cada ganho é um aviso, com o total de depois', () => {
  receberCinzas(35); receberCinzas(35);
  assert.deepEqual(mundo.avisos('cinzas'), [{ total: 35, delta: 35 }, { total: 70, delta: 35 }]);
});

test('receberCinzas: sem progresso (campo de treino) não soma nem avisa', () => {
  G.prog = null;
  assert.equal(receberCinzas(35), 0);
  assert.equal(mundo.avisos('cinzas').length, 0);
});

test('receberCinzas: valor inválido ou que não é positivo é ignorado, sem aviso', () => {
  G.prog.cinzas = 7;
  for (const v of [0, -5, NaN, Infinity, '35', null, undefined]) assert.equal(receberCinzas(v), 0, `${String(v)}`);
  assert.equal(G.prog.cinzas, 7, 'um NaN aqui estragaria o jogo salvo');
  assert.equal(mundo.avisos('cinzas').length, 0);
});

test('receberCinzas: sem o barramento de eventos ainda soma', () => {
  G.events = null;
  assert.equal(receberCinzas(5), 5);
  assert.equal(G.prog.cinzas, 5);
});
