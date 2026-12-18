// O Limbo e o pacto com a Morte (src/historia/prologo.js, desenho §5.7 e roteiro §8.3). Roda em Node puro: o Diretor, a Lanterna, os NPCs (Morte e Silêncio, com
// os modelos de verdade), a troca de reino e os gatilhos são os de verdade; o palco, a câmera, a luz, o mundo e o jogador são falsos (tests/_falsos.mjs).
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { Diretor } from '../src/logica/diretor.js';
import { Objetivo } from '../src/logica/objetivo.js';
import { Lanterna } from '../src/logica/lanterna.js';
import { costuras, REINOS } from '../src/logica/reinos.js';
import { marcador } from '../src/logica/lugares.js';
import { validar } from '../src/logica/salvar.js';
import { FALAS, CARTOES } from '../src/historia/falas.js';
import {
  CAPITULOS, FASE, POSES, PACTO, GATILHO_MESA, PLANOS_PACTO, PLANO_DA_FALA, ALTURA_DO_FOCO, enquadrar,
  restaurarFase, progDoCapitulo, cenaPacto, garantirSilencio,
} from '../src/historia/prologo.js';
import { prepararReinos, limparG } from './_falsos.mjs';

const girar = () => new Promise((resolver) => setImmediate(resolver));
const MESA = marcador('mesa'), MORTE = marcador('morte'), PRACA = marcador('praca');
const volta = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const silenciar = () => {
  const original = console.error, chamadas = [];
  console.error = (...a) => { chamadas.push(a); };
  return { chamadas, restaurar: () => { console.error = original; } };
};
const npc = (id) => G.npcs.find((n) => n.id === id);
const nomes = (...ks) => m.cena.filter((r) => ks.includes(r[0]));

