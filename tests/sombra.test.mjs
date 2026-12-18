// A Sombra (src/logica/sombra.js): onde Aldren caiu com Cinzas. Tocá-la devolve as Cinzas.
// Roda em Node puro: a cena é uma THREE.Scene, o mundo é falso (só a altura do chão) e o jogador é um objeto com pos.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/state.js';
import { Sombra, sincronizarSombra, RAIO_DO_TOQUE } from '../src/logica/sombra.js';
import { prepararG, limparG } from './_falsos.mjs';

let mundo;
beforeEach(() => { mundo = prepararG(); });
afterEach(() => limparG());

const dados = (extra = {}) => ({ reino: 'valdoria', x: 10, z: 20, cinzas: 80, ...extra });
// a Sombra do progresso: `prog.sombra` e o objeto da Sombra são o MESMO `dados` (é assim que a morte as cria)
const nova = (extra = {}) => { const d = dados(extra); G.prog.sombra = d; G.sombra = new Sombra(d); return G.sombra; };
const gruposDaSombra = () => G.scene.children.filter((o) => o.name === 'sombra');
const jogadorEm = (x, z, extra = {}) => Object.assign(G.player, { pos: new THREE.Vector3(x, 0, z) }, extra);

test('o toque é a menos de 1,5 m', () => {
  assert.equal(RAIO_DO_TOQUE, 1.5);
});

test('aparece na cena onde Aldren caiu, na altura do chão', () => {
  G.world = { height: (x, z) => 7 + x * 0 + z * 0 };
  new Sombra(dados({ x: 12, z: -30 }));
  const [g] = gruposDaSombra();
  assert.ok(g, 'há um grupo "sombra" na cena');
  assert.deepEqual([g.position.x, g.position.y, g.position.z], [12, 7, -30]);
});

test('dispose tira da cena, libera geometrias e materiais, e pode ser chamado de novo', () => {
  const s = new Sombra(dados());
  const [g] = gruposDaSombra();
  const geos = new Set(), mats = new Set();
  g.traverse((o) => { if (o.isMesh) { geos.add(o.geometry); mats.add(o.material); } });
  assert.ok(geos.size > 0 && mats.size > 0, 'o visual tem malhas');
  const espias = [...geos, ...mats].map((r) => mock.method(r, 'dispose'));
  s.dispose();
  assert.equal(gruposDaSombra().length, 0, 'saiu da cena');
  for (const e of espias) assert.equal(e.mock.callCount(), 1);
  s.dispose();
  for (const e of espias) assert.equal(e.mock.callCount(), 1, 'a segunda chamada não faz nada');
});

test('só aparece no reino dela', () => {
  const s = nova({ reino: 'valdoria' });
  const g = gruposDaSombra()[0];
  G.reino = 'limbo';
  s.update(0.016, jogadorEm(500, 500));
  assert.equal(g.visible, false);
  G.reino = 'valdoria';
  s.update(0.016, jogadorEm(500, 500));
  assert.equal(g.visible, true);
});

test('já nasce escondida se o reino é outro (sem piscar um quadro)', () => {
  G.reino = 'limbo';
  new Sombra(dados({ reino: 'valdoria' }));
  assert.equal(gruposDaSombra()[0].visible, false);
});

test('tocar a menos de 1,5 m devolve as Cinzas, apaga a Sombra e avisa', () => {
  const s = nova({ cinzas: 80 });
  G.prog.cinzas = 5;
  s.update(0.016, jogadorEm(10 + 1.4, 20));
  assert.equal(G.prog.cinzas, 85);
  assert.equal(G.prog.sombra, null);
  assert.equal(G.sombra, null, 'a Sombra sai de G');
  assert.equal(gruposDaSombra().length, 0, 'e da cena');
  assert.deepEqual(mundo.ordem().filter((n) => n === 'sombra:recuperada' || n === 'cinzas'), ['sombra:recuperada', 'cinzas']);
  assert.deepEqual(mundo.avisos('sombra:recuperada'), [{ cinzas: 80 }]);
  assert.deepEqual(mundo.avisos('cinzas'), [{ total: 85, delta: 80 }]);
});

test('a 1,5 m exatos ainda não toca; um pouco mais perto, toca', () => {
  const s = nova();
  s.update(0.016, jogadorEm(10 + 1.5, 20));
  assert.equal(G.prog.sombra !== null, true, 'no limite não toca');
  s.update(0.016, jogadorEm(10 + 1.49, 20));
  assert.equal(G.prog.sombra, null);
});

test('a distância é no chão: estar mais alto ou mais baixo não impede o toque', () => {
  const s = nova();
  const j = jogadorEm(10, 20); j.pos.y = 6;
  s.update(0.016, j);
  assert.equal(G.prog.sombra, null);
});

