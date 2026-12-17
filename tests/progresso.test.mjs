import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  VERSAO, MARCA_MAX, ELIXIR_MAX, ELIXIR_CURA, ALIVIO_RUNA,
  novoProgresso, ganharCinzas, morrer, recuperarSombra, aliviarRuna,
  acenderVela, descansar, ganharMemoria, beberElixir,
} from '../src/logica/progresso.js';

const onde = { reino: 'valdoria', x: 10, z: 20 };
const depoisDoPacto = () => { const p = novoProgresso(); p.flags.pacto = true; return p; };

test('constantes do desenho: versão 1, 7 runas, 3 frascos que curam 45, alívio ligado', () => {
  assert.equal(VERSAO, 1);
  assert.equal(MARCA_MAX, 7);
  assert.equal(ELIXIR_MAX, 3);
  assert.equal(ELIXIR_CURA, 45);
  assert.equal(ALIVIO_RUNA, true);
});

test('novo progresso: capítulo ponte, só a espada, sem poderes, sem elixires, sem Marca', () => {
  const p = novoProgresso();
  assert.equal(p.v, VERSAO);
  assert.equal(p.capitulo, 'ponte');
  assert.equal(p.reino, 'valdoria');
  assert.deepEqual(p.armas, ['espada']);
  assert.equal(p.armaAtual, 'espada');
  assert.deepEqual(p.poderes, []);
  assert.deepEqual(p.elixires, { n: 0, max: 0 });
  assert.equal(p.marca, 0);
  assert.equal(p.mortes, 0);
  assert.equal(p.cinzas, 0);
  assert.equal(p.sombra, null);
  assert.equal(p.retorno, null);
  assert.deepEqual(p.flags, {});
  assert.deepEqual(p.velas, []);
  assert.deepEqual(p.memorias, []);
});

test('cada novo progresso é independente do outro', () => {
  const a = novoProgresso();
  a.armas.push('lanca');
  a.flags.x = 1;
  a.elixires.n = 2;
  const b = novoProgresso();
  assert.deepEqual(b.armas, ['espada']);
  assert.deepEqual(b.flags, {});
  assert.equal(b.elixires.n, 0);
});

test('ganharCinzas devolve o total e ignora valor negativo ou inválido', () => {
  const p = novoProgresso();
  assert.equal(ganharCinzas(p, 35), 35);
  assert.equal(ganharCinzas(p, 10), 45);
  assert.equal(ganharCinzas(p, -5), 45);
  assert.equal(ganharCinzas(p, undefined), 45);
  assert.equal(ganharCinzas(p, NaN), 45);
  assert.equal(p.cinzas, 45);
});

test('antes do pacto morrer não grava runa nem cria Sombra', () => {
  const p = novoProgresso();
  p.cinzas = 50;
  const r = morrer(p, onde);
  assert.deepEqual(r, { runa: 0, cobrou: false, sombra: null, perdeu: 0 });
  assert.equal(p.cinzas, 50);
  assert.equal(p.marca, 0);
  assert.equal(p.mortes, 0);
  assert.equal(p.sombra, null);
});

test('depois do pacto a morte grava a runa e leva as Cinzas para a Sombra', () => {
  const p = depoisDoPacto();
  p.cinzas = 80;
  const r = morrer(p, onde);
  assert.equal(p.marca, 1);
  assert.equal(p.mortes, 1);
  assert.equal(p.cinzas, 0);
  assert.deepEqual(p.sombra, { reino: 'valdoria', x: 10, z: 20, cinzas: 80 });
  assert.deepEqual(r, { runa: 1, cobrou: false, sombra: { reino: 'valdoria', x: 10, z: 20, cinzas: 80 }, perdeu: 0 });
});

test('outra morte com Cinzas novas substitui a Sombra e perde as antigas', () => {
  const p = depoisDoPacto();
  p.cinzas = 80;
  morrer(p, onde);
  p.cinzas = 25;
  const r = morrer(p, { reino: 'valdoria', x: -5, z: 7 });
  assert.equal(r.perdeu, 80);
  assert.deepEqual(p.sombra, { reino: 'valdoria', x: -5, z: 7, cinzas: 25 });
  assert.equal(p.cinzas, 0);
  assert.equal(p.marca, 2);
  assert.equal(p.mortes, 2);
});

test('morrer sem Cinzas mantém a Sombra antiga', () => {
  const p = depoisDoPacto();
  p.cinzas = 80;
  morrer(p, onde);
  const r = morrer(p, { reino: 'valdoria', x: -5, z: 7 });
  assert.deepEqual(p.sombra, { reino: 'valdoria', x: 10, z: 20, cinzas: 80 });
  assert.equal(r.sombra, null);
  assert.equal(r.perdeu, 0);
  assert.equal(p.marca, 2);
});