let m;   // o que o teste precisa olhar
function preparar() {
  const base = prepararReinos({ costuras, pacto: false });
  const reg = base.reg, cena = [], estados = [];       // reg: texto, em ordem, de tudo (troca de reino, palco, jogador); cena: o que o palco recebeu; estados: o mundo na hora de cada fala
  G.prog.capitulo = 'limbo'; G.prog.reino = 'valdoria';
  G.prog.flags.aberturaVista = true; G.prog.flags.espadaPartida = true;
  G.objetivo = new Objetivo(G.events, () => G.prog);
  G.lanterna = new Lanterna(G.scene, G.events, () => 0);
  G.player.an = { clearOvr: () => reg.push('an:clearOvr'), stopMove() {}, playOvr() {} };
  G.player.powers = {};
  G.player.aplicarProgresso = (prog) => { G.player.powers.sombra = prog.poderes.includes('sombra'); reg.push('player:aplicarProgresso'); };
  const falso = G.palco;
  const palco = {
    travarFalas: false,
    fala(quem, texto) {
      cena.push(['fala', quem, texto]); reg.push(`fala:${quem}`);
      const morte = npc('morte'), corvo = npc('silencio');
      estados.push({
        quem, texto,
        morte: morte && { x: morte.pos.x, z: morte.pos.z, pose: morte._base },
        corvo: corvo && { x: corvo.pos.x, y: corvo.pos.y, z: corvo.pos.z },
        chama: G.lanterna.sprite.visible ? { x: G.lanterna.sprite.position.x, y: G.lanterna.sprite.position.y, z: G.lanterna.sprite.position.z } : null,
        acesa: G.lanterna.acesa, aldren: { x: G.player.pos.x, z: G.player.pos.z, yaw: G.player.yaw },
      });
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

// o jogo girando: os NPCs andam, a Lanterna segue e o Diretor conta as esperas, até o aviso `cena:fim`
function quadro(dt) {
  for (const n of [...G.npcs]) n.update(dt, G.player);
  G.lanterna.update(dt, G.player, null);
  G.director.update(dt);
}
async function ate(inicio, passos = 4000) {
  let acabou = false;
  const f = () => { G.events.off('cena:fim', f); acabou = true; };
  G.events.on('cena:fim', f);
  inicio();
  for (let i = 0; i < passos && !acabou; i++) { await girar(); quadro(0.25); }
  assert.ok(acabou, 'a cena terminou');
  await assentar();
}
// deixa a troca de reino e as gravações pendentes terminarem
async function assentar() { for (let i = 0; i < 12; i++) await girar(); }

async function noLimbo() {
  await CAPITULOS.limbo.entrar(false);
  assert.equal(G.reino, 'limbo');
}
const tocarPacto = () => void G.director.tocar(cenaPacto);

// ---------- entrar no Limbo ----------

test('limbo.entrar: o retorno do Limbo fica gravado antes de qualquer espera (cair aqui e continuar volta para cá)', async () => {
  const entrada = CAPITULOS.limbo.entrar(false);
  assert.deepEqual(G.prog.retorno, { reino: 'limbo', x: 0, z: 40, yaw: Math.PI });
  await entrada;
});

test('limbo.entrar: leva Aldren ao Limbo sem escurecer a tela (ela já está preta) e clareia devagar depois da troca', async () => {
  await noLimbo();
  const i = m.reg.indexOf('novoMundo:limbo');
  assert.ok(i >= 0, 'o mundo do Limbo nasceu');
  assert.ok(!m.reg.includes('palco:escurecer:0.6'), 'sem fade de ida: a tela já está preta do fim da Praça');
  assert.ok(m.reg.indexOf('palco:clarear:1.5') > i, 'a tela clareia, e só depois de o Limbo existir');
  assert.ok(m.reg.includes('jogador:0,40'), 'Aldren chega a (0, 40)');
  assert.ok(volta(G.player.yaw, Math.PI) < 1e-9, 'de frente para a mesa (para o norte)');
  assert.equal(G.prog.reino, 'limbo');
});

test('limbo.entrar: Aldren se levanta da queda e volta cheio de vida', async () => {
  G.player.state = 'dead'; G.player.hp = 3;
  await noLimbo();
  assert.ok(m.reg.includes('an:clearOvr'), 'a pose de caído sai');
  assert.equal(G.player.state, 'free');
  assert.equal(G.player.recuperou, 1);
  assert.equal(G.player.hp, G.player.maxHp);
});

test('limbo.entrar: a Morte espera de pé no marcador, de frente para Aldren, e o corvo está no ombro dela', async () => {
  await noLimbo();
  const morte = npc('morte'), corvo = npc('silencio');
  assert.ok(morte && corvo, 'a Morte e Silêncio existem');
  assert.equal(morte.modelo, 'morte'); assert.equal(corvo.modelo, 'silencio');
  assert.deepEqual([morte.pos.x, morte.pos.z], [MORTE.x, MORTE.z]);
  for (let i = 0; i < 20; i++) quadro(0.1);
  assert.ok(volta(morte.yaw, 0) < 0.35, `a Morte olha para o sul, para Aldren (yaw ${morte.yaw.toFixed(2)})`);
  const ombro = morte.corpo.ponto('pouso', new (morte.pos.constructor)());
  assert.ok(ombro, 'o corpo da Morte tem o ponto do ombro');
  assert.ok(Math.hypot(corvo.pos.x - ombro.x, corvo.pos.y - ombro.y, corvo.pos.z - ombro.z) < 0.05, 'Silêncio pousa no ombro da Morte, no ar, sem pisar o chão');
  morte.pos.x += 2; morte.pos.z -= 1;
  quadro(0.1);
  assert.ok(Math.hypot(corvo.pos.x - morte.pos.x, corvo.pos.z - morte.pos.z) < 1, 'e vai com ela quando ela anda');
});

test('limbo.entrar: o objetivo manda se aproximar da mesa', async () => {
  await noLimbo();
  assert.deepEqual(G.objetivo.atual, { id: 'mesa', texto: 'Aproxime-se da mesa', alvo: { reino: 'limbo', x: MESA.x, z: MESA.z } });
});

test('limbo.entrar: o gatilho do pacto fica a 6 m da mesa, dispara a cena uma vez, e espera se outra cena estiver tocando', async () => {
  await noLimbo();
  assert.equal(GATILHO_MESA, 6);
  const g = G.gatilhos.lista.find((q) => q.id === 'pacto');
  assert.ok(g, 'o gatilho existe');
  assert.deepEqual([g.x, g.z, g.raio], [MESA.x, MESA.z, 6]);
  G.gatilhos.update(MESA.x, MESA.z + 6.5);
  assert.equal(G.director.ativo, false, 'a 6,5 m ainda não');
  void G.director.tocar({ id: 'outra', rodar: () => new Promise(() => {}) });
  assert.equal(g.usar(), false, 'com outra cena tocando o gatilho diz "agora não" e tenta de novo no quadro seguinte');
  G.director._cena = null;                                                     // a outra cena acabou
  G.gatilhos.update(MESA.x, MESA.z + 5.9);
  assert.equal(G.director.ativo, true, 'a 5,9 m a cena começa');
  assert.equal(G.mode, 'cutscene');
  assert.equal(G.gatilhos.lista.find((q) => q.id === 'pacto'), undefined, 'e o gatilho não se repete');
  await ate(() => {});                                                         // deixa a cena terminar (o teste não a deixa solta)
});

test('limbo.entrar de novo (continuar o jogo no Limbo): o mundo não troca outra vez e não nasce uma segunda Morte', async () => {
  await noLimbo();
  const mundos = m.reg.filter((r) => r === 'novoMundo:limbo').length;
  await CAPITULOS.limbo.entrar(true);
  assert.equal(m.reg.filter((r) => r === 'novoMundo:limbo').length, mundos, 'o mesmo mundo');
  assert.equal(G.npcs.filter((n) => n.id === 'morte').length, 1);
  assert.equal(G.npcs.filter((n) => n.id === 'silencio').length, 1);
  assert.equal(G.gatilhos.lista.filter((q) => q.id === 'pacto').length, 1);
});

test('limbo.entrar: se o mundo do Limbo não nasce, a tela clareia assim mesmo e o erro sobe (o jogo não fica preso no preto)', async () => {
  const mudo = silenciar();
  try {
    m.falharAoCriar('limbo');
    await assert.rejects(() => CAPITULOS.limbo.entrar(false), /sem WebGL/);
    assert.ok(m.reg.includes('palco:clarear:1.5'));
  } finally { mudo.restaurar(); }
});

// ---------- o pacto ----------

test('o pacto: faixas, as 18 falas do roteiro na ordem, os dois cartões e a tela preta no fim', async () => {
  await noLimbo();
  await ate(tocarPacto);
  const falas = nomes('fala').map((r) => [r[1], r[2]]);
  assert.deepEqual(falas, FALAS.pacto, 'as 18 falas, na ordem e sem mudar uma palavra');
  assert.equal(FALAS.pacto.length, 18);
  const faixas = nomes('faixas').map((r) => r[1]);
  assert.equal(faixas[0], true); assert.equal(faixas.at(-1), false);
  const cartoes = nomes('cartao');
  assert.deepEqual(cartoes.map((c) => [c[1], c[2]]), [['habilidade', CARTOES.marca], ['habilidade', CARTOES.passo]], 'a Marca primeiro, depois o Passo da Morte');
  assert.ok(m.reg.indexOf('cartao:habilidade') > m.reg.lastIndexOf('fala:Morte'), 'os cartões vêm depois da última fala');
  const escuros = nomes('escurecer');
  assert.ok(escuros.some((r) => r[1] > 0), 'a tela escurece devagar antes de ir ao Vale');
});

test('o pacto: o primeiro corte esconde o salto de Aldren para a mesa; ele não se senta e fica de frente para a Morte', async () => {
  await noLimbo();
  const antes = m.reg.length;
  await ate(tocarPacto);
  const depois = m.reg.slice(antes);
  const corte = depois.indexOf('cam'), salto = depois.indexOf(`jogador:${PACTO.aldren.x},${PACTO.aldren.z}`);
  assert.ok(corte >= 0 && salto > corte, 'a câmera corta antes de Aldren aparecer perto da mesa');
  const primeira = m.estados[0].aldren;
  assert.deepEqual([primeira.x, primeira.z], [PACTO.aldren.x, PACTO.aldren.z]);
  assert.ok(volta(primeira.yaw, Math.PI) < 1e-9, 'de frente para o norte, para a Morte');
  assert.ok(Math.hypot(primeira.x - MESA.x, primeira.z - MESA.z) > 1.2, 'do lado de cá da mesa: não senta (a mesa tem 0,8 m de raio)');
  assert.ok(m.estados.every((e) => Math.hypot(e.aldren.x - MESA.x, e.aldren.z - MESA.z) > 1.2), 'e não se senta em nenhum momento');
});

test('o pacto: a Morte fala com a pose de falar quando é a vez dela e fica parada quando é a de Aldren', async () => {
  await noLimbo();
  await ate(tocarPacto);
  assert.equal(POSES.falar, 'falar');
  for (const e of m.estados) assert.equal(e.morte.pose, e.quem === 'Morte' ? POSES.falar : 'parado', `na fala "${e.texto.slice(0, 24)}…"`);
});

test('o pacto: antes do toque a Lanterna está apagada; no toque a Morte vai até Aldren, as runas e a chama aparecem, e a chama fica na mão esquerda dele', async () => {
  await noLimbo();
  await ate(tocarPacto);
  const i15 = FALAS.pacto.findIndex((f) => f[1].startsWith('Essa chama'));
  assert.equal(i15, 15);
  assert.ok(m.estados.slice(0, i15).every((e) => !e.acesa && !e.chama), 'sem chama nenhuma até o toque');
  const e = m.estados[i15];
  assert.ok(e.acesa && e.chama, 'a Lanterna acende e a chama aparece');
  assert.ok(Math.hypot(e.morte.x - e.aldren.x, e.morte.z - e.aldren.z) < 1.5, 'a Morte já está ao lado de Aldren');
  const s = Math.sin(e.aldren.yaw), c = Math.cos(e.aldren.yaw);
  const mao = { x: e.aldren.x + s * 0.4 + c * 0.3, z: e.aldren.z + c * 0.4 - s * 0.3 };     // a frente do cavaleiro é (sin, cos); a esquerda dele, (cos, −sin)
  assert.ok(Math.hypot(e.chama.x - mao.x, e.chama.z - mao.z) < 0.5, `a chama está na mão esquerda (${e.chama.x.toFixed(2)}, ${e.chama.z.toFixed(2)})`);
  assert.ok(e.chama.y > G.player.pos.y + 0.7 && e.chama.y < G.player.pos.y + 1.6, `à altura da mão (${e.chama.y.toFixed(2)} m), não do chão nem da cabeça`);
  const sons = m.visto.map((v) => v.nome === 'som' ? `som:${v.d.id}` : v.nome === 'fala' ? `fala:${v.d.quem}:${v.d.texto}` : v.nome === 'lanterna' ? `lanterna:${v.d.acesa}` : null).filter(Boolean);
  const iRunas = sons.indexOf('som:runas'), iFala14 = sons.indexOf(`fala:Morte:${FALAS.pacto[14][1]}`), iFala15 = sons.indexOf(`fala:Morte:${FALAS.pacto[15][1]}`);
  assert.ok(iFala14 >= 0 && iRunas > iFala14 && iFala15 > iRunas, 'o som das runas vem entre "É por isso que gosto…" e "Essa chama…"');
  assert.ok(sons.indexOf('lanterna:true') > iFala14 && sons.indexOf('lanterna:true') < iFala15, 'a Lanterna acende no toque');
});

test('o pacto: Silêncio sai do ombro da Morte e voa até a chama antes de "Ele vai com você"', async () => {
  await noLimbo();
  await ate(tocarPacto);
  const i16 = 16, i17 = 17;
  const antes = m.estados[i16], depois = m.estados[i17];
  const doOmbro = Math.hypot(antes.corvo.x - antes.morte.x, antes.corvo.z - antes.morte.z);
  assert.ok(doOmbro < 0.6, `ainda no ombro dela na fala das runas (a ${doOmbro.toFixed(2)} m)`);
  assert.ok(depois.chama, 'a chama continua à vista');
  const dist = Math.hypot(depois.corvo.x - depois.chama.x, depois.corvo.y - depois.chama.y, depois.corvo.z - depois.chama.z);
  assert.ok(dist < 0.5, `na última fala o corvo está na chama (a ${dist.toFixed(2)} m)`);
  assert.ok(Math.hypot(depois.corvo.x - depois.morte.x, depois.corvo.z - depois.morte.z) > 0.4, 'e saiu do ombro da Morte');
});

test('o pacto: o fim guarda tudo (pacto, Lanterna, Marca 1, 1 morte, Passo da Morte), acende a Lanterna, solta a chama da mão e leva ao Vale', async () => {
  await noLimbo();
  await ate(tocarPacto);
  const p = G.prog;
  assert.equal(p.flags.pacto, true); assert.equal(p.flags.lanterna, true);
  assert.equal(p.marca, 1); assert.equal(p.mortes, 1);
  assert.deepEqual(p.poderes, ['sombra']);
  assert.equal(G.player.powers.sombra, true, 'o Passo da Morte já vale para o Player (tecla C)');
  assert.equal(m.avisos('poder:novo').length, 1); assert.deepEqual(m.avisos('poder:novo')[0], { id: 'sombra' });
  assert.equal(G.lanterna.acesa, true);
  for (let i = 0; i < 6; i++) G.lanterna.update(0.5, G.player, null);
  assert.equal(G.lanterna.sprite.visible, false, 'solta da mão: sem objetivo ela some, e não fica presa na mão de Aldren');
  assert.equal(G.objetivo.atual, null, 'o objetivo da mesa acabou');
  assert.equal(p.capitulo, 'vale');
  assert.deepEqual(p.retorno, { reino: 'valdoria', x: PRACA.x, z: PRACA.z - 4.5, yaw: 0 });
  assert.equal(G.reino, 'valdoria', 'Aldren acorda em Valdoria, na praça');
  assert.equal(G.prog.reino, 'valdoria');
  assert.ok(validar(JSON.parse(JSON.stringify(p))), 'o jogo salvo é válido');
  assert.ok(m.saves.some((s) => s.motivo === 'capitulo' && s.prog.capitulo === 'vale' && s.prog.flags.pacto === true), 'gravou ao passar ao Vale');
  assert.ok(G.phase === FASE.vale, 'de manhã cedo');
});

test('o pacto pulado no meio de uma fala guarda tudo do mesmo jeito e leva ao Vale', async () => {
  await noLimbo();
  m.palco.travarFalas = true;
  const fim = new Promise((resolver) => { const f = () => { G.events.off('cena:fim', f); resolver(); }; G.events.on('cena:fim', f); });
  tocarPacto();
  for (let i = 0; i < 40 && m.estados.length < 1; i++) { await girar(); quadro(0.25); }
  assert.ok(m.estados.length >= 1, 'a cena chegou a uma fala');
  G.director.pular();
  await fim; await assentar();
  const p = G.prog;
  assert.deepEqual([p.flags.pacto, p.flags.lanterna, p.marca, p.mortes, p.poderes], [true, true, 1, 1, ['sombra']]);
  assert.equal(p.capitulo, 'vale'); assert.equal(G.reino, 'valdoria');
  assert.equal(G.player.powers.sombra, true); assert.equal(G.lanterna.acesa, true);
  assert.equal(nomes('cartao').length, 0, 'pular não mostra os cartões');
  assert.equal(nomes('faixas').at(-1)[1], false, 'as faixas saem');
});

test('o pacto com um erro no meio da cena guarda tudo do mesmo jeito (o fim sempre roda)', async () => {
  const mudo = silenciar();
  try {
    await noLimbo();
    m.palco.fala = () => { throw new Error('a caixa de fala quebrou'); };
    await ate(tocarPacto);
    assert.deepEqual([G.prog.flags.pacto, G.prog.marca, G.prog.poderes], [true, 1, ['sombra']]);
    assert.equal(G.prog.capitulo, 'vale');
  } finally { mudo.restaurar(); }
});

test('o fim do pacto é idempotente: tocar a cena de novo não soma outra Marca nem outra morte', async () => {
  await noLimbo();
  await ate(tocarPacto);
  await noLimbo().catch(() => {});                                  // Aldren de volta ao Limbo, com o pacto feito
  G.prog.capitulo = 'limbo';
  await ate(tocarPacto);
  assert.deepEqual([G.prog.marca, G.prog.mortes, G.prog.poderes], [1, 1, ['sombra']]);
  assert.equal(m.avisos('poder:novo').length, 1, 'o poder novo só é avisado uma vez');
});

// ---------- o Vale (só a chegada; as cenas de Vale-Claro são da Tarefa 19) ----------

test('vale.entrar: Aldren acorda na praça de manhã cedo, sem fade de ida, a tela clareia, e Silêncio está no ombro dele', async () => {
  await noLimbo();
  Object.assign(G.prog.flags, { pacto: true, lanterna: true }); G.prog.marca = 1; G.prog.poderes = ['sombra'];
  G.prog.capitulo = 'vale';
  m.reg.length = 0;
  await CAPITULOS.vale.entrar(false);
  assert.equal(G.reino, 'valdoria');
  assert.ok(m.reg.includes('novoMundo:valdoria'));
  assert.ok(!m.reg.includes('palco:escurecer:0.6'), 'sem fade de ida (a tela já está preta)');
  assert.ok(m.reg.includes('palco:clarear:1.5'));
  assert.equal(G.phase, FASE.vale);
  assert.ok(m.reg.includes(`jogador:${PRACA.x},${PRACA.z - 4.5}`), 'acorda 4,5 m ao norte do centro da praça');
  const corvo = npc('silencio');
  assert.ok(corvo, 'Silêncio acompanha Aldren');
  for (let i = 0; i < 60; i++) quadro(0.1);
  const d = Math.hypot(corvo.pos.x - G.player.pos.x, corvo.pos.z - G.player.pos.z);
  assert.ok(d < 0.6, `no ombro de Aldren (a ${d.toFixed(2)} m)`);
  assert.ok(corvo.pos.y > G.player.pos.y + 1.3 && corvo.pos.y < G.player.pos.y + 2, 'à altura do ombro');
});

test('garantirSilencio: só existe depois da Lanterna, e uma vez só', () => {
  assert.equal(garantirSilencio(), null, 'sem a Lanterna não há corvo');
  G.prog.flags.lanterna = true;
  const a = garantirSilencio(), b = garantirSilencio();
  assert.ok(a && a === b);
  assert.equal(G.npcs.filter((n) => n.id === 'silencio').length, 1);
});

test('progDoCapitulo("limbo") põe Aldren de frente para a mesa, no mesmo retorno que o capítulo grava', () => {
  assert.deepEqual(progDoCapitulo('limbo').retorno, { reino: 'limbo', x: 0, z: 40, yaw: Math.PI });
});

// ---------- a câmera do pacto ----------

function naTela(pos, alvo, ponto, fov = 62, aspecto = 16 / 9) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const f = norm(sub(alvo, pos)), dir = norm(cruz(f, [0, 1, 0])), cima = cruz(dir, f);
  const v = sub(ponto, pos), z = dot(v, f), t = Math.tan((fov * Math.PI) / 360);
  return { x: dot(v, dir) / z / (t * aspecto), y: dot(v, cima) / z / t, z };
}
const MORTE_ALT = 2.0, ALDREN_ALT = 1.85;
// quem está em cena em cada fase: na conversa a Morte fica no marcador; no toque ela está ao lado de Aldren
const atoresDa = (fase) => [
  { id: 'a Morte', x: fase === 'mesa' ? PACTO.morte.x : PACTO.toque.x, z: fase === 'mesa' ? PACTO.morte.z : PACTO.toque.z, alt: MORTE_ALT },
  { id: 'Aldren', x: PACTO.aldren.x, z: PACTO.aldren.z, alt: ALDREN_ALT },
  { id: 'a mesa', x: MESA.x, z: MESA.z, alt: 0.8, raio: 0.8 },
];

test('PLANO_DA_FALA: cada uma das 18 falas tem um plano, e todos os planos existem', () => {
  assert.equal(PLANO_DA_FALA.length, FALAS.pacto.length);
  for (const [i, nome] of PLANO_DA_FALA.entries()) assert.ok(PLANOS_PACTO[nome], `a fala ${i} usa o plano "${nome}", que não existe`);
  const usados = new Set(PLANO_DA_FALA);
  for (const nome of Object.keys(PLANOS_PACTO)) assert.ok(usados.has(nome) || ['caminhada', 'mao', 'corvo'].includes(nome), `o plano "${nome}" não é usado por nenhuma fala`);
});

test('PLANOS_PACTO: o foco cai acima da caixa de fala e no meio da largura, a câmera fica a 1,5 m ou mais do foco e acima do chão', () => {
  for (const [nome, p] of Object.entries(PLANOS_PACTO)) {
    const cam = [MESA.x + p.pos[0], p.pos[1], MESA.z + p.pos[2]], foco = [MESA.x + p.alvo[0], p.alvo[1], MESA.z + p.alvo[2]];
    const alvo = enquadrar({ x: cam[0], y: cam[1], z: cam[2] }, { x: foco[0], y: foco[1], z: foco[2] });
    const t = naTela(cam, [alvo.x, alvo.y, alvo.z], foco);
    assert.ok(t.z >= 1.5, `${nome}: a câmera fica a ${t.z.toFixed(2)} m do foco (mínimo 1,5 m)`);
    assert.ok(t.y > 0.25 && t.y < 0.5, `${nome}: o foco cai em y = ${t.y.toFixed(3)} (a caixa de fala cobre a parte de baixo)`);
    assert.ok(Math.abs(t.x) < 0.05, `${nome}: o foco fica no meio da largura (x = ${t.x.toFixed(3)})`);
    assert.ok(p.pos[1] >= 0.45, `${nome}: a câmera está a ${p.pos[1]} m do chão`);
    assert.ok(Array.isArray(p.fases) && p.fases.length > 0 && p.fases.every((f) => f === 'mesa' || f === 'toque'), `${nome}: diz em que fase da cena vale`);
  }
});

test('PLANOS_PACTO: a câmera não entra em ninguém nem na mesa, e ninguém fica na frente do foco', () => {
  for (const [nome, p] of Object.entries(PLANOS_PACTO)) {
    const cam = [MESA.x + p.pos[0], p.pos[1], MESA.z + p.pos[2]], foco = [MESA.x + p.alvo[0], p.alvo[1], MESA.z + p.alvo[2]];
    for (const fase of p.fases) {
      for (const a of atoresDa(fase)) {
        const rotulo = `${nome} (${fase})`;
        const d = Math.hypot(a.x - cam[0], a.z - cam[2]);
        assert.ok(!(d < (a.raio ?? 0) + (a.raio ? 0.3 : 1) && cam[1] < a.alt + 0.3), `${rotulo}: a câmera está dentro de ${a.id} (a ${d.toFixed(2)} m)`);
        const ex = foco[0] - cam[0], ez = foco[2] - cam[2];
        const naFrente = d > 0 && (a.x - cam[0]) * ex + (a.z - cam[2]) * ez > d * Math.hypot(ex, ez) * Math.cos((55 * Math.PI) / 180);
        const perto = Math.hypot(Math.max(0, d - 0.35), Math.max(0, cam[1] - a.alt));
        assert.ok(!(naFrente && perto < 1.2 && a.alt > 1), `${rotulo}: a câmera está colada em ${a.id} (a ${perto.toFixed(2)} m do corpo)`);
        const vx = foco[0] - cam[0], vz = foco[2] - cam[2], tt = ((a.x - cam[0]) * vx + (a.z - cam[2]) * vz) / (vx * vx + vz * vz);
        if (tt <= 0.02 || tt >= 0.97) continue;
        const lado = Math.hypot(a.x - (cam[0] + vx * tt), a.z - (cam[2] + vz * tt)), linha = cam[1] + (foco[1] - cam[1]) * tt;
        assert.ok(!(lado < (a.raio ?? 0.55) && linha < a.alt), `${rotulo}: ${a.id} fica na frente do foco (a ${lado.toFixed(2)} m da linha de visão, que passa a ${linha.toFixed(2)} m do chão)`);
      }
    }
  }
});

test('as câmeras da cena usam os planos de PLANO_DA_FALA, na ordem, e começam com um corte', async () => {
  await noLimbo();
  await ate(tocarPacto);
  const cameras = nomes('cam').map((r) => r[1]);
  assert.equal(cameras[0].dur, 0, 'o primeiro plano é um corte');
  assert.ok(ALTURA_DO_FOCO > 0);
  const alturaDoChao = REINOS.limbo.height(0, 0);        // o chão do Limbo, onde a câmera estava (o mundo de agora já é o do Vale)
  const esperadoPrimeiro = PLANOS_PACTO[PLANO_DA_FALA[0]];
  assert.ok(Math.abs(cameras[0].pos.x - (MESA.x + esperadoPrimeiro.pos[0])) < 1e-9 && Math.abs(cameras[0].pos.y - (alturaDoChao + esperadoPrimeiro.pos[1])) < 1e-9, 'o primeiro corte é o plano da fala 0');
});
