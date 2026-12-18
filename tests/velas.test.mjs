// Velas (src/logica/velas.js): o ponto "[E] Acender a vela / Descansar" e o descanso em si.
// Roda em Node puro: o estado global é falso (tests/_falsos.mjs) e o jogador é um objeto com `recuperar()`.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { escolher } from '../src/logica/interacao.js';
import { registrarVela, acender } from '../src/logica/velas.js';
import { prepararG, limparG } from './_falsos.mjs';

let mundo;
beforeEach(() => { mundo = prepararG(); });
afterEach(() => limparG());

const JANELA = { id: 'janelaAveline', tipo: 'vela', x: -58, z: 716, yaw: 1.2, raio: 2.5, reino: 'valdoria' };
const FORJA = { id: 'forja', tipo: 'vela', x: -90, z: 700, yaw: 0, raio: 2.5, reino: 'valdoria' };
const tick = () => new Promise((r) => setImmediate(r));
// entrada falsa: `e` é a tecla E neste quadro
const entrada = () => { const i = { e: false, hit: (c) => c === 'KeyE' && i.e, ghit: () => false, gdown: () => false }; return i; };
// quem está a 1 m da janela, olhando para ela (a janela fica a +Z do jogador: yaw 0)
const perto = () => { G.player.pos.set(JANELA.x, 0, JANELA.z - 1); G.player.yaw = 0; };

// ---------- registrarVela ----------

test('registrarVela: põe um ponto de interação no lugar da Vela, com o raio do marcador', () => {
  const p = registrarVela(JANELA);
  assert.equal(G.interacao.pontos.length, 1);
  assert.equal(G.interacao.pontos[0], p);
  assert.equal(p.id, 'vela:janelaAveline');
  assert.deepEqual([p.x, p.z, p.raio], [-58, 716, 2.5]);
});

test('registrarVela: sem raio no marcador, o raio é 2,5 m', () => {
  const p = registrarVela({ id: 'v', x: 1, z: 2 });
  assert.equal(p.raio, 2.5);
});

test('registrarVela: o raio que o marcador traz vale, mesmo diferente do padrão', () => {
  assert.equal(registrarVela({ id: 'larga', x: 1, z: 2, raio: 4 }).raio, 4);
  assert.equal(registrarVela({ id: 'estreita', x: 1, z: 2, raio: 1 }).raio, 1);
});

test('registrarVela: o texto é "Acender a vela" até a primeira vez e "Descansar" depois', () => {
  const p = registrarVela(JANELA);
  assert.equal(p.texto(), 'Acender a vela');
  G.prog.velas.push('janelaAveline');
  assert.equal(p.texto(), 'Descansar');
  assert.equal(registrarVela(FORJA).texto(), 'Acender a vela', 'cada Vela tem o seu próprio estado');
});

test('registrarVela: `pode` decide a cada quadro se a Vela está disponível', () => {
  let liberada = false;
  registrarVela(JANELA, { pode: () => liberada });
  perto();
  assert.equal(escolher(G.interacao.pontos, G.player.pos.x, G.player.pos.z, 0), null, 'bloqueada');
  liberada = true;
  assert.ok(escolher(G.interacao.pontos, G.player.pos.x, G.player.pos.z, 0), 'liberada');
});

test('registrarVela: sem `pode` a Vela está sempre disponível', () => {
  registrarVela(JANELA);
  perto();
  assert.ok(escolher(G.interacao.pontos, G.player.pos.x, G.player.pos.z, 0));
});

test('registrarVela: sem progresso (campo de treino) a Vela não funciona', () => {
  registrarVela(JANELA);
  perto();
  G.prog = null;
  assert.equal(escolher(G.interacao.pontos, G.player.pos.x, G.player.pos.z, 0), null);
});

test('registrarVela: uma Vela de outro reino não funciona neste', () => {
  registrarVela({ ...JANELA, reino: 'valdoria' });
  perto();
  G.reino = 'limbo';
  assert.equal(escolher(G.interacao.pontos, G.player.pos.x, G.player.pos.z, 0), null);
  G.reino = 'valdoria';
  assert.ok(escolher(G.interacao.pontos, G.player.pos.x, G.player.pos.z, 0));
});

