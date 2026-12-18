// Troca de reino (src/logica/reinos.js): a sequência do desenho §5.10, o que ela limpa, a falha no meio, a fila e o renascer em outro reino.
// Roda em Node puro: o World de verdade precisa de WebGL, então `costuras.novoMundo` devolve mundos falsos (tests/_falsos.mjs).
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { Sombra } from '../src/logica/sombra.js';
import { novoProgresso, REINOS_VALIDOS } from '../src/logica/progresso.js';
import { iniciarMorte } from '../src/logica/morte.js';
import { atmoAt } from '../src/realms/valdoria.js';
import limbo from '../src/realms/limbo.js';
import {
  REINOS, costuras, criarMundo, atmosferaDe, mudarReino, garantirReino, trocarReino, DURACAO_DO_FADE, LIMITE_DA_ESPERA_MS,
} from '../src/logica/reinos.js';
import { prepararReinos, limparG, morrerEm, renascer } from './_falsos.mjs';

const PONTO = { x: 0, z: 40, yaw: Math.PI };
let m;
const preparar = (opcoes) => { m = prepararReinos({ costuras, ...opcoes }); };
beforeEach(() => preparar());
afterEach(() => limparG());

const girar = () => new Promise((resolver) => setImmediate(resolver));
// Deixa passar os fades adiados até todas as promessas terminarem (certas ou erradas).
async function acabar(...promessas) {
  let fim = false;
  const todas = Promise.allSettled(promessas).then(() => { fim = true; });
  while (!fim) { m.palco.liberar(); await girar(); }
  await todas;
}
// o registro da troca sem a limpeza de poderes e flechas (que tem teste próprio)
const sequencia = () => m.reg.filter((r) => r !== 'poderes:limpos' && r !== 'flechas:limpas');
const FADE = `${DURACAO_DO_FADE}`;

// ---------- os reinos ----------

test('REINOS tem exatamente os reinos que um jogo salvo pode dizer', () => {
  assert.deepEqual(Object.keys(REINOS).sort(), [...REINOS_VALIDOS].sort());
  for (const [id, def] of Object.entries(REINOS)) assert.equal(def.id, id, `o id de "${id}" na definição`);
});

test('criarMundo(id) cria o mundo da definição do reino; um id desconhecido é erro em português', () => {
  const mundo = criarMundo('limbo');
  assert.equal(mundo.def, limbo);
  assert.deepEqual(m.reg, ['novoMundo:limbo']);
  assert.throws(() => criarMundo('inferno'), /reino desconhecido.*inferno/);
  assert.throws(() => criarMundo('toString'), /reino desconhecido/, 'um nome herdado de Object não é reino');
});

test('atmosferaDe: def.atmo(fase), senão def.atmoFixed, senão o ciclo do dia (atmoAt)', () => {
  assert.deepEqual(atmosferaDe({ atmo: (fase) => ({ via: 'atmo', fase }) }, 1.7), { via: 'atmo', fase: 1.7 });
  const fixa = { via: 'fixa' };
  assert.equal(atmosferaDe({ atmoFixed: fixa }, 1.7), fixa);
  assert.deepEqual(atmosferaDe({ atmo: () => ({ via: 'atmo' }), atmoFixed: fixa }, 1.7), { via: 'atmo' }, 'com as duas, a que o reino calcula vence');
  assert.deepEqual(atmosferaDe({}, 1.7), { ...atmoAt(1.7) });
  assert.equal(atmosferaDe(limbo, 1.7).sunInt, 0, 'o Limbo não tem sol');
  G.phase = 3.3;
  assert.deepEqual(atmosferaDe({}), { ...atmoAt(3.3) }, 'sem fase explícita vale G.phase');
});

// ---------- mudarReino (o miolo síncrono) ----------

