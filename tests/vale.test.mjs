// Vale-Claro, depois (src/historia/prologo.js, desenho §5.1 e roteiro §8.4): Tobias e a fita azul, Hilda e a espada, o Padre Anselmo e a primeira Vela.
// Roda em Node puro: o Diretor, a Lanterna, os NPCs (com os modelos de verdade), a interação, as Velas e o progresso são os de verdade; o palco, a câmera,
// a luz, o mundo e o jogador são falsos (tests/_falsos.mjs).
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { Diretor } from '../src/logica/diretor.js';
import { Objetivo } from '../src/logica/objetivo.js';
import { Lanterna } from '../src/logica/lanterna.js';
import { costuras } from '../src/logica/reinos.js';
import { marcador } from '../src/logica/lugares.js';
import { validar } from '../src/logica/salvar.js';
import { FALAS, CARTOES, MEMORIAS } from '../src/historia/falas.js';
import {
  CAPITULOS, FASE, POSES, OBJETIVOS, ENCONTRO_TOBIAS, PLANOS_TOBIAS, PLANO_DE_TOBIAS, planosDoDialogo, ALTURA_DO_FOCO, enquadrar,
  restaurarFase, progDoCapitulo, cenaTobias, cenaHilda, cenaAnselmo,
} from '../src/historia/prologo.js';
import { prepararReinos, limparG, naTela } from './_falsos.mjs';

const girar = () => new Promise((resolver) => setImmediate(resolver));
const PRACA = marcador('praca'), TOBIAS = marcador('tobiasEsconderijo'), FORJA = marcador('forja'), CAPELA = marcador('capela');
const JANELA = marcador('janelaAveline'), ARVORE = marcador('arvoreMorta');
const silenciar = () => {
  const original = console.error, chamadas = [];
  console.error = (...a) => { chamadas.push(a); };
  return { chamadas, restaurar: () => { console.error = original; } };
};
const npc = (id) => G.npcs.find((n) => n.id === id);
const nomes = (...ks) => m.cena.filter((r) => ks.includes(r[0]));
const eventos = (nome) => m.visto.filter((v) => v.nome === nome).map((v) => v.d);
const yawPara = (de, para) => Math.atan2(para.x - de.x, para.z - de.z);

let m;   // o que o teste precisa olhar
function preparar() {
  const base = prepararReinos({ costuras, pacto: true });
  const reg = base.reg, cena = [], estados = [];       // reg: texto, em ordem; cena: o que o palco recebeu; estados: o mundo na hora de cada fala
  Object.assign(G.prog, {
    capitulo: 'vale', marca: 1, mortes: 1, poderes: ['sombra'],
    retorno: { reino: 'valdoria', x: PRACA.x, z: PRACA.z - 4.5, yaw: 0 },
  });
  Object.assign(G.prog.flags, { aberturaVista: true, pacto: true, lanterna: true, espadaPartida: true });
  G.objetivo = new Objetivo(G.events, () => G.prog);
  G.lanterna = new Lanterna(G.scene, G.events, () => 0);
  G.player.an = { clearOvr: () => reg.push('an:clearOvr'), stopMove() {}, playOvr: () => reg.push('an:playOvr') };
  G.player.deathC = {};
  G.player.danoMul = 0.5;
  G.player.teleport(PRACA.x, PRACA.z - 4.5, 0);
  const falso = G.palco;
  const palco = {
    travarFalas: false,
    fala(quem, texto) {
      cena.push(['fala', quem, texto]); reg.push(`fala:${quem}`);
      const t = npc('tobias');
      estados.push({ quem, texto, tobias: t && { x: t.pos.x, z: t.pos.z, pose: t._base }, aldren: { x: G.player.pos.x, z: G.player.pos.z, yaw: G.player.yaw }, regAte: reg.length });
      return palco.travarFalas ? new Promise(() => {}) : Promise.resolve();
    },
    faixas(on) { cena.push(['faixas', on]); reg.push(`faixas:${on}`); },
    escurecer(dur) { cena.push(['escurecer', dur]); return falso.escurecer(dur); },
    clarear(dur) { cena.push(['clarear', dur]); return falso.clarear(dur); },
    cam(spec) { cena.push(['cam', spec]); reg.push('cam'); return Promise.resolve(); },
    camJogador(dur) { cena.push(['camJogador', dur]); return Promise.resolve(); },
    cartao(tipo, dados) { cena.push(['cartao', tipo, dados]); reg.push(`cartao:${tipo}`); return Promise.resolve(); },
    limpar() { cena.push(['limpar']); },
  };
  G.palco = palco;
  let modoAntes = 'play';
  G.director = new Diretor(palco, G.events, {
    entrar() { modoAntes = G.mode; G.mode = 'cutscene'; },
    sair() { G.mode = modoAntes; },
  });
  m = Object.assign(base, { cena, estados, palco });
}
beforeEach(() => preparar());
afterEach(() => {
  restaurarFase();
  G.lanterna?.dispose?.();
  G.lanterna = null; G.objetivo = null; G.director = null;
  limparG();
});

