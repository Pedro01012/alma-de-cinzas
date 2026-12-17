import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validar, migrar, criarSalvar } from '../src/logica/salvar.js';
import { novoProgresso, VERSAO } from '../src/logica/progresso.js';

// Backend em memória que imita a rotação do disco: gravar copia o principal para o .bak
// só se ele for JSON válido, depois troca o principal.
function criarBackendMemoria(inicial = {}) {
  const estado = { principal: null, bak: null, ...inicial };
  const contagem = { ler: 0, gravar: 0 };
  return {
    estado,
    contagem,
    falhar: { ler: false, gravar: false },
    async ler() {
      contagem.ler++;
      if (this.falhar.ler) throw new Error('disco indisponível');
      return { principal: estado.principal, bak: estado.bak };
    },
    async gravar(texto) {
      contagem.gravar++;
      if (this.falhar.gravar) throw new Error('disco cheio');
      if (estado.principal !== null) {
        try { JSON.parse(estado.principal); estado.bak = estado.principal; } catch { /* mantém o .bak */ }
      }
      estado.principal = texto;
    },
  };
}

const silenciar = () => {
  const original = console.error;
  console.error = () => {};
  return () => { console.error = original; };
};

test('validar aceita o progresso novo', () => {
  assert.equal(validar(novoProgresso()), true);
});

test('validar recusa o que não é objeto', () => {
  for (const ruim of [null, undefined, [], 42, 'x', true]) assert.equal(validar(ruim), false);
});

test('validar recusa campo com tipo errado (marca 9, armas "espada", cinzas negativas, flags array)', () => {
  const com = (campos) => ({ ...novoProgresso(), ...campos });
  assert.equal(validar(com({ marca: 9 })), false);
  assert.equal(validar(com({ marca: -1 })), false);
  assert.equal(validar(com({ marca: 1.5 })), false);
  assert.equal(validar(com({ armas: 'espada' })), false);
  assert.equal(validar(com({ armas: [] })), false);
  assert.equal(validar(com({ armas: [1] })), false);
  assert.equal(validar(com({ cinzas: -1 })), false);
  assert.equal(validar(com({ cinzas: null })), false);
  assert.equal(validar(com({ cinzas: NaN })), false);
  assert.equal(validar(com({ v: 0 })), false);
  assert.equal(validar(com({ v: 1.5 })), false);
  assert.equal(validar(com({ capitulo: 3 })), false);
  assert.equal(validar(com({ reino: null })), false);
  assert.equal(validar(com({ poderes: {} })), false);
  assert.equal(validar(com({ velas: 'a' })), false);
  assert.equal(validar(com({ memorias: null })), false);
  assert.equal(validar(com({ elixires: { n: 4, max: 3 } })), false);
  assert.equal(validar(com({ elixires: { n: -1, max: 3 } })), false);
  assert.equal(validar(com({ elixires: null })), false);
  assert.equal(validar(com({ flags: [] })), false);
  assert.equal(validar(com({ flags: null })), false);
});

test('validar recusa o que o jogo usaria sem conferir (Sombra, retorno, arma atual, listas de texto)', () => {
  const com = (campos) => ({ ...novoProgresso(), ...campos });
  assert.equal(validar(com({ sombra: 'x' })), false);
  assert.equal(validar(com({ sombra: { reino: 'valdoria', x: 1, z: 2 } })), false);
  assert.equal(validar(com({ sombra: { reino: 'valdoria', x: 1, z: 2, cinzas: -3 } })), false);
  assert.equal(validar(com({ sombra: { reino: 'valdoria', x: 1, z: 2, cinzas: 5 } })), true);
  assert.equal(validar(com({ retorno: { reino: 'valdoria', x: 'a', z: 2, yaw: 0 } })), false);
  assert.equal(validar(com({ retorno: { reino: 'valdoria', x: 1, z: 2, yaw: 0 } })), true);
  assert.equal(validar(com({ armaAtual: 'lanca' })), false); // não está em `armas`
  assert.equal(validar(com({ armaAtual: 7 })), false);
  assert.equal(validar(com({ poderes: [1] })), false);
  assert.equal(validar(com({ velas: [null] })), false);
  assert.equal(validar(com({ mortes: -1 })), false);
  assert.equal(validar(com({ ultimaVela: 5 })), false);
  assert.equal(validar(com({ objetivo: 5 })), false);
  assert.equal(validar(com({ hp: 'cheio' })), false);
  assert.equal(validar(com({ hp: 80 })), true);
  assert.equal(validar(com({ tempoDeJogo: -1 })), false);
});

