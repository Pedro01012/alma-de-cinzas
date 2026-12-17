// criarModelo (src/modelos/index.js): catálogo do GPT → kit provisório de rig.js → boneco de teste.
// Roda em Node puro: Rig e Animator não precisam de navegador (a etiqueta do boneco, que usa canvas, é conferida no jogo).
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { criarModelo } from '../src/modelos/index.js';
import { kitDe } from '../src/modelos/kit.js';
import { MODELOS } from '../src/modelos/catalogo.js';
import { Rig } from '../src/rig.js';

// estes testes cobrem o caminho do kit e do boneco: esvaziam o catálogo do GPT (que ganha modelos a cada entrega) para não depender do que já foi registrado
MODELOS.length = 0;

const IDS = ['aveline', 'gorthak', 'corvino', 'tobias', 'hilda', 'anselmo', 'morte', 'eremita', 'soldado', 'aldeao', 'aldea', 'silencio', 'nada'];
const MEMBROS = ['root', 'animar', 'piscar', 'ponto', 'descartar'];
const ENCAIXES = ['cabeca', 'peito', 'mao_d', 'mao_e'];

// estado público de uma entidade (ARQUITETURA §9.1)
const entidade = () => ({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, hp: 1, maxHp: 1, alive: true, st: {}, pose: { anim: 'parado', t: 0, dur: 0, golpe: '', fase: 0, olhar: null } });
// roda `seg` segundos de quadros de 1/60 s na animação `anim`, com velocidade `vz` para a frente
function rodar(m, e, anim, seg, vz = 0, ao = null) {
  e.pose.anim = anim; e.vel.set(0, 0, vz);
  for (let i = 0; i < Math.round(seg * 60); i++) { e.pose.t += 1 / 60; m.animar(e, 1 / 60); if (ao) ao(); }
}
const ponto = (m, nome) => m.ponto(nome, new THREE.Vector3());
// quanto um encaixe se mexeu (eixo `eixo`) enquanto a animação rodava
function amplitude(m, nome, anim, seg, vz, eixo = 'z') {
  const e = entidade(); let lo = Infinity, hi = -Infinity;
  rodar(m, e, anim, seg, vz, () => { const v = ponto(m, nome)[eixo]; lo = Math.min(lo, v); hi = Math.max(hi, v); });
  return hi - lo;
}
// avisos em silêncio (e contados) enquanto `fn` roda
function comAvisos(fn) {
  mock.method(console, 'warn', () => {});
  try { fn(console.warn.mock); } finally { console.warn.mock.restore(); }
}

test('kitDe: cada personagem usa o kit do desenho', () => {
  const esperado = { aveline: 'aveline', gorthak: 'gorthak', corvino: 'priest', tobias: 'boy', hilda: 'smith', anselmo: 'priest', morte: 'death', eremita: 'hermit', soldado: 'legion' };
  for (const [id, kit] of Object.entries(esperado)) assert.equal(kitDe(id, 0), kit, id);
});

test('kitDe: aldeão escolhe fisher, smith ou boy pela semente; silencio e desconhecidos não têm kit', () => {
  for (const id of ['aldeao', 'aldea']) assert.deepEqual([0, 1, 2, 3, 4, 5].map((s) => kitDe(id, s)), ['fisher', 'smith', 'boy', 'fisher', 'smith', 'boy'], id);
  assert.equal(kitDe('aldeao', -1), 'boy', 'semente negativa também cai numa das três');
  for (const id of ['silencio', 'nada', 'constructor', 'toString']) assert.equal(kitDe(id, 0), null, id);
});

test('todo id devolve um corpo completo, mesmo o desconhecido', () => comAvisos(() => {
  for (const id of IDS) {
    const m = criarModelo(id, { semente: 1 });
    for (const k of MEMBROS) assert.ok(k in m, `${id}: falta ${k}`);
    assert.ok(m.root instanceof THREE.Object3D, `${id}: root`);
    m.animar(entidade(), 1 / 60); m.piscar(1, 0, 0, 0.1); m.descartar();
  }
}));

