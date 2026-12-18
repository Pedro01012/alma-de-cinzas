import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarJogo, podeSalvar, AVISOS } from '../src/logica/jogo.js';
import { criarSalvar } from '../src/logica/salvar.js';
import { novoProgresso } from '../src/logica/progresso.js';
import { Eventos } from '../src/logica/eventos.js';
import { Diretor } from '../src/logica/diretor.js';
import { Interacao } from '../src/logica/interacao.js';
import { Gatilhos } from '../src/logica/gatilhos.js';

const silenciar = () => {
  const original = console.error;
  const chamadas = [];
  console.error = (...a) => { chamadas.push(a); };
  return { chamadas, restaurar: () => { console.error = original; } };
};

// disco em memória com a mesma rotação do disco de verdade: gravar guarda o principal (se for JSON) como .bak
function criarDisco(salvo) {
  const estado = { principal: null, bak: null };
  if (typeof salvo === 'string') estado.principal = salvo;
  else if (salvo && salvo.principal !== undefined) Object.assign(estado, salvo);
  else if (salvo) estado.principal = JSON.stringify(salvo);
  const disco = {
    estado, gravacoes: 0, falharAoGravar: false,
    async ler() { return { principal: estado.principal, bak: estado.bak }; },
    async gravar(texto) {
      if (disco.falharAoGravar) throw new Error('disco cheio');
      disco.gravacoes++;
      if (estado.principal !== null) { try { JSON.parse(estado.principal); estado.bak = estado.principal; } catch { /* mantém o .bak */ } }
      estado.principal = texto;
    },
  };
  return disco;
}

function npcFalso(G) {
  const n = { descartado: false, dispose() { n.descartado = true; const i = G.npcs.indexOf(n); if (i >= 0) G.npcs.splice(i, 1); } };
  G.npcs.push(n);
  return n;
}
function inimigoFalso(G) {
  const e = { descartado: false, dispose() { e.descartado = true; const i = G.enemies.indexOf(e); if (i >= 0) G.enemies.splice(i, 1); } };
  G.enemies.push(e);
  return e;
}

// o mundo do jogo, de mentira: só o que o fluxo toca. `deps` imita o que o main.js entrega.
function montar({ salvo = null, capitulos = {}, resposta = true } = {}) {
  const eventos = new Eventos();
  const disco = criarDisco(salvo);
  const log = [];
  const G = {
    mode: 'title', paused: false, prog: null, reino: 'valdoria',
    npcs: [], enemies: [], events: eventos,
    salvar: criarSalvar(disco),
    interacao: new Interacao(eventos), gatilhos: new Gatilhos(),
    objetivo: null, lanterna: null, sombra: null, chefe: null,
    powers: { clear: () => log.push('powers.clear') },
    arrows: { clear: () => log.push('arrows.clear') },
    palco: { limpar: () => log.push('palco.limpar'), clarear: () => { log.push('palco.clarear'); return Promise.resolve(); } },
    director: null,
  };
  const palcoDoDiretor = {
    fala: () => Promise.resolve(), escurecer: () => Promise.resolve(), clarear: () => Promise.resolve(), faixas() {},
    cam: () => Promise.resolve(), camJogador: () => Promise.resolve(), cartao: () => Promise.resolve(), limpar() {},
  };
  let modoAntes = 'play';
  G.director = new Diretor(palcoDoDiretor, eventos, {
    entrar() { modoAntes = G.mode; G.mode = 'cutscene'; },
    sair() { G.mode = modoAntes; },
  });
  const menus = {
    titulos: [], perguntas: [], resposta,
    mostrarTitulo(o) { menus.titulos.push(o); },
    confirmar(texto) { menus.perguntas.push(texto); return Promise.resolve(menus.resposta); },
  };
  const deps = {
    G, menus, capitulos,
    iniciar: (travar) => { G.mode = 'play'; G.paused = false; log.push(`iniciar:${travar}`); },
    aoTitulo: () => { G.mode = 'title'; G.paused = false; log.push('aoTitulo'); },
    reporJogador: (onde) => { log.push(onde ? `repor:${onde.x},${onde.z}` : 'repor:padrao'); },
    montarCampoDeTreino: () => { for (let i = 0; i < 3; i++) inimigoFalso(G); log.push('treino'); },
  };
  return { G, deps, jogo: criarJogo(deps), menus, disco, log, eventos };
}