test('recuperar a Sombra devolve as Cinzas e a apaga', () => {
  const p = depoisDoPacto();
  p.cinzas = 80;
  morrer(p, onde);
  ganharCinzas(p, 5);
  assert.equal(recuperarSombra(p), 80);
  assert.equal(p.cinzas, 85);
  assert.equal(p.sombra, null);
  assert.equal(recuperarSombra(p), 0);
  assert.equal(p.cinzas, 85);
});

test('a 7ª runa cobra: leva as Cinzas e a Sombra e zera a Marca', () => {
  const p = depoisDoPacto();
  p.marca = 6;
  p.cinzas = 40;
  p.sombra = { reino: 'valdoria', x: 1, z: 2, cinzas: 90 };
  const r = morrer(p, onde);
  assert.equal(r.cobrou, true);
  assert.equal(r.runa, 7);
  assert.equal(r.sombra, null);
  assert.equal(r.perdeu, 130);
  assert.equal(p.marca, 0);
  assert.equal(p.cinzas, 0);
  assert.equal(p.sombra, null);
  assert.equal(p.mortes, 1);
});

test('vela nova apaga uma runa; vela já acesa não', () => {
  const p = depoisDoPacto();
  p.marca = 2;
  assert.deepEqual(acenderVela(p, 'a'), { nova: true, primeira: true, aliviou: true });
  assert.equal(p.marca, 1);
  assert.deepEqual(p.velas, ['a']);
  assert.equal(p.ultimaVela, 'a');
  assert.deepEqual(acenderVela(p, 'a'), { nova: false, primeira: false, aliviou: false });
  assert.equal(p.marca, 1);
  assert.deepEqual(acenderVela(p, 'b'), { nova: true, primeira: false, aliviou: true });
  assert.equal(p.marca, 0);
  assert.equal(p.ultimaVela, 'b');
  assert.deepEqual(p.velas, ['a', 'b']);
});

test('o alívio não passa de zero', () => {
  const p = depoisDoPacto();
  assert.equal(aliviarRuna(p), false);
  assert.equal(p.marca, 0);
  assert.equal(acenderVela(p, 'a').aliviou, false);
  assert.equal(ganharMemoria(p, 'fita_azul').aliviou, false);
  assert.equal(p.marca, 0);
});

test('a primeira vela libera 3 elixires (n 3, max 3); as outras só enchem', () => {
  const p = depoisDoPacto();
  assert.deepEqual(p.elixires, { n: 0, max: 0 });
  acenderVela(p, 'a');
  assert.deepEqual(p.elixires, { n: 3, max: 3 });
  beberElixir(p);
  beberElixir(p);
  assert.equal(p.elixires.n, 1);
  acenderVela(p, 'b');
  assert.deepEqual(p.elixires, { n: 3, max: 3 });
  beberElixir(p);
  acenderVela(p, 'a'); // descansar numa vela já acesa também enche
  assert.deepEqual(p.elixires, { n: 3, max: 3 });
});

test('descansar enche os elixires sem passar do máximo', () => {
  const p = depoisDoPacto();
  descansar(p); // sem frascos liberados, continua sem frascos
  assert.deepEqual(p.elixires, { n: 0, max: 0 });
  p.elixires = { n: 1, max: 3 };
  descansar(p);
  assert.deepEqual(p.elixires, { n: 3, max: 3 });
});

test('beberElixir gasta um frasco e recusa com n 0', () => {
  const p = novoProgresso();
  p.elixires = { n: 2, max: 3 };
  assert.equal(beberElixir(p), true);
  assert.equal(p.elixires.n, 1);
  assert.equal(beberElixir(p), true);
  assert.equal(p.elixires.n, 0);
  assert.equal(beberElixir(p), false);
  assert.equal(p.elixires.n, 0);
});

test('memória nova apaga uma runa; a repetida não', () => {
  const p = depoisDoPacto();
  p.marca = 2;
  assert.deepEqual(ganharMemoria(p, 'fita_azul'), { nova: true, aliviou: true });
  assert.equal(p.marca, 1);
  assert.deepEqual(p.memorias, ['fita_azul']);
  assert.deepEqual(ganharMemoria(p, 'fita_azul'), { nova: false, aliviou: false });
  assert.equal(p.marca, 1);
  assert.deepEqual(p.memorias, ['fita_azul']);
});
