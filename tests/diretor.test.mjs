import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Diretor, PULADO } from '../src/logica/diretor.js';
import { Eventos } from '../src/logica/eventos.js';

const tick = () => new Promise((r) => setImmediate(r));

// palco falso: promessas imediatas, a fala pode ficar pendente para simular o jogador lendo
function criarPalco(log) {
  const palco = {
    falaPendente: false,
    fala: (quem, texto) => { log.push(`palco.fala:${quem}`); return palco.falaPendente ? new Promise(() => {}) : Promise.resolve(); },
    escurecer: (dur) => { log.push(`palco.escurecer:${dur}`); return Promise.resolve(); },
    clarear: (dur) => { log.push(`palco.clarear:${dur}`); return Promise.resolve(); },
    faixas: (on) => { log.push(`palco.faixas:${on}`); },
    cam: () => Promise.resolve(),
    camJogador: () => Promise.resolve(),
    cartao: (tipo) => { log.push(`palco.cartao:${tipo}`); return Promise.resolve('explorar'); },
    limpar: () => { log.push('palco.limpar'); },
  };
  return palco;
}

function montar({ ganchos } = {}) {
  const log = [];
  const palco = criarPalco(log);
  const eventos = new Eventos();
  eventos.on('cena:inicio', (d) => log.push(`cena:inicio:${d.id}`));
  eventos.on('cena:fim', (d) => log.push(`cena:fim:${d.id}:${d.pulada}`));
  const g = ganchos ?? { entrar: () => log.push('entrar'), sair: () => log.push('sair') };
  const dir = new Diretor(palco, eventos, g);
  return { log, palco, eventos, dir };
}

const silenciar = () => {
  const original = console.error;
  console.error = () => {};
  return () => { console.error = original; };
};

test('roda rodar e depois fim, uma vez cada, e devolve pulada false', async () => {
  const { log, dir } = montar();
  const cena = {
    id: 'x',
    rodar: async () => { log.push('rodar'); },
    fim: () => { log.push('fim'); },
  };
  const r = await dir.tocar(cena);
  assert.deepEqual(r, { pulada: false });
  assert.equal(log.filter((l) => l === 'rodar').length, 1);
  assert.equal(log.filter((l) => l === 'fim').length, 1);
  assert.equal(dir.ativo, false);
});

test('os ganchos entrar e sair rodam em volta da cena, e os eventos marcam o começo e o fim', async () => {
  const { log, dir } = montar();
  await dir.tocar({ id: 'x', rodar: async () => { log.push('rodar'); }, fim: () => { log.push('fim'); } });
  assert.deepEqual(log, ['entrar', 'cena:inicio:x', 'rodar', 'fim', 'palco.limpar', 'sair', 'cena:fim:x:false']);
});

test('espera só termina quando update soma a duração', async () => {
  const { log, dir } = montar();
  const p = dir.tocar({
    id: 'x',
    rodar: async (d) => { log.push('antes'); await d.espera(1); log.push('depois'); },
    fim: () => {},
  });
  await tick();
  assert.equal(dir.ativo, true);
  dir.update(0.4);
  dir.update(0.4);
  await tick();
  assert.equal(log.includes('depois'), false);
  dir.update(0.4);
  await tick();
  assert.equal(log.includes('depois'), true);
  assert.deepEqual(await p, { pulada: false });
});

test('esperaAte termina quando a condição fica verdadeira', async () => {
  const { log, dir } = montar();
  let pronto = false;
  const p = dir.tocar({
    id: 'x',
    rodar: async (d) => { await d.esperaAte(() => pronto); log.push('liberou'); },
    fim: () => {},
  });
  await tick();
  dir.update(0.1);
  await tick();
  assert.equal(log.includes('liberou'), false);
  pronto = true;
  dir.update(0.1);
  await tick();
  assert.equal(log.includes('liberou'), true);
  await p;
});

test('uma condição de esperaAte que lança falha a cena em vez de travar', async () => {
  const { dir } = montar();
  const restaura = silenciar();
  try {
    const p = dir.tocar({
      id: 'x',
      rodar: async (d) => { await d.esperaAte(() => { throw new Error('condição quebrada'); }); },
      fim: () => {},
    });
    await tick();
    dir.update(0.1);
    const r = await p;
    assert.equal(r.erro.message, 'condição quebrada');
    assert.equal(dir.ativo, false);
  } finally { restaura(); }
});

