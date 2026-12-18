// Marcadores, achatamentos e o carregador de Lugares (src/logica/lugares.js, src/logica/provisorio.js).
// Roda no Node: o mundo é falso (só guarda colisores), salvo nos testes que usam o terreno e as construções reais da Valdoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/state.js';
import { World } from '../src/world.js';
import valdoria, { PLACES } from '../src/realms/valdoria.js';
import { REINOS } from '../src/logica/reinos.js';
import { LUGARES } from '../src/mundo/catalogo.js';
import {
  MARCADORES, TIPOS_DE_MARCADOR, marcador, marcadoresDoReino, achatamentos, aplicarAchatamentos,
  deveMontar, findOpen, Lugares,
} from '../src/logica/lugares.js';
import { PROVISORIOS } from '../src/logica/provisorio.js';
import { limparG } from './_falsos.mjs';

// ---------- peças falsas ----------

// Um mundo que só guarda colisores: é o que o carregador e as peças tocam.
function mundoDeColisores(id = 'valdoria') {
  const colisores = new Set();
  return { id, colisores, height: (x, z) => 3 + x * 0.001 + z * 0.002, addCollider: (c) => colisores.add(c), removeCollider: (c) => colisores.delete(c) };
}

// Um Lugar que conta o que o carregador faz com ele (mesma forma do contrato de ARQUITETURA §9.1).
function lugarFalso(id, reino, x, z, raio, { falhar = false, falharAoDesmontar = false } = {}) {
  const l = {
    id, reino, x, z, raio, montagens: 0, desmontagens: 0, ctx: null, ativo: false,
    montar(ctx) { l.montagens++; if (falhar) throw new Error(`o Lugar ${id} quebrou`); l.ctx = ctx; l.ativo = true; return { de: id }; },
    desmontar() { l.desmontagens++; l.ativo = false; if (falharAoDesmontar) throw new Error(`o desmontar de ${id} quebrou`); },
  };
  return l;
}

// O carregador com um catálogo à escolha; `mundo` é o que `() => G.world` devolveria.
function carregador({ catalogo = [], provisorios = [], mundo = mundoDeColisores() } = {}) {
  const cena = new THREE.Scene();
  const atual = { mundo };
  const lugares = new Lugares({ cena, mundo: () => atual.mundo, catalogo, provisorios });
  return { cena, lugares, atual };
}

// console.error sem poluir a saída dos testes; devolve o que foi avisado
function silenciar(t) {
  const avisos = [];
  t.mock.method(console, 'error', (...a) => avisos.push(a));
  return avisos;
}

// ---------- marcadores ----------