// ---------------------------------------------------------------- limparMundo

test('limparMundo descarta todos os NPCs, os inimigos e a Sombra', async () => {
  const { G, jogo } = montar();
  const npcs = [npcFalso(G), npcFalso(G)];
  const inimigos = [inimigoFalso(G), inimigoFalso(G), inimigoFalso(G)];
  const sombra = { descartada: false, dispose() { this.descartada = true; } };
  G.sombra = sombra;
  await jogo.limparMundo();
  assert.equal(G.npcs.length, 0);
  assert.ok(npcs.every((n) => n.descartado), 'todo NPC foi descartado');
  assert.equal(G.enemies.length, 0);
  assert.ok(inimigos.every((e) => e.descartado), 'todo inimigo foi descartado');
  assert.ok(sombra.descartada);
  assert.equal(G.sombra, null);
});

test('limparMundo esquece pontos de interação, objetivo, Lanterna, chefe, poderes, flechas e deixa o palco limpo e claro', async () => {
  const { G, jogo, log } = montar();
  G.interacao.registrar({ id: 'p', x: 0, z: 0, raio: 2, texto: 'Falar', usar() {} });
  G.objetivo = { limpou: 0, limpar() { this.limpou++; } };
  G.lanterna = { acesa: true, acender(on) { this.acesa = on; } };
  G.chefe = { nome: 'Gorthak' };
  await jogo.limparMundo();
  assert.equal(G.interacao.pontos.length, 0);
  assert.equal(G.objetivo.limpou, 1);
  assert.equal(G.lanterna.acesa, false);
  assert.equal(G.chefe, null);
  for (const marca of ['powers.clear', 'arrows.clear', 'palco.limpar', 'palco.clarear']) assert.ok(log.includes(marca), marca);
});

test('limparMundo devolve as fichas de ataque: sem inimigo vivo ninguém segura ficha (senão os próximos nunca atacariam)', async () => {
  const { G, jogo } = montar();
  G.combat = { attackers: 2 };       // o máximo (MAX_ATTACKERS): dois inimigos atacando quando o jogador volta ao título
  inimigoFalso(G); inimigoFalso(G);
  await jogo.limparMundo();
  assert.equal(G.combat.attackers, 0);
});

test('limparMundo reinicia os Lugares: nada do povoado fica montado no título nem num jogo novo', async () => {
  const { G, jogo } = montar();
  let reiniciou = 0;
  G.lugares = { reiniciar: () => { reiniciou++; } };
  await jogo.limparMundo();
  assert.equal(reiniciou, 1);
});

test('limparMundo funciona sem Lugares em G, e um reiniciar que lança não impede de limpar o resto', async () => {
  const { G, jogo } = montar();
  await jogo.limparMundo();                                  // sem G.lugares
  const npc = npcFalso(G);
  G.lugares = { reiniciar() { throw new Error('quebrou'); } };
  const { chamadas, restaurar } = silenciar();
  try { await jogo.limparMundo(); } finally { restaurar(); }
  assert.equal(npc.descartado, true);
  assert.equal(chamadas.length, 1);
  assert.match(String(chamadas[0][0]), /Lugares/);
});

test('limparMundo cancela o duelo em andamento, o esquece e apaga as dicas: o título não herda a luta nem a barra de chefe', async () => {
  const { G, jogo } = montar();
  let cancelou = 0;
  const duelo = { cancelar() { cancelou++; } };
  G.duelo = duelo; G.ajuda = 'Botão direito: guarda';
  await jogo.limparMundo();
  assert.equal(cancelou, 1);
  assert.equal(G.duelo, null);
  assert.equal(G.ajuda, '');
});

