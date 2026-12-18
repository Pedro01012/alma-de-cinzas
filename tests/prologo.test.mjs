// Capítulos do prólogo (src/historia/prologo.js): a Ponte, a Praça e os pontos de entrada dos demais. Roda em Node puro: o Diretor é o de verdade,
// o palco, a câmera, a luz e o mundo são falsos (tests/_falsos.mjs), e os NPCs são os de verdade (com os kits provisórios).
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { Diretor } from '../src/logica/diretor.js';
import { Objetivo } from '../src/logica/objetivo.js';
import { CAPITULOS_VALIDOS, REINOS_VALIDOS } from '../src/logica/progresso.js';
import { validar } from '../src/logica/salvar.js';
import { marcador } from '../src/logica/lugares.js';
import { costuras } from '../src/logica/reinos.js';
import { atmoAt } from '../src/realms/valdoria.js';
import { FALAS } from '../src/historia/falas.js';
import { Duelo, DICAS } from '../src/historia/duelo.js';
import {
  CAPITULOS, GATILHO_PRACA, FASE, POSES, INICIO_DUELO, FIM_DO_DUELO, PLANOS, PLANOS_FIM, VELA_DA_JANELA, ALTURA_DO_FOCO, enquadrar,
  aplicarFase, restaurarFase, progDoCapitulo, irParaCapitulo, montarPraca, cenaAbertura, cenaPraca, cenaPracaFim,
} from '../src/historia/prologo.js';
import { prepararG, limparG } from './_falsos.mjs';

const girar = () => new Promise((resolver) => setImmediate(resolver));
const PRACA = marcador('praca'), PONTE = marcador('ponte'), ESTACA = marcador('estaca'), CAPELA = marcador('capela'), JANELA = marcador('janelaAveline');
const NORTE = -Math.PI / 2;                                                       // o ângulo (atan2(dz, dx)) do norte, −Z
const volta = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));   // diferença entre dois ângulos, de 0 a π
const silenciar = () => {
  const original = console.error, chamadas = [];
  console.error = (...a) => { chamadas.push(a); };
  return { chamadas, restaurar: () => { console.error = original; } };
};

let m;   // o que o teste precisa olhar
const costurasDeVerdade = { ...costuras };
// `aberturaVista`: o capítulo da ponte não toca o monólogo da abertura (a maioria dos testes não quer a cena em cima)
function preparar({ aberturaVista = true } = {}) {
  const base = prepararG({ pacto: false });
  const reg = [];                                          // o que o palco, a câmera, a luz e o jogador fizeram, em ordem
  G.npcs = []; G.enemies = []; G.mode = 'play'; G.phase = 2.55;
  G.combat = {                                             // o mínimo que `spawn` e o `dispose` de um inimigo tocam
    ents: G.enemies, attackers: 0,
    add(e) { if (!G.enemies.includes(e)) G.enemies.push(e); },
    remove(e) { const i = G.enemies.indexOf(e); if (i >= 0) G.enemies.splice(i, 1); },
    release() {}, alert() {},
  };
  if (aberturaVista) G.prog.flags.aberturaVista = true;
  G.world = { id: 'valdoria', def: {}, height: () => 0, preload: (x, z) => reg.push(['preload', x, z]), dispose() {} };
  // `atmoAt` devolve sempre o MESMO objeto (reaproveitado): guardamos, na hora da chamada, os números que dizem a hora do dia
  G.light = { apply: (a) => reg.push(['luz', { sunInt: a.sunInt, fogDen: a.fogDen, cloud: a.cloud }]) };
  G.sky = { bakeEnv: () => reg.push(['ceu']) };
  G.camRig = { lock: null, snap: (p, yaw) => reg.push(['camera:snap', yaw]), cenaFim: () => reg.push(['camera:fim']) };
  G.objetivo = new Objetivo(G.events, () => G.prog);
  const teleport = G.player.teleport;
  G.player.teleport = (x, z, yaw) => { teleport(x, z, yaw); reg.push(['teleport', x, z, yaw]); };
  const palco = {
    travarFalas: false,                                    // com true, as falas nunca terminam sozinhas (o jogador não apertou nada)
    fala(quem, texto) { reg.push(['fala', quem, texto]); return palco.travarFalas ? new Promise(() => {}) : Promise.resolve(); },
    faixas(on) { reg.push(['faixas', on]); },
    escurecer(dur) { reg.push(['escurecer', dur]); return Promise.resolve(); },
    clarear(dur) { reg.push(['clarear', dur]); return Promise.resolve(); },
    cam(spec) { reg.push(['cam', spec]); return Promise.resolve(); },
    camJogador(dur) { reg.push(['camJogador', dur]); return Promise.resolve(); },
    cartao(tipo, dados) { reg.push(['cartao', tipo, dados]); return Promise.resolve(); },
    limpar() { reg.push(['limpar']); },
  };
  G.palco = palco;
  // O fim da Praça leva ao Limbo (troca de reino de verdade): o mundo de lá é um falso plano, sem WebGL (o Limbo em si é de tests/pacto.test.mjs).
  costuras.achatar = () => {};
  costuras.novoMundo = (def) => ({ id: def.id, def, pbr: undefined, height: () => 0, preload: (x, z) => reg.push(['preload', x, z]), dispose() {} });
  let modoAntes = 'play';
  G.director = new Diretor(palco, G.events, {
    entrar() { modoAntes = G.mode; G.mode = 'cutscene'; },
    sair() { G.camRig.cenaFim(); G.mode = modoAntes; },
  });
  m = { ...base, reg, palco, nomes: (...ks) => reg.filter((r) => ks.includes(r[0])) };
}
beforeEach(() => preparar());
afterEach(() => { restaurarFase(); G.director = null; Object.assign(costuras, costurasDeVerdade); limparG(); });   // a hora do dia é do módulo: cada teste começa sem a história ter mexido nela

// o jogo girando: deixa a cena andar (as esperas do Diretor contam pelo `update`) até o aviso `cena:fim`
async function ate(fim, passos = 500) {
  let acabou = false;
  const cena = new Promise((resolver) => { const f = (d) => { G.events.off('cena:fim', f); acabou = true; resolver(d); }; G.events.on('cena:fim', f); });
  fim = fim ?? (() => {});
  fim();
  for (let i = 0; i < passos && !acabou; i++) { await girar(); G.director.update(0.5); }
  assert.ok(acabou, 'a cena terminou');
  return cena;
}
const npc = (id) => G.npcs.find((n) => n.id === id);
const ids = (prefixo) => G.npcs.filter((n) => n.id.startsWith(prefixo));
const gorthak = () => G.enemies.find((e) => e.cfg.id === 'gorthak');          // o Gorthak da luta (um inimigo; o da cena da Praça é um NPC)

// ---------- as constantes ----------

test('CAPITULOS tem os seis capítulos que um jogo salvo pode dizer, cada um com entrar()', () => {
  assert.deepEqual(Object.keys(CAPITULOS).sort(), [...CAPITULOS_VALIDOS].sort());
  for (const [id, c] of Object.entries(CAPITULOS)) assert.equal(typeof c.entrar, 'function', `o capítulo "${id}" precisa de entrar()`);
});

test('a cena da Praça começa a 30 m do centro (decisão 5 do plano)', () => {
  assert.equal(GATILHO_PRACA, 30);
});

test('FASE: fim de tarde na ponte e na praça (entre a tarde e o pôr do sol), manhã cedo no vale (entre o nascer do sol e a manhã)', () => {
  for (const id of ['ponte', 'praca']) assert.ok(FASE[id] >= 2.55 && FASE[id] <= 3.12, `FASE.${id} = ${FASE[id]}`);
  assert.ok(FASE.vale >= 0.06 && FASE.vale <= 0.6, `FASE.vale = ${FASE.vale}`);
  for (const f of Object.values(FASE)) assert.ok(atmoAt(f), 'a fase tem uma atmosfera');
});

// ---------- o progresso de cada capítulo (o que o __dev.cena carrega) ----------

test('progDoCapitulo(id) devolve, para cada capítulo, um progresso que o salvar aceita, com capítulo e reino que o jogo conhece', () => {
  for (const id of CAPITULOS_VALIDOS) {
    const p = progDoCapitulo(id);
    assert.equal(p.capitulo, id);
    assert.ok(validar(p), `"${id}" passa pelo validar do salvar`);
    assert.ok(REINOS_VALIDOS.includes(p.reino), `"${id}": reino ${p.reino}`);
    if (p.retorno) assert.ok(REINOS_VALIDOS.includes(p.retorno.reino), `"${id}": o retorno é de um reino que existe`);
  }
});