test('os ids dos marcadores são únicos', () => {
  const ids = MARCADORES.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('todo marcador tem x, z numéricos, raio > 0 e tipo válido', () => {
  for (const m of MARCADORES) {
    assert.ok(typeof m.id === 'string' && m.id.length > 0, `id de ${JSON.stringify(m)}`);
    assert.ok(Number.isFinite(m.x) && Number.isFinite(m.z), `${m.id}: x e z`);
    assert.ok(Number.isFinite(m.yaw), `${m.id}: yaw`);
    assert.ok(Number.isFinite(m.raio) && m.raio > 0, `${m.id}: raio`);
    assert.ok(TIPOS_DE_MARCADOR.includes(m.tipo), `${m.id}: tipo "${m.tipo}"`);
  }
});

test('todo marcador pertence a um reino que existe', () => {
  for (const m of MARCADORES) assert.ok(Object.hasOwn(REINOS, m.reino), `${m.id}: reino "${m.reino}"`);
});

test('o tipo bando entra no contrato junto com os do §9.1', () => {
  for (const t of ['vela', 'npc', 'porta', 'bau', 'memoria', 'portal', 'arena', 'cena', 'bando']) assert.ok(TIPOS_DE_MARCADOR.includes(t), t);
});

test('os marcadores do prólogo estão todos lá, no reino certo', () => {
  const valdoria_ = ['ponte', 'praca', 'estaca', 'janelaAveline', 'forja', 'capela', 'tobiasEsconderijo', 'bando1', 'bando2', 'arvoreMorta'];
  for (const id of valdoria_) assert.equal(marcador(id).reino, 'valdoria', id);
  for (const id of ['mesa', 'morte']) assert.equal(marcador(id).reino, 'limbo', id);
  assert.equal(MARCADORES.length, valdoria_.length + 2);
});

test('os tipos e os raios dos marcadores seguem o desenho', () => {
  assert.equal(marcador('praca').tipo, 'arena');
  assert.equal(marcador('praca').raio, 16);
  assert.equal(marcador('janelaAveline').tipo, 'vela');
  assert.equal(marcador('janelaAveline').raio, 2.5);
  assert.equal(marcador('arvoreMorta').raio, 40);
  assert.equal(marcador('bando1').tipo, 'bando');
  assert.equal(marcador('bando2').tipo, 'bando');
  for (const id of ['forja', 'capela', 'tobiasEsconderijo']) assert.equal(marcador(id).tipo, 'npc', id);
});

test('a estaca fica na praça (a atriz), a praça no centro de Vale-Claro e a janela perto da casa de Aveline', () => {
  const praca = marcador('praca'), estaca = marcador('estaca'), janela = marcador('janelaAveline');
  assert.equal(praca.x, -80); assert.equal(praca.z, 700);          // PLACES.valeClaro
  assert.equal(estaca.x, praca.x); assert.equal(estaca.z, praca.z);
  assert.ok(Math.hypot(janela.x - -95, janela.z - 703) < 6, 'a casa de Aveline fica em (−95, 703)');
});

test('marcadoresDoReino devolve só os marcadores do reino, sempre a mesma lista', () => {
  assert.ok(marcadoresDoReino('valdoria').every((m) => m.reino === 'valdoria'));
  assert.deepEqual(marcadoresDoReino('limbo').map((m) => m.id).sort(), ['mesa', 'morte']);
  assert.equal(marcadoresDoReino('valdoria'), marcadoresDoReino('valdoria'));
  assert.deepEqual(marcadoresDoReino('feeria'), []);
});

test('marcador(id) devolve o marcador e lança um erro em português para um id que não existe', () => {
  assert.equal(marcador('praca').id, 'praca');
  assert.throws(() => marcador('pracaa'), /marcador desconhecido: "pracaa"/);
});

test('os marcadores não podem ser mudados por quem os lê', () => {
  assert.throws(() => { 'use strict'; marcador('praca').x = 0; }, TypeError);
  assert.throws(() => { 'use strict'; MARCADORES.push({}); }, TypeError);
});

// Os pontos de Valdoria têm de ser chão firme e suave (o mesmo critério do findOpen) e estar livres das construções do GPT.
const inclinacao = (x, z) => {
  const gx = (valdoria.height(x + 1, z) - valdoria.height(x - 1, z)) / 2, gz = (valdoria.height(x, z + 1) - valdoria.height(x, z - 1)) / 2;
  return 1 / Math.sqrt(1 + gx * gx + gz * gz);
};

test('os marcadores da Valdoria estão em terra firme, acima da água e fora de encosta', () => {
  for (const m of marcadoresDoReino('valdoria')) {
    assert.ok(valdoria.height(m.x, m.z) >= valdoria.waterLevel + 0.6, `${m.id} está na água ou colado nela`);
    assert.ok(inclinacao(m.x, m.z) >= 0.93, `${m.id} está numa encosta (${inclinacao(m.x, m.z).toFixed(3)})`);
  }
});

test('os marcadores do povoado e da ponte estão livres das construções de Vale-Claro e da ponte', () => {
  const mundo = Object.assign(Object.create(World.prototype), { cell: 8, colliders: new Map(), def: valdoria });
  const grupo = new THREE.Group();
  for (const [x0, z0] of [[-128, 384], [-128, 512], [-128, 640]]) valdoria.chunkProps(mundo, { x0, z0, size: 128, colliders: [] }, grupo, 0);
  assert.ok(new Set([...mundo.colliders.values()].flat()).size > 50, 'o povoado deveria ter dezenas de colisores');
  for (const id of ['ponte', 'praca', 'estaca', 'janelaAveline', 'forja', 'capela', 'tobiasEsconderijo']) {
    const m = marcador(id);
    assert.ok(!mundo.resolve({ x: m.x, z: m.z, y: 0 }, 0.45), `${id} está dentro de uma construção`);
  }
  // O miolo da praça fica livre para o duelo (desenho §5.6). Só até uns 8 m: as casas de Aveline e da forja entram na arena de 16 m
  // (medido: o raio livre vai de 8,3 m a 30 m, conforme o ângulo). A estaca ainda não está montada aqui.
  const praca = marcador('praca');
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
    for (const r of [2, 4, 6, 7]) assert.ok(!mundo.resolve({ x: praca.x + Math.sin(a) * r, z: praca.z + Math.cos(a) * r, y: 0 }, 0.45), `miolo ocupado a ${r} m, ângulo ${a.toFixed(2)}`);
  }
});

test('a ponte e a praça ficam a uns 180 m uma da outra (desenho §5.1)', () => {
  const d = Math.hypot(marcador('ponte').x - marcador('praca').x, marcador('ponte').z - marcador('praca').z);
  assert.ok(d > 160 && d < 200, `${d.toFixed(0)} m`);
});

// ---------- achatamentos ----------

test('a praça está nos achatamentos com r 35', () => {
  const praca = marcador('praca');
  const a = achatamentos().find((f) => f.x === praca.x && f.z === praca.z);
  assert.ok(a, 'achatamento da praça');
  assert.equal(a.r, 35);
  assert.equal(a.pad, 12);
});

test('aplicarAchatamentos põe cada achatamento uma só vez, por mais que seja chamada', () => {
  const chamadas = [];
  const adicionar = (...a) => chamadas.push(a);
  aplicarAchatamentos(adicionar);
  aplicarAchatamentos(adicionar);
  assert.deepEqual(chamadas, achatamentos().map((a) => [a.x, a.z, a.r, a.pad]));
});

test('aplicarAchatamentos de verdade é idempotente e não apaga os achatamentos do reino', () => {
  const dentro = (lugar, dx) => [lugar.x + dx, lugar.z];         // o miolo plano de um marco do reino (os que o GPT achatou em valdoria.js)
  const marcos = [dentro(PLACES.pedraFria, 30), dentro(PLACES.fortaleza, 20), dentro(PLACES.circulo, 5), dentro(PLACES.valeClaro, 40)];
  const naBorda = [-80 + 46, 700];                                // no anel de transição do achatamento da praça (35 a 47 m)
  const h = ([x, z]) => valdoria.height(x, z);
  const antes = marcos.map(h);
  aplicarAchatamentos();
  const b1 = h(naBorda);
  aplicarAchatamentos();
  assert.equal(h(naBorda), b1, 'a segunda chamada mexeu no terreno (o achatamento entrou duas vezes)');
  assert.deepEqual(marcos.map(h), antes, 'um achatamento do reino sumiu ou mudou');
  const praca = marcador('praca');
  assert.ok(Math.abs(valdoria.height(praca.x, praca.z) - valdoria.height(praca.x + 20, praca.z)) < 1e-9, 'a praça deveria ser plana');
});

// ---------- histerese ----------

test('deveMontar tem histerese (monta a 119 m, continua montado a 150 m, desmonta a 161 m)', () => {
  assert.equal(deveMontar(false, 119, 0), true);
  assert.equal(deveMontar(false, 121, 0), false);
  assert.equal(deveMontar(false, 150, 0), false, 'desmontado, 150 m ainda é longe');
  assert.equal(deveMontar(true, 150, 0), true);
  assert.equal(deveMontar(true, 159, 0), true);
  assert.equal(deveMontar(true, 161, 0), false);
});

test('deveMontar soma o raio do Lugar às duas distâncias', () => {
  assert.equal(deveMontar(false, 123, 4), true);
  assert.equal(deveMontar(false, 125, 4), false);
  assert.equal(deveMontar(true, 163, 4), true);
  assert.equal(deveMontar(true, 165, 4), false);
});

// ---------- findOpen ----------

function mundoDeChao({ agua = () => false, ingreme = () => false, bloqueado = () => false } = {}) {
  return {
    def: { waterLevel: 0 },
    height: (x, z) => (agua(x, z) ? 0.3 : 5),
    normalAt: (x, z, out) => out.set(0, ingreme(x, z) ? 0.5 : 1, 0),
    resolve: (v) => bloqueado(v.x, v.z),
  };
}

test('findOpen devolve o próprio ponto quando ele está livre', (t) => {
  t.after(limparG);
  G.world = mundoDeChao();
  assert.deepEqual(findOpen(10, 20, 1, 50), { x: 10, z: 20 });
});

test('findOpen pula a água, a encosta e o que tem colisor, em espiral', (t) => {
  t.after(limparG);
  const distancia = (mundo) => { G.world = mundo; const a = findOpen(0, 0, 1, 50); return Math.hypot(a.x, a.z); };
  const agua = distancia(mundoDeChao({ agua: (x, z) => Math.hypot(x, z) < 6 }));
  assert.ok(agua >= 10 - 1e-9 && agua < 11, `a água de 6 m empurra o ponto para o anel de 10 m (${agua})`);
  const encosta = distancia(mundoDeChao({ ingreme: (x, z) => Math.hypot(x, z) < 6 }));
  assert.ok(encosta >= 10 - 1e-9 && encosta < 11, `a encosta de 6 m empurra o ponto para o anel de 10 m (${encosta})`);
  const colisor = distancia(mundoDeChao({ bloqueado: (x, z) => Math.hypot(x, z) < 3 }));
  assert.ok(colisor >= 5 - 1e-9 && colisor < 6, `o colisor de 3 m empurra o ponto para o anel de 5 m (${colisor})`);
});

test('findOpen sem nenhum ponto bom devolve o ponto pedido', (t) => {
  t.after(limparG);
  G.world = mundoDeChao({ ingreme: () => true });
  assert.deepEqual(findOpen(12, -7, 1, 20), { x: 12, z: -7 });
  G.world = mundoDeChao({ agua: () => true });
  assert.deepEqual(findOpen(12, -7, 1, 20), { x: 12, z: -7 });
});

test('findOpen sem mundo devolve o ponto pedido, sem lançar', (t) => {
  t.after(limparG);
  G.world = null;
  assert.deepEqual(findOpen(3, 4, 1, 20), { x: 3, z: 4 });
});

test('findOpen é determinístico', (t) => {
  t.after(limparG);
  G.world = mundoDeChao({ agua: (x, z) => Math.hypot(x - 3, z) < 8 });
  assert.deepEqual(findOpen(3, 0, 1, 60), findOpen(3, 0, 1, 60));
});

// ---------- o carregador de Lugares ----------

test('monta o Lugar do reino quando o jogador chega perto e só desmonta bem longe (histerese)', () => {
  const a = lugarFalso('a', 'valdoria', 100, 0, 4);
  const { lugares } = carregador({ catalogo: [a] });
  lugares.update(0, 0);                                          // 100 m: dentro dos 124 m
  assert.equal(a.montagens, 1);
  assert.deepEqual(lugares.montados(), ['a']);
  lugares.update(-50, 0);                                        // 150 m: ainda montado (vai até 164 m)
  assert.equal(a.desmontagens, 0);
  lugares.update(-70, 0);                                        // 170 m: longe
  assert.equal(a.desmontagens, 1);
  assert.deepEqual(lugares.montados(), []);
  lugares.update(-30, 0);                                        // 130 m: desmontado, ainda fora dos 124 m
  assert.equal(a.montagens, 1);
  lugares.update(-20, 0);                                        // 120 m
  assert.equal(a.montagens, 2);
});

test('não monta o Lugar de outro reino', () => {
  const feeria = lugarFalso('f', 'feeria', 0, 0, 4), limbo = lugarFalso('l', 'limbo', 0, 0, 4);
  const { lugares } = carregador({ catalogo: [feeria, limbo] });
  lugares.update(0, 0);
  assert.equal(feeria.montagens + limbo.montagens, 0);
});

test('dá ao Lugar { world, grupo, marcadores, altura } no contrato do §9.1', () => {
  const mundo = mundoDeColisores();
  const a = lugarFalso('a', 'valdoria', 0, 0, 4);
  const { lugares, cena } = carregador({ catalogo: [a], mundo });
  lugares.update(0, 0);
  const { world, grupo, marcadores, altura } = a.ctx;
  assert.equal(world, mundo);
  assert.ok(grupo instanceof THREE.Group && grupo.parent === cena, 'o grupo já está na cena');
  assert.equal(marcadores, marcadoresDoReino('valdoria'));
  assert.equal(altura(10, 20), mundo.height(10, 20));
});

test('o marcador do mesmo id diz onde o Lugar está (o do Lugar é só o padrão)', () => {
  const praca = marcador('estaca');
  const a = lugarFalso('estaca', 'valdoria', 9999, 9999, 4);
  const { lugares } = carregador({ catalogo: [a] });
  lugares.update(praca.x, praca.z + 100);
  assert.equal(a.montagens, 1, 'monta a 100 m do marcador, mesmo com o x e z próprios do Lugar a milhares de metros');
  lugares.update(0, 0);
  assert.equal(a.desmontagens, 1);
});

test('a peça provisória só entra quando o catálogo não tem o Lugar', () => {
  const dele = lugarFalso('estaca', 'valdoria', 0, 0, 4), minha = lugarFalso('estaca', 'valdoria', 0, 0, 4);
  const p = marcador('estaca');
  const sem = carregador({ catalogo: [], provisorios: [minha] });
  sem.lugares.update(p.x, p.z);
  assert.equal(minha.montagens, 1);
  const reserva = lugarFalso('estaca', 'valdoria', 0, 0, 4);
  const com = carregador({ catalogo: [dele], provisorios: [reserva] });
  com.lugares.update(p.x, p.z);
  assert.equal(dele.montagens, 1);
  assert.equal(reserva.montagens, 0, 'a peça provisória foi montada por cima do Lugar do GPT');
  assert.deepEqual(com.lugares.montados(), ['estaca']);
});

test('um Lugar que lança ao montar cai na peça provisória, avisa e não tenta de novo a cada quadro', (t) => {
  const avisos = silenciar(t);
  const dele = lugarFalso('estaca', 'valdoria', 0, 0, 4, { falhar: true }), minha = lugarFalso('estaca', 'valdoria', 0, 0, 4);
  const { lugares } = carregador({ catalogo: [dele], provisorios: [minha] });
  const p = marcador('estaca');
  for (let i = 0; i < 5; i++) lugares.update(p.x, p.z);
  assert.equal(dele.montagens, 1, 'tentou o Lugar do GPT uma vez');
  assert.equal(minha.montagens, 1, 'e ficou com a peça provisória');
  assert.deepEqual(lugares.montados(), ['estaca']);
  assert.ok(avisos.some((a) => /\[lugares\]/.test(String(a[0])) && /estaca/.test(String(a[0]))), 'avisou, com o id do Lugar');
  lugares.update(p.x + 500, p.z);                                // some de vista: a peça provisória sai
  assert.equal(minha.desmontagens, 1);
});

test('sem peça provisória, o Lugar que lança fica de fora sem derrubar o jogo, e tenta de novo depois que o jogador volta', (t) => {
  silenciar(t);
  const dele = lugarFalso('mesa', 'limbo', 0, 0, 5, { falhar: true });
  const { lugares } = carregador({ catalogo: [dele], mundo: mundoDeColisores('limbo') });
  assert.doesNotThrow(() => { for (let i = 0; i < 4; i++) lugares.update(0, 0); });
  assert.equal(dele.montagens, 1, 'não insiste a cada quadro');
  assert.deepEqual(lugares.montados(), []);
  lugares.update(0, 300);                                        // vai embora
  lugares.update(0, 0);                                          // volta: nova tentativa
  assert.equal(dele.montagens, 2);
});

test('um Lugar que montou pela metade e lançou é desmontado antes de usar a reserva', (t) => {
  silenciar(t);
  const dele = lugarFalso('estaca', 'valdoria', 0, 0, 4, { falhar: true });
  const { lugares } = carregador({ catalogo: [dele], provisorios: [lugarFalso('estaca', 'valdoria', 0, 0, 4)] });
  const p = marcador('estaca');
  lugares.update(p.x, p.z);
  assert.equal(dele.desmontagens, 1, 'limpa o que o Lugar deixou ao falhar');
});

test('reiniciar desmonta tudo e deixa montar de novo', () => {
  const a = lugarFalso('a', 'valdoria', 0, 0, 4), b = lugarFalso('b', 'valdoria', 10, 0, 4);
  const { lugares } = carregador({ catalogo: [a, b] });
  lugares.update(0, 0);
  assert.deepEqual(lugares.montados().sort(), ['a', 'b']);
  lugares.reiniciar();
  assert.deepEqual(lugares.montados(), []);
  assert.equal(a.desmontagens + b.desmontagens, 2);
  lugares.reiniciar();                                           // de novo: nada a desmontar
  assert.equal(a.desmontagens + b.desmontagens, 2);
  lugares.update(0, 0);
  assert.equal(a.montagens + b.montagens, 4);
});

test('reiniciar leva também o que um Lugar deixou para trás na cena: a peça dele não pode aparecer no reino seguinte', () => {
  const sujo = lugarFalso('sujo', 'valdoria', 0, 0, 4);
  const montar = sujo.montar;
  sujo.montar = (ctx) => { ctx.grupo.add(new THREE.Group()); return montar(ctx); };    // põe uma peça na cena e nunca a tira em desmontar
  const { lugares, cena } = carregador({ catalogo: [sujo] });
  lugares.update(0, 0);
  assert.equal(lugares.grupo.children.length, 1);
  lugares.reiniciar();
  assert.equal(lugares.grupo.children.length, 0);
  assert.ok(cena.children.includes(lugares.grupo), 'o grupo dos Lugares continua na cena');
});

test('quando o mundo é outro (troca de reino, travessia de Portais), o que estava montado sai e o do reino novo entra', () => {
  const a = lugarFalso('a', 'valdoria', 0, 0, 4), l = lugarFalso('l', 'limbo', 0, 0, 5);
  const { lugares, atual } = carregador({ catalogo: [a, l] });
  lugares.update(0, 0);
  assert.deepEqual(lugares.montados(), ['a']);
  atual.mundo = mundoDeColisores('limbo');
  lugares.update(0, 0);
  assert.equal(a.desmontagens, 1);
  assert.deepEqual(lugares.montados(), ['l']);
  atual.mundo = mundoDeColisores('feeria');                      // um reino sem Lugares
  lugares.update(0, 0);
  assert.equal(l.desmontagens, 1);
  assert.deepEqual(lugares.montados(), []);
  atual.mundo = null;                                            // sem mundo: não lança
  assert.doesNotThrow(() => lugares.update(0, 0));
});

test('objetosDe devolve o que o Lugar deu em montar, e null se não está montado', () => {
  const a = lugarFalso('a', 'valdoria', 0, 0, 4);
  const { lugares } = carregador({ catalogo: [a] });
  assert.equal(lugares.objetosDe('a'), null);
  lugares.update(0, 0);
  assert.deepEqual(lugares.objetosDe('a'), { de: 'a' });
  assert.equal(lugares.objetosDe('nao-existe'), null);
  lugares.update(0, 900);
  assert.equal(lugares.objetosDe('a'), null);
});

test('um desmontar que lança não derruba o carregador nem deixa o Lugar marcado como montado', (t) => {
  const avisos = silenciar(t);
  const a = lugarFalso('a', 'valdoria', 0, 0, 4, { falharAoDesmontar: true });
  const { lugares } = carregador({ catalogo: [a] });
  lugares.update(0, 0);
  assert.doesNotThrow(() => lugares.update(0, 900));
  assert.deepEqual(lugares.montados(), []);
  assert.ok(avisos.length >= 1);
  lugares.update(0, 0);
  assert.equal(a.montagens, 2, 'monta de novo na volta');
});

test('quem lê o catálogo do GPT: todo Lugar tem id, reino, raio, montar e desmontar', () => {
  assert.ok(LUGARES.length >= 2);
  for (const l of LUGARES) {
    assert.ok(typeof l.id === 'string' && typeof l.reino === 'string', `${l.id}`);
    assert.ok(Number.isFinite(l.raio) && l.raio > 0, `${l.id}: raio`);
    assert.equal(typeof l.montar, 'function', `${l.id}: montar`);
    assert.equal(typeof l.desmontar, 'function', `${l.id}: desmontar`);
  }
});

// ---------- o catálogo de verdade (o do GPT), com colisores de verdade ----------

function mundoReal(id) {
  return Object.assign(Object.create(World.prototype), { id, cell: 8, colliders: new Map(), def: id === 'valdoria' ? valdoria : REINOS[id], height: () => 2 });
}
const contar = (m) => new Set([...m.colliders.values()].flat()).size;

test('a estaca do GPT monta na praça, e depois de se afastar 300 m e voltar não sobra colisor nenhum', () => {
  const mundo = mundoReal('valdoria');
  const { lugares, cena } = carregador({ catalogo: LUGARES, mundo });
  const praca = marcador('praca');
  lugares.update(praca.x, praca.z + 30);
  assert.deepEqual(lugares.montados(), ['estaca']);
  const noMeio = contar(mundo);
  assert.ok(noMeio >= 1, 'a estaca tem colisor');
  assert.ok(cena.getObjectByName('estaca'), 'e está na cena');
  lugares.update(praca.x, praca.z + 330);
  assert.equal(contar(mundo), 0, 'colisor deixado para trás');
  assert.equal(cena.getObjectByName('estaca'), undefined, 'peça deixada na cena');
  lugares.update(praca.x, praca.z + 30);
  assert.equal(contar(mundo), noMeio, 'a volta monta a mesma coisa, sem acumular');
  for (let i = 0; i < 3; i++) { lugares.update(praca.x, praca.z + 400); lugares.update(praca.x, praca.z + 10); }
  assert.equal(contar(mundo), noMeio);
});

test('a mesa do GPT monta no Limbo com a Lanterna, e reiniciar não deixa colisor', () => {
  const mundo = mundoReal('limbo');
  const { lugares } = carregador({ catalogo: LUGARES, mundo });
  lugares.update(0, 40);                                         // a chegada do Limbo
  assert.deepEqual(lugares.montados(), ['mesa']);
  assert.equal(contar(mundo), 3, 'a mesa e as duas cadeiras');
  assert.equal(typeof lugares.objetosDe('mesa').lanterna.acender, 'function');
  lugares.reiniciar();
  assert.equal(contar(mundo), 0);
});

// ---------- as peças provisórias (cinza) ----------

function montarProvisorio(id, marcadores, yaw = 0) {
  const peca = PROVISORIOS.find((p) => p.id === id);
  const mundo = mundoDeColisores(peca.reino), grupo = new THREE.Group();
  const objetos = peca.montar({ world: mundo, grupo, marcadores, altura: (x, z) => mundo.height(x, z) });
  return { peca, mundo, grupo, objetos, yaw };
}

test('as peças provisórias são a estaca e a mesa, com id e reino dos Lugares', () => {
  assert.deepEqual(PROVISORIOS.map((p) => [p.id, p.reino]).sort(), [['estaca', 'valdoria'], ['mesa', 'limbo']]);
  for (const p of PROVISORIOS) {
    assert.equal(p.provisorio, true);
    assert.equal(typeof p.montar, 'function');
    assert.equal(typeof p.desmontar, 'function');
    assert.ok(p.raio > 0);
  }
});

test('a estaca provisória é um cilindro cinza de 0,15 m por 3 m, 64 cm atrás do marcador, com um colisor', () => {
  const { peca, mundo, grupo } = montarProvisorio('estaca', [{ id: 'estaca', x: 10, z: 20, yaw: 0 }]);
  assert.equal(grupo.children.length, 1);
  const raiz = grupo.children[0];
  assert.match(raiz.name, /estaca/);
  let cilindro = null;
  raiz.traverse((o) => { if (o.isMesh && o.geometry.type === 'CylinderGeometry') cilindro = o; });
  assert.ok(cilindro, 'um cilindro');
  assert.equal(cilindro.geometry.parameters.radiusTop, 0.15);
  assert.equal(cilindro.geometry.parameters.height, 3);
  assert.equal(raiz.position.y, mundo.height(10, 20));
  assert.equal(mundo.colisores.size, 1);
  const [c] = [...mundo.colisores];
  assert.ok(Math.abs(c.x - 10) < 1e-9 && Math.abs(c.z - 19.36) < 1e-9, `colisor em (${c.x}, ${c.z})`);
  peca.desmontar();
});

test('a estaca provisória acompanha o giro do marcador', () => {
  const { peca, mundo } = montarProvisorio('estaca', [{ id: 'estaca', x: 0, z: 0, yaw: Math.PI / 2 }]);
  const [c] = [...mundo.colisores];
  assert.ok(Math.abs(c.x - -0.64) < 1e-9 && Math.abs(c.z) < 1e-9, `colisor em (${c.x}, ${c.z})`);
  peca.desmontar();
});

test('sem marcador, a peça provisória usa o ponto dela', () => {
  const { peca, mundo, grupo } = montarProvisorio('estaca', []);
  assert.equal(grupo.children[0].position.x, peca.x);
  assert.equal(grupo.children[0].position.z, peca.z);
  assert.equal(mundo.colisores.size, 1);
  peca.desmontar();
});

test('desmontar leva embora o grupo, o colisor, as geometrias e os materiais, e pode ser repetido', () => {
  for (const id of ['estaca', 'mesa']) {
    const { peca, mundo, grupo } = montarProvisorio(id, [{ id, x: 0, z: 0, yaw: 0.4 }]);
    const recursos = new Set();
    grupo.traverse((o) => { if (o.isMesh) { recursos.add(o.geometry); recursos.add(o.material); } });
    for (const r of [...recursos]) r.addEventListener('dispose', () => recursos.delete(r));
    assert.ok(recursos.size >= 2, id);
    peca.desmontar();
    peca.desmontar();
    assert.equal(grupo.children.length, 0, `${id}: grupo`);
    assert.equal(mundo.colisores.size, 0, `${id}: colisores`);
    assert.equal(recursos.size, 0, `${id}: recursos sem dispose`);
  }
});

test('a mesa provisória tem a mesa e duas cadeiras com colisor, e o lado +Z livre para o cavaleiro', () => {
  const { peca, mundo } = montarProvisorio('mesa', [{ id: 'mesa', x: 0, z: 0, yaw: 0 }]);
  assert.equal(mundo.colisores.size, 3);
  const cs = [...mundo.colisores];
  const mesa = cs.find((c) => Math.hypot(c.x, c.z) < 1e-9);
  assert.ok(mesa, 'a mesa no marcador');
  const cadeiras = cs.filter((c) => c !== mesa).map((c) => c.x).sort((a, b) => a - b);
  assert.ok(cadeiras[0] < -1 && cadeiras[1] > 1, 'cadeiras dos dois lados');
  for (const c of cs) assert.ok(!(c.z > 1.5 && Math.abs(c.x) < 1), 'nada bloqueia o acesso pelo lado +Z');
  peca.desmontar();
});

test('a peça provisória dá um objetos vazio (sem Lanterna): quem usa a mesa trata a falta dela', () => {
  const { objetos, peca } = montarProvisorio('mesa', [{ id: 'mesa', x: 0, z: 0, yaw: 0 }]);
  assert.equal(objetos.lanterna, undefined);
  peca.desmontar();
});

test('o carregador monta as peças provisórias de verdade quando o catálogo está vazio', () => {
  const mundo = mundoDeColisores('limbo');
  const { lugares } = carregador({ catalogo: [], provisorios: PROVISORIOS, mundo });
  lugares.update(0, 40);
  assert.deepEqual(lugares.montados(), ['mesa']);
  assert.equal(mundo.colisores.size, 3);
  lugares.update(0, 400);
  assert.equal(mundo.colisores.size, 0);
});