function quadro(dt) {
  for (const n of [...G.npcs]) n.update(dt, G.player);
  G.lanterna.update(dt, G.player, null);
  G.director.update(dt);
}
async function assentar() { for (let i = 0; i < 12; i++) await girar(); }
// o jogo girando até o aviso `cena:fim` (a cena que `inicio` começa); devolve o `pulada` do aviso
async function ate(inicio, { passos = 4000, pular = false } = {}) {
  let fim = null;
  const f = (d) => { G.events.off('cena:fim', f); fim = d; };
  G.events.on('cena:fim', f);
  inicio();
  if (pular) { await girar(); G.director.pular(); }
  for (let i = 0; i < passos && !fim; i++) { await girar(); quadro(0.25); }
  assert.ok(fim, 'a cena terminou');
  await assentar();
  return fim;
}
// E diante de um ponto: Aldren de pé em (x, z), de frente para `yaw`, e a interação usa o que estiver à frente
const TECLAS = { hit: (k) => k === 'KeyE', ghit: () => false, gdown: () => false };
function apertarE(x, z, yaw) {
  G.player.pos.set(x, 0, z); G.player.yaw = yaw;
  G.interacao.update(G.player, TECLAS);
}
const diante = (marcador, dist = 1.4) => {                      // um ponto a `dist` m do marcador, de frente para ele (do lado da praça)
  const yaw = yawPara(marcador, PRACA);
  return [marcador.x + Math.sin(yaw) * dist, marcador.z + Math.cos(yaw) * dist, yawPara({ x: marcador.x + Math.sin(yaw) * dist, z: marcador.z + Math.cos(yaw) * dist }, marcador)];
};
const pontos = () => G.interacao.pontos.map((p) => p.id);
const ponto = (id) => G.interacao.pontos.find((p) => p.id === id);
const textoDe = (p) => (typeof p.texto === 'function' ? p.texto() : p.texto);

// o capítulo, até as cenas que ele começa sozinho terminarem
async function noVale({ continuando = false, tobias = false, hilda = false } = {}) {
  if (tobias) G.prog.flags.tobiasFalou = true;
  if (hilda) G.prog.flags.hildaFalou = true;
  const entrada = CAPITULOS.vale.entrar(continuando);
  await entrada;
  await assentar();
}
async function noValeDepoisDeTobias() {
  const fim = ate(() => void CAPITULOS.vale.entrar(false));
  return fim;
}
async function depoisDeHilda() {
  await noValeDepoisDeTobias();
  const [x, z, yaw] = diante(FORJA);
  await ate(() => apertarE(x, z, yaw));
}
const apertarNaVela = () => ate(() => apertarE(JANELA.x, JANELA.z, 0));

// ---------- entrar no Vale (antes de Tobias falar) ----------

test('vale.entrar: manhã cinzenta e limpa, Silêncio no ombro, a Lanterna acesa e só a gente de Vale-Claro: nada da multidão da praça, nenhum soldado', async () => {
  void CAPITULOS.vale.entrar(false);
  await assentar();
  assert.equal(G.phase, FASE.vale);
  assert.deepEqual(eventos('clima'), [{ tipo: 'limpo' }]);
  assert.ok(npc('silencio'), 'Silêncio acompanha Aldren');
  assert.equal(G.lanterna.acesa, true, 'a Lanterna está acesa');
  assert.deepEqual(G.npcs.map((n) => n.id).sort(), ['anselmo', 'hilda', 'silencio', 'tobias']);
  assert.equal(G.enemies.length, 0, 'sem bandos');
  assert.equal(G.npcs.filter((n) => /^(aldeao|soldado)-/.test(n.id) || ['aveline', 'gorthak', 'corvino'].includes(n.id)).length, 0, 'a praça está vazia');
});

test('vale.entrar: Tobias espera no beco, Hilda diante da bigorna e o Padre Anselmo na porta da capela', async () => {
  void CAPITULOS.vale.entrar(false);
  await assentar();
  for (const [id, mk, modelo] of [['tobias', TOBIAS, 'tobias'], ['hilda', FORJA, 'hilda'], ['anselmo', CAPELA, 'anselmo']]) {
    const n = npc(id);
    assert.ok(n, `${id} existe`);
    assert.equal(n.modelo, modelo);
    assert.deepEqual([n.pos.x, n.pos.z], [mk.x, mk.z], `${id} fica no marcador`);
  }
});

test('vale.entrar: Aldren acorda caído (a pose de morto até a cena de Tobias) e a tela clareia devagar', async () => {
  void CAPITULOS.vale.entrar(false);
  await assentar();
  assert.ok(m.reg.includes('an:playOvr'), 'Aldren está caído');
  assert.ok(m.reg.includes('palco:clarear:1.5'));
  assert.equal(G.mode, 'cutscene', 'a cena de Tobias já começou');
});

test('vale.entrar: avisa o capítulo uma vez e não grava sozinho (quem troca de capítulo grava)', async () => {
  void CAPITULOS.vale.entrar(false);
  await assentar();
  assert.deepEqual(eventos('capitulo'), [{ id: 'vale' }]);
  assert.equal(m.saves.length, 0);
});

test('vale.entrar: sem Aldren nem progresso não faz nada (campo de treino)', async () => {
  G.prog = null;
  assert.equal(await CAPITULOS.vale.entrar(false), undefined);
  assert.equal(G.npcs.length, 0);
});

// ---------- Tobias (§8.4) ----------

test('vale.entrar de dentro do `fim` de outra cena (o mundo já é o do Vale): a cena de Tobias espera o Diretor ficar livre, em vez de ser ignorada com Aldren caído', async () => {
  const outra = { id: 'outra', async rodar() {}, fim() { void CAPITULOS.vale.entrar(false); } };
  await ate(() => void G.director.tocar(outra));
  await ate(() => {});                                      // a cena de Tobias, que começou depois
  assert.deepEqual(G.prog.memorias, ['fita_azul'], 'a cena de Tobias tocou');
  assert.equal(G.mode, 'play');
  assert.ok(m.reg.lastIndexOf('an:clearOvr') > m.reg.lastIndexOf('an:playOvr'), 'Aldren não ficou caído para sempre');
});