test('limparMundo funciona sem duelo em G, e um cancelar que lança não impede de limpar o resto', async () => {
  const { G, jogo } = montar();
  await jogo.limparMundo();                                  // sem G.duelo
  assert.equal(G.duelo ?? null, null);
  const npc = npcFalso(G);
  G.duelo = { cancelar() { throw new Error('quebrou'); } };
  G.ajuda = 'dica';
  const { chamadas, restaurar } = silenciar();
  try { await jogo.limparMundo(); } finally { restaurar(); }
  assert.equal(npc.descartado, true);
  assert.equal(G.duelo, null, 'o duelo que falhou ao cancelar também é esquecido');
  assert.equal(G.ajuda, '');
  assert.equal(chamadas.length, 1);
  assert.match(String(chamadas[0][0]), /duelo/);
});

test('limparMundo zera G.prog', async () => {
  const { G, jogo } = montar();
  G.prog = novoProgresso();
  await jogo.limparMundo();
  assert.equal(G.prog, null);
});

test('limparMundo funciona sem Lanterna, objetivo, Sombra nem chefe (eles nascem em tarefas depois)', async () => {
  const { G, jogo } = montar();
  G.objetivo = G.lanterna = G.sombra = G.chefe = undefined;
  await assert.doesNotReject(jogo.limparMundo());
});

test('um dispose que lança não impede de limpar o resto', async () => {
  const mudo = silenciar();
  try {
    const { G, jogo } = montar();
    const ruim = npcFalso(G);
    ruim.dispose = () => { throw new Error('falhou'); };
    const bom = npcFalso(G);
    const inimigo = inimigoFalso(G);
    await jogo.limparMundo();
    assert.ok(bom.descartado, 'o NPC seguinte foi descartado');
    assert.ok(inimigo.descartado, 'o inimigo foi descartado');
    assert.equal(G.npcs.length, 0, 'a lista fica vazia mesmo com um dispose que falhou');
    assert.equal(mudo.chamadas.length, 1, 'o erro foi registrado uma vez');
  } finally { mudo.restaurar(); }
});

test('limparMundo pula a cena ativa e só descarta depois que ela terminou', async () => {
  const { G, jogo } = montar();
  G.mode = 'play';
  npcFalso(G);
  let npcsNoFim = -1;
  const cena = { id: 'longa', rodar: async (d) => { await d.espera(999); }, fim: () => { npcsNoFim = G.npcs.length; } };
  const tocando = G.director.tocar(cena);
  assert.equal(G.mode, 'cutscene');
  await jogo.limparMundo();
  assert.equal(G.director.ativo, false);
  assert.equal(npcsNoFim, 1, 'o fim da cena ainda viu o NPC');
  assert.equal(G.npcs.length, 0);
  assert.equal(G.mode, 'play', 'o gancho sair já devolveu o modo');
  assert.deepEqual(await tocando, { pulada: true });
});

// ---------------------------------------------------------------- novoJogo

test('novoJogo cria um progresso novo, entra em jogo e grava o começo', async () => {
  const { G, jogo, disco, eventos, log } = montar();
  const salvos = [];
  eventos.on('salvo', (d) => salvos.push(d));
  assert.equal(await jogo.novoJogo(), true);
  assert.equal(G.mode, 'play');
  assert.deepEqual({ ...G.prog, salvoEm: 0 }, novoProgresso());
  assert.equal(JSON.parse(disco.estado.principal).capitulo, 'ponte', 'o começo foi gravado');
  assert.deepEqual(salvos, [{ motivo: 'novo' }]);
  assert.ok(log.includes('iniciar:true'), 'trava o mouse por padrão');
});

test('novoJogo sem jogo salvo não pergunta nada', async () => {
  const { jogo, menus } = montar();
  await jogo.novoJogo();
  assert.deepEqual(menus.perguntas, []);
});

test('novoJogo chama o entrar() do capítulo novo já em jogo, com continuando = false', async () => {
  const chamadas = [];
  const { G, jogo } = montar({ capitulos: { ponte: { entrar: async (continuando) => { chamadas.push([continuando, G.mode, G.prog.capitulo]); } } } });
  await jogo.novoJogo();
  assert.deepEqual(chamadas, [[false, 'play', 'ponte']]);
});

test('um capítulo cujo entrar() lança não derruba o fluxo: o jogo segue em jogo e o erro é registrado', async () => {
  const mudo = silenciar();
  try {
    const { G, jogo } = montar({ capitulos: { ponte: { entrar: () => { throw new Error('quebrou'); } } } });
    assert.equal(await jogo.novoJogo(), true);
    assert.equal(G.mode, 'play');
    assert.equal(mudo.chamadas.length, 1);
  } finally { mudo.restaurar(); }
});

