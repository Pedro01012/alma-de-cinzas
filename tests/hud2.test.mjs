import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerHud2 } from '../src/interface/hud2.js';
import { novoProgresso } from '../src/logica/progresso.js';

const silenciar = () => {
  const original = console.error;
  const chamadas = [];
  console.error = (...a) => { chamadas.push(a); };
  return { chamadas, restaurar: () => { console.error = original; } };
};

// o que o HUD precisa de G: prog, objetivo.atual, interacao.atual e chefe
function mundo(extra = {}) {
  return { prog: novoProgresso(), objetivo: { atual: null }, interacao: { atual: null }, chefe: null, ...extra };
}
const ler = (G) => lerHud2(G, {});

test('sem jogo (campo de treino) o HUD não mostra Marca, Cinzas, frascos, objetivo, aviso nem chefe', () => {
  const s = ler(mundo({ prog: null }));
  assert.equal(s.marcaOn, false);
  assert.equal(s.cinzasOn, false);
  assert.equal(s.frascosOn, false);
  assert.equal(s.objetivo, '');
  assert.equal(s.dica, '');
  assert.equal(s.chefeOn, false);
});

test('no começo do prólogo (antes do pacto) não há Marca, Cinzas nem frascos', () => {
  const s = ler(mundo());
  assert.equal(s.marcaOn, false);
  assert.equal(s.cinzasOn, false);
  assert.equal(s.frascosOn, false);
});

test('com o pacto a Marca aparece, com as runas gravadas, e as Cinzas aparecem mesmo zeradas', () => {
  const G = mundo();
  G.prog.flags.pacto = true; G.prog.marca = 3; G.prog.cinzas = 0;
  const s = ler(G);
  assert.equal(s.marcaOn, true);
  assert.equal(s.marca, 3);
  assert.equal(s.cinzasOn, true);
  assert.equal(s.cinzas, 0);
});

test('as Cinzas aparecem sem o pacto quando há alguma, e a Marca continua escondida', () => {
  const G = mundo();
  G.prog.cinzas = 35;
  const s = ler(G);
  assert.equal(s.cinzasOn, true);
  assert.equal(s.cinzas, 35);
  assert.equal(s.marcaOn, false);
});

test('a Marca nunca passa das 7 runas nem fica negativa', () => {
  const G = mundo();
  G.prog.flags.pacto = true;
  G.prog.marca = 12;
  assert.equal(ler(G).marca, 7);
  G.prog.marca = -2;
  assert.equal(ler(G).marca, 0);
});

test('os frascos aparecem só com elixires.max > 0, com os cheios e o total', () => {
  const G = mundo();
  assert.equal(ler(G).frascosOn, false);
  G.prog.elixires = { n: 2, max: 3 };
  const s = ler(G);
  assert.equal(s.frascosOn, true);
  assert.equal(s.frascosN, 2);
  assert.equal(s.frascosMax, 3);
  G.prog.elixires = { n: 5, max: 3 };
  assert.equal(ler(G).frascosN, 3, 'nunca mais cheios do que o total');
});

test('a linha do objetivo vem do objetivo atual', () => {
  const G = mundo();
  G.objetivo.atual = { id: 'praca', texto: 'Chegue à praça de Vale-Claro', alvo: null };
  assert.equal(ler(G).objetivo, 'Chegue à praça de Vale-Claro');
});

test('sem G.objetivo ainda (antes do boot terminar) o HUD não quebra', () => {
  const G = mundo();
  delete G.objetivo; delete G.interacao;
  assert.doesNotThrow(() => ler(G));
  assert.equal(ler(G).objetivo, '');
});

test('o aviso [E] vem do ponto de interação atual; o texto pode ser uma função', () => {
  const G = mundo();
  G.interacao.atual = { id: 'tobias', texto: 'Falar com Tobias' };
  assert.equal(ler(G).dica, 'Falar com Tobias');
  let acesa = false;
  G.interacao.atual = { id: 'vela', texto: () => (acesa ? 'Descansar' : 'Acender a vela') };
  assert.equal(ler(G).dica, 'Acender a vela');
  acesa = true;
  assert.equal(ler(G).dica, 'Descansar');
});

test('um texto de interação que lança não derruba o HUD: o aviso some e o erro sai uma vez só', () => {
  const mudo = silenciar();
  try {
    const G = mundo();
    G.interacao.atual = { id: 'quebrado', texto: () => { throw new Error('falhou'); } };
    for (let i = 0; i < 5; i++) assert.equal(ler(G).dica, '');
    assert.equal(mudo.chamadas.length, 1, 'um aviso por ponto, não um por quadro');
  } finally { mudo.restaurar(); }
});