test('mudarReino segue a ordem do desenho: tira o mundo velho, cria o novo, acende a luz, assa o céu, carrega o chão e põe o cavaleiro', () => {
  mudarReino('limbo', PONTO);
  assert.deepEqual(sequencia(), [
    'dispose:valdoria', 'lugares:reiniciar', 'novoMundo:limbo', 'luz', 'ceu', 'preload:limbo:0,40', 'jogador:0,40', 'camera', 'lugares:0,40', 'musica:limbo', 'evento:reino',
  ]);
  assert.equal(G.world.id, 'limbo');
  assert.equal(G.player.yaw, Math.PI);
});

test('a luz do reino novo é a atmosfera dele: no Limbo sem sol; na volta, o ciclo do dia da Valdoria', () => {
  mudarReino('limbo', PONTO);
  assert.equal(m.atmos.at(-1), limbo.atmo(G.phase));
  assert.equal(m.atmos.at(-1).sunInt, 0);
  G.phase = 4.1;
  mudarReino('valdoria', PONTO);
  assert.deepEqual({ ...m.atmos.at(-1) }, { ...atmoAt(4.1) });
});

test('o aviso `reino {de, para}` sai com o mundo, o reino, o progresso e o cavaleiro já no lugar', () => {
  let visto = null;
  G.events.on('reino', (d) => {
    visto = { d, mundo: G.world.id, reino: G.reino, salvo: G.prog.reino, x: G.player.pos.x, z: G.player.pos.z };
  });
  const r = mudarReino('limbo', { x: 3, z: 41, yaw: 0 });
  assert.deepEqual(visto, { d: { de: 'valdoria', para: 'limbo' }, mundo: 'limbo', reino: 'limbo', salvo: 'limbo', x: 3, z: 41 });
  assert.deepEqual(r, { de: 'valdoria', para: 'limbo' });
});

test('quem era do reino que sai não vai junto: NPCs e inimigos são descartados e as listas esvaziam', () => {
  const n = m.npc(), e1 = m.inimigo(), e2 = m.inimigo();
  mudarReino('limbo', PONTO);
  assert.deepEqual([n.disposto, e1.disposto, e2.disposto], [true, true, true]);
  assert.equal(G.npcs.length, 0);
  assert.equal(G.enemies.length, 0);
});

test('os pontos de interação do reino que sai somem (e um usar() pendente é solto)', () => {
  G.interacao.registrar({ id: 'mesa', x: 0, z: 0, raio: 2, texto: 'Usar', usar() {} });
  G.interacao.registrar({ id: 'vela', x: 5, z: 5, raio: 2, texto: 'Acender', usar() {} });
  mudarReino('limbo', PONTO);
  assert.equal(G.interacao.pontos.length, 0);
});

test('os gatilhos do reino que sai somem; mudar de lugar dentro do mesmo reino não os tira', () => {
  G.gatilhos.registrar({ id: 'praca', x: 0, z: 0, raio: 30, usar() {} });
  mudarReino('valdoria', PONTO);                         // já é este o mundo: só o cavaleiro muda de lugar
  assert.equal(G.gatilhos.lista.length, 1, 'no mesmo reino o gatilho segue armado');
  mudarReino('limbo', PONTO);
  assert.equal(G.gatilhos.lista.length, 0);
});

test('um limpar de gatilhos que lança não impede a troca de reino', () => {
  G.gatilhos = { limpar() { throw new Error('quebrou'); } };
  const npc = m.npc();
  const original = console.error, avisos = [];
  console.error = (...a) => { avisos.push(a); };
  try { mudarReino('limbo', PONTO); } finally { console.error = original; }
  assert.equal(G.world.id, 'limbo');
  assert.equal(npc.disposto, true);
  assert.equal(avisos.length, 1);
  assert.match(String(avisos[0][0]), /gatilhos/);
});