test('novoJogo com jogo salvo pergunta "Começar de novo apaga o jogo salvo."; a resposta não deixa tudo como está', async () => {
  const { G, jogo, menus, disco } = montar({ salvo: { ...novoProgresso(), capitulo: 'vale' }, resposta: false });
  const antes = disco.estado.principal;
  assert.equal(await jogo.novoJogo(), false);
  assert.deepEqual(menus.perguntas, ['Começar de novo apaga o jogo salvo.']);
  assert.equal(G.prog, null);
  assert.equal(G.mode, 'title');
  assert.equal(disco.estado.principal, antes);
});

test('novoJogo com jogo salvo e resposta sim começa de novo e troca o salvamento', async () => {
  const { G, jogo, disco } = montar({ salvo: { ...novoProgresso(), capitulo: 'vale' } });
  assert.equal(await jogo.novoJogo(), true);
  assert.equal(G.prog.capitulo, 'ponte');
  assert.equal(JSON.parse(disco.estado.principal).capitulo, 'ponte');
  assert.equal(JSON.parse(disco.estado.bak).capitulo, 'vale', 'o anterior ficou de reserva');
});

test('novoJogo(true) pula a pergunta, até com jogo salvo', async () => {
  const { G, jogo, menus } = montar({ salvo: { ...novoProgresso(), capitulo: 'vale' } });
  assert.equal(await jogo.novoJogo(true), true);
  assert.deepEqual(menus.perguntas, []);
  assert.equal(G.prog.capitulo, 'ponte');
});

test('novoJogo sobre um jogo de versão mais nova diz isso na pergunta e só libera depois do sim', async () => {
  const futuro = JSON.stringify({ ...novoProgresso(), v: 99 });
  const nao = montar({ salvo: futuro, resposta: false });
  assert.equal(await nao.jogo.novoJogo(), false);
  assert.match(nao.menus.perguntas[0], /versão mais nova/);
  assert.equal(await nao.G.salvar.gravar(novoProgresso()), false, 'sem o sim, o jogo salvo continua protegido');
  assert.equal(nao.disco.estado.principal, futuro);

  const sim = montar({ salvo: futuro, resposta: true });
  assert.equal(await sim.jogo.novoJogo(), true);
  assert.match(sim.menus.perguntas[0], /versão mais nova/);
  assert.equal(JSON.parse(sim.disco.estado.principal).v, 1, 'com o sim, o jogo novo foi gravado por cima');
});

test('novoJogo(true) sobre um jogo de versão mais nova também libera e grava', async () => {
  const { jogo, disco } = montar({ salvo: JSON.stringify({ ...novoProgresso(), v: 99 }) });
  assert.equal(await jogo.novoJogo(true), true);
  assert.equal(JSON.parse(disco.estado.principal).v, 1);
});

test('novoJogo sobre um arquivo ilegível também pergunta antes de substituir', async () => {
  const { jogo, menus, G } = montar({ salvo: '{lixo', resposta: false });
  assert.equal(await jogo.novoJogo(), false);
  assert.equal(menus.perguntas.length, 1);
  assert.match(menus.perguntas[0], /não pôde ser lido/);
  assert.equal(G.prog, null);
});

// ---------------------------------------------------------------- continuar

test('continuar carrega o jogo salvo, põe o cavaleiro no retorno e chama o entrar() do capítulo com continuando = true', async () => {
  const chamadas = [];
  const salvo = { ...novoProgresso(), capitulo: 'vale', cinzas: 77, retorno: { reino: 'valdoria', x: 12, z: -34, yaw: 1 } };
  const { G, jogo, log } = montar({ salvo, capitulos: { vale: { entrar: async (continuando) => { chamadas.push([continuando, G.mode, G.prog.cinzas]); } } } });
  assert.equal(await jogo.continuar(), true);
  assert.equal(G.prog.capitulo, 'vale');
  assert.equal(G.mode, 'play');
  assert.deepEqual(chamadas, [[true, 'play', 77]]);
  assert.ok(log.includes('repor:12,-34'));
});

