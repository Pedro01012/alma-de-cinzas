// Gatilhos de área (src/logica/gatilhos.js): o que dispara sozinho quando o cavaleiro chega perto (a cena da Praça a 30 m, o pacto a 6 m da mesa,
// o fim do prólogo a 40 m da Árvore Morta). Roda em Node puro, sem THREE nem DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Gatilhos } from '../src/logica/gatilhos.js';

// um gatilho que conta as chamadas; `extra` troca o que ele faz
const gatilho = (id, x, z, raio, extra = {}) => {
  const g = { id, x, z, raio, chamadas: 0, usar() { g.chamadas++; return extra.devolve; }, ...extra };
  return g;
};
const silenciar = () => {
  const original = console.error, chamadas = [];
  console.error = (...a) => { chamadas.push(a); };
  return { chamadas, restaurar: () => { console.error = original; } };
};
const girar = () => new Promise((resolver) => setImmediate(resolver));

test('dispara quando o jogador chega ao raio (a borda conta) e não antes', () => {
  const gs = new Gatilhos();
  const g = gatilho('praca', 100, 200, 30);
  gs.registrar(g);
  gs.update(100, 231);                 // 31 m: fora
  assert.equal(g.chamadas, 0);
  gs.update(100, 230.01);              // logo fora da borda
  assert.equal(g.chamadas, 0);
  gs.update(100, 230);                 // exatamente 30 m: dentro
  assert.equal(g.chamadas, 1);
});

test('o raio é circular: a diagonal conta pela distância, não pelos eixos', () => {
  const gs = new Gatilhos();
  const g = gatilho('d', 0, 0, 10);
  gs.registrar(g);
  gs.update(8, 8);                     // cada eixo a 8 m, mas a distância é 11,3 m
  assert.equal(g.chamadas, 0);
  gs.update(7, 7);                     // 9,9 m
  assert.equal(g.chamadas, 1);
});

test('dispara uma vez só: sai da lista antes de usar() e não volta no quadro seguinte', () => {
  const gs = new Gatilhos();
  let visto = null;
  const g = gatilho('uma', 0, 0, 5, { usar() { g.chamadas++; visto = gs.lista.length; } });
  gs.registrar(g);
  gs.update(0, 0); gs.update(0, 0); gs.update(1, 1);
  assert.equal(g.chamadas, 1);
  assert.equal(visto, 0, 'durante usar() o gatilho já não está armado: um usar() que passa pelo quadro de novo não o repete');
  assert.equal(gs.lista.length, 0);
});

test('pode() falso segura o gatilho armado até ficar verdadeiro', () => {
  const gs = new Gatilhos();
  let liberado = false;
  const g = gatilho('p', 0, 0, 5, { pode: () => liberado });
  gs.registrar(g);
  gs.update(0, 0); gs.update(0, 0);
  assert.equal(g.chamadas, 0);
  assert.equal(gs.lista.length, 1, 'continua armado');
  liberado = true;
  gs.update(0, 0);
  assert.equal(g.chamadas, 1);
});

test('um pode() que lança conta como falso e o erro é avisado uma vez, não a cada quadro', () => {
  const gs = new Gatilhos();
  const g = gatilho('q', 0, 0, 5, { pode: () => { throw new Error('quebrou'); } });
  gs.registrar(g);
  const s = silenciar();
  try { for (let i = 0; i < 5; i++) gs.update(0, 0); } finally { s.restaurar(); }
  assert.equal(g.chamadas, 0);
  assert.equal(s.chamadas.length, 1, 'um aviso, não cinco');
  assert.match(String(s.chamadas[0][0]), /"q"/, 'o aviso diz qual gatilho');
  assert.equal(gs.lista.length, 1, 'o gatilho segue armado');
});

test('usar() que devolve false deixa o gatilho armado para tentar de novo (a cena estava ocupada)', () => {
  const gs = new Gatilhos();
  let ocupado = true;
  const g = gatilho('f', 0, 0, 5, { usar() { g.chamadas++; return ocupado ? false : undefined; } });
  gs.registrar(g);
  gs.update(0, 0);
  assert.equal(g.chamadas, 1);
  assert.equal(gs.lista.length, 1, 'false = não deu: continua armado');
  ocupado = false;
  gs.update(0, 0);
  assert.equal(g.chamadas, 2);
  assert.equal(gs.lista.length, 0, 'qualquer outra resposta consome');
});