test('o modelo do catálogo (do GPT) vem antes do kit', () => {
  const corpoDoGpt = { root: new THREE.Group(), animar() {}, piscar() {}, ponto: () => null, descartar() {} };
  let recebeu = null;
  MODELOS.push({ id: 'aveline', criar: (o) => { recebeu = o; return corpoDoGpt; } });
  try {
    assert.equal(criarModelo('aveline', { escala: 1.2, variante: 2, semente: 9 }), corpoDoGpt);
    assert.deepEqual(recebeu, { escala: 1.2, variante: 2, semente: 9 });
    assert.deepEqual(criarModelo('aveline') && recebeu, { escala: 1, variante: 0, semente: 0 }, 'sem opções: os padrões do contrato');
  } finally { MODELOS.length = 0; }
});

test('modelo do catálogo que lança ou devolve lixo cai para o kit, avisando uma vez', () => comAvisos((avisos) => {
  try {
    MODELOS.push({ id: 'hilda', criar() { throw new Error('quebrou'); } }, { id: 'tobias', criar: () => ({ root: null }) });
    const a = criarModelo('hilda'), b = criarModelo('hilda'), c = criarModelo('tobias');
    for (const m of [a, b, c]) { for (const k of MEMBROS) assert.ok(k in m); assert.ok(m.root instanceof THREE.Object3D); }
    assert.equal(avisos.calls.length, 2, 'um aviso por id (hilda duas vezes avisa uma só)');
    assert.match(String(avisos.calls[0].arguments[0]), /hilda/);
  } finally { MODELOS.length = 0; }
}));

test('id desconhecido vira boneco, avisa uma vez por id e nunca lança', () => comAvisos((avisos) => {
  const a = criarModelo('id-que-nao-existe'), b = criarModelo('id-que-nao-existe'), c = criarModelo('outro-que-nao-existe');
  assert.equal(avisos.calls.length, 2);
  assert.match(String(avisos.calls[0].arguments[0]), /id-que-nao-existe/);
  for (const m of [a, b, c]) for (const k of MEMBROS) assert.ok(k in m);
  assert.notEqual(a.root, b.root, 'cada chamada cria um corpo novo');
}));

test('silencio é um boneco pequeno (escala 0,3) e não avisa', () => comAvisos((avisos) => {
  const s = criarModelo('silencio'), g = criarModelo('silencio', { escala: 2 }), grande = criarModelo('boneco-de-controle');
  assert.equal(avisos.calls.length, 1, 'só o id de controle avisou');
  assert.ok(Math.abs(s.root.scale.x - 0.3) < 1e-9 && Math.abs(g.root.scale.x - 0.6) < 1e-9, 'a escala pedida multiplica os 0,3');
  assert.ok(ponto(s, 'cabeca').y < ponto(grande, 'cabeca').y * 0.4, 'bem menor que o boneco normal');
}));

test('escala do kit: escala 2 dobra o tamanho', () => {
  const um = criarModelo('tobias', { escala: 1 }), dois = criarModelo('tobias', { escala: 2 });
  assert.ok(Math.abs(dois.root.scale.x / um.root.scale.x - 2) < 1e-9);
});

test('ponto devolve o próprio out nos encaixes e null nos outros, no kit e no boneco', () => comAvisos(() => {
  for (const id of ['tobias', 'gorthak', 'boneco-de-ponto']) {
    const m = criarModelo(id), out = new THREE.Vector3();
    for (const nome of ENCAIXES) assert.equal(m.ponto(nome, out), out, `${id}/${nome}`);
    for (const nome of ['boca', 'cauda', 'nada']) assert.equal(m.ponto(nome, out), null, `${id}/${nome}`);
    assert.ok(ponto(m, 'cabeca').y > ponto(m, 'peito').y, `${id}: cabeça acima do peito`);
    assert.ok(ponto(m, 'mao_d').x < 0 && ponto(m, 'mao_e').x > 0, `${id}: a mão direita fica em −X`);
  }
}));