test('Tobias: as quatro falas dele e de Aldren, na ordem do roteiro', async () => {
  await ate(() => void CAPITULOS.vale.entrar(false));
  assert.deepEqual(nomes('fala').map((r) => [r[1], r[2]]), FALAS.vale_tobias);
  assert.equal(FALAS.vale_tobias.length, 4);
});

test('Tobias: vem correndo do beco até junto de Aldren e fala de frente para ele; Aldren só se levanta depois da primeira fala', async () => {
  await ate(() => void CAPITULOS.vale.entrar(false));
  const primeira = m.estados[0];
  assert.ok(Math.hypot(primeira.tobias.x - ENCONTRO_TOBIAS.x, primeira.tobias.z - ENCONTRO_TOBIAS.z) < 0.5, 'Tobias já chegou quando fala');
  const dist = Math.hypot(ENCONTRO_TOBIAS.x - PRACA.x, ENCONTRO_TOBIAS.z - (PRACA.z - 4.5));
  assert.ok(dist > 1 && dist < 2, `para a ${dist.toFixed(2)} m de Aldren`);
  const i0 = m.reg.indexOf('fala:Tobias'), iAcordou = m.reg.indexOf('an:clearOvr'), i1 = m.reg.indexOf('fala:Aldren');
  assert.ok(m.reg.indexOf('an:playOvr') < i0 && i0 < iAcordou && iAcordou < i1, `ordem: ${m.reg.join(' · ')}`);
  const aldren = m.estados[1].aldren;
  assert.ok(Math.abs(Math.atan2(Math.sin(aldren.yaw - yawPara(aldren, ENCONTRO_TOBIAS)), Math.cos(aldren.yaw - yawPara(aldren, ENCONTRO_TOBIAS)))) < 0.05, 'Aldren se vira para Tobias');
});

test('Tobias: estende a fita (pose entregar) na última fala, e o cartão de Memória vem depois dela', async () => {
  await ate(() => void CAPITULOS.vale.entrar(false));
  const ultima = m.estados[3];
  assert.equal(ultima.tobias.pose, POSES.entregar);
  const cartoes = nomes('cartao');
  assert.equal(cartoes.length, 1);
  assert.equal(cartoes[0][1], 'memoria');
  assert.ok(m.reg.indexOf('cartao:memoria') > m.reg.lastIndexOf('fala:Tobias'), 'o cartão vem depois da última fala');
});

test('Tobias: o cartão de Memória diz "Memória 1 — A Fita Azul", com o trecho do roteiro e o primeiro verso da canção', async () => {
  await ate(() => void CAPITULOS.vale.entrar(false));
  const { titulo, texto } = nomes('cartao')[0][2];
  assert.equal(titulo, 'Memória 1 — A Fita Azul');
  assert.ok(texto.includes(MEMORIAS.fita_azul.texto), 'o texto do §7');
  assert.ok(texto.includes('Acende a vela, meu bem,'), 'o primeiro verso');
  assert.ok(!texto.includes('que a noite vem devagar'), 'só o primeiro verso, o resto da canção vem com as outras Memórias');
});

test('Tobias (fim): a Memória 1 entra, a runa se apaga, o objetivo manda levar a espada a Hilda e o jogo grava', async () => {
  await ate(() => void CAPITULOS.vale.entrar(false));
  assert.deepEqual(G.prog.memorias, ['fita_azul']);
  assert.equal(G.prog.marca, 0, 'a fita apaga a runa do duelo (era 1)');
  assert.equal(G.prog.flags.tobiasFalou, true);
  assert.deepEqual(eventos('memoria'), [{ id: 'fita_azul', n: 1 }]);
  assert.equal(G.objetivo.atual.id, 'hilda');
  assert.equal(G.objetivo.atual.texto, 'Leve a espada partida a Hilda');
  assert.deepEqual([G.objetivo.atual.alvo.x, G.objetivo.atual.alvo.z, G.objetivo.atual.alvo.reino], [FORJA.x, FORJA.z, 'valdoria'], 'a Lanterna aponta a forja');
  assert.deepEqual(G.objetivo.alvoEm('valdoria'), G.objetivo.atual.alvo);
  const salvo = m.saves.at(-1);
  assert.ok(salvo, 'o jogo gravou');
  assert.equal(salvo.prog.flags.tobiasFalou, true);
  assert.deepEqual(salvo.prog.memorias, ['fita_azul']);
  assert.equal(salvo.prog.objetivo, 'hilda');
  assert.equal(validar(salvo.prog), true, 'o que gravou é um jogo salvo válido');
});

test('Tobias (fim): a cena acaba com a tela limpa, Aldren de pé e Tobias de volta ao beco, esperando', async () => {
  await ate(() => void CAPITULOS.vale.entrar(false));
  assert.equal(G.mode, 'play');
  assert.equal(nomes('faixas').at(-1)[1], false, 'as faixas saem');
  assert.ok(m.reg.lastIndexOf('an:clearOvr') > m.reg.lastIndexOf('an:playOvr'), 'Aldren não fica caído');
  for (let i = 0; i < 80; i++) quadro(0.25);
  const t = npc('tobias');
  assert.ok(Math.hypot(t.pos.x - TOBIAS.x, t.pos.z - TOBIAS.z) < 0.5, 'Tobias voltou ao beco');
});