test('só o false de verdade rearma: undefined, null, 0, "" e true consomem', () => {
  for (const devolve of [undefined, null, 0, '', true]) {
    const gs = new Gatilhos();
    const g = gatilho('x', 0, 0, 5, { devolve });
    gs.registrar(g);
    gs.update(0, 0);
    assert.equal(gs.lista.length, 0, `devolveu ${JSON.stringify(devolve)}`);
  }
});

test('um usar() que lança é avisado e consome o gatilho (um erro não dispara a cada quadro)', () => {
  const gs = new Gatilhos();
  const g = gatilho('e', 0, 0, 5, { usar() { g.chamadas++; throw new Error('boom'); } });
  gs.registrar(g);
  const s = silenciar();
  try { gs.update(0, 0); gs.update(0, 0); } finally { s.restaurar(); }
  assert.equal(g.chamadas, 1);
  assert.equal(gs.lista.length, 0);
  assert.equal(s.chamadas.length, 1);
  assert.match(String(s.chamadas[0][0]), /"e"/, 'o aviso diz qual gatilho');
});

test('um usar() que devolve promessa rejeitada é avisado, sem rejeição solta', async () => {
  const gs = new Gatilhos();
  const g = gatilho('r', 0, 0, 5, { usar() { g.chamadas++; return Promise.reject(new Error('tarde')); } });
  gs.registrar(g);
  const s = silenciar();
  try { gs.update(0, 0); await girar(); await girar(); } finally { s.restaurar(); }
  assert.equal(g.chamadas, 1);
  assert.equal(s.chamadas.length, 1, 'o erro tardio foi avisado');
  assert.match(String(s.chamadas[0][0]), /"r"/, 'o aviso diz qual gatilho');
  assert.equal(gs.lista.length, 0);
});

test('um usar() que devolve uma promessa de false NÃO rearma (só a resposta síncrona decide)', async () => {
  const gs = new Gatilhos();
  const g = gatilho('t', 0, 0, 5, { usar() { g.chamadas++; return Promise.resolve(false); } });
  gs.registrar(g);
  gs.update(0, 0); await girar();
  gs.update(0, 0);
  assert.equal(g.chamadas, 1);
});

test('no máximo um gatilho por quadro, na ordem do registro (um usar() mexe na lista)', () => {
  const gs = new Gatilhos();
  const ordem = [];
  gs.registrar(gatilho('a', 0, 0, 5, { usar() { ordem.push('a'); } }));
  gs.registrar(gatilho('b', 0, 0, 5, { usar() { ordem.push('b'); } }));
  gs.update(0, 0);
  assert.deepEqual(ordem, ['a']);
  gs.update(0, 0);
  assert.deepEqual(ordem, ['a', 'b']);
});

test('um gatilho que rearma não bloqueia os outros: o seguinte dispara no quadro seguinte', () => {
  const gs = new Gatilhos();
  const ordem = [];
  gs.registrar(gatilho('a', 0, 0, 5, { usar() { ordem.push('a'); return false; } }));
  gs.registrar(gatilho('b', 0, 0, 5, { usar() { ordem.push('b'); } }));
  gs.update(0, 0); gs.update(0, 0);
  assert.deepEqual(ordem, ['a', 'b'], 'o a não deixou o b parado para sempre');
});

test('usar() pode registrar outro gatilho e remover/limpar sem corromper a lista', () => {
  const gs = new Gatilhos();
  const visto = [];
  gs.registrar(gatilho('a', 0, 0, 5, { usar() { visto.push('a'); gs.registrar(gatilho('c', 0, 0, 5, { usar() { visto.push('c'); } })); } }));
  gs.update(0, 0);
  assert.deepEqual(gs.lista.map((g) => g.id), ['c']);
  gs.update(0, 0);
  assert.deepEqual(visto, ['a', 'c']);
  // limpar() dentro de usar(): um false não rearma depois de limpar (a troca de reino jogou fora o mundo desse gatilho)
  gs.registrar(gatilho('d', 0, 0, 5, { usar() { gs.limpar(); return false; } }));
  gs.update(0, 0);
  assert.equal(gs.lista.length, 0, 'limpar() vence o false');
});