test('longe não toca', () => {
  const s = nova();
  s.update(0.016, jogadorEm(10, 25));
  assert.equal(G.prog.sombra !== null, true);
  assert.equal(mundo.avisos('sombra:recuperada').length, 0);
});

test('em outro reino não toca, mesmo no mesmo lugar do mapa', () => {
  const s = nova({ reino: 'valdoria' });
  G.reino = 'limbo';
  s.update(0.016, jogadorEm(10, 20));
  assert.equal(G.prog.sombra !== null, true);
  assert.equal(G.prog.cinzas, 0);
});

test('jogador caído não toca', () => {
  const s = nova();
  s.update(0.016, jogadorEm(10, 20, { dead: true, state: 'dead' }));
  assert.equal(G.prog.sombra !== null, true);
});

test('só devolve uma vez, mesmo com mais quadros', () => {
  const s = nova({ cinzas: 80 });
  s.update(0.016, jogadorEm(10, 20));
  s.update(0.016, jogadorEm(10, 20));
  assert.equal(G.prog.cinzas, 80);
  assert.equal(mundo.avisos('sombra:recuperada').length, 1);
});

test('uma Sombra que o progresso não tem mais some sem devolver nada', () => {
  const s = nova({ cinzas: 80 });
  G.prog.sombra = null;                       // a Morte cobrou, ou outro jogo começou
  s.update(0.016, jogadorEm(10, 20));
  assert.equal(G.prog.cinzas, 0);
  assert.equal(mundo.avisos('sombra:recuperada').length, 0);
  assert.equal(gruposDaSombra().length, 0, 'e some da cena');
  assert.equal(G.sombra, null);
});

test('sem progresso (jogo acabou) a Sombra some e não lança', () => {
  const s = nova();
  G.prog = null;
  assert.doesNotThrow(() => s.update(0.016, jogadorEm(10, 20)));
  assert.equal(gruposDaSombra().length, 0);
});

test('recuperar não lança sem o barramento de eventos', () => {
  const s = nova({ cinzas: 3 });
  G.events = null;
  assert.doesNotThrow(() => s.update(0.016, jogadorEm(10, 20)));
  assert.equal(G.prog.cinzas, 3);
});

test('dados inválidos são recusados com mensagem clara', () => {
  assert.throws(() => new Sombra(null), TypeError);
  assert.throws(() => new Sombra({ reino: 'valdoria', x: 'a', z: 1, cinzas: 5 }), TypeError);
  assert.throws(() => new Sombra({ reino: '', x: 1, z: 1, cinzas: 5 }), TypeError);
  assert.throws(() => new Sombra({ reino: 'valdoria', x: 1, z: 1, cinzas: NaN }), TypeError);
  assert.equal(gruposDaSombra().length, 0, 'nada fica na cena');
});

// ---------- sincronizarSombra ----------

test('sincronizarSombra: cria a Sombra que o progresso guarda (continuar um jogo salvo)', () => {
  G.prog.sombra = dados({ cinzas: 120 });
  sincronizarSombra();
  assert.ok(G.sombra instanceof Sombra);
  assert.equal(G.sombra.dados, G.prog.sombra);
  assert.equal(gruposDaSombra().length, 1);
});

test('sincronizarSombra: a mesma Sombra continua; não duplica', () => {
  G.prog.sombra = dados();
  sincronizarSombra();
  const a = G.sombra;
  sincronizarSombra();
  assert.equal(G.sombra, a);
  assert.equal(gruposDaSombra().length, 1);
});

test('sincronizarSombra: uma Sombra nova no progresso troca a antiga (e solta a antiga)', () => {
  G.prog.sombra = dados({ cinzas: 10 });
  sincronizarSombra();
  const velha = G.sombra, espia = mock.method(velha, 'dispose');
  G.prog.sombra = dados({ x: 50, cinzas: 99 });
  sincronizarSombra();
  assert.notEqual(G.sombra, velha);
  assert.equal(espia.mock.callCount(), 1);
  assert.equal(G.sombra.dados.cinzas, 99);
  assert.equal(gruposDaSombra().length, 1);
});

test('sincronizarSombra: sem Sombra no progresso, tira a que sobrou', () => {
  G.prog.sombra = dados();
  sincronizarSombra();
  G.prog.sombra = null;
  sincronizarSombra();
  assert.equal(G.sombra, null);
  assert.equal(gruposDaSombra().length, 0);
});

test('sincronizarSombra: sem progresso, tira a que sobrou e não lança', () => {
  nova();
  G.prog = null;
  assert.doesNotThrow(() => sincronizarSombra());
  assert.equal(G.sombra, null);
  assert.equal(gruposDaSombra().length, 0);
});