test('o combate do reino que sai some: poderes, flechas, alvo, trava da câmera, chefe e fichas de ataque', () => {
  const e = m.inimigo();
  G.player.target = e; G.camRig.lock = e; G.chefe = e; G.combat.attackers = 2;
  mudarReino('limbo', PONTO);
  assert.ok(m.reg.includes('poderes:limpos') && m.reg.includes('flechas:limpas'));
  assert.equal(G.player.target, null);
  assert.equal(G.camRig.lock, null);
  assert.equal(G.chefe, null);
  assert.equal(G.combat.attackers, 0, 'sem inimigo vivo, ninguém segura ficha de ataque');
});

test('trocar de reino no meio do duelo o cancela e esquece (e apaga as dicas): o Gorthak ficou no reino que saiu', () => {
  let cancelou = 0;
  G.duelo = { cancelar() { cancelou++; } }; G.ajuda = 'Botão direito: guarda';
  mudarReino('limbo', PONTO);
  assert.equal(cancelou, 1);
  assert.equal(G.duelo, null);
  assert.equal(G.ajuda, '');
});

test('um duelo que lança ao cancelar não impede a troca de reino', () => {
  G.duelo = { cancelar() { throw new Error('quebrou'); } };
  const original = console.error, avisos = [];
  console.error = (...a) => { avisos.push(a); };
  try { assert.doesNotThrow(() => mudarReino('limbo', PONTO)); } finally { console.error = original; }
  assert.equal(G.duelo, null);
  assert.equal(G.world.id, 'limbo');
  assert.equal(avisos.length, 1);
  assert.match(String(avisos[0][0]), /duelo/);
});

test('a Sombra do reino que sai some da cena, o progresso a guarda e, no reino dela, ela volta', () => {
  G.prog.sombra = { reino: 'valdoria', x: 5, z: 6, cinzas: 30 };
  G.sombra = new Sombra(G.prog.sombra);
  const velha = G.sombra;
  mudarReino('limbo', PONTO);
  assert.equal(G.scene.children.includes(velha.grupo), false, 'a cápsula velha saiu da cena');
  assert.deepEqual(G.prog.sombra, { reino: 'valdoria', x: 5, z: 6, cinzas: 30 }, 'o progresso guarda a Sombra');
  assert.notEqual(G.sombra, velha);
  assert.equal(G.sombra.dados, G.prog.sombra);
  assert.equal(G.sombra.grupo.visible, false, 'escondida fora do reino dela');
  mudarReino('valdoria', PONTO);
  assert.equal(G.sombra.grupo.visible, true, 'de volta ao reino dela');
  assert.equal(G.scene.children.filter((o) => o.name === 'sombra').length, 1, 'só uma cápsula na cena');
});

test('sem Sombra no progresso, nenhuma Sombra aparece depois da troca', () => {
  mudarReino('limbo', PONTO);
  assert.equal(G.sombra, null);
});

test('para o reino em que já está, só reposiciona: sem aviso, sem trocar o mundo, sem limpar nada', () => {
  const n = m.npc(), mundo = G.world;
  const r = mudarReino('valdoria', { x: 10, z: 20, yaw: 1 });
  assert.equal(r, null);
  assert.equal(G.world, mundo);
  assert.equal(n.disposto, false);
  assert.deepEqual(m.reg, ['preload:valdoria:10,20', 'jogador:10,20', 'camera', 'lugares:10,20']);
  assert.deepEqual(m.avisos('reino'), []);
  assert.deepEqual([G.player.pos.x, G.player.pos.z, G.player.yaw], [10, 20, 1]);
});

test('para o reino em que já está, as marcas (G.reino e o reino do progresso) ficam certas', () => {
  G.reino = 'limbo'; G.prog.reino = 'limbo';          // um jogo salvo no Limbo cujo mundo carregado é a Valdoria
  mudarReino('valdoria', PONTO);
  assert.deepEqual([G.reino, G.prog.reino], ['valdoria', 'valdoria']);
});

test('uma chegada sem yaw mantém para onde o cavaleiro olhava', () => {
  G.player.yaw = 2;
  mudarReino('limbo', { x: 1, z: 2 });
  assert.equal(G.player.yaw, 2);
});