test('usar() que devolve false não rearma um gatilho que o próprio usar() já registrou de novo (mesmo id)', () => {
  const gs = new Gatilhos();
  let segundo = 0;
  const g = gatilho('m', 0, 0, 5, {
    usar() { gs.registrar(gatilho('m', 50, 50, 5, { usar() { segundo++; } })); return false; },
  });
  gs.registrar(g);
  gs.update(0, 0);
  assert.equal(gs.lista.length, 1, 'um só "m": o novo');
  assert.equal(gs.lista[0].x, 50);
  gs.update(50, 50);
  assert.equal(segundo, 1);
});

test('registrar com o mesmo id troca o gatilho (o capítulo pode registrar de novo ao entrar)', () => {
  const gs = new Gatilhos();
  const velho = gatilho('praca', 0, 0, 5), novo = gatilho('praca', 10, 10, 5);
  gs.registrar(velho); gs.registrar(novo);
  assert.equal(gs.lista.length, 1);
  gs.update(0, 0);
  assert.equal(velho.chamadas, 0);
  gs.update(10, 10);
  assert.equal(novo.chamadas, 1);
});

test('remover(id) tira um gatilho; id desconhecido não faz nada; limpar() tira todos', () => {
  const gs = new Gatilhos();
  const a = gatilho('a', 0, 0, 5), b = gatilho('b', 0, 0, 5);
  gs.registrar(a); gs.registrar(b);
  gs.remover('nada');
  assert.equal(gs.lista.length, 2);
  gs.remover('a');
  gs.update(0, 0);
  assert.equal(a.chamadas, 0);
  assert.equal(b.chamadas, 1);
  gs.registrar(gatilho('c', 0, 0, 5));
  gs.registrar(gatilho('d', 0, 0, 5));
  gs.limpar();
  assert.equal(gs.lista.length, 0);
});

test('limpar() também esquece quem já avisou erro: o mesmo id pode avisar de novo no jogo seguinte', () => {
  const gs = new Gatilhos();
  const s = silenciar();
  try {
    gs.registrar(gatilho('q', 0, 0, 5, { pode: () => { throw new Error('x'); } }));
    gs.update(0, 0); gs.update(0, 0);
    gs.limpar();
    gs.registrar(gatilho('q', 0, 0, 5, { pode: () => { throw new Error('x'); } }));
    gs.update(0, 0);
  } finally { s.restaurar(); }
  assert.equal(s.chamadas.length, 2, 'um aviso por jogo');
});

test('posição inválida do jogador (NaN, undefined) nunca dispara', () => {
  const gs = new Gatilhos();
  const g = gatilho('n', 0, 0, 5);
  gs.registrar(g);
  gs.update(NaN, 0); gs.update(0, NaN); gs.update(undefined, undefined);
  assert.equal(g.chamadas, 0);
  assert.equal(gs.lista.length, 1);
});

test('registrar valida o gatilho, com mensagem em português que cita o id', () => {
  const gs = new Gatilhos();
  assert.throws(() => gs.registrar(null), TypeError);
  assert.throws(() => gs.registrar({ x: 0, z: 0, raio: 1, usar() {} }), /id/);
  assert.throws(() => gs.registrar({ id: 'a', x: NaN, z: 0, raio: 1, usar() {} }), /"a".*x e z/);
  assert.throws(() => gs.registrar({ id: 'a', x: 0, z: Infinity, raio: 1, usar() {} }), /"a".*x e z/);
  assert.throws(() => gs.registrar({ id: 'a', x: 0, z: 0, raio: 0, usar() {} }), /"a".*raio/);
  assert.throws(() => gs.registrar({ id: 'a', x: 0, z: 0, raio: -3, usar() {} }), /"a".*raio/);
  assert.throws(() => gs.registrar({ id: 'a', x: 0, z: 0, raio: 1 }), /"a".*usar/);
  assert.throws(() => gs.registrar({ id: 'a', x: 0, z: 0, raio: 1, usar() {}, pode: 3 }), /"a".*pode/);
  assert.equal(gs.lista.length, 0, 'nenhum gatilho inválido entrou');
});

test('update sem gatilhos não faz nada e a lista viva é sempre a mesma (roda todo quadro)', () => {
  const gs = new Gatilhos();
  const lista = gs.lista;
  for (let i = 0; i < 100; i++) gs.update(i, i);
  assert.equal(gs.lista, lista, 'a mesma lista viva');
});