test('continuar não grava nada por conta própria', async () => {
  const { jogo, disco } = montar({ salvo: { ...novoProgresso(), capitulo: 'vale' } });
  await jogo.continuar();
  assert.equal(disco.gravacoes, 0);
});

const FALHAS = [
  ['sem arquivo', null, /não há jogo salvo/i],
  ['com o arquivo ilegível', '{lixo', /O jogo salvo não pôde ser lido/],
  ['com um capítulo que o jogo não conhece', { ...novoProgresso(), capitulo: 'nao_existe' }, /O jogo salvo não pôde ser lido/],
  ['com um reino que o jogo não conhece', { ...novoProgresso(), reino: 'nao_existe' }, /O jogo salvo não pôde ser lido/],
  ['com um jogo de versão mais nova', { ...novoProgresso(), v: 99 }, /versão mais nova/],
];
for (const [nome, salvo, aviso] of FALHAS) {
  test(`continuar ${nome} não lança e volta ao título com aviso`, async () => {
    const mudo = silenciar();
    try {
      const { G, jogo, menus } = montar({ salvo });
      assert.equal(await jogo.continuar(), false);
      assert.equal(G.mode, 'title');
      assert.equal(G.prog, null);
      const titulo = menus.titulos.at(-1);
      assert.equal(titulo.temSave, false);
      assert.match(titulo.aviso, aviso);
    } finally { mudo.restaurar(); }
  });
}

// ---------------------------------------------------------------- campo de treino

test('campoDeTreino entra em jogo sem progresso, com 3 inimigos, sem tocar no jogo salvo', async () => {
  const { G, jogo, disco } = montar({ salvo: { ...novoProgresso(), capitulo: 'vale' } });
  const antes = disco.estado.principal;
  await jogo.campoDeTreino();
  assert.equal(G.mode, 'play');
  assert.equal(G.prog, null);
  assert.equal(G.enemies.length, 3);
  assert.equal(await jogo.salvarAgora('manual'), false, 'no campo de treino não há o que salvar');
  assert.equal(disco.estado.principal, antes);
  assert.equal(disco.gravacoes, 0);
});

test('campoDeTreino deixa o estado pronto antes do primeiro await (o __dev.start() é síncrono)', () => {
  const { G, jogo } = montar();
  jogo.campoDeTreino({ travar: false });
  assert.equal(G.mode, 'play');
  assert.equal(G.prog, null);
  assert.equal(G.enemies.length, 3);
});

test('campoDeTreino recomeça do zero: não herda NPCs nem inimigos de antes', async () => {
  const { G, jogo } = montar();
  npcFalso(G); inimigoFalso(G); inimigoFalso(G);
  await jogo.campoDeTreino();
  assert.equal(G.npcs.length, 0);
  assert.equal(G.enemies.length, 3, 'só os três do campo');
});

test('campoDeTreino({ travar: false }) não pede o mouse', async () => {
  const { jogo, log } = montar();
  await jogo.campoDeTreino({ travar: false });
  assert.ok(log.includes('iniciar:false'));
  assert.ok(!log.includes('iniciar:true'));
});

// ---------------------------------------------------------------- voltar ao título

test('voltarAoTitulo limpa o mundo, vai ao modo título e mostra o título com Continuar ligado se há jogo salvo', async () => {
  const { G, jogo, menus } = montar({ salvo: { ...novoProgresso(), capitulo: 'vale' } });
  await jogo.novoJogo(true);
  npcFalso(G);
  await jogo.voltarAoTitulo();
  assert.equal(G.mode, 'title');
  assert.equal(G.prog, null);
  assert.equal(G.npcs.length, 0);
  const titulo = menus.titulos.at(-1);
  assert.equal(titulo.temSave, true);
  assert.equal(titulo.aviso ?? null, null);
});

test('voltarAoTitulo sem jogo salvo mostra o título com Continuar apagado e sem aviso', async () => {
  const { jogo, menus } = montar();
  await jogo.voltarAoTitulo();
  const titulo = menus.titulos.at(-1);
  assert.equal(titulo.temSave, false);
  assert.equal(titulo.aviso ?? null, null);
});

