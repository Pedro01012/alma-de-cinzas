// As falas do prólogo (src/historia/falas.js) têm de ser as do roteiro, palavra por palavra: sem fala inventada (desenho §6.16).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FALAS, MEMORIAS } from '../src/historia/falas.js';

const roteiro = readFileSync(new URL('../docs/ROTEIRO.md', import.meta.url), 'utf8');
const linhas = roteiro.split('\n');
const CENAS = ['ponte', 'praca', 'praca_fim', 'pacto', 'vale_tobias', 'vale_hilda', 'vale_anselmo'];
const todas = CENAS.flatMap((cena) => (FALAS[cena] ?? []).map(([quem, texto], i) => ({ cena, i, quem, texto })));

// as falas de uma seção do roteiro: `**QUEM** *(ação)*: "texto"` (sem a ação entre parênteses)
function falasDoRoteiro(de, ate) {
  const secao = roteiro.slice(roteiro.indexOf(de), roteiro.indexOf(ate));
  const saida = [];
  for (const l of secao.split('\n')) {
    const m = l.match(/^\*\*([^*]+)\*\*(?: \*\([^)]*\)\*)?: "(.+)"$/);
    if (m) saida.push({ quem: m[1], texto: m[2] });
  }
  return saida;
}
const chave = (quem, texto) => `${quem.toUpperCase()}|${texto}`;

test('FALAS tem as sete cenas do plano, cada uma com falas', () => {
  assert.deepEqual(Object.keys(FALAS).sort(), [...CENAS].sort());
  for (const cena of CENAS) assert.ok(Array.isArray(FALAS[cena]) && FALAS[cena].length > 0, `a cena "${cena}" não tem falas`);
});

test('toda fala tem até 140 caracteres e quem não vazio', () => {
  assert.ok(todas.length > 0);
  for (const { cena, i, quem, texto } of todas) {
    assert.equal(typeof quem, 'string', `${cena}[${i}]: quem precisa ser texto`);
    assert.ok(quem.trim().length > 0, `${cena}[${i}]: quem está vazio`);
    assert.equal(typeof texto, 'string', `${cena}[${i}]: o texto precisa ser texto`);
    assert.ok(texto.trim().length > 0, `${cena}[${i}]: o texto está vazio`);
    assert.ok(texto.length <= 140, `${cena}[${i}] tem ${texto.length} caracteres: "${texto}"`);
  }
});

test('toda fala aparece palavra por palavra em docs/ROTEIRO.md, dita por quem o roteiro diz', () => {
  for (const { cena, i, quem, texto } of todas) {
    const achou = linhas.find((l) => l.startsWith(`**${quem.toUpperCase()}**`) && l.endsWith(`"${texto}"`));
    assert.ok(achou, `${cena}[${i}] não está no roteiro (ou é de outro personagem): ${quem}: "${texto}"`);
  }
});

test('não falta nenhuma fala do roteiro §8.1–8.4 (só o Eremita fica de fora: é o Ato II)', () => {
  const doRoteiro = falasDoRoteiro('### 8.1', '### 8.5').filter((f) => f.quem !== 'EREMITA BARTOLOMEU');
  assert.equal(doRoteiro.length, 42, 'o roteiro mudou: confira as falas do prólogo');   // 2 + 8 + 5 + 18 + 4 + 4 + 1
  const esperadas = doRoteiro.map((f) => chave(f.quem, f.texto)).sort();
  const presentes = todas.map((f) => chave(f.quem, f.texto)).sort();
  assert.deepEqual(presentes, esperadas);
});

test('dentro de cada cena as falas seguem a ordem do roteiro', () => {
  const ordem = falasDoRoteiro('### 8.1', '### 8.5').map((f) => chave(f.quem, f.texto));
  for (const cena of CENAS) {
    const posicoes = FALAS[cena].map(([quem, texto]) => ordem.indexOf(chave(quem, texto)));
    assert.ok(posicoes.every((p) => p >= 0), `${cena}: há fala fora do roteiro`);
    assert.deepEqual([...posicoes].sort((a, b) => a - b), posicoes, `${cena}: as falas estão fora da ordem do roteiro`);
  }
});