test('Tobias: pular a cena guarda tudo do mesmo jeito (Memória, runa, objetivo) e levanta Aldren', async () => {
  await ate(() => void CAPITULOS.vale.entrar(false), { pular: true });
  assert.deepEqual(G.prog.memorias, ['fita_azul']);
  assert.equal(G.prog.marca, 0);
  assert.equal(G.objetivo.atual.id, 'hilda');
  assert.equal(G.prog.flags.tobiasFalou, true);
  assert.ok(m.reg.lastIndexOf('an:clearOvr') > m.reg.lastIndexOf('an:playOvr'), 'Aldren não fica caído');
  assert.equal(G.mode, 'play');
});

test('Tobias: um erro no meio da cena leva ao mesmo fim, com o erro registrado', async () => {
  const s = silenciar();
  try {
    m.palco.fala = () => { throw new Error('caixa de fala quebrou'); };
    await ate(() => void CAPITULOS.vale.entrar(false));
  } finally { s.restaurar(); }
  assert.ok(s.chamadas.length >= 1, 'o erro foi registrado');
  assert.deepEqual(G.prog.memorias, ['fita_azul']);
  assert.equal(G.objetivo.atual.id, 'hilda');
  assert.equal(G.mode, 'play');
});

test('Tobias: tocar a cena de novo não apaga outra runa nem repete a Memória', async () => {
  G.prog.marca = 3;
  await ate(() => void G.director.tocar(cenaTobias));
  await ate(() => void G.director.tocar(cenaTobias));
  assert.equal(G.prog.marca, 2, 'uma runa só');
  assert.deepEqual(G.prog.memorias, ['fita_azul']);
  assert.equal(eventos('memoria').length, 1);
});

test('Tobias: depois da cena, falar com ele repete a última fala dele, sem nada novo', async () => {
  const antes = nomes('fala').length;
  await ate(() => void CAPITULOS.vale.entrar(false));
  const p = ponto('falar:tobias');
  assert.ok(p, 'há um ponto para falar com Tobias');
  assert.equal(textoDe(p), 'Falar com Tobias');
  const t = npc('tobias');                                   // ele ainda volta andando ao beco: o ponto o acompanha, e Aldren fica diante de onde ele está
  const [x, z, yaw] = diante(t.pos);
  m.cena.length = 0;
  await ate(() => apertarE(x, z, yaw));
  assert.deepEqual(m.cena.filter((r) => r[0] === 'fala').map((r) => [r[1], r[2]]), [FALAS.vale_tobias.at(-1)]);
  assert.equal(G.prog.memorias.length, 1);
  assert.ok(antes === 0);
});

test('Tobias: antes de ele falar o ponto não existe para o jogador (pode é falso)', async () => {
  void CAPITULOS.vale.entrar(false);
  await assentar();
  assert.equal(ponto('falar:tobias').pode(), false);
});

// ---------- Hilda ----------

test('Hilda: o ponto "Falar com Hilda" só vale depois de Tobias, e é o que o jogador vê diante dela', async () => {
  void CAPITULOS.vale.entrar(false);
  await assentar();
  const p = ponto('falar:hilda');
  assert.ok(p);
  assert.equal(p.pode(), false, 'antes de Tobias, não');
  await ate(() => {});                       // a cena de Tobias termina
  assert.equal(p.pode(), true);
  assert.equal(textoDe(p), 'Falar com Hilda');
  const [x, z, yaw] = diante(FORJA);
  assert.equal(G.interacao.pontos.length > 0, true);
  G.player.pos.set(x, 0, z); G.player.yaw = yaw;
  G.interacao.update(G.player, { hit: () => false, ghit: () => false, gdown: () => false });
  assert.equal(G.interacao.atual?.id, 'falar:hilda');
});

test('Hilda: a fala dela, a espada volta inteira (dano normal, aviso arma:reforjada) e o objetivo é a vela da janela de Aveline', async () => {
  await depoisDeHilda();
  assert.deepEqual(nomes('fala').map((r) => [r[1], r[2]]).slice(-1), FALAS.vale_hilda);
  assert.equal(G.prog.flags.espadaPartida, false);
  assert.equal(G.player.danoMul, 1);
  assert.deepEqual(eventos('arma:reforjada'), [{ id: 'espada' }]);
  assert.equal(G.prog.flags.hildaFalou, true);
  assert.equal(G.objetivo.atual.id, 'vela');
  assert.equal(G.objetivo.atual.texto, 'Acenda a vela na janela de Aveline');
  assert.deepEqual([G.objetivo.atual.alvo.x, G.objetivo.atual.alvo.z], [JANELA.x, JANELA.z]);
  assert.equal(m.saves.at(-1).prog.flags.hildaFalou, true, 'o jogo gravou');
  assert.equal(m.saves.at(-1).prog.objetivo, 'vela');
  assert.equal(G.mode, 'play');
});

test('Hilda: ela se vira para Aldren, martela enquanto refaz a lâmina e volta ao trabalho', async () => {
  await noValeDepoisDeTobias();
  const posesDela = [];
  const original = npc('hilda').pose.bind(npc('hilda'));
  npc('hilda').pose = (a) => { posesDela.push(a); original(a); };
  const [x, z, yaw] = diante(FORJA);
  await ate(() => apertarE(x, z, yaw));
  assert.ok(posesDela.includes(POSES.falar), `falou: ${posesDela}`);
  assert.ok(posesDela.indexOf(POSES.forjar) > posesDela.indexOf(POSES.falar), 'martelou depois de falar');
  assert.equal(posesDela.at(-1), POSES.forjar, 'e voltou ao trabalho');
  assert.ok(m.visto.some((v) => v.nome === 'som' && v.d.id === 'forja'), 'o som do martelo sai como evento');
});