test('voltarAoTitulo com o principal estragado e a cópia boa liga o Continuar e avisa da cópia de segurança', async () => {
  const { jogo, menus } = montar({ salvo: { principal: '{estragado', bak: JSON.stringify(novoProgresso()) } });
  await jogo.voltarAoTitulo();
  const titulo = menus.titulos.at(-1);
  assert.equal(titulo.temSave, true);
  assert.match(titulo.aviso, /cópia de segurança/);
});

test('voltarAoTitulo com o arquivo ilegível apaga o Continuar e mostra "O jogo salvo não pôde ser lido"', async () => {
  const { jogo, menus } = montar({ salvo: '{lixo' });
  await jogo.voltarAoTitulo();
  const titulo = menus.titulos.at(-1);
  assert.equal(titulo.temSave, false);
  assert.equal(titulo.aviso, 'O jogo salvo não pôde ser lido');
});

test('voltarAoTitulo com um jogo de versão mais nova apaga o Continuar e avisa da versão', async () => {
  const { jogo, menus } = montar({ salvo: { ...novoProgresso(), v: 99 } });
  await jogo.voltarAoTitulo();
  const titulo = menus.titulos.at(-1);
  assert.equal(titulo.temSave, false);
  assert.match(titulo.aviso, /versão mais nova/);
});

test('voltarAoTitulo com um capítulo que o jogo não conhece trata o arquivo como ilegível', async () => {
  const { jogo, menus } = montar({ salvo: { ...novoProgresso(), capitulo: 'nao_existe' } });
  await jogo.voltarAoTitulo();
  const titulo = menus.titulos.at(-1);
  assert.equal(titulo.temSave, false);
  assert.equal(titulo.aviso, 'O jogo salvo não pôde ser lido');
});

test('voltarAoTitulo durante uma cena pula a cena e só depois muda para o modo título', async () => {
  const { G, jogo } = montar();
  await jogo.novoJogo(true);
  const tocando = G.director.tocar({ id: 'longa', rodar: async (d) => { await d.espera(999); }, fim() {} });
  assert.equal(G.mode, 'cutscene');
  await jogo.voltarAoTitulo();
  assert.equal(G.director.ativo, false);
  assert.equal(G.mode, 'title', 'o gancho sair da cena não pode desfazer o modo título');
  assert.deepEqual(await tocando, { pulada: true });
});

test('voltarAoTitulo tira o jogo da pausa', async () => {
  const { G, jogo } = montar();
  await jogo.novoJogo(true);
  G.paused = true;
  await jogo.voltarAoTitulo();
  assert.equal(G.paused, false);
});

// ---------------------------------------------------------------- Foco 5

test('um título que ainda lê o disco não aparece por cima de um jogo que começou nesse meio tempo', async () => {
  const { G, jogo, menus, disco } = montar();
  let soltar;
  const parado = new Promise((r) => { soltar = r; });
  const ler = disco.ler;
  disco.ler = async () => { await parado; return ler.call(disco); };
  const titulo = jogo.voltarAoTitulo();                 // lê o disco (parado)
  await jogo.campoDeTreino({ travar: false });          // o jogo começa antes de o título aparecer
  soltar();
  await titulo;
  assert.equal(G.mode, 'play');
  assert.equal(menus.titulos.length, 0, 'o título não pode aparecer por cima do jogo');
});

test('Foco 5: novo jogo, voltar ao título e novo jogo não deixa NPC, inimigo, objetivo nem ponto de interação', async () => {
  const { G, jogo } = montar();
  await jogo.novoJogo(true);
  G.prog.objetivo = 'x';
  npcFalso(G);
  inimigoFalso(G);
  G.interacao.registrar({ id: 'p', x: 0, z: 0, raio: 2, texto: 'Falar', usar() {} });
  G.sombra = { dispose() {} };
  await jogo.voltarAoTitulo();
  await jogo.novoJogo(true);
  assert.equal(G.npcs.length, 0);
  assert.equal(G.enemies.length, 0);
  assert.equal(G.prog.objetivo, null);
  assert.equal(G.interacao.pontos.length, 0);
  assert.equal(G.sombra, null);
  assert.equal(G.mode, 'play');
});