test('pular durante espera: o resto de rodar não executa, fim roda uma vez, pulada true', async () => {
  const { log, dir } = montar();
  const p = dir.tocar({
    id: 'x',
    rodar: async (d) => { log.push('r1'); await d.espera(10); log.push('r2-NAO'); },
    fim: (d) => { log.push('fim'); d.escurecer(0); },
  });
  await tick();
  dir.pular();
  const r = await p;
  assert.deepEqual(r, { pulada: true });
  assert.equal(log.includes('r2-NAO'), false);
  assert.equal(log.filter((l) => l === 'fim').length, 1);
  assert.equal(log.includes('cena:fim:x:true'), true);
  assert.equal(dir.ativo, false);
});

test('pular durante fala pendente: mesmo resultado e palco.limpar foi chamado', async () => {
  const { log, palco, dir } = montar();
  palco.falaPendente = true;
  const p = dir.tocar({
    id: 'x',
    rodar: async (d) => { await d.fala('Aldren', 'Já fiz.'); log.push('depois-da-fala-NAO'); },
    fim: () => { log.push('fim'); },
  });
  await tick();
  dir.pular();
  const r = await p;
  assert.deepEqual(r, { pulada: true });
  assert.equal(log.includes('depois-da-fala-NAO'), false);
  assert.equal(log.filter((l) => l === 'palco.limpar').length, 1);
  assert.equal(log.filter((l) => l === 'fim').length, 1);
});

test('uma cena que engole o PULADO e tenta falar de novo não chega ao palco', async () => {
  const { log, palco, dir } = montar();
  palco.falaPendente = true;
  const p = dir.tocar({
    id: 'x',
    rodar: async (d) => {
      try { await d.fala('A', 'primeira'); } catch { /* engole */ }
      try { await d.fala('B', 'segunda'); } catch { /* engole */ }
      d.faixas(true); // sem await, depois do pular
      log.push('terminou-rodar');
    },
    fim: () => {},
  });
  await tick();
  dir.pular();
  const r = await p;
  assert.equal(r.pulada, true);
  assert.deepEqual(log.filter((l) => l.startsWith('palco.fala')), ['palco.fala:A']);
  assert.equal(log.includes('palco.faixas:true'), false);
});

test('o d do fim ainda funciona depois de pular: o fade final chega ao palco', async () => {
  const { log, dir } = montar();
  const p = dir.tocar({
    id: 'x',
    rodar: async (d) => { await d.escurecer(1); await d.espera(10); },
    fim: (d) => { d.faixas(false); d.clarear(0); },
  });
  await tick();
  dir.pular();
  await p;
  assert.equal(log.includes('palco.faixas:false'), true);
  assert.equal(log.includes('palco.clarear:0'), true);
});

test('pular sem cena ativa, ou duas vezes seguidas, é inofensivo', async () => {
  const { log, dir } = montar();
  assert.doesNotThrow(() => dir.pular());
  const p = dir.tocar({ id: 'x', rodar: async (d) => { await d.espera(10); }, fim: () => { log.push('fim'); } });
  await tick();
  dir.pular();
  dir.pular();
  await p;
  assert.equal(log.filter((l) => l === 'fim').length, 1);
  // e a cena seguinte não herda o pulo da anterior
  const r = await dir.tocar({ id: 'y', rodar: async (d) => { await d.clarear(1); }, fim: () => {} });
  assert.deepEqual(r, { pulada: false });
});

test('erro em rodar: fim, sair e limpar rodam, devolve o erro, ativo volta a false', async () => {
  const { log, dir } = montar();
  const restaura = silenciar();
  try {
    const r = await dir.tocar({
      id: 'x',
      rodar: async () => { throw new Error('boom'); },
      fim: () => { log.push('fim'); },
    });
    assert.equal(r.pulada, false);
    assert.equal(r.erro.message, 'boom');
  } finally { restaura(); }
  for (const passo of ['fim', 'palco.limpar', 'sair']) assert.equal(log.includes(passo), true, passo);
  assert.equal(log.includes('cena:fim:x:false'), true);
  assert.equal(dir.ativo, false);
});