test('registrarVela: um marcador sem reino vale no reino em que o jogador está', () => {
  registrarVela({ id: 'v', x: 0, z: 1, raio: 3 });
  G.reino = 'limbo';
  assert.ok(escolher(G.interacao.pontos, 0, 0, 0));
});

test('registrarVela: registrar a mesma Vela de novo troca o ponto, não duplica', () => {
  registrarVela(JANELA);
  registrarVela(JANELA);
  assert.equal(G.interacao.pontos.length, 1);
});

test('registrarVela: marcador ou `pode` inválidos são recusados com mensagem clara', () => {
  assert.throws(() => registrarVela(null), TypeError);
  assert.throws(() => registrarVela({ id: '', x: 1, z: 1 }), TypeError);
  assert.throws(() => registrarVela({ id: 'v', x: '1', z: 1 }), TypeError);
  assert.throws(() => registrarVela({ id: 'v', x: 1, z: NaN }), TypeError);
  assert.throws(() => registrarVela(JANELA, { pode: 'sim' }), TypeError);
  assert.equal(G.interacao.pontos.length, 0, 'nada fica registrado');
});

// ---------- acender ----------

test('acender: a primeira Vela libera os 3 frascos, enche o jogador e vira a última Vela', async () => {
  G.prog.elixires = { n: 0, max: 0 };
  const salvou = await acender(JANELA);
  assert.equal(salvou, true, 'devolve o resultado do salvamento');
  assert.deepEqual(G.prog.velas, ['janelaAveline']);
  assert.equal(G.prog.ultimaVela, 'janelaAveline');
  assert.deepEqual(G.prog.elixires, { n: 3, max: 3 });
  assert.equal(mundo.jogador.recuperou, 1, 'vida, estamina e Essência voltam');
});

test('acender: grava o ponto onde Aldren volta (retorno e player.spawn)', async () => {
  await acender(JANELA);
  assert.deepEqual(G.prog.retorno, { reino: 'valdoria', x: -58, z: 716, yaw: 1.2 });
  assert.deepEqual(G.player.spawn, { x: -58, z: 716, yaw: 1.2 });
});

test('acender: marcador sem reino volta no reino de agora; sem yaw, virado para o norte (0)', async () => {
  G.reino = 'limbo';
  await acender({ id: 'v', x: 4, z: 5 });
  assert.deepEqual(G.prog.retorno, { reino: 'limbo', x: 4, z: 5, yaw: 0 });
});

test('acender: avisa vela:acesa {id, primeira: true} na primeira de todas', async () => {
  await acender(JANELA);
  assert.deepEqual(mundo.avisos('vela:acesa'), [{ id: 'janelaAveline', primeira: true }]);
  assert.equal(mundo.avisos('vela:descanso').length, 0);
});

test('acender: outra Vela nova avisa primeira: false e apaga uma runa', async () => {
  await acender(JANELA);
  G.prog.marca = 2;
  await acender(FORJA);
  assert.deepEqual(mundo.avisos('vela:acesa')[1], { id: 'forja', primeira: false });
  assert.equal(G.prog.marca, 1, 'Vela nova alivia uma runa');
  assert.equal(G.prog.ultimaVela, 'forja');
});

test('acender: descansar numa Vela já acesa avisa vela:descanso, enche os frascos e não alivia', async () => {
  await acender(JANELA);
  G.prog.marca = 2; G.prog.elixires.n = 0;
  await acender(JANELA);
  assert.deepEqual(mundo.avisos('vela:descanso'), [{ id: 'janelaAveline' }]);
  assert.equal(mundo.avisos('vela:acesa').length, 1, 'só a primeira vez acende');
  assert.equal(G.prog.elixires.n, 3);
  assert.equal(G.prog.marca, 2, 'descansar não apaga runa');
  assert.deepEqual(G.prog.velas, ['janelaAveline'], 'sem duplicata');
  assert.equal(mundo.jogador.recuperou, 2, 'descansar também recupera');
});