test('um reino ou uma chegada inválidos lançam erro sem tocar em nada', () => {
  const mundo = G.world, n = m.npc();
  const casos = [
    ['inferno', PONTO, /reino desconhecido/],
    ['limbo', null, /chegada/],
    ['limbo', {}, /chegada/],
    ['limbo', { x: 'a', z: 1 }, /chegada/],
    ['limbo', { x: NaN, z: 1 }, /chegada/],
    ['limbo', { x: 1, z: Infinity }, /chegada/],
  ];
  for (const [id, chegada, erro] of casos) assert.throws(() => mudarReino(id, chegada), erro, `${id} ${JSON.stringify(chegada)}`);
  assert.equal(G.world, mundo);
  assert.equal(n.disposto, false);
  assert.equal(G.reino, 'valdoria');
  assert.deepEqual(m.reg, []);
});

test('sem progresso (campo de treino) a troca funciona e não mexe em nenhum progresso', () => {
  G.prog = null;
  const r = mudarReino('limbo', PONTO);
  assert.deepEqual(r, { de: 'valdoria', para: 'limbo' });
  assert.equal(G.reino, 'limbo');
  assert.equal(G.prog, null);
  assert.equal(G.sombra, null);
});

test('a música vem de def.music (ou do id do reino); se o áudio não tem o tema, silencia em vez de deixar tocar o do reino anterior', () => {
  mudarReino('limbo', PONTO);
  assert.deepEqual(m.musicas, ['limbo']);
  m.temas.delete('valdoria');
  mudarReino('valdoria', PONTO);
  assert.deepEqual(m.musicas, ['limbo', 'valdoria', null]);
});

test('uma música que lança erro não desfaz a troca', () => {
  G.audio.music = () => { throw new Error('sem áudio'); };
  const erro = mock.method(console, 'error', () => {});
  try { mudarReino('limbo', PONTO); } finally { erro.mock.restore(); }
  assert.equal(G.world.id, 'limbo');
  assert.equal(erro.mock.callCount(), 1);
});

// ---------- falha no meio ----------

test('se o mundo novo não nasce, o reino de antes volta (mundo, luz, céu, Sombra), o erro sobe e nada é avisado', () => {
  G.prog.sombra = { reino: 'valdoria', x: 5, z: 6, cinzas: 30 };
  G.sombra = new Sombra(G.prog.sombra);
  const antes = G.world;
  m.falharAoCriar('limbo');
  const erro = mock.method(console, 'error', () => {});
  try { assert.throws(() => mudarReino('limbo', PONTO), /sem WebGL para limbo/); } finally { erro.mock.restore(); }
  assert.equal(antes.morto, true, 'o mundo velho foi descartado');
  assert.equal(G.world.id, 'valdoria');
  assert.equal(G.world.morto, false, 'e há um mundo vivo no lugar dele');
  assert.equal(G.reino, 'valdoria');
  assert.equal(G.prog.reino, 'valdoria');
  assert.deepEqual({ ...m.atmos.at(-1) }, { ...atmoAt(G.phase) }, 'a luz da Valdoria voltou');
  assert.equal(G.sombra.grupo.visible, true, 'a Sombra voltou');
  assert.deepEqual(m.avisos('reino'), []);
});

test('se algo falha depois de o mundo novo nascer, o mundo meio pronto é descartado e o de antes volta', () => {
  let chamadas = 0;
  const assar = G.sky.bakeEnv;
  G.sky.bakeEnv = () => { if (chamadas++ === 0) throw new Error('o céu quebrou'); assar(); };
  const erro = mock.method(console, 'error', () => {});
  try { assert.throws(() => mudarReino('limbo', PONTO), /o céu quebrou/); } finally { erro.mock.restore(); }
  const meio = m.mundos.find((w) => w.id === 'limbo');
  assert.equal(meio.morto, true, 'o Limbo meio pronto não fica na memória');
  assert.equal(G.world.id, 'valdoria');
  assert.equal(G.world.morto, false);
  assert.equal(G.reino, 'valdoria');
  assert.deepEqual(m.avisos('reino'), []);
  assert.deepEqual([G.player.pos.x, G.player.pos.z], [0, 0], 'o cavaleiro nem saiu do lugar');
});