// ---------------------------------------------------------------- salvar

test('salvarAgora grava G.prog, emite salvo com o motivo e devolve true', async () => {
  const { G, jogo, disco, eventos } = montar();
  const salvos = [];
  eventos.on('salvo', (d) => salvos.push(d));
  G.prog = { ...novoProgresso(), cinzas: 55 };
  assert.equal(await jogo.salvarAgora('vela'), true);
  assert.equal(JSON.parse(disco.estado.principal).cinzas, 55);
  assert.deepEqual(salvos, [{ motivo: 'vela' }]);
});

test('salvarAgora sem G.prog (campo de treino) devolve false e não grava', async () => {
  const { jogo, disco, eventos } = montar();
  const salvos = [];
  eventos.on('salvo', (d) => salvos.push(d));
  assert.equal(await jogo.salvarAgora('manual'), false);
  assert.equal(disco.gravacoes, 0);
  assert.deepEqual(salvos, []);
});

test('salvarAgora devolve false e não emite salvo quando o disco falha', async () => {
  const mudo = silenciar();
  try {
    const { G, jogo, disco, eventos } = montar();
    const salvos = [];
    eventos.on('salvo', (d) => salvos.push(d));
    G.prog = novoProgresso();
    disco.falharAoGravar = true;
    assert.equal(await jogo.salvarAgora('manual'), false);
    assert.deepEqual(salvos, []);
  } finally { mudo.restaurar(); }
});

// ---------------------------------------------------------------- pausa

test('podeSalvar só vale nos capítulos ponte, vale e livre', () => {
  const { G } = montar();
  G.mode = 'play';
  for (const [capitulo, esperado] of [['ponte', true], ['praca', false], ['duelo', false], ['limbo', false], ['vale', true], ['livre', true]]) {
    G.prog = { ...novoProgresso(), capitulo };
    assert.equal(podeSalvar(G), esperado, capitulo);
  }
});

test('podeSalvar é falso no campo de treino, em cena e na luta de chefe', () => {
  const { G } = montar();
  G.mode = 'play';
  G.prog = { ...novoProgresso(), capitulo: 'livre' };
  assert.equal(podeSalvar(G), true);
  G.prog = null;
  assert.equal(podeSalvar(G), false, 'campo de treino');
  G.prog = { ...novoProgresso(), capitulo: 'livre' };
  G.mode = 'cutscene';
  assert.equal(podeSalvar(G), false, 'cena');
  G.mode = 'play';
  G.chefe = { nome: 'Gorthak' };
  assert.equal(podeSalvar(G), false, 'chefe');
});

test('os avisos do título são os do desenho', () => {
  assert.equal(AVISOS.ilegivel, 'O jogo salvo não pôde ser lido');
});

// ---------------------------------------------------------------- gatilhos e clima ao descartar o mundo

test('limparMundo limpa os gatilhos: o da Praça não sobra para o título nem para o jogo seguinte', async () => {
  const { G, jogo } = montar();
  G.gatilhos.registrar({ id: 'praca', x: 0, z: 0, raio: 30, usar() {} });
  await jogo.limparMundo();
  assert.equal(G.gatilhos.lista.length, 0);
});

test('limparMundo funciona sem G.gatilhos, e um limpar que lança não impede de limpar o resto', async () => {
  const { G, jogo } = montar();
  G.gatilhos = undefined;
  await jogo.limparMundo();                                  // sem G.gatilhos
  const npc = npcFalso(G);
  G.gatilhos = { limpar() { throw new Error('quebrou'); } };
  const { chamadas, restaurar } = silenciar();
  try { await jogo.limparMundo(); } finally { restaurar(); }
  assert.equal(npc.descartado, true);
  assert.equal(chamadas.length, 1);
  assert.match(String(chamadas[0][0]), /gatilhos/);
});

test('limparMundo avisa clima "limpo": a chuva do prólogo não cai sobre o título', async () => {
  const { jogo, eventos } = montar();
  const climas = [];
  eventos.on('clima', (d) => climas.push(d));
  await jogo.limparMundo();
  assert.deepEqual(climas, [{ tipo: 'limpo' }]);
});