test('a barra de chefe mostra o nome e a vida em porcentagem inteira, entre 0 e 100', () => {
  const G = mundo();
  G.chefe = { nome: 'Gorthak, o Rei-Lobo', hp: 850, maxHp: 1000 };
  let s = ler(G);
  assert.equal(s.chefeOn, true);
  assert.equal(s.chefeNome, 'Gorthak, o Rei-Lobo');
  assert.equal(s.chefePct, 85);
  G.chefe.hp = -5;
  assert.equal(ler(G).chefePct, 0);
  G.chefe.hp = 2000;
  assert.equal(ler(G).chefePct, 100);
});

test('chefe sem vida máxima válida não gera NaN na barra', () => {
  const G = mundo();
  G.chefe = { nome: 'X', hp: 10, maxHp: 0 };
  assert.equal(ler(G).chefePct, 0);
  G.chefe = { nome: 'X' };
  assert.equal(ler(G).chefePct, 0);
});

test('as dicas de ajuda (G.ajuda) vêm como texto; vazio, ausente ou algo que não é texto some', () => {
  const G = mundo();
  assert.equal(ler(G).ajuda, '', 'sem G.ajuda não há dica');
  G.ajuda = 'Botão direito: guarda · Espaço: rolar';
  assert.equal(ler(G).ajuda, 'Botão direito: guarda · Espaço: rolar');
  G.ajuda = '';
  assert.equal(ler(G).ajuda, '');
  G.ajuda = 42;
  assert.equal(ler(G).ajuda, '', 'só texto vale');
  G.ajuda = null;
  assert.equal(ler(G).ajuda, '');
});

test('um texto de interação em função que devolve algo que não é texto vira aviso vazio', () => {
  const G = mundo();
  G.interacao.atual = { id: 'a', texto: () => undefined };
  assert.equal(ler(G).dica, '');
  G.interacao.atual = { id: 'b', texto: () => 42 };
  assert.equal(ler(G).dica, '');
});

test('lerHud2 reaproveita o objeto de saída (sem alocar por quadro)', () => {
  const s = {};
  const G = mundo();
  assert.equal(lerHud2(G, s), s);
});

// ---------------------------------------------------------------- Hud2 (a classe), com um DOM falso mínimo

let escritas = 0;   // toda escrita no DOM falso (texto, classe, atributo, estilo): o que o Hud2 faz a mais por quadro é o que custa
function elementoFalso() {
  const cls = new Set();
  const e = {
    filhos: [], attrs: {}, _texto: '', pai: null,
    set className(v) { cls.clear(); for (const c of String(v).split(/\s+/)) if (c) cls.add(c); },
    get className() { return [...cls].join(' '); },
    set textContent(v) { escritas++; e._texto = String(v); },
    get textContent() { return e._texto; },
    classList: {
      toggle(c, on) { escritas++; const quer = on === undefined ? !cls.has(c) : !!on; if (quer) cls.add(c); else cls.delete(c); return quer; },
      contains: (c) => cls.has(c),
    },
    appendChild(f) { e.filhos.push(f); f.pai = e; return f; },
    setAttribute(k, v) { escritas++; e.attrs[k] = String(v); },
    remove() { if (e.pai) { e.pai.filhos.splice(e.pai.filhos.indexOf(e), 1); e.pai = null; } },
    style: new Proxy({}, { set(o, k, v) { escritas++; o[k] = v; return true; } }),
  };
  return e;
}

async function comDomFalso(corpo) {
  const original = globalThis.document;
  globalThis.document = { createElement: () => elementoFalso() };
  try { await corpo(); } finally { if (original === undefined) delete globalThis.document; else globalThis.document = original; }
}

function mundoCheio() {
  const G = mundo();
  G.prog.flags.pacto = true; G.prog.marca = 3; G.prog.cinzas = 120; G.prog.elixires = { n: 2, max: 3 };
  G.objetivo.atual = { id: 'a', texto: 'Acenda a vela na janela de Aveline', alvo: null };
  G.interacao.atual = { id: 'vela', texto: 'Acender a vela' };
  G.chefe = { nome: 'Gorthak, o Rei-Lobo', hp: 900, maxHp: 1000 };
  return G;
}

test('Hud2 escreve o que a leitura manda: objetivo, aviso, runas gravadas, Cinzas, frascos cheios e a barra de chefe', async () => {
  await comDomFalso(async () => {
    const { Hud2 } = await import('../src/interface/hud2.js');
    const hud = new Hud2(elementoFalso());
    hud.update(mundoCheio());
    assert.equal(hud.objetivoTexto.textContent, 'Acenda a vela na janela de Aveline');
    assert.equal(hud.objetivo.classList.contains('on'), true);
    assert.equal(hud.dicaTexto.textContent, 'Acender a vela');
    assert.equal(hud.dica.classList.contains('on'), true);
    assert.deepEqual(hud.runas.map((r) => r.classList.contains('on')), [true, true, true, false, false, false, false]);
    assert.equal(hud.marca.classList.contains('on'), true);
    assert.equal(hud.cinzasN.textContent, '120');
    assert.equal(hud.cinzas.classList.contains('on'), true);
    assert.equal(hud.frascoEls.length, 3);
    assert.deepEqual(hud.frascoEls.map((f) => f.classList.contains('cheio')), [true, true, false]);
    assert.equal(hud.chefe.classList.contains('on'), true);
    assert.equal(hud.chefeNome.textContent, 'Gorthak, o Rei-Lobo');
    assert.equal(hud.chefeVida.style.width, '90%');
  });
});

