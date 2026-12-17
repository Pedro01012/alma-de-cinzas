import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Eventos } from '../src/logica/eventos.js';

test('emit entrega os dados aos ouvintes na ordem do registro', () => {
  const e = new Eventos();
  const visto = [];
  e.on('x', d => visto.push('1' + d));
  e.on('x', d => visto.push('2' + d));
  e.emit('x', 'x');
  assert.deepEqual(visto, ['1x', '2x']);
});

test('off remove só o ouvinte indicado', () => {
  const e = new Eventos();
  const visto = [];
  const a = e.on('x', () => visto.push('a'));
  e.on('x', () => visto.push('b'));
  e.off('x', a);
  e.emit('x');
  assert.deepEqual(visto, ['b']);
});

test('emit sem ouvintes não lança', () => {
  const e = new Eventos();
  assert.doesNotThrow(() => e.emit('ninguem', { a: 1 }));
});

test('um ouvinte que se remove durante o emit não faz o seguinte ser pulado', () => {
  const e = new Eventos();
  const visto = [];
  const a = e.on('x', () => { visto.push('a'); e.off('x', a); });
  e.on('x', () => visto.push('b'));
  e.emit('x');
  assert.deepEqual(visto, ['a', 'b']);
  e.emit('x');
  assert.deepEqual(visto, ['a', 'b', 'b']);
});

test('um ouvinte que lança não impede os outros', () => {
  const e = new Eventos();
  const visto = [];
  const original = console.error;
  let chamadas = 0;
  console.error = () => { chamadas++; };
  try {
    e.on('x', () => { throw new Error('falhou de propósito'); });
    e.on('x', () => visto.push('b'));
    e.emit('x');
  } finally {
    console.error = original;
  }
  assert.deepEqual(visto, ['b']);
  assert.equal(chamadas, 1);
});

test('um ouvinte removido por outro durante o emit não dispara depois do off', () => {
  const e = new Eventos();
  const visto = [];
  const b = () => visto.push('b');
  e.on('x', () => { visto.push('a'); e.off('x', b); });
  e.on('x', b);
  e.emit('x');
  assert.deepEqual(visto, ['a']);
});