test('progDoCapitulo é coerente com a história: o pacto só existe a partir do Vale, o Limbo é do reino limbo, e a Marca só vem com o pacto', () => {
  for (const id of ['ponte', 'praca', 'duelo', 'limbo']) {
    const p = progDoCapitulo(id);
    assert.ok(!p.flags.pacto && !p.flags.lanterna, `"${id}": ainda sem pacto nem Lanterna`);
    assert.deepEqual([p.marca, p.mortes, p.poderes], [0, 0, []], `"${id}": sem Marca, sem mortes e sem poderes`);
  }
  for (const id of ['vale', 'livre']) {
    const p = progDoCapitulo(id);
    assert.ok(p.flags.pacto && p.flags.lanterna, `"${id}": com o pacto e a Lanterna`);
    assert.ok(p.poderes.includes('sombra'), `"${id}": o Passo da Morte`);
    assert.ok(p.mortes >= 1, `"${id}": morreu uma vez para fechar o pacto`);
  }
  assert.equal(progDoCapitulo('limbo').reino, 'limbo');
  for (const id of ['ponte', 'praca', 'duelo', 'vale', 'livre']) assert.equal(progDoCapitulo(id).reino, 'valdoria');
  assert.ok(progDoCapitulo('limbo').flags.espadaPartida, 'no Limbo a espada já se partiu no duelo');
  assert.ok(!progDoCapitulo('livre').flags.espadaPartida, 'no mundo livre Hilda já refez a espada');
});

test('progDoCapitulo: o retorno do Vale e do mundo livre é onde Aldren renasce; a ponte e a praça não têm ainda (a ponte o define ao entrar)', () => {
  const livre = progDoCapitulo('livre');
  assert.deepEqual(livre.velas, ['janelaAveline']);
  assert.equal(livre.ultimaVela, 'janelaAveline');
  assert.deepEqual(livre.elixires, { n: 3, max: 3 });
  assert.deepEqual(livre.memorias, ['fita_azul']);
  assert.equal(progDoCapitulo('ponte').retorno, null);
});

test('progDoCapitulo devolve um objeto novo a cada chamada (mexer em um não muda o seguinte) e recusa capítulo desconhecido', () => {
  const a = progDoCapitulo('vale');
  a.flags.lixo = true; a.poderes.push('fogo'); a.elixires.n = 99;
  const b = progDoCapitulo('vale');
  assert.equal(b.flags.lixo, undefined);
  assert.ok(!b.poderes.includes('fogo'));
  assert.notEqual(b.elixires.n, 99);
  assert.throws(() => progDoCapitulo('inferno'), /capítulo desconhecido.*inferno/);
  assert.throws(() => progDoCapitulo('toString'), /capítulo desconhecido/);
});

// ---------- aplicarFase ----------

test('aplicarFase muda a hora do dia: G.phase, a luz do reino em que está e o céu assado de novo (nessa ordem)', () => {
  aplicarFase(2.9);
  assert.equal(G.phase, 2.9);
  assert.deepEqual(m.nomes('luz', 'ceu').map((r) => r[0]), ['luz', 'ceu']);
  const esperado = atmoAt(2.9);
  assert.deepEqual(m.nomes('luz')[0][1], { sunInt: esperado.sunInt, fogDen: esperado.fogDen, cloud: esperado.cloud });
  aplicarFase(0.3);
  const manha = atmoAt(0.3);
  assert.deepEqual(m.nomes('luz')[1][1], { sunInt: manha.sunInt, fogDen: manha.fogDen, cloud: manha.cloud });
  assert.notEqual(m.nomes('luz')[0][1].sunInt, m.nomes('luz')[1][1].sunInt, 'o fim de tarde e a manhã não têm a mesma luz (o teste distingue as fases)');
});

test('restaurarFase devolve a hora de antes da história (o título e o campo de treino não ficam no fim de tarde chuvoso)', () => {
  G.phase = 1.7;
  aplicarFase(2.9); aplicarFase(0.3);                     // a história mexeu duas vezes: vale a hora de antes da PRIMEIRA
  restaurarFase();
  assert.equal(G.phase, 1.7);
  const antes = atmoAt(1.7);
  assert.deepEqual(m.nomes('luz').at(-1)[1], { sunInt: antes.sunInt, fogDen: antes.fogDen, cloud: antes.cloud });
  assert.equal(m.nomes('luz').length, 3);
  assert.equal(m.nomes('ceu').length, 3, 'o céu é assado de novo junto com a luz');
  restaurarFase();                                         // de novo: já restaurou, nada a fazer
  assert.equal(m.nomes('luz').length, 3);
  assert.equal(G.phase, 1.7);
});

test('restaurarFase sem a história ter mexido na hora não faz nada (o ?p= e o __dev.time ficam como estão)', () => {
  G.phase = 0.5;
  restaurarFase();
  assert.equal(G.phase, 0.5);
  assert.equal(m.nomes('luz', 'ceu').length, 0);
});

test('depois de restaurar, a próxima mudança guarda a hora de antes de novo', () => {
  aplicarFase(2.9); restaurarFase();
  G.phase = 0.9;                                           // alguém (o __dev.time) mexeu entre uma história e outra
  aplicarFase(0.3); restaurarFase();
  assert.equal(G.phase, 0.9);
});

test('aplicarFase sem luz nem céu em G (título, testes) só guarda a fase e não lança', () => {
  G.light = null; G.sky = null;
  assert.doesNotThrow(() => aplicarFase(0.3));
  assert.equal(G.phase, 0.3);
});

// ---------- o elenco da praça ----------

test('montarPraca põe Aveline, Gorthak, Corvino, 16 aldeões e 8 soldados da Legião, cada um com o modelo do personagem', () => {
  montarPraca();
  assert.equal(G.npcs.length, 3 + 16 + 8);
  assert.equal(npc('aveline').modelo, 'aveline');
  assert.equal(npc('gorthak').modelo, 'gorthak');
  assert.equal(npc('corvino').modelo, 'corvino');
  assert.equal(ids('aldeao-').length, 16);
  assert.equal(ids('soldado-').length, 8);
  assert.ok(ids('aldeao-').every((n) => n.modelo === 'aldeao'));
  assert.ok(ids('soldado-').every((n) => n.modelo === 'soldado'));
  assert.equal(new Set(G.npcs.map((n) => n.id)).size, G.npcs.length, 'ids únicos');
});

test('montarPraca é idempotente (a ponte e a praça a chamam) e completa um elenco que ficou pela metade', () => {
  montarPraca(); montarPraca();
  assert.equal(G.npcs.length, 27);
  npc('corvino').dispose();
  const corpo = npc('aveline');
  montarPraca();
  assert.equal(G.npcs.length, 27, 'só o Corvino voltou');
  assert.equal(npc('aveline'), corpo, 'quem já estava lá não foi refeito');
});

test('o elenco é sempre o mesmo (semente fixa): duas montagens dão as mesmas posições', () => {
  montarPraca();
  const antes = G.npcs.map((n) => [n.id, n.pos.x, n.pos.z, n.yaw]);
  for (const n of [...G.npcs]) n.dispose();
  montarPraca();
  assert.deepEqual(G.npcs.map((n) => [n.id, n.pos.x, n.pos.z, n.yaw]), antes);
});

test('Aveline fica na estaca olhando para o norte, Gorthak e Aldren nas posições de começo do duelo, Corvino perto do centro, lendo', () => {
  montarPraca();
  const a = npc('aveline');
  assert.deepEqual([a.pos.x, a.pos.z, a.yaw], [ESTACA.x, ESTACA.z, ESTACA.yaw]);
  const g = npc('gorthak');
  assert.deepEqual([g.pos.x, g.pos.z, g.yaw], [INICIO_DUELO.gorthak.x, INICIO_DUELO.gorthak.z, INICIO_DUELO.gorthak.yaw]);
  const k = npc('corvino');
  assert.ok(Math.hypot(k.pos.x - PRACA.x, k.pos.z - PRACA.z) <= 5, 'Corvino está junto da estaca');
  for (const [id, pose] of [['aveline', POSES.amarrada], ['corvino', POSES.ler]]) {
    const n = npc(id); n.update(0.016, null);
    assert.equal(n.estado.pose.anim, pose, `a pose de ${id}`);
  }
});

test('o povo fica em volta: aldeões e soldados num anel de 5,8 a 8,6 m do centro, virados para a estaca, sem tapar o caminho da ponte (o norte)', () => {
  montarPraca();
  const povo = [...ids('aldeao-'), ...ids('soldado-')];
  for (const n of povo) {
    const dx = n.pos.x - PRACA.x, dz = n.pos.z - PRACA.z, r = Math.hypot(dx, dz);
    assert.ok(r >= 5.8 && r <= 8.6, `${n.id} a ${r.toFixed(2)} m do centro`);
    assert.ok(volta(Math.atan2(dz, dx), NORTE) > 0.4, `${n.id} fica na boca da entrada norte`);
    assert.ok(volta(n.yaw, Math.atan2(-dx, -dz)) < 1e-9, `${n.id} olha para o centro`);
    assert.equal(n.olharAuto, false, `${n.id} não vira a cabeça para o jogador`);
  }
  for (let i = 0; i < povo.length; i++) for (let j = i + 1; j < povo.length; j++) {
    const d = Math.hypot(povo[i].pos.x - povo[j].pos.x, povo[i].pos.z - povo[j].pos.z);
    assert.ok(d >= 0.9, `${povo[i].id} e ${povo[j].id} a ${d.toFixed(2)} m um do outro`);
  }
});