test('Hilda: pular a cena refaz a espada do mesmo jeito', async () => {
  await noValeDepoisDeTobias();
  const [x, z, yaw] = diante(FORJA);
  await ate(() => apertarE(x, z, yaw), { pular: true });
  assert.equal(G.prog.flags.espadaPartida, false);
  assert.equal(G.player.danoMul, 1);
  assert.equal(G.prog.flags.hildaFalou, true);
  assert.equal(G.objetivo.atual.id, 'vela');
});

test('Hilda: falar de novo repete só a fala dela, sem refazer nada', async () => {
  await depoisDeHilda();
  const [x, z, yaw] = diante(FORJA);
  m.cena.length = 0;
  const reforjadas = eventos('arma:reforjada').length;
  await ate(() => apertarE(x, z, yaw));
  assert.deepEqual(m.cena.filter((r) => r[0] === 'fala').map((r) => [r[1], r[2]]), FALAS.vale_hilda);
  assert.equal(eventos('arma:reforjada').length, reforjadas);
  assert.equal(G.objetivo.atual.id, 'vela');
});

// ---------- a primeira Vela ----------

test('Vela: antes de Hilda a vela da janela não acende (pode é falso); depois, sim', async () => {
  await noValeDepoisDeTobias();
  const v = ponto('vela:janelaAveline');
  assert.ok(v, 'a Vela está registrada na janela de Aveline');
  assert.equal(v.pode(), false, 'antes de Hilda');
  apertarE(JANELA.x, JANELA.z, 0);
  assert.equal(G.prog.velas.length, 0, 'E não acendeu nada');
  const [x, z, yaw] = diante(FORJA);
  await ate(() => apertarE(x, z, yaw));
  assert.equal(v.pode(), true, 'depois de Hilda');
  assert.equal(textoDe(v), 'Acender a vela');
});

test('Vela: a primeira vez dá os 3 Elixires, vira o capítulo livre, aponta o Eremita e o jogo grava com tudo isso', async () => {
  await depoisDeHilda();
  await apertarNaVela();
  assert.deepEqual(G.prog.elixires, { n: 3, max: 3 });
  assert.equal(G.prog.capitulo, 'livre');
  assert.equal(G.prog.ultimaVela, 'janelaAveline');
  assert.deepEqual(G.prog.velas, ['janelaAveline']);
  assert.equal(G.objetivo.atual.id, 'eremita');
  assert.equal(G.objetivo.atual.texto, 'Encontre o Eremita na Árvore Morta');
  assert.deepEqual([G.objetivo.atual.alvo.x, G.objetivo.atual.alvo.z, G.objetivo.atual.alvo.reino], [ARVORE.x, ARVORE.z, 'valdoria']);
  const daVela = m.saves.filter((s) => s.motivo === 'vela').at(-1);
  assert.ok(daVela, 'o salvamento da Vela aconteceu');
  assert.equal(daVela.prog.capitulo, 'livre', 'o arquivo da Vela já leva o capítulo novo');
  assert.equal(daVela.prog.objetivo, 'eremita');
  assert.deepEqual(daVela.prog.elixires, { n: 3, max: 3 });
  assert.equal(validar(daVela.prog), true);
  assert.deepEqual(eventos('capitulo').map((c) => c.id), ['vale', 'livre']);
  assert.equal(G.prog.retorno.x, JANELA.x, 'cair daqui em diante renasce na Vela');
});

test('Vela: o cartão de habilidade mostra os 3 Elixires de Vela, e a tela volta ao jogo', async () => {
  await depoisDeHilda();
  m.cena.length = 0;
  await apertarNaVela();
  const cartoes = nomes('cartao');
  assert.equal(cartoes.length, 1);
  assert.equal(cartoes[0][1], 'habilidade');
  assert.deepEqual(cartoes[0][2], CARTOES.elixires);
  assert.match(CARTOES.elixires.titulo, /Elixires? de Vela/);
  assert.match(CARTOES.elixires.texto, /\b3\b|três/i);
  assert.equal(G.mode, 'play');
});

test('Vela: acender de novo (descansar) não repete o cartão nem o capítulo', async () => {
  await depoisDeHilda();
  await apertarNaVela();
  m.cena.length = 0;
  G.player.hp = 5;
  apertarE(JANELA.x, JANELA.z, 0);
  await assentar();
  assert.equal(nomes('cartao').length, 0);
  assert.equal(G.prog.capitulo, 'livre');
  assert.deepEqual(eventos('vela:descanso'), [{ id: 'janelaAveline' }]);
  assert.equal(G.player.hp, G.player.maxHp);
});

test('Vela: a runa da Vela se soma à da Memória (marca 2 → 0 depois de Tobias e da primeira Vela)', async () => {
  G.prog.marca = 2;
  await depoisDeHilda();
  assert.equal(G.prog.marca, 1);
  await apertarNaVela();
  assert.equal(G.prog.marca, 0);
});

// ---------- Padre Anselmo ----------

test('Anselmo: a troca inteira na primeira vez (as quatro falas do roteiro, com Aldren no meio) e fica registrado', async () => {
  await noValeDepoisDeTobias();
  m.cena.length = 0;
  const [x, z, yaw] = diante(CAPELA);
  await ate(() => apertarE(x, z, yaw));
  assert.deepEqual(m.cena.filter((r) => r[0] === 'fala').map((r) => [r[1], r[2]]), FALAS.vale_anselmo);
  assert.equal(G.prog.flags.anselmoFalou, true);
  assert.equal(G.mode, 'play');
});

