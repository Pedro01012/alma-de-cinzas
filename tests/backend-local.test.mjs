import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backendLocal, backendNativo, escolherBackend } from '../src/logica/backend.js';
import { criarSalvar } from '../src/logica/salvar.js';
import { novoProgresso } from '../src/logica/progresso.js';

// armazenamento falso com a mesma cara do localStorage
function storageFalso(inicial = {}) {
  const m = new Map(Object.entries(inicial));
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } };
}
const CHAVE = 'alma-de-cinzas.save';
const CHAVE_BAK = 'alma-de-cinzas.save.bak';

test('local: ler sem nada devolve null nas duas', async () => {
  assert.deepEqual(await backendLocal(storageFalso()).ler(), { principal: null, bak: null });
});

test('local: gravar guarda a anterior na chave .bak e ler devolve as duas', async () => {
  const st = storageFalso();
  const b = backendLocal(st);
  await b.gravar('{"n":1}');
  assert.equal(st.getItem(CHAVE), '{"n":1}');
  assert.equal(st.getItem(CHAVE_BAK), null);
  await b.gravar('{"n":2}');
  assert.deepEqual(await b.ler(), { principal: '{"n":2}', bak: '{"n":1}' });
});

test('local: principal corrompido não sobrescreve o .bak bom', async () => {
  const st = storageFalso({ [CHAVE]: '{"v":1,"capi', [CHAVE_BAK]: '{"bom":true}' });
  await backendLocal(st).gravar('{"novo":true}');
  assert.equal(st.getItem(CHAVE_BAK), '{"bom":true}');
  assert.equal(st.getItem(CHAVE), '{"novo":true}');
});

test('local: criarSalvar grava e carrega de ponta a ponta', async () => {
  const st = storageFalso();
  const s = criarSalvar(backendLocal(st));
  const p = novoProgresso();
  p.cinzas = 12;
  assert.equal(await s.gravar(p), true);
  const r = await criarSalvar(backendLocal(st)).carregar();
  assert.equal(r.ok, true);
  assert.equal(r.prog.cinzas, 12);
});

test('nativo: repassa ler e gravar para window.native.save', async () => {
  const chamadas = [];
  globalThis.window = { native: { save: {
    ler: async () => ({ principal: 'a', bak: null }),
    gravar: async (t) => { chamadas.push(t); },
  } } };
  try {
    const b = backendNativo();
    assert.deepEqual(await b.ler(), { principal: 'a', bak: null });
    await b.gravar('texto');
    assert.deepEqual(chamadas, ['texto']);
  } finally { delete globalThis.window; }
});

test('escolherBackend usa o nativo se existir window.native.save, senão o localStorage', async () => {
  try {
    globalThis.localStorage = storageFalso({ [CHAVE]: 'do-local' });
    globalThis.window = {};
    assert.deepEqual(await escolherBackend().ler(), { principal: 'do-local', bak: null });
    globalThis.window = { native: { save: { ler: async () => ({ principal: 'do-nativo', bak: null }), gravar: async () => {} } } };
    assert.deepEqual(await escolherBackend().ler(), { principal: 'do-nativo', bak: null });
    globalThis.window = { native: { isElectron: true } }; // app antigo, sem save
    assert.deepEqual(await escolherBackend().ler(), { principal: 'do-local', bak: null });
  } finally {
    delete globalThis.window;
    delete globalThis.localStorage;
  }
});