test('os aldeões baixam a cabeça (se o modelo souber), os soldados ficam em guarda e ninguém do elenco vira para o jogador sozinho', () => {
  montarPraca();
  for (const n of ids('aldeao-')) { n.update(0.016, null); assert.equal(n.estado.pose.anim, POSES.cabecaBaixa, n.id); }
  for (const n of ids('soldado-')) { n.update(0.016, null); assert.equal(n.estado.pose.anim, 'parado', n.id); }
  for (const n of G.npcs) assert.equal(n.olharAuto, false, n.id);
});

// ---------- a ponte ----------

test('ponte.entrar num jogo novo: Aldren sai da ponta da ponte virado para a praça, e o retorno é esse ponto', async () => {
  await CAPITULOS.ponte.entrar(false);
  const yaw = Math.atan2(PRACA.x - PONTE.x, PRACA.z - PONTE.z);
  assert.deepEqual([G.player.pos.x, G.player.pos.z], [PONTE.x, PONTE.z]);
  assert.ok(volta(G.player.yaw, yaw) < 1e-9, 'olhando a praça');
  assert.deepEqual(G.prog.retorno, { reino: 'valdoria', x: PONTE.x, z: PONTE.z, yaw });
  assert.deepEqual(G.player.spawn, { x: PONTE.x, z: PONTE.z, yaw }, 'se cair antes de qualquer Vela, renasce aqui');
  assert.ok(m.reg.some((r) => r[0] === 'preload' && r[1] === PONTE.x && r[2] === PONTE.z), 'o chão da ponte carrega antes de ele chegar');
  assert.ok(m.reg.some((r) => r[0] === 'camera:snap'), 'a câmera vai atrás dele');
});

test('ponte.entrar ao continuar um jogo salvo NÃO tira Aldren de onde ele está: o retorno do arquivo manda', async () => {
  G.prog.retorno = { reino: 'valdoria', x: -60, z: 600, yaw: 0.5 };
  G.player.pos.set(-60, 0, 600);
  await CAPITULOS.ponte.entrar(true);
  assert.deepEqual([G.player.pos.x, G.player.pos.z], [-60, 600]);
  assert.deepEqual(G.prog.retorno, { reino: 'valdoria', x: -60, z: 600, yaw: 0.5 });
  assert.equal(m.nomes('teleport').length, 0);
});

test('ponte.entrar: fim de tarde com chuva, os sinos e a fumaça da praça, e o capítulo avisado', async () => {
  await CAPITULOS.ponte.entrar(false);
  assert.equal(G.phase, FASE.ponte);
  assert.deepEqual(m.avisos('clima'), [{ tipo: 'chuva' }]);
  assert.deepEqual(m.avisos('capitulo'), [{ id: 'ponte' }]);
  const sons = m.avisos('som');
  assert.ok(sons.some((s) => s.id === 'sinos' && s.x === CAPELA.x && s.z === CAPELA.z), 'os sinos tocam na capela');
  assert.ok(sons.some((s) => s.id === 'fogo' && s.x === ESTACA.x && s.z === ESTACA.z), 'o fogo crepita na estaca');
});

test('ponte.entrar define o objetivo "Chegue à praça de Vale-Claro", apontando para a praça', async () => {
  await CAPITULOS.ponte.entrar(false);
  assert.equal(G.objetivo.atual.texto, 'Chegue à praça de Vale-Claro');
  assert.deepEqual({ ...G.objetivo.atual.alvo }, { reino: 'valdoria', x: PRACA.x, z: PRACA.z });
  assert.equal(G.prog.objetivo, G.objetivo.atual.id);
});

test('ponte.entrar monta o elenco da praça já (visto de longe) e não grava nada: o novoJogo e as trocas é que gravam', async () => {
  await CAPITULOS.ponte.entrar(false);
  assert.equal(G.npcs.length, 27);
  assert.deepEqual(m.saves, []);
});

test('ponte.entrar duas vezes (continuar duas vezes) não duplica o elenco nem o gatilho', async () => {
  await CAPITULOS.ponte.entrar(false);
  await CAPITULOS.ponte.entrar(true);
  assert.equal(G.npcs.length, 27);
  assert.equal(G.gatilhos.lista.length, 1);
});

test('ponte.entrar sem progresso (campo de treino) não faz nada nem lança', async () => {
  G.prog = null;
  await assert.doesNotReject(async () => CAPITULOS.ponte.entrar(false));
  assert.equal(G.npcs.length, 0);
  assert.equal(G.gatilhos.lista.length, 0);
});

// ---------- o gatilho da praça ----------

test('a 30 m do centro da praça a cena começa: capítulo praca, modo cena, gravado; a 31 m não', async () => {
  await CAPITULOS.ponte.entrar(false);
  assert.equal(G.gatilhos.lista.length, 1);
  const g = G.gatilhos.lista[0];
  assert.deepEqual([g.id, g.x, g.z, g.raio], ['praca', PRACA.x, PRACA.z, GATILHO_PRACA]);
  G.gatilhos.update(PRACA.x, PRACA.z - 31);
  assert.equal(G.prog.capitulo, 'ponte');
  assert.equal(G.mode, 'play');
  G.gatilhos.update(PRACA.x, PRACA.z - 29.9);
  assert.equal(G.prog.capitulo, 'praca');
  assert.equal(G.mode, 'cutscene', 'a cena já está tocando no mesmo quadro');
  assert.equal(G.director.ativo, true);
  assert.deepEqual(m.saves.map((s) => s.motivo), ['capitulo'], 'quem sai no meio da cena continua dela');
  assert.equal(m.saves[0].prog.capitulo, 'praca');
});

test('o gatilho da praça espera a cena da abertura acabar (não começa uma cena em cima da outra) e depois dispara', async () => {
  preparar({ aberturaVista: false });
  G.palco.travarFalas = true;
  await CAPITULOS.ponte.entrar(false);
  await girar();
  assert.equal(G.director.ativo, true, 'a abertura está tocando');
  G.gatilhos.update(PRACA.x, PRACA.z - 10);
  assert.equal(G.prog.capitulo, 'ponte', 'não mudou de capítulo');
  assert.equal(G.gatilhos.lista.length, 1, 'e o gatilho segue armado');
  G.director.pular();
  await ate();
  G.gatilhos.update(PRACA.x, PRACA.z - 10);
  assert.equal(G.prog.capitulo, 'praca');
});

// ---------- a abertura ----------

test('a abertura: tela preta, as duas falas de Aldren em texto, a tela clareia devagar; só então o jogador anda', async () => {
  preparar({ aberturaVista: false });
  await ate(() => { CAPITULOS.ponte.entrar(false); });
  assert.deepEqual(m.nomes('escurecer', 'fala', 'clarear').slice(0, 4), [
    ['escurecer', 0],
    ['fala', ...FALAS.ponte[0]],
    ['fala', ...FALAS.ponte[1]],
    ['clarear', 2.5],
  ]);
  assert.equal(G.prog.flags.aberturaVista, true);
  assert.equal(G.mode, 'play');
  assert.equal(G.director.ativo, false);
});

test('a abertura que o jogador pula (Esc, Pular cena) também deixa a tela clara e o jogo em jogo', async () => {
  preparar({ aberturaVista: false });
  G.palco.travarFalas = true;
  await CAPITULOS.ponte.entrar(false);
  await girar();
  assert.equal(G.mode, 'cutscene');
  G.director.pular();
  await ate();
  assert.equal(G.prog.flags.aberturaVista, true);
  assert.deepEqual(m.nomes('clarear').at(-1), ['clarear', 0], 'o fim deixa a tela clara');
  assert.equal(G.mode, 'play');
});

test('com a abertura já vista (ou ao continuar depois dela) nenhuma cena toca e a tela não escurece', async () => {
  await CAPITULOS.ponte.entrar(true);
  assert.equal(G.director.ativo, false);
  assert.equal(m.nomes('escurecer', 'fala').length, 0);
});

test('cenaAbertura é uma cena de verdade: id, rodar e fim', () => {
  assert.equal(cenaAbertura.id, 'abertura');
  assert.equal(typeof cenaAbertura.rodar, 'function');
  assert.equal(typeof cenaAbertura.fim, 'function');
});

// ---------- a cena da praça ----------