test('Anselmo: da segunda vez só a última fala dele ("Para quem?")', async () => {
  await noValeDepoisDeTobias();
  const [x, z, yaw] = diante(CAPELA);
  await ate(() => apertarE(x, z, yaw));
  m.cena.length = 0;
  await ate(() => apertarE(x, z, yaw));
  assert.deepEqual(m.cena.filter((r) => r[0] === 'fala').map((r) => [r[1], r[2]]), [['Padre Anselmo', 'Para quem?']]);
});

test('Anselmo: é opcional e está sempre à mão, no Vale e no livre; não mexe em objetivo, runa nem capítulo', async () => {
  await depoisDeHilda();
  const objetivo = G.objetivo.atual, marca = G.prog.marca;
  const [x, z, yaw] = diante(CAPELA);
  await ate(() => apertarE(x, z, yaw));
  assert.deepEqual(G.objetivo.atual, objetivo);
  assert.equal(G.prog.marca, marca);
  assert.equal(G.prog.capitulo, 'vale');
  assert.equal(textoDe(ponto('falar:anselmo')), 'Falar com Padre Anselmo');
  await apertarNaVela();
  assert.equal(G.prog.capitulo, 'livre');
  assert.ok(ponto('falar:anselmo') && ponto('falar:anselmo').pode(), 'no livre também');
});

test('Anselmo: pular a conversa a deixa como feita', async () => {
  await noValeDepoisDeTobias();
  const [x, z, yaw] = diante(CAPELA);
  await ate(() => apertarE(x, z, yaw), { pular: true });
  assert.equal(G.prog.flags.anselmoFalou, true);
  assert.equal(G.mode, 'play');
});

// ---------- continuar (o capítulo monta tudo a partir das flags) ----------

test('continuar no vale antes de Tobias: a cena de Tobias recomeça, e a praça não tem multidão', async () => {
  await noVale({ continuando: true });
  assert.equal(G.mode, 'cutscene');
  assert.ok(npc('tobias'));
  assert.equal(G.npcs.filter((n) => /^(aldeao|soldado)-/.test(n.id)).length, 0);
  await ate(() => {});
  assert.equal(G.prog.flags.tobiasFalou, true);
});

test('continuar no vale depois de Tobias: sem cena nem Aldren caído, objetivo Hilda e a Lanterna acesa', async () => {
  await noVale({ continuando: true, tobias: true });
  assert.equal(G.mode, 'play');
  assert.ok(!m.reg.includes('an:playOvr'));
  assert.equal(G.objetivo.atual.id, 'hilda');
  assert.equal(G.lanterna.acesa, true);
  assert.ok(npc('silencio'));
  assert.equal(nomes('fala').length, 0);
});

test('continuar no vale depois de Hilda: objetivo da vela, e a vela já vale', async () => {
  await noVale({ continuando: true, tobias: true, hilda: true });
  assert.equal(G.objetivo.atual.id, 'vela');
  assert.equal(ponto('vela:janelaAveline').pode(), true);
  assert.equal(ponto('falar:hilda').pode(), true);
});

test('continuar no livre: o vale ainda está lá (Hilda, Anselmo, a Vela para descansar), o objetivo é o Eremita e a Vela só descansa', async () => {
  Object.assign(G.prog, progDoCapitulo('livre'));
  await CAPITULOS.livre.entrar(true);
  await assentar();
  assert.equal(G.objetivo.atual.id, 'eremita');
  assert.deepEqual(pontos().sort(), ['falar:anselmo', 'falar:hilda', 'falar:tobias', 'vela:janelaAveline']);
  assert.equal(textoDe(ponto('vela:janelaAveline')), 'Descansar');
  assert.ok(npc('silencio'), 'Silêncio vai com Aldren');
  assert.equal(G.mode, 'play');
});

test('continuar no vale duas vezes não duplica NPCs nem pontos', async () => {
  await noVale({ continuando: true, tobias: true });
  const ids = G.npcs.map((n) => n.id).sort(), ps = pontos().sort();
  await CAPITULOS.vale.entrar(true);
  await assentar();
  assert.deepEqual(G.npcs.map((n) => n.id).sort(), ids);
  assert.deepEqual(pontos().sort(), ps);
});

test('o jogo salvo no meio do Vale volta no mesmo ponto: cada etapa gravada leva ao objetivo certo ao continuar', async () => {
  await ate(() => void CAPITULOS.vale.entrar(false));
  const aposTobias = JSON.parse(JSON.stringify(m.saves.at(-1).prog));
  assert.equal(aposTobias.objetivo, 'hilda');
  G.prog = aposTobias;
  G.objetivo.limpar();
  await noVale({ continuando: true });
  assert.equal(G.objetivo.atual.id, 'hilda');
  assert.equal(G.mode, 'play', 'quem já falou com Tobias não o vê de novo');
});

// ---------- o progresso dos capítulos ----------

test('progDoCapitulo("vale") acorda na praça com a espada ainda partida; o "livre" já tem Tobias e Hilda no passado', () => {
  const v = progDoCapitulo('vale');
  assert.deepEqual(v.retorno, { reino: 'valdoria', x: PRACA.x, z: PRACA.z - 4.5, yaw: 0 });
  assert.equal(v.flags.espadaPartida, true);
  assert.ok(!v.flags.tobiasFalou && !v.flags.hildaFalou);
  const l = progDoCapitulo('livre');
  assert.equal(l.flags.tobiasFalou, true); assert.equal(l.flags.hildaFalou, true);
  assert.ok(!l.flags.espadaPartida);
});