test('acender: descansar numa Vela antiga volta a ser o ponto de retorno', async () => {
  await acender(JANELA);
  await acender(FORJA);
  await acender(JANELA);
  assert.equal(G.prog.ultimaVela, 'janelaAveline');
  assert.deepEqual([G.prog.retorno.x, G.prog.retorno.z], [-58, 716]);
  assert.deepEqual([G.player.spawn.x, G.player.spawn.z], [-58, 716]);
});

test('acender: salva com o motivo "vela", com a Vela já dentro do que foi gravado', async () => {
  await acender(JANELA);
  assert.equal(mundo.saves.length, 1);
  assert.equal(mundo.saves[0].motivo, 'vela');
  assert.equal(mundo.saves[0].prog.ultimaVela, 'janelaAveline');
  assert.deepEqual(mundo.saves[0].prog.elixires, { n: 3, max: 3 });
  assert.deepEqual(mundo.saves[0].prog.retorno, { reino: 'valdoria', x: -58, z: 716, yaw: 1.2 });
});

test('acender: avisa ANTES de salvar, para o que os ouvintes mudam entrar no jogo salvo', async () => {
  // o capítulo "livre" começa quando a primeira Vela acende: a mudança precisa estar no arquivo
  G.events.on('vela:acesa', () => { G.prog.capitulo = 'livre'; });
  await acender(JANELA);
  assert.equal(mundo.saves[0].prog.capitulo, 'livre');
});

test('acender: devolve a promessa do salvamento (o E só volta a valer quando termina)', async () => {
  let terminar;
  G.jogo.salvarAgora = () => new Promise((r) => { terminar = () => r(true); });
  let acabou = false;
  const p = acender(JANELA).then((v) => { acabou = v; });
  await tick();
  assert.equal(acabou, false);
  terminar();
  await p;
  assert.equal(acabou, true);
});

test('acender: sem progresso (campo de treino) não faz nada', async () => {
  G.prog = null;
  assert.equal(await acender(JANELA), false);
  assert.equal(mundo.avisos('vela:acesa').length, 0);
  assert.equal(mundo.saves.length, 0);
  assert.equal(mundo.jogador.recuperou, 0);
  assert.deepEqual(G.player.spawn, { x: 1, z: 2, yaw: 3 }, 'o ponto de renascer não muda');
});

test('acender: marcador inválido lança, antes de mudar qualquer coisa', () => {
  assert.throws(() => acender({ id: 'sem-lugar' }), TypeError);
  assert.throws(() => acender(null), TypeError);
  assert.equal(G.prog.velas.length, 0);
  assert.equal(mundo.saves.length, 0);
});

// ---------- o E de verdade, pelo Interacao ----------

test('E perto da Vela acende uma vez e só volta a valer depois do salvamento', async () => {
  registrarVela(JANELA);
  perto();
  const inp = entrada();
  let terminar;
  G.jogo.salvarAgora = (m) => { mundo.saves.push({ motivo: m }); return new Promise((r) => { terminar = () => r(true); }); };
  G.interacao.update(G.player, inp);
  assert.equal(G.interacao.atual.texto(), 'Acender a vela');
  inp.e = true;
  G.interacao.update(G.player, inp);
  assert.equal(mundo.saves.length, 1);
  assert.deepEqual(G.prog.velas, ['janelaAveline']);
  G.interacao.update(G.player, inp);                       // outro E enquanto grava
  assert.equal(mundo.saves.length, 1, 'não acende de novo no meio do salvamento');
  terminar(); await tick();
  G.interacao.update(G.player, entrada());
  assert.equal(G.interacao.atual.texto(), 'Descansar', 'a dica muda depois da primeira vez');
  inp.e = true;
  G.interacao.update(G.player, inp);
  assert.equal(mundo.saves.length, 2);
  assert.equal(mundo.avisos('vela:descanso').length, 1);
});

test('E antes de a Vela estar liberada (pode falso) não faz nada', () => {
  registrarVela(JANELA, { pode: () => false });
  perto();
  const inp = entrada(); inp.e = true;
  G.interacao.update(G.player, inp);
  assert.equal(G.prog.velas.length, 0);
  assert.equal(mundo.saves.length, 0);
});