test('um jogo novo limpa o clima ANTES de o capítulo pedir o dele (a chuva da ponte é a última palavra)', async () => {
  const { G, jogo, eventos } = montar({ capitulos: { ponte: { entrar: () => { G.events.emit('clima', { tipo: 'chuva' }); } } } });
  const climas = [];
  eventos.on('clima', (d) => climas.push(d.tipo));
  await jogo.novoJogo(true);
  assert.deepEqual(climas, ['limpo', 'chuva']);
});

// ---------------------------------------------------------------- abrirCapitulo (o __dev.cena: um capítulo a partir de um progresso pronto, sem disco)

test('abrirCapitulo abre o capítulo do progresso dado, em jogo, sem ler nem gravar o disco', async () => {
  const chamadas = [];
  const { G, jogo, disco, log } = montar({
    salvo: { ...novoProgresso(), cinzas: 5 },
    capitulos: { vale: { entrar: async (continuando) => { chamadas.push([continuando, G.mode, G.prog.cinzas]); } } },
  });
  const antes = disco.estado.principal;
  const prog = { ...novoProgresso(), capitulo: 'vale', cinzas: 99, retorno: { reino: 'valdoria', x: 7, z: 8, yaw: 0 } };
  await jogo.abrirCapitulo(prog);
  assert.equal(G.prog, prog, 'o progresso dado é o do jogo');
  assert.deepEqual(chamadas, [[true, 'play', 99]], 'já em jogo e como quem continua um jogo pronto');
  assert.ok(log.includes('repor:7,8'), 'o cavaleiro vai ao retorno do progresso');
  assert.ok(log.includes('iniciar:false'), 'sem travar o mouse por padrão: é ferramenta de teste');
  assert.equal(disco.estado.principal, antes, 'o jogo salvo do jogador não é tocado');
  assert.equal(disco.gravacoes, 0);
});

test('abrirCapitulo repassa travar e continuando', async () => {
  const chamadas = [];
  const { jogo, log } = montar({ capitulos: { ponte: { entrar: (c) => { chamadas.push(c); } } } });
  await jogo.abrirCapitulo({ ...novoProgresso() }, { travar: true, continuando: false });
  assert.deepEqual(chamadas, [false]);
  assert.ok(log.includes('iniciar:true'));
});

test('abrirCapitulo deixa o jogo pronto antes do primeiro await (como o campo de treino)', () => {
  const { G, jogo } = montar({ capitulos: { ponte: { entrar() {} } } });
  jogo.abrirCapitulo({ ...novoProgresso() });
  assert.equal(G.mode, 'play');
  assert.equal(G.prog.capitulo, 'ponte');
});

test('abrirCapitulo descarta o mundo de antes: NPCs, inimigos e gatilhos não passam para o capítulo novo', async () => {
  const { G, jogo } = montar({ capitulos: { ponte: { entrar() {} } } });
  const npc = npcFalso(G); inimigoFalso(G);
  G.gatilhos.registrar({ id: 'velho', x: 0, z: 0, raio: 5, usar() {} });
  await jogo.abrirCapitulo({ ...novoProgresso() });
  assert.equal(npc.descartado, true);
  assert.equal(G.enemies.length, 0);
  assert.equal(G.gatilhos.lista.length, 0);
});

test('abrirCapitulo pula a cena que estiver tocando e só abre o capítulo depois que ela terminou', async () => {
  const ordem = [];
  const { G, jogo } = montar({ capitulos: { ponte: { entrar() { ordem.push('entrar'); } } } });
  G.mode = 'play';
  const tocando = G.director.tocar({ id: 'longa', rodar: async (d) => { await d.espera(999); }, fim() { ordem.push('fim'); } });
  await jogo.abrirCapitulo({ ...novoProgresso() });
  assert.deepEqual(ordem, ['fim', 'entrar']);
  assert.deepEqual(await tocando, { pulada: true });
});

test('abrirCapitulo de um capítulo sem entrar() não lança: o jogo fica em jogo no ponto do retorno', async () => {
  const { G, jogo } = montar();
  await assert.doesNotReject(jogo.abrirCapitulo({ ...novoProgresso(), capitulo: 'duelo' }));
  assert.equal(G.mode, 'play');
});
