import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { pontoDaLanterna, Lanterna } from '../src/logica/lanterna.js';
import { Eventos } from '../src/logica/eventos.js';

const perto = (a, b, tol = 0.02) => Math.abs(a - b) <= tol;

// ---------------------------------------------------------------- pontoDaLanterna (puro)

test('a 20 m do alvo o ponto fica a 5 m do jogador, na direção dele', () => {
  const saida = { x: 0, z: 0 };
  assert.equal(pontoDaLanterna(0, 0, 20, 0, saida), true);
  assert.ok(perto(saida.x, 5) && perto(saida.z, 0), `(${saida.x}, ${saida.z})`);
});

test('na diagonal o ponto também fica a 5 m do jogador e alinhado com o alvo', () => {
  const saida = { x: 0, z: 0 };
  assert.equal(pontoDaLanterna(10, -4, 10 + 30, -4 + 40, saida), true);   // alvo a 50 m, na direção (3, 4)/5
  assert.ok(perto(saida.x, 10 + 3) && perto(saida.z, -4 + 4), `(${saida.x}, ${saida.z})`);
  assert.ok(perto(Math.hypot(saida.x - 10, saida.z + 4), 5));
});

test('a 7,9 m do alvo devolve false', () => {
  assert.equal(pontoDaLanterna(0, 0, 7.9, 0, { x: 0, z: 0 }), false);
});

test('a 8,1 m devolve true', () => {
  assert.equal(pontoDaLanterna(0, 0, 0, 8.1, { x: 0, z: 0 }), true);
});

test('a exatamente 8 m ainda guia (some só a menos de 8 m)', () => {
  assert.equal(pontoDaLanterna(0, 0, 8, 0, { x: 0, z: 0 }), true);
});

test('alvo no mesmo ponto devolve false, sem NaN', () => {
  const saida = { x: 1, z: 2 };
  assert.equal(pontoDaLanterna(3, 4, 3, 4, saida), false);
  assert.deepEqual(saida, { x: 1, z: 2 }, 'a saída não é tocada quando devolve false');
});

test('coordenada que não é número finito devolve false e não suja a saída', () => {
  const saida = { x: 1, z: 2 };
  assert.equal(pontoDaLanterna(0, 0, NaN, 0, saida), false, 'alvo NaN');
  assert.equal(pontoDaLanterna(0, 0, 0, undefined, saida), false, 'alvo sem z');
  assert.equal(pontoDaLanterna(NaN, 0, 30, 0, saida), false, 'jogador NaN');
  assert.equal(pontoDaLanterna(0, 0, Infinity, 0, saida), false, 'alvo no infinito');
  assert.deepEqual(saida, { x: 1, z: 2 });
});

// ---------------------------------------------------------------- Lanterna (a chama)

function montar(chao = null) {
  const scene = new THREE.Scene();
  const eventos = new Eventos();
  const avisos = [];
  eventos.on('lanterna', (d) => avisos.push(d.acesa));
  const lanterna = new Lanterna(scene, eventos, chao);
  const jogador = { pos: new THREE.Vector3(0, 0, 0) };
  const andar = (alvo, segundos = 1) => { for (let i = 0; i < Math.round(segundos * 60); i++) lanterna.update(1 / 60, jogador, alvo); };
  return { scene, eventos, avisos, lanterna, jogador, andar };
}

test('a Lanterna nasce apagada e o brilho não aparece, mesmo com o alvo longe', () => {
  const { lanterna, andar } = montar();
  assert.equal(lanterna.acesa, false);
  andar({ x: 30, z: 0 });
  assert.equal(lanterna.sprite.visible, false);
});

test('acesa e com o alvo a 20 m, o brilho fica a 5 m do jogador na direção do alvo, à altura do peito', () => {
  const { lanterna, andar } = montar();
  lanterna.acender(true);
  andar({ x: 20, z: 0 });
  const p = lanterna.sprite.position;
  assert.equal(lanterna.sprite.visible, true);
  assert.ok(perto(p.x, 5) && perto(p.z, 0), `(${p.x}, ${p.z})`);
  assert.ok(p.y > 1.2 && p.y < 2.2, `altura ${p.y}`);
});

test('a menos de 8 m do alvo o brilho some', () => {
  const { lanterna, andar } = montar();
  lanterna.acender(true);
  andar({ x: 20, z: 0 });
  assert.equal(lanterna.sprite.visible, true);
  andar({ x: 7, z: 0 }, 2);
  assert.equal(lanterna.sprite.visible, false);
});

test('sem alvo o brilho some', () => {
  const { lanterna, andar } = montar();
  lanterna.acender(true);
  andar({ x: 20, z: 0 });
  andar(null, 2);
  assert.equal(lanterna.sprite.visible, false);
});

test('apagar a Lanterna apaga o brilho', () => {
  const { lanterna, andar } = montar();
  lanterna.acender(true);
  andar({ x: 20, z: 0 });
  lanterna.acender(false);
  andar({ x: 20, z: 0 }, 2);
  assert.equal(lanterna.sprite.visible, false);
});

test('a chama acompanha o jogador: depois de andar 10 m ela está 5 m adiante dele', () => {
  const { lanterna, jogador, andar } = montar();
  lanterna.acender(true);
  andar({ x: 100, z: 0 });
  jogador.pos.x = 10;
  andar({ x: 100, z: 0 }, 2);
  assert.ok(perto(lanterna.sprite.position.x, 15, 0.05), `x = ${lanterna.sprite.position.x}`);
});