test('as cenas cobrem o roteiro sem repetir fala (cada fala é dita uma vez só)', () => {
  const vistas = new Set();
  for (const { cena, i, quem, texto } of todas) {
    const k = chave(quem, texto);
    assert.ok(!vistas.has(k), `${cena}[${i}] repete uma fala: ${quem}: "${texto}"`);
    vistas.add(k);
  }
});

test('as cenas do duelo: a praça vai até "Já fiz." e a praça_fim começa em "Era uma boa lâmina"', () => {
  assert.equal(FALAS.praca.at(-1)[1], 'Já fiz.');
  assert.equal(FALAS.praca_fim[0][1], 'Era uma boa lâmina. Pena a mão.');
  assert.equal(FALAS.praca_fim.at(-1)[0], 'Gorthak');
  assert.equal(FALAS.ponte.length, 2);
  assert.equal(FALAS.pacto.at(-1)[1], 'Ele vai com você. Não fala. Mas ouve.');
});

test('a Memória 1 (A Fita Azul) é a do §7: título, cena e o primeiro verso da canção', () => {
  const m = MEMORIAS.fita_azul;
  assert.ok(m, 'falta MEMORIAS.fita_azul');
  const limpo = roteiro.replaceAll('*', '');
  assert.ok(roteiro.includes(`**${m.titulo}**`), 'o título não é o do §7');
  assert.ok(limpo.includes(m.texto), `o texto não é o do §7: "${m.texto}"`);
  assert.ok(m.texto.length <= 140, `o texto tem ${m.texto.length} caracteres`);
  assert.equal(m.verso.length, 4, 'o primeiro verso tem quatro linhas');
  for (const l of m.verso) assert.ok(limpo.includes(`> ${l}`), `a linha da canção não está no §7: "${l}"`);
  // e na ordem da canção: as quatro linhas vêm juntas, em sequência, logo no começo dela
  assert.ok(limpo.includes(m.verso.map((l) => `> ${l}`).join('\n')), 'as quatro linhas não seguem a ordem da canção');
});

test('os cartões do pacto: a Marca (as sete runas do §8.3) e o Passo da Morte (o nome, a tecla e a descrição do poder de verdade)', async () => {
  const { CARTOES } = await import('../src/historia/falas.js');
  const { PODERES } = await import('../src/powers.js');
  assert.deepEqual(Object.keys(CARTOES).sort(), ['elixires', 'marca', 'passo']);
  for (const [id, c] of Object.entries(CARTOES)) {
    assert.ok(c.titulo.trim().length > 0 && c.texto.trim().length > 0, `${id}: título e texto`);
    assert.ok(c.texto.length <= 200, `${id}: o texto tem ${c.texto.length} caracteres`);
  }
  assert.match(CARTOES.marca.texto, /sete runas/i, 'a Marca diz quantas runas são');
  assert.match(CARTOES.marca.texto, /cobra/i, 'e que na sétima a Morte cobra');
  const sombra = PODERES.sombra;
  assert.equal(CARTOES.passo.titulo, sombra.nome, 'o nome é o do poder');
  assert.ok(CARTOES.passo.texto.includes(sombra.desc), 'a descrição é a do poder');
  assert.ok(CARTOES.passo.texto.includes(sombra.tecla.replace('Key', '')), 'a tecla é a do poder');
});

test('o cartão dos Elixires de Vela (a primeira Vela): o nome do roteiro, a tecla do jogo e os números da regra (3 frascos, 45 de vida cada)', async () => {
  const { CARTOES } = await import('../src/historia/falas.js');
  const { ELIXIR_MAX, ELIXIR_CURA } = await import('../src/logica/progresso.js');
  const c = CARTOES.elixires;
  assert.ok(c, 'falta CARTOES.elixires');
  assert.match(c.titulo, /^Elixires de Vela$/);
  assert.ok(c.texto.includes(String(ELIXIR_CURA)), 'diz quanta vida cada frasco devolve');
  assert.match(c.texto, new RegExp(`\\b${ELIXIR_MAX}\\b|três`, 'i'), 'diz quantos frascos são');
  assert.match(c.texto, /\bX\b/, 'e a tecla que bebe (a do menu de ajuda)');
  assert.match(c.texto, /Vela/, 'e que a Vela os enche de novo');
});