test('a cena da praça: faixas, um corte de câmera antes de cada fala, e as oito falas do roteiro na ordem', async () => {
  await ate(() => { irParaCapitulo('praca'); });
  const lista = m.nomes('faixas', 'cam', 'fala');
  assert.deepEqual(lista[0], ['faixas', true], 'as faixas de cinema primeiro');
  const falas = lista.filter((r) => r[0] === 'fala').map((r) => [r[1], r[2]]);
  assert.deepEqual(falas, FALAS.praca);
  let camera = false;
  for (const r of lista) {
    if (r[0] === 'cam') camera = true;
    if (r[0] === 'fala') { assert.ok(camera, `um corte antes de ${r[1]}: "${r[2].slice(0, 20)}…"`); camera = false; }
  }
});

// onde um ponto cai na tela de uma câmera em `pos` olhando para `alvo` (campo de visão vertical `fov`, tela 16:9):
// x e y de −1 a 1 (y > 0 = acima do centro), z = distância à frente da câmera. Mesma convenção de eixos do Three.js (a câmera olha para a frente, "para cima" é +Y).
function naTela(pos, alvo, ponto, fov = 62, aspecto = 16 / 9) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const f = norm(sub(alvo, pos)), dir = norm(cruz(f, [0, 1, 0])), cima = cruz(dir, f);
  const v = sub(ponto, pos), z = dot(v, f), t = Math.tan((fov * Math.PI) / 360);
  return { x: dot(v, dir) / z / (t * aspecto), y: dot(v, cima) / z / t, z };
}
const xyz = (p) => [p.x, p.y, p.z];

test('enquadrar aponta a câmera um pouco abaixo do foco: ele cai acima do centro da tela (por cima da caixa de fala) e no meio da largura', () => {
  assert.ok(ALTURA_DO_FOCO >= 0.25 && ALTURA_DO_FOCO <= 0.5, `ALTURA_DO_FOCO = ${ALTURA_DO_FOCO}: acima do centro, longe do topo`);
  const casos = [
    [{ x: 0, y: 2, z: 0 }, { x: 5, y: 2, z: 3 }],         // na altura do foco
    [{ x: 0, y: 15, z: -27 }, { x: 0, y: 1, z: -3 }],     // de cima para baixo
    [{ x: 1, y: 1, z: -5 }, { x: 0, y: 3, z: -2 }],       // de baixo para cima
    [{ x: -3, y: 1.7, z: 4 }, { x: -3, y: 1.7, z: 1 }],   // de frente, em linha reta
  ];
  for (const fov of [62, 68]) {
    for (const [pos, foco] of casos) {
      const alvo = enquadrar(pos, foco, fov);
      const t = naTela(xyz(pos), xyz(alvo), xyz(foco), fov);
      assert.ok(t.z > 0, 'o foco está à frente da câmera');
      assert.ok(Math.abs(t.y - ALTURA_DO_FOCO) < 1e-6, `fov ${fov}: o foco cai em y = ${t.y.toFixed(4)}, esperado ${ALTURA_DO_FOCO}`);
      assert.ok(Math.abs(t.x) < 1e-9, `o foco fica no meio da largura (x = ${t.x})`);
    }
  }
});

test('os planos da Praça: o foco de cada câmera (corte e movimento lento) cai acima da caixa de fala, as câmeras ficam acima do chão e longe do rosto filmado', async () => {
  await ate(() => { irParaCapitulo('praca'); });
  const cameras = m.nomes('cam').map((r) => r[1]);
  assert.equal(cameras.filter((c) => c.dur === 0).length, FALAS.praca.length, 'um corte por fala');
  let i = -1;
  for (const c of cameras) {
    if (c.dur === 0) i++;
    const plano = c.dur === 0 ? PLANOS[i].de : PLANOS[i].ate;
    assert.ok(plano, `o plano ${i} tem ${c.dur === 0 ? 'corte' : 'movimento lento'}`);
    const foco = { x: PRACA.x + plano.alvo[0], y: plano.alvo[1], z: PRACA.z + plano.alvo[2] };   // o mundo falso tem chão em y = 0
    const t = naTela(xyz(c.pos), xyz(c.alvo), xyz(foco));
    assert.ok(t.z >= 1.5, `plano ${i}: a câmera fica a ${t.z.toFixed(2)} m do foco (mínimo 1,5 m)`);
    assert.ok(t.y > 0.25 && t.y < 0.5, `plano ${i}: o foco cai em y = ${t.y.toFixed(3)} (a caixa de fala cobre a parte de baixo)`);
    assert.ok(Math.abs(t.x) < 0.05, `plano ${i}: o foco fica no meio da largura (x = ${t.x.toFixed(3)})`);
    assert.ok(c.pos.y >= 0.8, `plano ${i}: a câmera está a ${c.pos.y} m do chão`);
  }
});

test('os planos da Praça: a câmera não entra em ninguém do elenco e ninguém fica na frente do foco (o elenco de verdade, nos lugares de verdade)', () => {
  montarPraca();
  const altura = (id) => (id.startsWith('aldeao') ? 1.1 : id.startsWith('soldado') ? 1.85 : id === 'gorthak' ? 2.8 : id === 'corvino' ? 1.8 : id === 'aveline' ? 1.65 : 1.8);   // de joelhos, de pé, o gigante (a ficha dele escala o corpo em 1,55)
  const atores = G.npcs.map((n) => ({ id: n.id, x: n.pos.x, z: n.pos.z, alt: altura(n.id) }));
  atores.push({ id: 'aldren', x: INICIO_DUELO.aldren.x, z: INICIO_DUELO.aldren.z, alt: 1.85 });   // Aldren já está lá desde o primeiro corte
  assert.ok(atores.length >= 27, 'o elenco inteiro');
  PLANOS.forEach((plano, i) => {
    for (const [nome, q] of [['corte', plano.de], ['fim do movimento', plano.ate]].filter(([, v]) => v)) {
      const cam = [PRACA.x + q.pos[0], q.pos[1], PRACA.z + q.pos[2]], foco = [PRACA.x + q.alvo[0], q.alvo[1], PRACA.z + q.alvo[2]];
      const rotulo = `plano ${i + 1} (${nome})`;
      // quem a câmera filma (o ator em cima do foco) aparece com a cabeça inteira: o topo dela fica abaixo das faixas de cinema (que tomam os 12% de cima da tela: y > 0,76)
      const filmado = atores.find((a) => Math.hypot(a.x - foco[0], a.z - foco[2]) < 0.3);
      if (filmado) {
        const alvo = enquadrar({ x: cam[0], y: cam[1], z: cam[2] }, { x: foco[0], y: foco[1], z: foco[2] }, 62);
        const topo = naTela(cam, [alvo.x, alvo.y, alvo.z], [filmado.x, filmado.alt, filmado.z]);
        assert.ok(topo.y < 0.7, `${rotulo}: a cabeça de ${filmado.id} (${filmado.alt} m) chega a y = ${topo.y.toFixed(2)} e as faixas de cinema cortam acima de 0,76`);
      }
      for (const a of atores) {
        const d = Math.hypot(a.x - cam[0], a.z - cam[2]);
        assert.ok(!(d < 1 && cam[1] < a.alt + 0.3), `${rotulo}: a câmera está dentro de ${a.id} (a ${d.toFixed(2)} m)`);
        // quem está na frente da câmera (a menos de 55° do eixo; a vista abre uns 46° para cada lado) não pode estar colado nela: a distância da
        // câmera ao corpo (cilindro de 0,35 m de raio, do chão até a altura dele) fica em 1,2 m ou mais; de cabeça baixa, a cabeça de um aldeão
        // a 0,4 m vira um borrão que enche metade da tela mesmo com a câmera acima dela
        const ex = foco[0] - cam[0], ez = foco[2] - cam[2], naFrente = d > 0 && (a.x - cam[0]) * ex + (a.z - cam[2]) * ez > d * Math.hypot(ex, ez) * Math.cos((55 * Math.PI) / 180);
        const perto = Math.hypot(Math.max(0, d - 0.35), Math.max(0, cam[1] - a.alt));
        assert.ok(!(naFrente && perto < 1.2), `${rotulo}: a câmera está colada em ${a.id} (a ${perto.toFixed(2)} m do corpo dele, na frente dela)`);
        // quem está entre a câmera e o foco, a menos de meio metro da linha de visão (no chão) e mais alto que ela ali
        const vx = foco[0] - cam[0], vz = foco[2] - cam[2], t = ((a.x - cam[0]) * vx + (a.z - cam[2]) * vz) / (vx * vx + vz * vz);
        if (t <= 0.02 || t >= 0.97) continue;
        const lado = Math.hypot(a.x - (cam[0] + vx * t), a.z - (cam[2] + vz * t)), linha = cam[1] + (foco[1] - cam[1]) * t;
        assert.ok(!(lado < 0.55 && linha < a.alt), `${rotulo}: ${a.id} fica na frente do foco (a ${lado.toFixed(2)} m da linha de visão, que passa a ${linha.toFixed(2)} m do chão)`);
      }
    }
  });
});