test('OBJETIVOS: Hilda, a vela e o Eremita, com os alvos nos marcadores', () => {
  assert.deepEqual(OBJETIVOS.hilda, { id: 'hilda', texto: 'Leve a espada partida a Hilda', alvo: { reino: 'valdoria', x: FORJA.x, z: FORJA.z } });
  assert.deepEqual(OBJETIVOS.vela, { id: 'vela', texto: 'Acenda a vela na janela de Aveline', alvo: { reino: 'valdoria', x: JANELA.x, z: JANELA.z } });
  assert.deepEqual(OBJETIVOS.eremita, { id: 'eremita', texto: 'Encontre o Eremita na Árvore Morta', alvo: { reino: 'valdoria', x: ARVORE.x, z: ARVORE.z } });
});

// ---------- a câmera ----------

const ALDREN_ALT = 1.85, TOBIAS_ALT = 1.35, ALDREN_CAIDO_ALT = 0.4;
const ONDE = { x: PRACA.x, z: PRACA.z - 4.5 };
// quem está em cena em cada fase: Aldren caído e Tobias ainda no beco / chegando; ou os dois frente a frente
const atoresDa = (fase) => [
  { id: 'Aldren', x: ONDE.x, z: ONDE.z, alt: fase === 'caido' ? ALDREN_CAIDO_ALT : ALDREN_ALT, raio: 0.5 },
  { id: 'Tobias', x: ENCONTRO_TOBIAS.x, z: ENCONTRO_TOBIAS.z, alt: TOBIAS_ALT, raio: 0.4 },
];

test('PLANO_DE_TOBIAS: cada uma das 4 falas tem um plano, e todos os planos existem e são usados', () => {
  assert.equal(PLANO_DE_TOBIAS.length, FALAS.vale_tobias.length);
  for (const [i, nome] of PLANO_DE_TOBIAS.entries()) assert.ok(PLANOS_TOBIAS[nome], `a fala ${i} usa o plano "${nome}", que não existe`);
  for (const nome of Object.keys(PLANOS_TOBIAS)) assert.ok(PLANO_DE_TOBIAS.includes(nome) || nome === 'corre', `o plano "${nome}" não é usado`);
  const falaDeAldren = PLANO_DE_TOBIAS[FALAS.vale_tobias.findIndex((f) => f[0] === 'Aldren')];
  assert.equal(falaDeAldren, 'aldren', 'a fala de Aldren mostra Aldren');
});

test('PLANOS_TOBIAS: o foco cai acima da caixa de fala e no meio da largura, a câmera fica a 1,5 m ou mais do foco e acima do chão', () => {
  for (const [nome, p] of Object.entries(PLANOS_TOBIAS)) {
    const cam = [PRACA.x + p.pos[0], p.pos[1], PRACA.z + p.pos[2]], foco = [PRACA.x + p.alvo[0], p.alvo[1], PRACA.z + p.alvo[2]];
    const alvo = enquadrar({ x: cam[0], y: cam[1], z: cam[2] }, { x: foco[0], y: foco[1], z: foco[2] });
    const t = naTela(cam, [alvo.x, alvo.y, alvo.z], foco);
    assert.ok(t.z >= 1.5, `${nome}: a câmera fica a ${t.z.toFixed(2)} m do foco (mínimo 1,5 m)`);
    assert.ok(t.y > 0.25 && t.y < 0.5, `${nome}: o foco cai em y = ${t.y.toFixed(3)} (a caixa de fala cobre a parte de baixo)`);
    assert.ok(Math.abs(t.x) < 0.05, `${nome}: o foco fica no meio da largura (x = ${t.x.toFixed(3)})`);
    assert.ok(p.pos[1] >= 0.45, `${nome}: a câmera está a ${p.pos[1]} m do chão`);
    assert.ok(Array.isArray(p.fases) && p.fases.length > 0 && p.fases.every((f) => f === 'caido' || f === 'de-pe'), `${nome}: diz em que fase vale`);
  }
});

test('PLANOS_TOBIAS: a câmera não entra em ninguém e ninguém fica na frente do foco', () => {
  for (const [nome, p] of Object.entries(PLANOS_TOBIAS)) {
    const cam = [PRACA.x + p.pos[0], p.pos[1], PRACA.z + p.pos[2]], foco = [PRACA.x + p.alvo[0], p.alvo[1], PRACA.z + p.alvo[2]];
    for (const fase of p.fases) {
      for (const a of atoresDa(fase === 'de-pe' ? 'de-pe' : 'caido')) {
        const rotulo = `${nome} (${fase})`;
        const d = Math.hypot(a.x - cam[0], a.z - cam[2]);
        assert.ok(!(d < a.raio + 0.3 && cam[1] < a.alt + 0.3), `${rotulo}: a câmera está dentro de ${a.id} (a ${d.toFixed(2)} m)`);
        if (nome === 'corre' && a.id === 'Tobias') continue;       // a corrida é dele: ele vem pela linha de visão, de longe até Aldren, e é isso que a câmera filma
        const vx = foco[0] - cam[0], vz = foco[2] - cam[2], tt = ((a.x - cam[0]) * vx + (a.z - cam[2]) * vz) / (vx * vx + vz * vz);
        if (tt <= 0.02 || tt >= 0.97) continue;
        const lado = Math.hypot(a.x - (cam[0] + vx * tt), a.z - (cam[2] + vz * tt)), linha = cam[1] + (foco[1] - cam[1]) * tt;
        assert.ok(!(lado < a.raio + 0.05 && linha < a.alt), `${rotulo}: ${a.id} fica na frente do foco (a ${lado.toFixed(2)} m da linha de visão, que passa a ${linha.toFixed(2)} m do chão)`);
      }
    }
  }
});