test('mao_d e mao_e são os encaixes das mãos do Rig, não os quadris', () => {
  const m = criarModelo('tobias'), ref = new Rig('boy', { scale: 1 }), v = new THREE.Vector3();
  ref.handR.getWorldPosition(v); assert.ok(ponto(m, 'mao_d').distanceTo(v) < 1e-6, 'mao_d = handR');
  ref.handL.getWorldPosition(v); assert.ok(ponto(m, 'mao_e').distanceTo(v) < 1e-6, 'mao_e = handL');
  ref.j.hR.getWorldPosition(v); assert.ok(ponto(m, 'mao_d').distanceTo(v) > 0.05, 'hR (quadril) estaria noutro lugar');
});

test('os encaixes acompanham a raiz posta pela lógica (posição e giro)', () => {
  const m = criarModelo('hilda'), antes = ponto(m, 'cabeca');
  m.root.position.set(10, 2, -5); m.root.rotation.y = Math.PI / 2;
  const depois = ponto(m, 'cabeca');
  assert.ok(Math.abs(depois.x - 10) < 0.2 && Math.abs(depois.z + 5) < 0.2, 'a cabeça segue a raiz');
  assert.ok(Math.abs(depois.y - (antes.y + 2)) < 1e-6);
});

test('andar e correr balançam os braços; parado e animações sem kit ficam parados', () => {
  const andando = amplitude(criarModelo('tobias', { semente: 1 }), 'mao_d', 'andar', 1, 1.4);
  const correndo = amplitude(criarModelo('tobias', { semente: 1 }), 'mao_d', 'correr', 1, 5);
  const parado = amplitude(criarModelo('tobias', { semente: 1 }), 'mao_d', 'parado', 1, 0);
  assert.ok(andando > 0.1, `andar balança (${andando.toFixed(3)} m)`);
  assert.ok(correndo > andando, `correr balança mais (${correndo.toFixed(3)} > ${andando.toFixed(3)})`);
  assert.ok(parado < 0.03, `parado só respira (${parado.toFixed(3)} m)`);
  const a = criarModelo('tobias', { semente: 3 }), b = criarModelo('tobias', { semente: 3 });
  rodar(a, entidade(), 'golpe', 1, 3); rodar(b, entidade(), 'parado', 1, 0);
  for (const nome of ENCAIXES) assert.ok(ponto(a, nome).distanceTo(ponto(b, nome)) < 1e-6, `golpe com velocidade fica parado (${nome})`);
});

test('a velocidade vem de e.vel no referencial de e.yaw (andar de lado não é andar para a frente)', () => {
  const frente = criarModelo('tobias', { semente: 1 }), eF = entidade();
  const virado = criarModelo('tobias', { semente: 1 }), eV = entidade();
  eV.yaw = Math.PI;                                              // olhando para −Z, mas se movendo para +Z: andando de costas
  const zs = (m, e) => { let lo = Infinity, hi = -Infinity; rodar(m, e, 'andar', 1, 1.4, () => { const z = ponto(m, 'mao_d').z; lo = Math.min(lo, z); hi = Math.max(hi, z); }); return hi - lo; };
  assert.ok(zs(frente, eF) > 0.1);
  assert.ok(Number.isFinite(zs(virado, eV)));
});

test('morrer cai uma vez, morto segura a queda e voltar a parado levanta', () => {
  const m = criarModelo('tobias', { semente: 2 }), e = entidade();
  rodar(m, e, 'parado', 0.2); const emPe = ponto(m, 'cabeca').y;
  rodar(m, e, 'morrer', 1.6); const caido = ponto(m, 'cabeca');
  assert.ok(caido.y < emPe * 0.5, `caiu (${caido.y.toFixed(2)} m contra ${emPe.toFixed(2)} m em pé)`);
  rodar(m, e, 'morto', 1);
  assert.ok(ponto(m, 'cabeca').distanceTo(caido) < 1e-3, 'morto mantém a pose: a queda não recomeça a cada quadro');
  rodar(m, e, 'parado', 1);
  assert.ok(ponto(m, 'cabeca').y > emPe * 0.9, 'saiu da morte: de pé de novo');
});