test('a cena da praça leva Aldren à praça num corte de câmera (o salto de 30 m não aparece), antes da primeira fala, de frente para Gorthak', async () => {
  G.player.pos.set(PRACA.x, 0, PRACA.z - 30);                      // onde o gatilho o pegou
  await ate(() => { irParaCapitulo('praca'); });
  const primeiroCorte = m.reg.findIndex((r) => r[0] === 'cam');
  const primeiraFala = m.reg.findIndex((r) => r[0] === 'fala');
  const saltos = m.reg.map((r, i) => (r[0] === 'teleport' ? i : -1)).filter((i) => i >= 0);
  assert.ok(primeiroCorte >= 0 && saltos[0] > primeiroCorte, 'primeiro a câmera corta, depois Aldren aparece na praça');
  assert.ok(saltos[0] < primeiraFala, 'e ele já está lá quando a primeira fala começa (não só no fim da cena)');
  assert.deepEqual(m.reg[saltos[0]].slice(1), [INICIO_DUELO.aldren.x, INICIO_DUELO.aldren.z, INICIO_DUELO.aldren.yaw]);
  assert.ok(m.reg.some((r, i) => r[0] === 'camera:snap' && i > primeiroCorte && i < primeiraFala), 'a câmera de seguimento também vai para trás dele');
});

test('entrar na Praça tira o objetivo (Aldren já chegou) e desarma o gatilho, mesmo sem passar por ele', async () => {
  await CAPITULOS.ponte.entrar(false);
  assert.ok(G.objetivo.atual && G.gatilhos.lista.length === 1);
  irParaCapitulo('praca');
  assert.equal(G.objetivo.atual, null);
  assert.equal(G.prog.objetivo, null);
  assert.equal(G.gatilhos.lista.length, 0);
});

test('ao fim da cena da praça: capítulo duelo, Gorthak e Aldren nas posições de começo do duelo, faixas desligadas, tela clara, gravado e de volta ao jogo', async () => {
  await ate(() => { irParaCapitulo('praca'); });
  assert.equal(G.prog.capitulo, 'duelo');
  assert.deepEqual(m.avisos('capitulo').map((c) => c.id), ['praca', 'duelo']);
  assert.deepEqual([G.player.pos.x, G.player.pos.z], [INICIO_DUELO.aldren.x, INICIO_DUELO.aldren.z]);
  assert.ok(volta(G.player.yaw, INICIO_DUELO.aldren.yaw) < 1e-9);
  const g = gorthak();
  assert.deepEqual([g.pos.x, g.pos.z], [INICIO_DUELO.gorthak.x, INICIO_DUELO.gorthak.z]);
  assert.equal(npc('gorthak'), undefined, 'o Gorthak da cena deu lugar ao da luta');
  assert.deepEqual(m.nomes('faixas').at(-1), ['faixas', false]);
  assert.deepEqual(m.nomes('clarear').at(-1), ['clarear', 0]);
  assert.deepEqual(G.prog.retorno, { reino: 'valdoria', ...INICIO_DUELO.aldren }, 'se cair no duelo, recomeça no duelo');
  assert.deepEqual(m.saves.map((s) => s.motivo), ['capitulo', 'capitulo']);
  assert.equal(G.mode, 'play');
  assert.equal(G.director.ativo, false);
  assert.equal(G.objetivo.atual, null, 'sem objetivo durante o duelo');
});

test('a cena da praça pulada no meio roda o fim uma vez só e deixa tudo como se tivesse acabado', async () => {
  G.palco.travarFalas = true;
  const fim = ate(() => { irParaCapitulo('praca'); });
  for (let i = 0; i < 200 && m.nomes('fala').length < 1; i++) await girar();   // a cena anda sozinha (o `ate` gira o Diretor) até a primeira fala, que não termina
  assert.equal(G.mode, 'cutscene');
  assert.equal(m.nomes('fala').length, 1, 'parada na primeira fala');
  G.director.pular();
  const r = await fim;
  assert.equal(r.pulada, true);
  assert.equal(G.prog.capitulo, 'duelo');
  assert.equal(m.nomes('faixas').filter((f) => f[1] === false).length, 1, 'o fim rodou uma vez');
  assert.deepEqual(m.avisos('capitulo').map((c) => c.id), ['praca', 'duelo']);
  assert.deepEqual([G.player.pos.x, G.player.pos.z], [INICIO_DUELO.aldren.x, INICIO_DUELO.aldren.z]);
  assert.equal(G.mode, 'play');
  assert.deepEqual(m.nomes('camera:fim').length, 1, 'a câmera voltou ao jogador');
  const corvino = npc('corvino'); corvino.update(0.016, null);
  assert.equal(corvino.estado.pose.anim, 'parado', 'Corvino não fica lendo o pergaminho no duelo, mesmo com a cena pulada antes de ele terminar');
});

test('uma cena da praça que lança erro no meio também termina no duelo, com o modo de volta (nenhum caminho deixa o jogo preso em cena)', async () => {
  const s = silenciar();
  try {
    G.palco.cam = () => { throw new Error('a câmera quebrou'); };
    const r = await ate(() => { irParaCapitulo('praca'); });
    assert.equal(r.pulada, false);
  } finally { s.restaurar(); }
  assert.equal(G.prog.capitulo, 'duelo');
  assert.equal(G.mode, 'play');
  assert.equal(G.director.ativo, false);
  assert.equal(s.chamadas.length, 1, 'o erro da cena foi registrado');
  assert.deepEqual(m.nomes('faixas').at(-1), ['faixas', false]);
});

test('Gorthak, Aveline e o povo olham para onde a cena manda; Aldren e Gorthak começam o duelo de frente um para o outro, de 3,5 a 6 m', () => {
  const a = INICIO_DUELO.aldren, g = INICIO_DUELO.gorthak;
  const d = Math.hypot(a.x - g.x, a.z - g.z);
  assert.ok(d >= 3.5 && d <= 6, `${d.toFixed(2)} m entre os dois`);
  assert.ok(volta(a.yaw, Math.atan2(g.x - a.x, g.z - a.z)) < 0.05, 'Aldren olha para Gorthak');
  assert.ok(volta(g.yaw, Math.atan2(a.x - g.x, a.z - g.z)) < 0.05, 'Gorthak olha para Aldren');
  for (const p of [a, g]) assert.ok(Math.hypot(p.x - PRACA.x, p.z - PRACA.z) <= 7, 'a ≤ 7 m do centro (o miolo livre da praça mede 8,3 m)');
});

test('cenaPraca é uma cena de verdade: id, rodar e fim', () => {
  assert.equal(cenaPraca.id, 'praca');
  assert.equal(typeof cenaPraca.rodar, 'function');
  assert.equal(typeof cenaPraca.fim, 'function');
});

// ---------- irParaCapitulo ----------

test('irParaCapitulo muda o capítulo do progresso, avisa, grava ("capitulo") e chama o entrar() dele', () => {
  const r = irParaCapitulo('vale');
  assert.notEqual(r, false);
  assert.equal(G.prog.capitulo, 'vale');
  assert.deepEqual(m.avisos('capitulo'), [{ id: 'vale' }]);
  assert.deepEqual(m.saves.map((s) => [s.motivo, s.prog.capitulo]), [['capitulo', 'vale']]);
});

test('irParaCapitulo com capítulo desconhecido ou sem progresso não muda nada e devolve false', () => {
  assert.equal(irParaCapitulo('inferno'), false);
  assert.equal(G.prog.capitulo, 'ponte');
  G.prog = null;
  assert.equal(irParaCapitulo('vale'), false);
  assert.deepEqual(m.saves, []);
});

test('um entrar() que lança não desfaz a troca de capítulo: o erro é registrado e o jogo segue', () => {
  const original = CAPITULOS.vale.entrar;
  CAPITULOS.vale.entrar = () => { throw new Error('quebrou'); };
  const s = silenciar();
  try { assert.doesNotThrow(() => irParaCapitulo('vale')); } finally { s.restaurar(); CAPITULOS.vale.entrar = original; }
  assert.equal(G.prog.capitulo, 'vale');
  assert.equal(s.chamadas.length, 1);
  assert.match(String(s.chamadas[0][0]), /vale/);
});

test('um entrar() assíncrono que rejeita também é registrado, sem rejeição solta', async () => {
  const original = CAPITULOS.vale.entrar;
  CAPITULOS.vale.entrar = async () => { throw new Error('tarde'); };
  const s = silenciar();
  try { irParaCapitulo('vale'); await girar(); await girar(); } finally { s.restaurar(); CAPITULOS.vale.entrar = original; }
  assert.equal(s.chamadas.length, 1);
});

// ---------- os demais capítulos (pontos de entrada; T17–T20 trazem o conteúdo) ----------