// ---------- achatamentos e Lugares (src/logica/lugares.js) ----------

test('os achatamentos entram antes de a Valdoria ser construída (o terreno já gerado não muda); o Limbo não tem o que achatar', () => {
  criarMundo('limbo');
  assert.deepEqual(m.reg, ['novoMundo:limbo']);
  m.reg.length = 0;
  criarMundo('valdoria');
  assert.deepEqual(m.reg, ['achatar', 'novoMundo:valdoria']);
});

test('voltar à Valdoria também achata, logo antes de o mundo nascer', () => {
  mudarReino('limbo', PONTO);
  m.reg.length = 0;
  mudarReino('valdoria', { x: -80, z: 700, yaw: 0 });
  assert.deepEqual(sequencia().slice(0, 3), ['dispose:limbo', 'lugares:reiniciar', 'achatar']);
  assert.equal(m.reg.indexOf('novoMundo:valdoria'), m.reg.indexOf('achatar') + 1);
});

test('os Lugares do reino que sai são reiniciados logo depois do dispose do mundo e antes de o novo nascer', () => {
  mudarReino('limbo', PONTO);
  const i = (r) => m.reg.indexOf(r);
  assert.ok(i('dispose:valdoria') >= 0 && i('dispose:valdoria') < i('lugares:reiniciar') && i('lugares:reiniciar') < i('novoMundo:limbo'), m.reg.join(' > '));
});

test('os Lugares da chegada montam com o cavaleiro já lá e antes do aviso `reino` (a cena do pacto procura a mesa já montada)', () => {
  let visto = null;
  G.events.on('reino', () => { visto = [...m.reg]; });
  mudarReino('limbo', PONTO);
  assert.ok(visto, 'o aviso saiu');
  assert.ok(visto.includes('lugares:0,40'), 'a chegada montou antes de o aviso sair');
  assert.ok(visto.indexOf('jogador:0,40') < visto.indexOf('lugares:0,40'), 'e depois de o cavaleiro chegar');
});

test('para o reino em que já está, os Lugares também se atualizam na chegada nova', () => {
  mudarReino('valdoria', { x: 10, z: 20, yaw: 1 });
  assert.deepEqual(m.reg.filter((r) => r.startsWith('lugares:')), ['lugares:10,20']);
});

test('no modo título a chegada não monta Lugares, mas o reino que sai continua sendo limpo', () => {
  G.mode = 'title';
  mudarReino('limbo', PONTO);
  assert.deepEqual(m.reg.filter((r) => r.startsWith('lugares:')), ['lugares:reiniciar']);
});

test('sem Lugares em G (o campo de treino antigo, testes de outras áreas) a troca funciona do mesmo jeito', () => {
  G.lugares = null;
  assert.deepEqual(mudarReino('limbo', PONTO), { de: 'valdoria', para: 'limbo' });
  assert.equal(G.world.id, 'limbo');
});

test('um Lugares que lança, ao reiniciar ou ao montar, só é registrado: a troca segue e o aviso sai', () => {
  G.lugares = { reiniciar() { throw new Error('quebrou ao reiniciar'); }, update() { throw new Error('quebrou ao montar'); } };
  const erro = mock.method(console, 'error', () => {});
  try { mudarReino('limbo', PONTO); } finally { erro.mock.restore(); }
  assert.equal(G.world.id, 'limbo');
  assert.deepEqual(m.avisos('reino'), [{ de: 'valdoria', para: 'limbo' }]);
  const avisos = erro.mock.calls.map((c) => String(c.arguments[0]));
  assert.equal(avisos.filter((a) => /Lugares/.test(a)).length, 2, avisos.join(' | '));
});

