import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CaixaDeFala, CPS, ATRASO_AVANCAR } from '../src/interface/fala.js';

const TEXTO = 'a'.repeat(90);
// deixa as promessas já resolvidas rodarem (as continuações entram numa fila de microtarefas)
const soltar = () => new Promise((r) => setImmediate(r));

test('o texto aparece a 45 caracteres por segundo', () => {
  const c = new CaixaDeFala();
  c.mostrar('MORTE', TEXTO);
  assert.equal(CPS, 45);
  assert.equal(c.quem, 'MORTE');
  assert.equal(c.visivel, '');
  c.update(1);
  assert.equal(c.visivel.length, 45);
  assert.equal(c.visivel, TEXTO.slice(0, 45));
  assert.equal(c.completo, false);
  c.update(1);
  assert.equal(c.visivel, TEXTO);
  assert.equal(c.completo, true);
});

test('avancar antes de 0,25 s é ignorado: a tecla que abriu a fala não a fecha', async () => {
  const c = new CaixaDeFala();
  let fechou = false;
  c.mostrar('TOBIAS', TEXTO).then(() => { fechou = true; });
  assert.equal(ATRASO_AVANCAR, 0.25);
  c.update(0.1);
  c.avancar();                                  // o E que abriu a fala chega junto com ela
  assert.equal(c.visivel.length, 4, 'o toque não pode completar o texto');
  c.update(0.1);
  c.avancar();
  assert.equal(c.visivel.length, 9, 'nem aos 0,2 s');
  assert.equal(c.ativa, true);
  c.update(0.1);                                // 0,3 s: agora o toque vale
  c.avancar();
  assert.equal(c.completo, true);
  assert.equal(c.visivel, TEXTO);
  await soltar();
  assert.equal(fechou, false, 'e o primeiro toque válido só completa o texto');
});

test('avancar com o texto incompleto completa o texto; o seguinte fecha e resolve a promessa', async () => {
  const c = new CaixaDeFala();
  let fechou = false;
  const p = c.mostrar('GORTHAK', TEXTO).then(() => { fechou = true; });
  c.update(0.5);                                // 22 letras
  assert.equal(c.completo, false);
  c.avancar();
  assert.equal(c.completo, true);
  assert.equal(c.visivel, TEXTO);
  assert.equal(c.ativa, true);
  await soltar();
  assert.equal(fechou, false);
  c.avancar();
  assert.equal(c.ativa, false);
  await p;
  assert.equal(fechou, true);
});

test('com o texto já escrito, um toque fecha', async () => {
  const c = new CaixaDeFala();
  let fechou = false;
  c.mostrar('ALDREN', 'Já fiz.').then(() => { fechou = true; });
  c.update(1);
  assert.equal(c.completo, true);
  c.avancar();
  assert.equal(c.ativa, false);
  await soltar();
  assert.equal(fechou, true);
});

test('cancelar esvazia a caixa e libera uma nova fala', async () => {
  const c = new CaixaDeFala();
  let fechou = false;
  c.mostrar('ALDREN', TEXTO).then(() => { fechou = true; });
  c.update(1);
  c.cancelar();
  assert.equal(c.ativa, false);
  assert.equal(c.quem, '');
  assert.equal(c.visivel, '');
  await soltar();
  assert.equal(fechou, true, 'a promessa de uma fala cancelada não fica pendurada');
  c.cancelar(); c.avancar(); c.update(1);       // com a caixa vazia, nada acontece e nada lança
  assert.equal(c.ativa, false);
  c.mostrar('MORTE', 'Sente-se.');
  assert.equal(c.ativa, true);
  assert.equal(c.quem, 'MORTE');
  c.update(1);
  assert.equal(c.visivel, 'Sente-se.');
});

test('uma fala nova resolve a anterior e recomeça o atraso do toque', async () => {
  const c = new CaixaDeFala();
  let primeira = false;
  c.mostrar('A', TEXTO).then(() => { primeira = true; });
  c.update(1);
  c.mostrar('B', TEXTO);
  await soltar();
  assert.equal(primeira, true);
  assert.equal(c.quem, 'B');
  assert.equal(c.visivel, '');
  c.avancar();                                  // dentro do atraso da fala nova
  assert.equal(c.visivel, '');
  assert.equal(c.ativa, true);
});