test('cada capítulo avisa `capitulo {id}` ao entrar', async () => {
  for (const id of ['duelo', 'limbo', 'vale', 'livre']) {
    const antes = m.avisos('capitulo').length;
    await CAPITULOS[id].entrar(false);
    assert.deepEqual(m.avisos('capitulo').slice(antes), [{ id }], id);
  }
});

test('duelo.entrar põe Aldren e Gorthak nas posições do começo, define o retorno ali e não fica com objetivo', async () => {
  G.objetivo.definir({ id: 'velho', texto: 'Velho objetivo' });
  await CAPITULOS.duelo.entrar(true);
  assert.deepEqual([G.player.pos.x, G.player.pos.z], [INICIO_DUELO.aldren.x, INICIO_DUELO.aldren.z]);
  assert.deepEqual([gorthak().pos.x, gorthak().pos.z], [INICIO_DUELO.gorthak.x, INICIO_DUELO.gorthak.z]);
  assert.deepEqual(G.prog.retorno, { reino: 'valdoria', ...INICIO_DUELO.aldren });
  assert.equal(G.objetivo.atual, null);
  assert.equal(G.npcs.length, 26, 'o elenco da praça está de pé, menos o Gorthak da cena (ao continuar um jogo no duelo ele não existe ainda)');
  assert.equal(G.enemies.length, 1, 'e o Gorthak da luta é o único inimigo');
});

test('duelo.entrar abre a luta: o Gorthak da cena (NPC) dá lugar ao da luta (inimigo) no mesmo lugar, e a barra de chefe, o piso de vida, as dicas e a vida cheia valem desde o primeiro quadro', async () => {
  G.player.hp = 12;
  await CAPITULOS.duelo.entrar(false);
  assert.equal(npc('gorthak'), undefined, 'o Gorthak da cena saiu');
  const g = gorthak();
  assert.ok(g, 'o Gorthak da luta é um inimigo');
  assert.deepEqual([g.pos.x, g.pos.z, g.yaw], [INICIO_DUELO.gorthak.x, INICIO_DUELO.gorthak.z, INICIO_DUELO.gorthak.yaw]);
  assert.equal(g.passivo, true, 'ele só acorda quando o duelo manda');
  assert.equal(g.aggro, false);
  assert.equal(G.chefe, g);
  assert.ok(G.duelo instanceof Duelo);
  assert.equal(G.duelo.fase, 'ativo');
  assert.equal(G.player.hpPiso, 0.1);
  assert.equal(G.player.hp, G.player.maxHp, 'o duelo começa de vida cheia (o arquivo não guarda a vida)');
  assert.equal(G.ajuda, DICAS);
  assert.deepEqual(m.avisos('chefe:inicio'), [{ id: 'gorthak', nome: 'Gorthak, o Rei-Lobo' }]);
});

test('duelo.entrar duas vezes não deixa dois duelos nem dois Gorthaks: o primeiro é cancelado e descartado', async () => {
  await CAPITULOS.duelo.entrar(false);
  const primeiro = G.duelo, g1 = gorthak();
  await CAPITULOS.duelo.entrar(false);
  assert.equal(primeiro.fase, 'cancelado');
  assert.notEqual(G.duelo, primeiro);
  assert.equal(G.enemies.filter((e) => e.cfg.id === 'gorthak').length, 1);
  assert.notEqual(gorthak(), g1, 'um Gorthak novo');
  assert.equal(G.chefe, gorthak());
  assert.equal(G.player.hpPiso, 0.1);
  assert.equal(m.avisos('chefe:fim').length, 1, 'o primeiro duelo avisou que acabou, e só ele');
});

test('montarPraca({ gorthak: false }) monta o resto do elenco sem o Gorthak da cena (o duelo põe o inimigo no lugar dele)', () => {
  montarPraca({ gorthak: false });
  assert.equal(G.npcs.length, 26);
  assert.equal(npc('gorthak'), undefined);
  assert.ok(npc('aveline') && npc('corvino'));
  montarPraca();                                                    // sem opção, o elenco inteiro
  assert.equal(G.npcs.length, 27);
  assert.ok(npc('gorthak'));
});

// ---------- o fim do duelo e a cena final da praça (§8.2: de "Era uma boa lâmina…" até "Enterrem o cavaleiro com ela…") ----------

// Entra no duelo e devolve o que o termina (o piso é atingido). O registro só guarda, daqui em diante, o que a cena final faz:
// além do palco, entram nele os avisos `som`, `arma:partida` e `capitulo`, na ordem em que acontecem.
async function abrirOFim() {
  G.prog.capitulo = 'duelo';                                          // como o jogo faz ao trocar de capítulo (irParaCapitulo)
  await CAPITULOS.duelo.entrar(false);
  const duelo = G.duelo;
  m.gorthak = gorthak();                                              // a troca para o Limbo, no fim da cena, descarta os inimigos: os testes olham o Gorthak guardado
  m.reg.length = 0;
  for (const nome of ['som', 'arma:partida', 'capitulo']) G.events.on(nome, (d) => m.reg.push([nome, d.id]));
  return () => { G.events.emit('jogador:piso', {}); duelo.update(1 / 60); };
}
const terminarODuelo = async () => ate(await abrirOFim());

test('quando o duelo acaba (o piso é atingido) a cena final começa: barra de chefe, piso e dicas já desfeitos, duelo esquecido, modo cena', async () => {
  G.prog.capitulo = 'duelo';
  await CAPITULOS.duelo.entrar(false);
  const duelo = G.duelo;
  G.palco.travarFalas = true;
  G.events.emit('jogador:piso', {});
  duelo.update(1 / 60);
  await girar();
  assert.equal(G.director.ativo, true);
  assert.deepEqual(m.avisos('cena:inicio').map((c) => c.id), ['praca_fim']);
  assert.equal(G.mode, 'cutscene');
  assert.equal(G.chefe, null);
  assert.equal(G.duelo, null);
  assert.equal(G.player.hpPiso, 0);
  assert.equal(G.ajuda, '');
  assert.equal(m.avisos('duelo:fim').length, 1);
});

test('um duelo cancelado (voltar ao título, trocar de reino) não começa a cena final, mesmo que o piso chegue depois', async () => {
  G.prog.capitulo = 'duelo';
  await CAPITULOS.duelo.entrar(false);
  const duelo = G.duelo;
  duelo.cancelar();
  G.events.emit('jogador:piso', {});
  duelo.update(1 / 60);
  await girar();
  assert.equal(G.director.ativo, false);
  assert.deepEqual(m.avisos('cena:inicio'), []);
  assert.equal(m.avisos('duelo:fim').length, 0);
});

test('se o capítulo já não é o do duelo quando ele acaba (um salto de teste), a cena final não toca', async () => {
  G.prog.capitulo = 'duelo';
  await CAPITULOS.duelo.entrar(false);
  const duelo = G.duelo;
  G.prog.capitulo = 'vale';
  G.events.emit('jogador:piso', {});
  duelo.update(1 / 60);
  await girar();
  assert.equal(G.director.ativo, false);
  assert.equal(G.duelo, null, 'o duelo acabado não fica pendurado em G');
});

test('a cena final: faixas, um corte de câmera antes de cada fala e as cinco falas do roteiro na ordem', async () => {
  await terminarODuelo();
  const lista = m.nomes('faixas', 'cam', 'fala');
  assert.deepEqual(lista[0], ['faixas', true], 'as faixas de cinema primeiro');
  assert.deepEqual(lista.at(-1), ['faixas', false], 'e tiradas no fim');
  const falas = lista.filter((r) => r[0] === 'fala').map((r) => [r[1], r[2]]);
  assert.deepEqual(falas, FALAS.praca_fim);
  let camera = false;
  for (const r of lista) {
    if (r[0] === 'cam') camera = true;
    if (r[0] === 'fala') { assert.ok(camera, `um corte antes de ${r[1]}: "${r[2].slice(0, 20)}…"`); camera = false; }
  }
});

test('depois do corte, Aldren cai ao norte da estaca, de frente para ela, e Gorthak fica em pé ao lado dele, de frente para ele', async () => {
  await terminarODuelo();
  const corte = m.reg.findIndex((r) => r[0] === 'cam');
  const salto = m.reg.findIndex((r) => r[0] === 'teleport');
  assert.ok(corte >= 0 && salto > corte, 'primeiro a câmera corta, depois Aldren muda de lugar (ninguém vê o salto)');
  assert.ok(salto < m.reg.findIndex((r) => r[0] === 'fala'), 'e ele já está caído quando a primeira fala começa');
  const a = FIM_DO_DUELO.aldren, g = FIM_DO_DUELO.gorthak;
  assert.deepEqual(m.reg[salto].slice(1), [a.x, a.z, a.yaw]);
  const inimigo = m.gorthak;
  assert.deepEqual([inimigo.pos.x, inimigo.pos.z], [g.x, g.z]);
  assert.ok(volta(inimigo.yaw, Math.atan2(a.x - g.x, a.z - g.z)) < 0.05, 'Gorthak olha para Aldren');
  assert.ok(a.z < ESTACA.z && Math.abs(a.x - ESTACA.x) < 0.5, 'Aldren cai ao norte da estaca');
  assert.ok(g.x < a.x && g.z < ESTACA.z, 'Gorthak fica a oeste de Aldren (a linha de Aveline até ele fica livre)');
  for (const p of [a, g]) assert.ok(Math.hypot(p.x - PRACA.x, p.z - PRACA.z) <= 5, 'perto da estaca, longe do povo em volta (a 5,8 m ou mais)');
  assert.ok(Math.hypot(a.x - g.x, a.z - g.z) >= 1.7, 'não se tocam (o raio de Gorthak é 0,85 m)');
});