test('Hud2 só escreve no DOM quando um valor muda: um quadro igual ao anterior não escreve nada', async () => {
  await comDomFalso(async () => {
    const { Hud2 } = await import('../src/interface/hud2.js');
    const hud = new Hud2(elementoFalso());
    const G = mundoCheio();
    hud.update(G);
    escritas = 0;
    hud.update(G);
    hud.update(G);
    assert.equal(escritas, 0);
  });
});

test('Hud2 reescreve só o que mudou (as Cinzas): uma escrita', async () => {
  await comDomFalso(async () => {
    const { Hud2 } = await import('../src/interface/hud2.js');
    const hud = new Hud2(elementoFalso());
    const G = mundoCheio();
    hud.update(G);
    G.prog.cinzas = 155;
    escritas = 0;
    hud.update(G);
    assert.equal(escritas, 1);
    assert.equal(hud.cinzasN.textContent, '155');
  });
});

test('Hud2: a dica de ajuda mostra o texto, some quando vazia e um quadro igual não escreve nada', async () => {
  await comDomFalso(async () => {
    const { Hud2 } = await import('../src/interface/hud2.js');
    const hud = new Hud2(elementoFalso());
    const G = mundoCheio();
    hud.update(G);
    assert.equal(hud.ajuda.classList.contains('on'), false, 'sem G.ajuda a dica fica escondida');
    G.ajuda = 'Botão direito: guarda · Espaço: rolar';
    hud.update(G);
    assert.equal(hud.ajudaTexto.textContent, 'Botão direito: guarda · Espaço: rolar');
    assert.equal(hud.ajuda.classList.contains('on'), true);
    escritas = 0;
    hud.update(G);
    assert.equal(escritas, 0);
    G.ajuda = '';
    hud.update(G);
    assert.equal(hud.ajuda.classList.contains('on'), false);
  });
});

test('Hud2 sem jogo e sem objetivo esconde tudo', async () => {
  await comDomFalso(async () => {
    const { Hud2 } = await import('../src/interface/hud2.js');
    const hud = new Hud2(elementoFalso());
    hud.update(mundoCheio());
    hud.update(mundo({ prog: null }));
    for (const parte of [hud.objetivo, hud.dica, hud.ajuda, hud.marca, hud.cinzas, hud.frascos, hud.chefe]) assert.equal(parte.classList.contains('on'), false);
  });
});

test('Hud2: quando o total de frascos muda, os frascos e o rótulo acompanham, mesmo com os cheios iguais', async () => {
  await comDomFalso(async () => {
    const { Hud2 } = await import('../src/interface/hud2.js');
    const hud = new Hud2(elementoFalso());
    const G = mundoCheio();
    G.prog.elixires = { n: 2, max: 2 };
    hud.update(G);
    assert.equal(hud.frascoEls.length, 2);
    assert.equal(hud.frascos.attrs['aria-label'], 'Elixires de Vela: 2 de 2');
    G.prog.elixires = { n: 2, max: 3 };
    hud.update(G);
    assert.equal(hud.frascoEls.length, 3);
    assert.deepEqual(hud.frascoEls.map((f) => f.classList.contains('cheio')), [true, true, false]);
    assert.equal(hud.frascos.attrs['aria-label'], 'Elixires de Vela: 2 de 3');
    G.prog.elixires = { n: 1, max: 1 };
    hud.update(G);
    assert.equal(hud.frascoEls.length, 1);
    assert.equal(hud.frascos.filhos.length, 1, 'o frasco que sobrou no total sai do DOM');
  });
});

test('Hud2: as runas apagam quando a Marca zera (a Morte cobrou)', async () => {
  await comDomFalso(async () => {
    const { Hud2 } = await import('../src/interface/hud2.js');
    const hud = new Hud2(elementoFalso());
    const G = mundoCheio();
    hud.update(G);
    G.prog.marca = 0;
    hud.update(G);
    assert.deepEqual(hud.runas.map((r) => r.classList.contains('on')), [false, false, false, false, false, false, false]);
    assert.equal(hud.marca.attrs['aria-label'], 'Marca da Morte: 0 de 7 runas');
  });
});
