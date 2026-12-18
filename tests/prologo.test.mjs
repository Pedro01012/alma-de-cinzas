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
import { atmoAt } from '../src/realms/valdoria.js';
import { FALAS } from '../src/historia/falas.js';
import {
  CAPITULOS, GATILHO_PRACA, FASE, POSES, INICIO_DUELO, PLANOS, ALTURA_DO_FOCO, enquadrar,
  aplicarFase, restaurarFase, progDoCapitulo, irParaCapitulo, montarPraca, cenaAbertura, cenaPraca,
} from '../src/historia/prologo.js';
import { prepararG, limparG } from './_falsos.mjs';

const girar = () => new Promise((resolver) => setImmediate(resolver));
const PRACA = marcador('praca'), PONTE = marcador('ponte'), ESTACA = marcador('estaca'), CAPELA = marcador('capela');
const NORTE = -Math.PI / 2;                                                       // o ângulo (atan2(dz, dx)) do norte, −Z
const volta = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));   // diferença entre dois ângulos, de 0 a π
const silenciar = () => {
  const original = console.error, chamadas = [];
  console.error = (...a) => { chamadas.push(a); };
  return { chamadas, restaurar: () => { console.error = original; } };
};

let m;   // o que o teste precisa olhar
// `aberturaVista`: o capítulo da ponte não toca o monólogo da abertura (a maioria dos testes não quer a cena em cima)
function preparar({ aberturaVista = true } = {}) {
  const base = prepararG({ pacto: false });
  const reg = [];                                          // o que o palco, a câmera, a luz e o jogador fizeram, em ordem
  G.npcs = []; G.enemies = []; G.mode = 'play'; G.phase = 2.55;
  if (aberturaVista) G.prog.flags.aberturaVista = true;
  G.world = { id: 'valdoria', def: {}, height: () => 0, preload: (x, z) => reg.push(['preload', x, z]) };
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
  let modoAntes = 'play';
  G.director = new Diretor(palco, G.events, {
    entrar() { modoAntes = G.mode; G.mode = 'cutscene'; },
    sair() { G.camRig.cenaFim(); G.mode = modoAntes; },
  });
  m = { ...base, reg, palco, nomes: (...ks) => reg.filter((r) => ks.includes(r[0])) };
}
beforeEach(() => preparar());
afterEach(() => { restaurarFase(); G.director = null; limparG(); });   // a hora do dia é do módulo: cada teste começa sem a história ter mexido nela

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
  const g = npc('gorthak');
  assert.deepEqual([g.pos.x, g.pos.z], [INICIO_DUELO.gorthak.x, INICIO_DUELO.gorthak.z]);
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
  assert.deepEqual([npc('gorthak').pos.x, npc('gorthak').pos.z], [INICIO_DUELO.gorthak.x, INICIO_DUELO.gorthak.z]);
  assert.deepEqual(G.prog.retorno, { reino: 'valdoria', ...INICIO_DUELO.aldren });
  assert.equal(G.objetivo.atual, null);
  assert.equal(G.npcs.length, 27, 'o elenco da praça está de pé (ao continuar um jogo no duelo ele não existe ainda)');
});