test('migrar encadeia migrações', () => {
  const r = migrar({ v: 1, capitulo: 'x' }, 3, {
    1: (o) => ({ ...o, v: 2, a: 1 }),
    2: (o) => ({ ...o, v: 3, b: 2 }),
  });
  assert.equal(r.v, 3);
  assert.equal(r.a, 1);
  assert.equal(r.b, 2);
  assert.equal(r.capitulo, 'x');
});

test('migrar devolve o mesmo objeto quando já está na versão alvo', () => {
  const o = novoProgresso();
  assert.equal(migrar(o), o);
});

test('migrar lança com .codigo: versao_nova para versão maior, invalido para o resto', () => {
  assert.throws(() => migrar({ v: VERSAO + 1 }), (e) => e.codigo === 'versao_nova');
  assert.throws(() => migrar({}), (e) => e.codigo === 'invalido');
  assert.throws(() => migrar({ v: 'um' }), (e) => e.codigo === 'invalido');
  assert.throws(() => migrar(null), (e) => e.codigo === 'invalido');
  assert.throws(() => migrar([]), (e) => e.codigo === 'invalido');
  assert.throws(() => migrar({ v: 1 }, 3, {}), (e) => e.codigo === 'invalido'); // falta a migração 1→2
  assert.throws(() => migrar({ v: 1 }, 2, { 1: (o) => o }), (e) => e.codigo === 'invalido'); // migração que não avança
});

test('grava e carrega o mesmo progresso (origem principal)', async () => {
  const be = criarBackendMemoria();
  const s = criarSalvar(be);
  const p = novoProgresso();
  p.cinzas = 42;
  p.flags.pacto = true;
  p.sombra = { reino: 'valdoria', x: 1, z: 2, cinzas: 9 };
  assert.equal(await s.gravar(p), true);
  const r = await s.carregar();
  assert.equal(r.ok, true);
  assert.equal(r.origem, 'principal');
  assert.deepEqual(r.prog, p);
});

test('gravar escreve salvoEm com o relógio injetado', async () => {
  const be = criarBackendMemoria();
  const s = criarSalvar(be, { agora: () => 1234 });
  await s.gravar(novoProgresso());
  const r = await s.carregar();
  assert.equal(r.prog.salvoEm, 1234);
});

test('nada salvo → inexistente', async () => {
  const s = criarSalvar(criarBackendMemoria());
  assert.deepEqual(await s.carregar(), { ok: false, motivo: 'inexistente' });
});

test('principal truncado cai no .bak (origem bak)', async () => {
  const be = criarBackendMemoria();
  const s = criarSalvar(be);
  const p1 = novoProgresso(); p1.cinzas = 10;
  const p2 = novoProgresso(); p2.cinzas = 20;
  await s.gravar(p1);
  await s.gravar(p2);
  be.estado.principal = ' {"v":1,"capi'; // truncado no meio da gravação
  const r = await s.carregar();
  assert.equal(r.ok, true);
  assert.equal(r.origem, 'bak');
  assert.equal(r.prog.cinzas, 10);
});

test('principal ausente com .bak bom carrega o .bak', async () => {
  const be = criarBackendMemoria();
  const s = criarSalvar(be);
  await s.gravar(novoProgresso());
  await s.gravar(novoProgresso());
  be.estado.principal = null;
  const r = await s.carregar();
  assert.equal(r.ok, true);
  assert.equal(r.origem, 'bak');
});

test('principal e .bak ilegíveis → ilegivel', async () => {
  const be = criarBackendMemoria({ principal: '{"v":1,"cap', bak: 'lixo' });
  const s = criarSalvar(be);
  assert.deepEqual(await s.carregar(), { ok: false, motivo: 'ilegivel' });
});