test('cambalear e atordoado levantam os braços; ao sair, voltam ao normal', () => {
  for (const anim of ['cambalear', 'atordoado']) {
    const m = criarModelo('tobias', { semente: 2 }), e = entidade();
    rodar(m, e, 'parado', 0.2); const antes = ponto(m, 'mao_d');
    rodar(m, e, anim, 0.3);
    assert.ok(ponto(m, 'mao_d').distanceTo(antes) > 0.15, `${anim}: a mão se afastou`);
    rodar(m, e, 'parado', 1);
    assert.ok(ponto(m, 'mao_d').distanceTo(antes) < 0.06, `${anim}: voltou`);
  }
});

test('gorthak (kit com capa) anda sem quebrar e a capa se mexe', () => {
  const m = criarModelo('gorthak', { semente: 1 }), e = entidade();
  m.root.position.set(0, 0, 0);
  rodar(m, e, 'andar', 1, 1.2, () => { m.root.position.z += 1.2 / 60; });
  const capa = [];
  m.root.traverse((o) => { if (o.isMesh && o.frustumCulled === false) capa.push(o); });
  assert.ok(capa.length >= 1, 'a malha da capa é filha da raiz');
  const pos = capa[0].geometry.attributes.position.array;
  assert.ok(pos.every(Number.isFinite), 'a física da capa não gerou NaN');
});

test('piscar acende o emissivo e ele apaga sozinho', () => {
  const m = criarModelo('hilda'), e = entidade(), proprios = [];
  m.root.traverse((o) => { const x = o.material && o.material.emissive; if (x && x.r === 0 && x.g === 0 && x.b === 0) proprios.push(o.material); });
  assert.ok(proprios.length >= 2, 'materiais próprios (metal e pano)');
  const brilho = () => Math.max(...proprios.map((x) => x.emissive.r));
  assert.equal(brilho(), 0);
  m.piscar(1, 0, 0, 0.5); m.animar(e, 0.1);
  assert.ok(brilho() > 0.3, `acendeu (${brilho().toFixed(2)})`);
  rodar(m, e, 'parado', 0.6);
  assert.equal(brilho(), 0, 'apagou depois do tempo pedido');
});

test('o boneco também pisca, cai ao morrer e acompanha a raiz', () => comAvisos(() => {
  const m = criarModelo('boneco-que-cai'), e = entidade();
  const mats = []; m.root.traverse((o) => { if (o.material && o.material.emissive) mats.push(o.material); });
  assert.ok(mats.length >= 1);
  m.piscar(0, 1, 0, 0.4); m.animar(e, 0.1);
  assert.ok(Math.max(...mats.map((x) => x.emissive.g)) > 0.2, 'acendeu');
  const emPe = ponto(m, 'cabeca').y;
  rodar(m, e, 'morrer', 1.5);
  assert.ok(ponto(m, 'cabeca').y < emPe * 0.5, 'o boneco tombou');
  rodar(m, e, 'parado', 1);
  assert.ok(ponto(m, 'cabeca').y > emPe * 0.9, 'e levanta ao sair da morte');
}));

test('descartar libera os materiais próprios (e geometrias do boneco) e é seguro chamar de novo', () => comAvisos(() => {
  const minimo = { tobias: 2, gorthak: 3, 'boneco-a-descartar': 1 };     // kit: metal+pano; gorthak: +capa; boneco: 1
  for (const [id, n] of Object.entries(minimo)) {
    const m = criarModelo(id), liberados = new Set();
    m.root.traverse((o) => {
      for (const mat of [].concat(o.material || [])) mat.addEventListener('dispose', () => liberados.add(mat));
      if (id.startsWith('boneco') && o.geometry) o.geometry.addEventListener('dispose', () => liberados.add(o.geometry));
    });
    m.descartar();
    assert.ok(liberados.size >= n, `${id}: liberou ${liberados.size}, esperava ao menos ${n}`);
    assert.doesNotThrow(() => m.descartar(), `${id}: descartar duas vezes`);
  }
}));
