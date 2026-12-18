// O Limbo provisório (desenho §5.10): chão plano, água rasa preta, céu violeta, sem sol, névoa densa. O desenho de verdade é do GPT;
// estes testes seguram só o contrato que a lógica usa (o `World` lê estes campos) e que o visual provisório não deixa de ser "um Limbo".
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import limbo from '../src/realms/limbo.js';

const hsl = (cor) => cor.getHSL({});

test('o Limbo se chama limbo e é um reino de verdade: id, nome e tamanho para andar uns 100 m', () => {
  assert.equal(limbo.id, 'limbo');
  assert.equal(limbo.name, 'Limbo');
  assert.ok(limbo.size >= 120, `size ${limbo.size} é pouco para andar 100 m sem bater no limite do mundo`);
});

test('o chão é plano a y = -0,25 em qualquer ponto, e a água fica em 0 (rasa, um palmo acima do chão)', () => {
  for (const [x, z] of [[0, 0], [0, 40], [-120.5, 99.1], [87, -143.3]]) assert.equal(limbo.height(x, z), -0.25, `height(${x},${z})`);
  assert.equal(limbo.waterLevel, 0);
});

test('o Limbo não tem vegetação, nem ciclo de dia e noite, nem casas (sem flora e sem chunkProps)', () => {
  assert.equal(limbo.flora, null);
  assert.equal(limbo.dayCycle, false);
  assert.equal(limbo.chunkProps, undefined);
});

test('a água é preta: o fundo e o raso quase sem luz, opaca o bastante para não deixar ver o chão', () => {
  const { deep, shallow, opacity } = limbo.waterStyle;
  assert.ok(hsl(new THREE.Color(deep)).l < 0.06, 'o fundo da água não é preto');
  assert.ok(hsl(new THREE.Color(shallow)).l < 0.1, 'o raso da água não é preto');
  assert.ok(opacity >= 0.85 && opacity <= 1, `opacity ${opacity}`);
});

test('a cor do chão é um cinza-violeta escuro e igual em todo lugar (sem trilha, sem sorteio)', () => {
  const a = new THREE.Color(), b = new THREE.Color();
  const t1 = limbo.color(0, 0, -0.25, 1, a, 64), t2 = limbo.color(73.2, -41.9, -0.25, 1, b, 64);
  assert.equal(t1, 10, 'sem trilha: a distância à trilha é o máximo (10)');
  assert.equal(t2, 10);
  assert.deepEqual(a.toArray(), b.toArray());
  const l = hsl(a).l;
  assert.ok(l > 0.02 && l < 0.35, `luminosidade ${l}: escuro demais ou claro demais`);
});

test('o céu é violeta, sem sol e sem estrelas, com névoa densa', () => {
  const a = limbo.atmo(2.55);
  for (const nome of ['top', 'mid', 'horizon']) {
    const { h, s } = hsl(a[nome]);
    assert.ok(h >= 0.68 && h <= 0.85, `${nome}: matiz ${(h * 360).toFixed(0)}° não é violeta`);
    assert.ok(s > 0.25, `${nome}: saturação ${s}`);
  }
  assert.equal(a.sunInt, 0, 'sem sol: a luz direta é zero');
  assert.equal(a.sunCol.getHex(), 0x000000, 'sem sol: o disco do céu também não aparece');
  assert.equal(a.stars, 0);
  assert.ok(a.fogDen >= 0.01, `fogDen ${a.fogDen}: a névoa não é densa (a de Valdoria é 0,0016)`);
  assert.ok(a.hemiInt > 0.3, 'sem sol, quem ilumina é o céu: a luz ambiente não pode ser zero');
});

test('o céu do Limbo não depende da hora: a mesma atmosfera em qualquer fase', () => {
  const a = limbo.atmo(0.1), b = limbo.atmo(3.9);
  assert.equal(a, b);
  for (const nome of ['sunDir', 'top', 'fogCol']) assert.deepEqual(a[nome].toArray(), b[nome].toArray());
});

test('a atmosfera tem todos os campos que o Lighting.apply lê (a de Valdoria é a referência)', async () => {
  const { atmoAt } = await import('../src/realms/valdoria.js');
  const ref = Object.keys(atmoAt(2.55)).sort();
  assert.deepEqual(Object.keys(limbo.atmo(0)).sort(), ref);
});

test('o ponto de chegada do Limbo fica dentro do mundo e olha para o centro', () => {
  const c = limbo.spawns.chegada;
  assert.ok(Math.abs(c.x) < limbo.size - 8 && Math.abs(c.z) < limbo.size - 8);
  assert.ok(Number.isFinite(c.yaw));
});