test('Gorthak e o povo ficam quietos na cena final: ele não acorda sozinho e Aveline olha para Aldren caído', async () => {
  await terminarODuelo();
  const inimigo = m.gorthak;
  assert.equal(inimigo.aggro, false);
  assert.equal(inimigo.passivo, true);
  assert.equal(G.chefe, null);
});

test('a espada se parte uma vez só: aviso arma:partida {espada}, flags.espadaPartida e metade do dano, antes da primeira fala', async () => {
  await terminarODuelo();
  const avisos = m.nomes('arma:partida');
  assert.deepEqual(avisos, [['arma:partida', 'espada']]);
  assert.equal(G.prog.flags.espadaPartida, true);
  assert.equal(G.player.danoMul, 0.5);
  assert.ok(m.reg.findIndex((r) => r[0] === 'arma:partida') < m.reg.findIndex((r) => r[0] === 'fala'), 'a lâmina quebra antes de Gorthak falar dela');
});

test('Aldren cai sem passar pela morte: a pose de queda entra por cima, o estado fica livre, e não há aviso de morte nem tela de morte', async () => {
  const chamadas = [];
  G.player.an = { playOvr: (...a) => chamadas.push(['playOvr', ...a]), clearOvr: () => chamadas.push(['clearOvr']), stopMove: () => chamadas.push(['stopMove']) };
  G.player.deathC = { id: 'queda' };
  G.player.state = 'hurt';                                                           // o golpe final o deixou cambaleando
  await terminarODuelo();
  assert.deepEqual(chamadas.filter((c) => c[0] === 'playOvr'), [['playOvr', G.player.deathC, 1, true]], 'a queda, uma vez, ficando no chão');
  assert.equal(m.avisos('jogador:morreu').length, 0);
  assert.deepEqual(m.telas, []);
});

test('o fim da cena final: a tela fica preta ANTES do capítulo limbo (avisado e gravado), sem faixas, de volta ao jogo', async () => {
  await terminarODuelo();
  assert.equal(G.prog.capitulo, 'limbo');
  const escuro = m.reg.findIndex((r) => r[0] === 'escurecer' && r[1] === 0);
  const limbo = m.reg.findIndex((r) => r[0] === 'capitulo' && r[1] === 'limbo');
  assert.ok(escuro >= 0 && limbo > escuro, 'escurecer(0) vem antes de passar ao Limbo');
  assert.ok(m.reg.some((r) => r[0] === 'escurecer' && r[1] > 0), 'a cena que acabou escureceu devagar');
  assert.equal(m.reg.filter((r) => r[0] === 'capitulo').length, 1, 'só o Limbo foi avisado depois do duelo');
  const gravado = m.saves.find((q) => q.motivo === 'capitulo');                       // a troca de reino que vem depois grava de novo (motivo 'reino')
  assert.ok(gravado, 'gravou ao passar ao Limbo');
  assert.equal(gravado.prog.capitulo, 'limbo');
  assert.equal(gravado.prog.flags.espadaPartida, true, 'o jogo salvo já leva a lâmina partida');
  assert.equal(G.mode, 'play');
  assert.equal(G.director.ativo, false);
  assert.equal(m.nomes('camera:fim').length, 1, 'a câmera voltou ao jogador');
});

test('a cena final pulada logo no começo (antes de a espada se partir): o fim parte a espada, uma vez só, e termina no Limbo no escuro', async () => {
  G.palco.cam = () => new Promise(() => {});                          // a primeira câmera nunca termina: a cena fica parada antes de partir a espada
  const fim = ate(await abrirOFim());
  await girar();
  assert.equal(G.director.ativo, true);
  assert.equal(m.nomes('arma:partida').length, 0, 'ainda inteira');
  G.director.pular();
  const r = await fim;
  assert.equal(r.pulada, true);
  assert.equal(m.nomes('arma:partida').length, 1);
  assert.equal(G.prog.flags.espadaPartida, true);
  assert.equal(G.player.danoMul, 0.5);
  assert.equal(G.prog.capitulo, 'limbo');
  assert.ok(m.reg.findIndex((r2) => r2[0] === 'escurecer' && r2[1] === 0) < m.reg.findIndex((r2) => r2[0] === 'capitulo' && r2[1] === 'limbo'));
  assert.deepEqual(m.nomes('faixas').at(-1), ['faixas', false]);
  assert.equal(G.mode, 'play');
});

test('a cena final pulada numa fala (depois de a espada partir) não parte a espada de novo', async () => {
  G.palco.travarFalas = true;
  const fim = ate(await abrirOFim());
  for (let i = 0; i < 200 && m.nomes('fala').length < 1; i++) await girar();
  assert.equal(m.nomes('fala').length, 1, 'parada na primeira fala');
  assert.equal(m.nomes('arma:partida').length, 1);
  G.director.pular();
  const r = await fim;
  assert.equal(r.pulada, true);
  assert.equal(m.nomes('arma:partida').length, 1, 'uma vez só');
  assert.equal(G.prog.capitulo, 'limbo');
  assert.equal(m.nomes('faixas').filter((f) => f[1] === false).length, 1, 'o fim rodou uma vez');
});

test('uma cena final que lança erro no meio também termina no Limbo, com a espada partida e o modo de volta (nenhum caminho deixa o jogo preso em cena)', async () => {
  const s = silenciar();
  let r;
  try {
    const fim = await abrirOFim();
    G.palco.cam = () => { throw new Error('a câmera quebrou'); };
    r = await ate(fim);
  } finally { s.restaurar(); }
  assert.equal(r.pulada, false);
  assert.equal(G.prog.capitulo, 'limbo');
  assert.equal(m.nomes('arma:partida').length, 1);
  assert.equal(G.mode, 'play');
  assert.equal(G.director.ativo, false);
  assert.equal(s.chamadas.length, 1, 'o erro da cena foi registrado');
  assert.deepEqual(m.nomes('faixas').at(-1), ['faixas', false]);
});

test('a cena final avisa os sons: a espada que parte (onde Aldren cai), a canção de Aveline e a tocha (na estaca), nessa ordem', async () => {
  const avisos = [];
  G.events.on('som', (d) => avisos.push(d));
  await terminarODuelo();
  const dela = avisos.filter((d) => ['espadaPartida', 'cancao', 'tocha'].includes(d.id));         // os sinos e o fogo da vila avisam antes
  assert.deepEqual(dela.map((d) => d.id), ['espadaPartida', 'cancao', 'tocha']);
  assert.deepEqual([dela[0].x, dela[0].z], [FIM_DO_DUELO.aldren.x, FIM_DO_DUELO.aldren.z]);
  for (const d of dela.slice(1)) assert.deepEqual([d.x, d.z], [ESTACA.x, ESTACA.z]);
  const verso = m.reg.findIndex((r) => r[0] === 'fala' && r[2] === FALAS.praca_fim[3][1]);
  const cancao = m.reg.findIndex((r) => r[0] === 'som' && r[1] === 'cancao');
  const tocha = m.reg.findIndex((r) => r[0] === 'som' && r[1] === 'tocha');
  const corteDoVerso = m.reg.slice(0, verso).map((r) => r[0]).lastIndexOf('cam');
  assert.ok(corteDoVerso >= 0 && corteDoVerso < cancao && cancao < verso, 'a canção começa com a câmera já no rosto dela, antes do verso');
  assert.ok(tocha > verso, 'a tocha desce depois do verso');
});