// ---------- garantirReino (o começo de um jogo e o título) ----------

test('garantirReino só troca se o mundo carregado é outro; avisa, mas não escurece nem salva', () => {
  assert.equal(garantirReino('valdoria', PONTO), false);
  assert.deepEqual(m.reg, []);
  assert.equal(garantirReino('limbo', PONTO), true);
  assert.equal(G.world.id, 'limbo');
  assert.equal(m.avisos('reino').length, 1);
  assert.equal(m.saves.length, 0);
  assert.equal(m.reg.some((r) => r.startsWith('palco:')), false);
});

test('garantirReino acerta o reino do progresso mesmo sem trocar o mundo (um jogo salvo no Limbo que renasce na Valdoria)', () => {
  G.prog.reino = 'limbo';
  assert.equal(garantirReino('valdoria', PONTO), false);
  assert.equal(G.prog.reino, 'valdoria');
  assert.equal(G.reino, 'valdoria');
});

test('garantirReino com reino desconhecido lança sem tocar em nada', () => {
  const mundo = G.world;
  assert.throws(() => garantirReino('inferno', PONTO), /reino desconhecido/);
  assert.equal(G.world, mundo);
});

// ---------- trocarReino (com o escurecer) ----------

test('trocarReino escurece, troca, avisa, salva com o motivo "reino" e só então clareia', async () => {
  await trocarReino('limbo', PONTO);
  assert.deepEqual(sequencia(), [
    `palco:escurecer:${FADE}`,
    'dispose:valdoria', 'lugares:reiniciar', 'novoMundo:limbo', 'luz', 'ceu', 'preload:limbo:0,40', 'jogador:0,40', 'camera', 'lugares:0,40', 'musica:limbo', 'evento:reino',
    'salvar:reino',
    `palco:clarear:${FADE}`,
  ]);
  assert.equal(m.saves.length, 1);
  assert.equal(m.saves[0].motivo, 'reino');
  assert.equal(m.saves[0].prog.reino, 'limbo', 'o que foi gravado já diz o reino novo');
});

test('trocarReino espera o escurecer acabar: nada é descartado enquanto a tela ainda mostra o reino que sai', async () => {
  preparar({ adiar: true });
  const fim = trocarReino('limbo', PONTO);
  await girar();
  assert.deepEqual(m.reg, [`palco:escurecer:${FADE}`]);
  assert.equal(G.world.id, 'valdoria');
  await acabar(fim);
  assert.equal(G.world.id, 'limbo');
});

test('com semFade a troca não escurece nem clareia, mas avisa e salva', async () => {
  await trocarReino('limbo', PONTO, { semFade: true });
  assert.equal(m.reg.some((r) => r.startsWith('palco:')), false);
  assert.equal(G.reino, 'limbo');
  assert.deepEqual(m.saves.map((s) => s.motivo), ['reino']);
});

test('sem palco (testes, campo de treino sem cena) a troca também funciona', async () => {
  G.palco = null;
  await trocarReino('limbo', PONTO);
  assert.equal(G.reino, 'limbo');
});

test('sem progresso a troca não grava (campo de treino)', async () => {
  G.prog = null;
  await trocarReino('limbo', PONTO, { semFade: true });
  assert.equal(G.reino, 'limbo');
  assert.equal(m.saves.length, 0);
  assert.equal(m.reg.includes('salvar:reino'), false);
});

test('para o reino em que já está: reposiciona, sem aviso e sem salvar', async () => {
  await trocarReino('valdoria', { x: 7, z: 8, yaw: 0 });
  assert.deepEqual([G.player.pos.x, G.player.pos.z], [7, 8]);
  assert.deepEqual(m.avisos('reino'), []);
  assert.equal(m.saves.length, 0);
});