test('ao reaparecer a chama nasce já no lugar certo, sem voar do ponto antigo', () => {
  const { lanterna, andar, jogador } = montar();
  lanterna.acender(true);
  andar({ x: 20, z: 0 });                       // a chama está em (5, 0)
  andar({ x: 3, z: 0 }, 2);                     // chegou: a chama some
  assert.equal(lanterna.sprite.visible, false);
  lanterna.update(1 / 60, jogador, { x: 0, z: 20 });
  const p = lanterna.sprite.position;
  assert.ok(perto(p.x, 0, 0.05) && perto(p.z, 5, 0.05), `(${p.x}, ${p.z})`);
});

test('com a função do chão, o brilho fica acima do terreno à frente', () => {
  const { lanterna, andar } = montar(() => 10);
  lanterna.acender(true);
  andar({ x: 20, z: 0 });
  assert.ok(lanterna.sprite.position.y > 11, `y = ${lanterna.sprite.position.y}`);
});

test('acender emite lanterna {acesa} só quando o estado muda', () => {
  const { lanterna, avisos } = montar();
  lanterna.acender(true);
  lanterna.acender(true);
  lanterna.acender(false);
  lanterna.acender(false);
  assert.deepEqual(avisos, [true, false]);
});

test('um quadro de duração zero não deixa NaN na posição', () => {
  const { lanterna, jogador } = montar();
  lanterna.acender(true);
  lanterna.update(0, jogador, { x: 20, z: 0 });
  lanterna.update(1 / 60, jogador, { x: 20, z: 0 });
  lanterna.update(0, jogador, { x: 20, z: 0 });
  const p = lanterna.sprite.position;
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
});

test('dispose tira o brilho da cena', () => {
  const { scene, lanterna } = montar();
  assert.ok(scene.children.includes(lanterna.sprite));
  lanterna.dispose();
  assert.ok(!scene.children.includes(lanterna.sprite));
});

// ---------------------------------------------------------------- a chama numa cena (fixar)

// um ponto vivo falso: `onde(saida)` põe o ponto em `saida` e devolve se há ponto
const pontoFixo = (x, y, z) => { const p = { x, y, z, ha: true }; p.onde = (s) => { if (!p.ha) return false; s.x = p.x; s.y = p.y; s.z = p.z; return true; }; return p; };

test('fixar: acesa, a chama aparece exatamente no ponto da cena (sem alvo nem objetivo) e some quando a cena a solta', () => {
  const { lanterna, andar } = montar();
  lanterna.acender(true);
  lanterna.fixar(pontoFixo(3, 1.2, -2).onde);
  andar(null, 1);
  const p = lanterna.sprite.position;
  assert.equal(lanterna.sprite.visible, true);
  assert.ok(perto(p.x, 3) && perto(p.z, -2), `(${p.x}, ${p.z})`);
  assert.ok(perto(p.y, 1.2, 0.15), `altura ${p.y}`);                       // o balanço da chama é de 12 cm
  lanterna.fixar(null);
  andar(null, 2);
  assert.equal(lanterna.sprite.visible, false, 'solta, sem alvo, a chama se apaga sozinha');
});

test('fixar: a primeira aparição nasce no ponto (não voa até lá) e depois a chama o acompanha quando ele anda', () => {
  const { lanterna, andar } = montar();
  const ponto = pontoFixo(10, 1.5, 10);
  lanterna.acender(true);
  lanterna.fixar(ponto.onde);
  andar(null, 1 / 60);
  assert.ok(perto(lanterna.sprite.position.x, 10) && perto(lanterna.sprite.position.z, 10), 'nasceu no ponto');
  ponto.x = -4; ponto.y = 2.4; ponto.z = 6;
  andar(null, 2);
  const p = lanterna.sprite.position;
  assert.ok(perto(p.x, -4, 0.05) && perto(p.z, 6, 0.05) && perto(p.y, 2.4, 0.15), `(${p.x}, ${p.y}, ${p.z})`);
});

test('fixar: apagada, a Lanterna não mostra a chama nem consulta o ponto; ponto que some (false) esconde a chama', () => {
  const { lanterna, andar } = montar();
  let consultas = 0;
  const ponto = pontoFixo(1, 1, 1);
  lanterna.fixar((s) => { consultas++; return ponto.onde(s); });
  andar(null, 0.5);
  assert.equal(lanterna.sprite.visible, false);
  assert.equal(consultas, 0, 'apagada: nem consulta');
  lanterna.acender(true);
  andar(null, 0.5);
  assert.equal(lanterna.sprite.visible, true);
  ponto.ha = false;
  andar(null, 2);
  assert.equal(lanterna.sprite.visible, false);
});

test('fixar: o ponto da cena vale mais que o alvo do objetivo, e ao soltar a chama volta a guiar para o alvo', () => {
  const { lanterna, andar } = montar();
  lanterna.acender(true);
  lanterna.fixar(pontoFixo(0, 1.4, -1).onde);
  andar({ x: 30, z: 0 }, 1);
  assert.ok(perto(lanterna.sprite.position.x, 0, 0.05), 'em cena: no ponto, não 5 m adiante');
  lanterna.fixar(null);
  andar({ x: 30, z: 0 }, 2);
  assert.ok(perto(lanterna.sprite.position.x, 5, 0.05), 'solta: 5 m adiante, na direção do alvo');
});

test('fixar: recusa o que não é função nem null; ponto que lança é registrado uma vez e não derruba o quadro', () => {
  const { lanterna, andar } = montar();
  assert.throws(() => lanterna.fixar('aqui'), TypeError);
  assert.throws(() => lanterna.fixar({ x: 1 }), TypeError);
  lanterna.acender(true);
  const m = mock.method(console, 'error', () => {});
  try {
    lanterna.fixar(() => { throw new Error('ponto quebrado'); });
    andar(null, 1);
    assert.equal(lanterna.sprite.visible, false);
    assert.equal(m.mock.callCount(), 1, 'um aviso, não um por quadro');
  } finally { m.mock.restore(); }
});