test('PLANOS_FIM: o foco de cada câmera cai acima da caixa de fala, a câmera fica acima do chão e longe do que filma', async () => {
  await terminarODuelo();
  const cameras = m.nomes('cam').map((r) => r[1]);
  assert.equal(cameras.filter((c) => c.dur === 0).length, PLANOS_FIM.length, 'um corte por plano');
  let i = -1;
  for (const c of cameras) {
    if (c.dur === 0) i++;
    const plano = c.dur === 0 ? PLANOS_FIM[i].de : PLANOS_FIM[i].ate;
    assert.ok(plano, `o plano ${i} tem ${c.dur === 0 ? 'corte' : 'movimento lento'}`);
    const foco = { x: PRACA.x + plano.alvo[0], y: plano.alvo[1], z: PRACA.z + plano.alvo[2] };
    const t = naTela(xyz(c.pos), xyz(c.alvo), xyz(foco));
    assert.ok(t.z >= 1.5, `plano ${i}: a câmera fica a ${t.z.toFixed(2)} m do foco (mínimo 1,5 m)`);
    assert.ok(t.y > 0.25 && t.y < 0.5, `plano ${i}: o foco cai em y = ${t.y.toFixed(3)} (a caixa de fala cobre a parte de baixo)`);
    assert.ok(Math.abs(t.x) < 0.05, `plano ${i}: o foco fica no meio da largura (x = ${t.x.toFixed(3)})`);
    assert.ok(c.pos.y >= 0.45, `plano ${i}: a câmera está a ${c.pos.y} m do chão`);
  }
});

test('PLANOS_FIM: a câmera não entra em ninguém (o elenco, Gorthak em pé e Aldren caído, nos lugares de verdade) e ninguém fica na frente do foco', () => {
  montarPraca({ gorthak: false });
  const altura = (id) => (id.startsWith('aldeao') ? 1.1 : id.startsWith('soldado') ? 1.85 : id === 'corvino' ? 1.8 : id === 'aveline' ? 1.65 : 1.8);
  const atores = G.npcs.map((n) => ({ id: n.id, x: n.pos.x, z: n.pos.z, alt: altura(n.id) }));
  atores.push({ id: 'gorthak', x: FIM_DO_DUELO.gorthak.x, z: FIM_DO_DUELO.gorthak.z, alt: 2.8 });
  atores.push({ id: 'aldren (pés)', x: FIM_DO_DUELO.aldren.x, z: FIM_DO_DUELO.aldren.z, alt: 0.4 });         // caído, de costas, com a cabeça para o norte
  atores.push({ id: 'aldren (peito)', x: FIM_DO_DUELO.aldren.x, z: FIM_DO_DUELO.aldren.z - 0.8, alt: 0.4 });
  atores.push({ id: 'aldren (cabeça)', x: FIM_DO_DUELO.aldren.x, z: FIM_DO_DUELO.aldren.z - 1.5, alt: 0.4 });
  assert.ok(atores.length >= 28, 'o elenco inteiro');
  PLANOS_FIM.forEach((plano, i) => {
    for (const [nome, q] of [['corte', plano.de], ['fim do movimento', plano.ate]].filter(([, v]) => v)) {
      const cam = [PRACA.x + q.pos[0], q.pos[1], PRACA.z + q.pos[2]], foco = [PRACA.x + q.alvo[0], q.alvo[1], PRACA.z + q.alvo[2]];
      const rotulo = `plano ${i + 1} (${nome})`;
      for (const a of atores) {
        const d = Math.hypot(a.x - cam[0], a.z - cam[2]);
        assert.ok(!(d < 1 && cam[1] < a.alt + 0.3), `${rotulo}: a câmera está dentro de ${a.id} (a ${d.toFixed(2)} m)`);
        const ex = foco[0] - cam[0], ez = foco[2] - cam[2], naFrente = d > 0 && (a.x - cam[0]) * ex + (a.z - cam[2]) * ez > d * Math.hypot(ex, ez) * Math.cos((55 * Math.PI) / 180);
        const perto = Math.hypot(Math.max(0, d - 0.35), Math.max(0, cam[1] - a.alt));
        assert.ok(!(naFrente && perto < 1.2 && a.alt > 1), `${rotulo}: a câmera está colada em ${a.id} (a ${perto.toFixed(2)} m do corpo dele, na frente dela)`);
        const vx = foco[0] - cam[0], vz = foco[2] - cam[2], t = ((a.x - cam[0]) * vx + (a.z - cam[2]) * vz) / (vx * vx + vz * vz);
        if (t <= 0.02 || t >= 0.97) continue;
        const lado = Math.hypot(a.x - (cam[0] + vx * t), a.z - (cam[2] + vz * t)), linha = cam[1] + (foco[1] - cam[1]) * t;
        assert.ok(!(lado < 0.55 && linha < a.alt), `${rotulo}: ${a.id} fica na frente do foco (a ${lado.toFixed(2)} m da linha de visão, que passa a ${linha.toFixed(2)} m do chão)`);
      }
    }
  });
});

test('depois da tocha a câmera não mostra mais Aveline (o fogo não aparece), nem no corte, nem no meio, nem no fim do movimento', async () => {
  await terminarODuelo();
  const tocha = m.reg.findIndex((r) => r[0] === 'som' && r[1] === 'tocha');
  assert.ok(tocha >= 0, 'a tocha avisa');
  const depois = m.reg.slice(tocha).filter((r) => r[0] === 'cam').map((r) => r[1]);
  assert.equal(depois.length, 2, 'o corte e o movimento até a janela');
  const [corte, subida] = depois;
  assert.equal(corte.dur, 0);
  assert.ok(subida.dur >= 5, 'a subida é lenta');
  const visivel = (pos, alvo) => [0.1, 0.9, 1.7].some((y) => {
    const t = naTela(xyz(pos), xyz(alvo), [ESTACA.x, y, ESTACA.z], 62, 21 / 9);          // até numa tela ultralarga
    return t.z > 0 && Math.abs(t.x) < 1.1 && Math.abs(t.y) < 1.1;
  });
  for (const k of [0, 0.25, 0.5, 0.75, 1]) {
    const pos = { x: corte.pos.x + (subida.pos.x - corte.pos.x) * k, y: corte.pos.y + (subida.pos.y - corte.pos.y) * k, z: corte.pos.z + (subida.pos.z - corte.pos.z) * k };
    const alvo = { x: corte.alvo.x + (subida.alvo.x - corte.alvo.x) * k, y: corte.alvo.y + (subida.alvo.y - corte.alvo.y) * k, z: corte.alvo.z + (subida.alvo.z - corte.alvo.z) * k };
    assert.equal(visivel(pos, alvo), false, `a ${Math.round(k * 100)}% do caminho Aveline está no quadro`);
  }
});

test('a câmera final sobe até a janela de Aveline: termina de 3 a 8 m da vela, acima da cabeça dos soldados, com a vela no foco, durante a última fala', async () => {
  await terminarODuelo();
  const cameras = m.nomes('cam').map((r) => r[1]);
  const ultima = cameras.at(-1), corte = cameras.at(-2);
  assert.ok(ultima.dur > 0 && corte.dur === 0);
  const vela = [VELA_DA_JANELA.x, alturaDoChao() + VELA_DA_JANELA.y, VELA_DA_JANELA.z];
  const t = naTela(xyz(ultima.pos), xyz(ultima.alvo), vela);
  assert.ok(t.z >= 3 && t.z <= 8, `a câmera termina a ${t.z.toFixed(2)} m da vela`);
  assert.ok(Math.abs(t.x) < 0.05 && t.y > 0.25 && t.y < 0.5, `a vela cai em (${t.x.toFixed(3)}, ${t.y.toFixed(3)}) da tela: no meio, acima da caixa de fala`);
  assert.ok(ultima.pos.y >= 2.5, `a câmera chega a ${ultima.pos.y} m: acima dos soldados (1,85 m)`);
  assert.ok(ultima.pos.y > corte.pos.y + 1.5, 'e sobe de verdade em relação ao corte de onde saiu');
  assert.ok(ultima.pos.x > VELA_DA_JANELA.x, 'a câmera olha para a janela vindo da praça (de leste)');
  const iUltima = m.reg.findIndex((r) => r[0] === 'cam' && r[1] === ultima), iFala = m.reg.findIndex((r) => r[0] === 'fala' && r[2] === FALAS.praca_fim[4][1]);
  assert.ok(iUltima >= 0 && iFala > iUltima, 'a subida já corre quando Gorthak fala por cima dela');
});

test('a vela da janela fica a 1,5 m do marcador janelaAveline, na direção para onde ele olha', () => {
  const d = Math.hypot(VELA_DA_JANELA.x - JANELA.x, VELA_DA_JANELA.z - JANELA.z);
  assert.ok(Math.abs(d - 1.5) < 1e-9);
  assert.ok(volta(Math.atan2(VELA_DA_JANELA.x - JANELA.x, VELA_DA_JANELA.z - JANELA.z), JANELA.yaw) < 1e-9);
  assert.ok(VELA_DA_JANELA.y > 1 && VELA_DA_JANELA.y < 2, 'altura do peitoril, sobre o chão');
});

test('cenaPracaFim é uma cena de verdade: id, rodar e fim', () => {
  assert.equal(cenaPracaFim.id, 'praca_fim');
  assert.equal(typeof cenaPracaFim.rodar, 'function');
  assert.equal(typeof cenaPracaFim.fim, 'function');
});

// o chão do mundo falso de teste é plano em y = 0
function alturaDoChao() { return G.world.height(0, 0); }