test('um erro ao gravar não desfaz a troca nem trava a tela; só é registrado', async () => {
  G.jogo.salvarAgora = async () => { throw new Error('disco cheio'); };
  const erro = mock.method(console, 'error', () => {});
  try { await trocarReino('limbo', PONTO, { semFade: true }); await girar(); } finally { erro.mock.restore(); }
  assert.equal(G.reino, 'limbo');
  assert.equal(erro.mock.callCount(), 1);
});

test('duas trocas seguidas se enfileiram: a segunda só começa quando a primeira terminou', async () => {
  preparar({ adiar: true });
  const a = trocarReino('limbo', PONTO);
  const b = trocarReino('valdoria', { x: 9, z: 9, yaw: 0 });
  await girar();
  assert.equal(m.reg.filter((r) => r.startsWith('palco:escurecer')).length, 1, 'só uma tela escurecendo por vez');
  await acabar(a, b);
  const iClarear = m.reg.indexOf(`palco:clarear:${FADE}`);
  const iSegundoEscurecer = m.reg.lastIndexOf(`palco:escurecer:${FADE}`);
  assert.ok(iClarear >= 0 && iClarear < iSegundoEscurecer, 'a primeira clareou antes de a segunda escurecer');
  assert.equal(G.world.id, 'valdoria');
  assert.deepEqual(m.avisos('reino'), [{ de: 'valdoria', para: 'limbo' }, { de: 'limbo', para: 'valdoria' }]);
});

test('um reino ou uma chegada inválidos rejeitam sem nem escurecer a tela', async () => {
  await assert.rejects(trocarReino('inferno', PONTO), /reino desconhecido/);
  await assert.rejects(trocarReino('limbo', { x: 1 }), /chegada/);
  assert.deepEqual(m.reg, []);
});

test('se a troca falha, a tela volta a clarear, a promessa rejeita, o reino de antes fica e a fila segue', async () => {
  m.falharAoCriar('limbo');
  const erro = mock.method(console, 'error', () => {});
  try {
    await assert.rejects(trocarReino('limbo', PONTO), /sem WebGL para limbo/);
  } finally { erro.mock.restore(); }
  assert.equal(m.reg.at(-1), `palco:clarear:${FADE}`, 'a tela não fica preta');
  assert.equal(G.world.id, 'valdoria');
  assert.equal(m.saves.length, 0, 'nada a gravar: nada mudou');
  await trocarReino('limbo', PONTO, { semFade: true });   // a falha não envenenou a fila
  assert.equal(G.world.id, 'limbo');
});

test('se o jogo mudou enquanto a tela escurecia (voltou ao título, jogo novo), a troca é abandonada e o palco do jogo novo não é tocado', async () => {
  preparar({ adiar: true });
  const fim = trocarReino('limbo', PONTO);
  await girar();
  G.prog = novoProgresso();                // outro jogo tomou o lugar
  m.palco.liberar();
  await fim;
  assert.equal(G.world.id, 'valdoria');
  assert.equal(G.reino, 'valdoria');
  assert.deepEqual(m.reg, [`palco:escurecer:${FADE}`], 'nem trocou, nem clareou, nem salvou');
  assert.deepEqual(m.avisos('reino'), []);
});

test('ao voltar a um reino com texturas PBR, a tela só clareia quando elas carregaram', async () => {
  let pronto;
  m.pbrCarregando('valdoria', new Promise((resolver) => { pronto = resolver; }));
  await trocarReino('limbo', PONTO);
  m.reg.length = 0;
  const volta = trocarReino('valdoria', PONTO);
  await girar();
  assert.equal(m.reg.includes(`palco:clarear:${FADE}`), false, 'ainda carregando: tela escura');
  pronto();
  await volta;
  assert.equal(m.reg.at(-1), `palco:clarear:${FADE}`);
});