test('erro em fim não deixa o diretor preso', async () => {
  const { log, dir } = montar();
  const restaura = silenciar();
  try {
    const r = await dir.tocar({
      id: 'x',
      rodar: async () => {},
      fim: () => { throw new Error('fim falhou'); },
    });
    assert.equal(r.erro.message, 'fim falhou');
  } finally { restaura(); }
  assert.equal(log.includes('palco.limpar'), true);
  assert.equal(log.includes('sair'), true);
  assert.equal(dir.ativo, false);
  assert.deepEqual(await dir.tocar({ id: 'y', rodar: async () => {}, fim: () => {} }), { pulada: false });
});

test('o erro de um gancho não impede a cena nem o sair', async () => {
  const log = [];
  const { dir } = montar({
    ganchos: { entrar: () => { throw new Error('entrar falhou'); }, sair: () => { log.push('sair'); throw new Error('sair falhou'); } },
  });
  const restaura = silenciar();
  try {
    const r = await dir.tocar({ id: 'x', rodar: async () => { log.push('rodar'); }, fim: () => {} });
    assert.equal(r.pulada, false);
  } finally { restaura(); }
  assert.deepEqual(log, ['rodar', 'sair']);
  assert.equal(dir.ativo, false);
});

test('tocar com cena ativa devolve { ignorada: true } e não roda a segunda', async () => {
  const { log, dir } = montar();
  const a = dir.tocar({ id: 'a', rodar: async (d) => { await d.espera(1); }, fim: () => {} });
  await tick();
  const r = await dir.tocar({ id: 'b', rodar: async () => { log.push('b-rodou'); }, fim: () => { log.push('b-fim'); } });
  assert.deepEqual(r, { pulada: false, ignorada: true });
  assert.equal(log.includes('b-rodou'), false);
  assert.equal(log.includes('b-fim'), false);
  assert.equal(dir.ativo, true);
  dir.update(2);
  await a;
  assert.equal(dir.ativo, false);
});

test('mover espera o npc.chegou', async () => {
  const { log, dir } = montar();
  const npc = {
    chegou: true,
    irPara(x, z, opcoes) { this.destino = [x, z, opcoes]; this.chegou = false; },
  };
  const p = dir.tocar({
    id: 'x',
    rodar: async (d) => { await d.mover(npc, 3, 4, { correr: true }); log.push('chegou'); },
    fim: () => {},
  });
  await tick();
  assert.deepEqual(npc.destino, [3, 4, { correr: true }]);
  dir.update(0.1);
  await tick();
  assert.equal(log.includes('chegou'), false);
  npc.chegou = true;
  dir.update(0.1);
  await tick();
  assert.equal(log.includes('chegou'), true);
  await p;
});

test('olhar e pose repassam ao npc; cartão devolve o que o palco devolve', async () => {
  const { dir } = montar();
  const npc = { olhou: null, posou: null, olhar(a) { this.olhou = a; }, pose(a) { this.posou = a; } };
  let escolha;
  await dir.tocar({
    id: 'x',
    rodar: async (d) => {
      d.olhar(npc, { x: 1, z: 2 });
      d.pose(npc, 'morto');
      escolha = await d.cartao('fim', { titulo: 'Fim do prólogo' });
    },
    fim: () => {},
  });
  assert.deepEqual(npc.olhou, { x: 1, z: 2 });
  assert.equal(npc.posou, 'morto');
  assert.equal(escolha, 'explorar');
});

test('PULADO é um símbolo exportado', () => {
  assert.equal(typeof PULADO, 'symbol');
});

test('d.fala avisa o evento fala com quem e o texto (para o áudio escutar)', async () => {
  const { eventos, dir } = montar();
  const falas = [];
  eventos.on('fala', (f) => falas.push(f));
  await dir.tocar({
    id: 'x',
    rodar: async (d) => { await d.fala('MORTE', 'Sente-se.'); },
    fim: () => {},
  });
  assert.deepEqual(falas, [{ quem: 'MORTE', texto: 'Sente-se.' }]);
});

test('uma cena inválida não toca nem trava o diretor', async () => {
  const { log, dir } = montar();
  const r = await dir.tocar(null);
  assert.equal(r.pulada, false);
  assert.equal(r.erro instanceof TypeError, true);
  assert.equal(dir.ativo, false);
  assert.equal(log.includes('entrar'), false);
});