test('arquivo vazio, null, array, número, texto e booleano → ilegivel (nunca lança)', async () => {
  for (const texto of ['', 'null', '[1,2]', '42', '"oi"', 'true', '{}', '{"v":1}']) {
    const s = criarSalvar(criarBackendMemoria({ principal: texto }));
    assert.deepEqual(await s.carregar(), { ok: false, motivo: 'ilegivel' }, `principal ${JSON.stringify(texto)}`);
  }
});

test('campo com tipo errado (marca 9, armas "espada") é ilegível; o .bak bom ainda vale', async () => {
  const ruim = JSON.stringify({ ...novoProgresso(), marca: 9, armas: 'espada' });
  const bom = JSON.stringify({ ...novoProgresso(), cinzas: 7 });
  let s = criarSalvar(criarBackendMemoria({ principal: ruim }));
  assert.deepEqual(await s.carregar(), { ok: false, motivo: 'ilegivel' });
  s = criarSalvar(criarBackendMemoria({ principal: ruim, bak: bom }));
  const r = await s.carregar();
  assert.equal(r.ok, true);
  assert.equal(r.origem, 'bak');
  assert.equal(r.prog.cinzas, 7);
});

test('carregar não lança se o backend falha', async () => {
  const be = criarBackendMemoria();
  be.falhar.ler = true;
  const restaura = silenciar();
  try {
    assert.deepEqual(await criarSalvar(be).carregar(), { ok: false, motivo: 'ilegivel' });
  } finally { restaura(); }
});

test('versão mais nova → versao_nova; gravar devolve false e não toca o backend; depois de liberar() grava', async () => {
  const nova = JSON.stringify({ ...novoProgresso(), v: VERSAO + 1 });
  const be = criarBackendMemoria({ principal: nova });
  const s = criarSalvar(be);
  assert.deepEqual(await s.carregar(), { ok: false, motivo: 'versao_nova' });
  assert.equal(await s.gravar(novoProgresso()), false);
  assert.equal(be.contagem.gravar, 0);
  assert.equal(be.estado.principal, nova);
  s.liberar();
  assert.equal(await s.gravar(novoProgresso()), true);
  assert.equal(be.contagem.gravar, 1);
  assert.equal(be.estado.bak, nova); // a versão mais nova ainda fica na cópia de segurança
});

test('versão mais nova só no .bak também bloqueia (principal lixo)', async () => {
  const nova = JSON.stringify({ ...novoProgresso(), v: VERSAO + 3 });
  const be = criarBackendMemoria({ principal: 'lixo', bak: nova });
  const s = criarSalvar(be);
  assert.deepEqual(await s.carregar(), { ok: false, motivo: 'versao_nova' });
  assert.equal(await s.gravar(novoProgresso()), false);
});

test('versão mais nova no principal vale mais que um .bak antigo bom', async () => {
  const nova = JSON.stringify({ ...novoProgresso(), v: VERSAO + 1 });
  const antigo = JSON.stringify(novoProgresso());
  const s = criarSalvar(criarBackendMemoria({ principal: nova, bak: antigo }));
  assert.deepEqual(await s.carregar(), { ok: false, motivo: 'versao_nova' });
});

test('gravar antes de carregar também respeita a versão mais nova', async () => {
  const nova = JSON.stringify({ ...novoProgresso(), v: VERSAO + 1 });
  const be = criarBackendMemoria({ principal: nova });
  const s = criarSalvar(be);
  assert.equal(await s.gravar(novoProgresso()), false);
  assert.equal(be.contagem.gravar, 0);
  assert.equal(be.estado.principal, nova);
});

test('gravar recusa um progresso inválido e não toca o backend', async () => {
  const be = criarBackendMemoria();
  const s = criarSalvar(be);
  const p = novoProgresso();
  p.cinzas = NaN; // viraria null no JSON e estragaria o jogo salvo
  const restaura = silenciar();
  try {
    assert.equal(await s.gravar(p), false);
  } finally { restaura(); }
  assert.equal(be.contagem.gravar, 0);
});

test('gravar devolve false (sem lançar) se o backend falha', async () => {
  const be = criarBackendMemoria();
  be.falhar.gravar = true;
  const restaura = silenciar();
  try {
    assert.equal(await criarSalvar(be).gravar(novoProgresso()), false);
  } finally { restaura(); }
});