test('texturas que nunca terminam não prendem a tela preta: passado o limite, a tela clareia', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  m.pbrCarregando('valdoria', new Promise(() => {}));
  await trocarReino('limbo', PONTO);
  m.reg.length = 0;
  const volta = trocarReino('valdoria', PONTO);
  await girar();
  assert.equal(m.reg.includes(`palco:clarear:${FADE}`), false);
  t.mock.timers.tick(LIMITE_DA_ESPERA_MS);
  await volta;
  assert.equal(m.reg.at(-1), `palco:clarear:${FADE}`);
});

test('texturas que falham também não prendem a tela', async () => {
  const falha = Promise.reject(new Error('textura 404'));
  falha.catch(() => {});                   // a falha é esperada: sem isto o Node a trataria como rejeição sem dono
  m.pbrCarregando('valdoria', falha);
  await trocarReino('limbo', PONTO);
  await trocarReino('valdoria', PONTO);
  assert.equal(m.reg.at(-1), `palco:clarear:${FADE}`);
  assert.equal(G.world.id, 'valdoria');
});

// ---------- renascer em outro reino (morte.js) ----------

test('renascer com o retorno em outro reino troca de reino e põe o cavaleiro no retorno; a Sombra fica no reino dela', () => {
  G.prog.retorno = { reino: 'valdoria', x: 100, z: 200, yaw: 0.5 };
  G.prog.cinzas = 40;
  mudarReino('limbo', PONTO);               // o cavaleiro está no Limbo...
  const morte = iniciarMorte();
  try {
    morrerEm(1, 2);                          // ...e cai lá
    assert.equal(G.prog.sombra.reino, 'limbo', 'a Sombra nasce no reino onde ele caiu');
    renascer();
    assert.equal(G.world.id, 'valdoria');
    assert.equal(G.reino, 'valdoria');
    assert.equal(G.prog.reino, 'valdoria');
    assert.deepEqual([G.player.pos.x, G.player.pos.z, G.player.yaw], [100, 200, 0.5]);
    assert.equal(G.sombra.grupo.visible, false, 'a Sombra ficou no Limbo');
    assert.deepEqual(m.avisos('reino').at(-1), { de: 'limbo', para: 'valdoria' });
  } finally { morte.parar(); }
});

test('renascer no mesmo reino do retorno não troca de mundo', () => {
  G.prog.retorno = { reino: 'valdoria', x: 100, z: 200, yaw: 0.5 };
  const mundo = G.world, morte = iniciarMorte();
  try { morrerEm(3, 4); renascer(); } finally { morte.parar(); }
  assert.equal(G.world, mundo);
  assert.deepEqual(m.avisos('reino'), []);
  assert.deepEqual(m.reg.filter((r) => !r.startsWith('salvar:')), [], 'nem um preload, nem câmera: o respawn() do Player já cuidou do cavaleiro');
});

test('sem retorno (antes de qualquer capítulo) renascer não troca de reino', () => {
  G.prog.retorno = null;
  mudarReino('limbo', PONTO);
  const morte = iniciarMorte();
  try { morrerEm(3, 4); renascer(); } finally { morte.parar(); }
  assert.equal(G.world.id, 'limbo');
});

test('se a troca do renascer falha, o erro só é registrado e o cavaleiro renasce mesmo assim', () => {
  G.prog.retorno = { reino: 'valdoria', x: 100, z: 200, yaw: 0.5 };
  mudarReino('limbo', PONTO);
  m.falharAoCriar('valdoria');
  const morte = iniciarMorte();
  const erro = mock.method(console, 'error', () => {});
  try { morrerEm(3, 4); renascer(); } finally { erro.mock.restore(); morte.parar(); }
  assert.ok(erro.mock.callCount() >= 1, 'o erro foi registrado');
  assert.match(String(erro.mock.calls[0].arguments[0]), /\[morte\]/, 'registrado pelo próprio morte.js, não só pelo barramento de eventos');
  assert.equal(G.player.dead, false);
  assert.equal(G.world.id, 'limbo', 'o reino de antes foi restaurado');
});