test('PLANOS_TOBIAS.corre: o beco de onde Tobias parte aparece no quadro (ele entra correndo de longe, não surge do nada)', () => {
  const p = PLANOS_TOBIAS.corre;
  const cam = [PRACA.x + p.pos[0], p.pos[1], PRACA.z + p.pos[2]], foco = { x: PRACA.x + p.alvo[0], y: p.alvo[1], z: PRACA.z + p.alvo[2] };
  const alvo = enquadrar({ x: cam[0], y: cam[1], z: cam[2] }, foco);
  const t = naTela(cam, [alvo.x, alvo.y, alvo.z], [TOBIAS.x, 1.0, TOBIAS.z]);
  assert.ok(t.z > 0, 'o beco fica à frente da câmera');
  assert.ok(Math.abs(t.x) < 0.9 && Math.abs(t.y) < 0.9, `o beco cai fora do quadro (x ${t.x.toFixed(2)}, y ${t.y.toFixed(2)})`);
});

test('ENCONTRO_TOBIAS: Tobias para do lado do beco, a pouco mais de 1 m de Aldren e fora da linha da estaca', () => {
  const d = Math.hypot(ENCONTRO_TOBIAS.x - ONDE.x, ENCONTRO_TOBIAS.z - ONDE.z);
  assert.ok(d >= 1.1 && d <= 1.8, `a ${d.toFixed(2)} m de Aldren`);
  assert.ok(ENCONTRO_TOBIAS.z < ONDE.z, 'ao norte de Aldren, de onde Tobias vem correndo (o beco fica a nordeste da praça)');
});

test('planosDoDialogo: de qualquer lado e a qualquer distância de conversa, a câmera fica fora dos dois, o foco cai acima da caixa e ninguém tapa o rosto', () => {
  for (const ang of [0, 1, 2.2, -1.4, Math.PI]) {
    for (const d of [1.0, 1.5, 2.0, 2.5]) {
      const alvoNpc = { x: 100, z: 200, yaw: 0 }, aldren = { x: 100 + Math.sin(ang) * d, z: 200 + Math.cos(ang) * d };
      const planos = planosDoDialogo(alvoNpc, aldren);
      for (const [nome, foco, alt] of [['npc', alvoNpc, 1.5], ['aldren', aldren, 1.6]]) {
        const spec = planos[nome];
        const cam = [spec.pos.x, spec.pos.y, spec.pos.z];
        const t = naTela(cam, [spec.alvo.x, spec.alvo.y, spec.alvo.z], [foco.x, alt, foco.z]);
        const rotulo = `${nome} (ângulo ${ang}, a ${d} m)`;
        assert.ok(t.z >= 1.5, `${rotulo}: câmera a ${t.z.toFixed(2)} m do foco`);
        assert.ok(t.y > 0.25 && t.y < 0.5, `${rotulo}: foco em y = ${t.y.toFixed(3)}`);
        assert.ok(Math.abs(t.x) < 0.05, `${rotulo}: foco no meio da largura`);
        assert.ok(spec.pos.y >= 0.45, `${rotulo}: câmera acima do chão`);
        assert.equal(spec.dur, 0, `${rotulo}: é um corte`);
        for (const [id, a, aalt] of [['o NPC', alvoNpc, 1.8], ['Aldren', aldren, ALDREN_ALT]]) {
          const dd = Math.hypot(a.x - cam[0], a.z - cam[2]);
          assert.ok(!(dd < 0.8 && cam[1] < aalt + 0.3), `${rotulo}: câmera dentro de ${id}`);
          if (id === 'Aldren' && nome === 'aldren') continue;       // o foco do plano de Aldren é ele mesmo
          if (id === 'o NPC' && nome === 'npc') continue;
          const vx = foco.x - cam[0], vz = foco.z - cam[2], tt = ((a.x - cam[0]) * vx + (a.z - cam[2]) * vz) / (vx * vx + vz * vz);
          if (tt <= 0.02 || tt >= 0.97) continue;
          const lado = Math.hypot(a.x - (cam[0] + vx * tt), a.z - (cam[2] + vz * tt));
          assert.ok(lado >= 0.55, `${rotulo}: ${id} fica na frente do foco (a ${lado.toFixed(2)} m da linha de visão)`);
        }
      }
    }
  }
  assert.ok(ALTURA_DO_FOCO > 0);
});

test('planosDoDialogo: com Aldren em cima do NPC a câmera ainda sai do lugar certo (sem NaN)', () => {
  const planos = planosDoDialogo({ x: 10, z: 20, yaw: 1 }, { x: 10, z: 20 });
  for (const spec of [planos.npc, planos.aldren]) for (const v of [spec.pos.x, spec.pos.y, spec.pos.z, spec.alvo.x, spec.alvo.y, spec.alvo.z]) assert.ok(Number.isFinite(v));
});

test('as câmeras das conversas com Hilda e Anselmo são cortes secos, e o primeiro plano vem com Aldren de frente para ela', async () => {
  await noValeDepoisDeTobias();
  m.cena.length = 0;
  const [x, z, yaw] = diante(FORJA);
  await ate(() => apertarE(x, z, yaw));
  const cameras = nomes('cam').map((r) => r[1]);
  assert.ok(cameras.length >= 1);
  assert.equal(cameras[0].dur, 0);
  assert.ok(Math.hypot(cameras[0].pos.x - FORJA.x, cameras[0].pos.z - FORJA.z) < 4, 'a câmera fica junto de Hilda');
});
