import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { criarArquivo } = require('../electron/save.js');

const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'alma-save-'));
const ler = (dir, nome) => fs.readFileSync(path.join(dir, nome), 'utf8');
const eperm = () => Object.assign(new Error('EPERM: operation not permitted, rename'), { code: 'EPERM' });

test('gravar cria jogo.json; a segunda gravação guarda a anterior em jogo.bak.json', () => {
  const dir = pasta();
  const a = criarArquivo(dir);
  a.gravar('{"n":1}');
  assert.equal(ler(dir, 'jogo.json'), '{"n":1}');
  assert.equal(fs.existsSync(path.join(dir, 'jogo.bak.json')), false);
  a.gravar('{"n":2}');
  assert.equal(ler(dir, 'jogo.json'), '{"n":2}');
  assert.equal(ler(dir, 'jogo.bak.json'), '{"n":1}');
  assert.deepEqual(a.ler(), { principal: '{"n":2}', bak: '{"n":1}' });
});

test('principal corrompido não sobrescreve o .bak bom', () => {
  const dir = pasta();
  fs.writeFileSync(path.join(dir, 'jogo.json'), '{"v":1,"capi'); // truncado no meio de uma gravação
  fs.writeFileSync(path.join(dir, 'jogo.bak.json'), '{"bom":true}');
  criarArquivo(dir).gravar('{"novo":true}');
  assert.equal(ler(dir, 'jogo.bak.json'), '{"bom":true}');
  assert.equal(ler(dir, 'jogo.json'), '{"novo":true}');
});

test('principal vazio também não sobrescreve o .bak bom', () => {
  const dir = pasta();
  fs.writeFileSync(path.join(dir, 'jogo.json'), '');
  fs.writeFileSync(path.join(dir, 'jogo.bak.json'), '{"bom":true}');
  criarArquivo(dir).gravar('{"novo":true}');
  assert.equal(ler(dir, 'jogo.bak.json'), '{"bom":true}');
});

test('ler devolve null para o que não existe (até a pasta pode não existir)', () => {
  const dir = path.join(pasta(), 'ainda-nao-existe');
  assert.deepEqual(criarArquivo(dir).ler(), { principal: null, bak: null });
});

test('gravar cria a pasta que faltava', () => {
  const dir = path.join(pasta(), 'a', 'b');
  criarArquivo(dir).gravar('{"n":1}');
  assert.equal(ler(dir, 'jogo.json'), '{"n":1}');
});

test('um erro de leitura que não é "não existe" é propagado, não vira null', () => {
  const dir = pasta();
  fs.mkdirSync(path.join(dir, 'jogo.json')); // uma pasta no lugar do arquivo: EISDIR
  assert.throws(() => criarArquivo(dir).ler(), (e) => e.code === 'EISDIR');
});

test('rename com EPERM é tentado de novo e funciona na 3ª vez', () => {
  const dir = pasta();
  let falhas = 0;
  const fsx = {
    ...fs,
    renameSync(de, para) {
      if (falhas < 2) { falhas++; throw eperm(); }
      return fs.renameSync(de, para);
    },
  };
  criarArquivo(dir, fsx).gravar('{"n":1}');
  assert.equal(falhas, 2);
  assert.equal(ler(dir, 'jogo.json'), '{"n":1}');
  assert.equal(fs.existsSync(path.join(dir, 'jogo.tmp')), false);
});

test('rename que nunca funciona lança, não deixa jogo.tmp e não toca o principal', () => {
  const dir = pasta();
  criarArquivo(dir).gravar('{"n":1}');
  let tentativas = 0;
  const fsx = { ...fs, renameSync() { tentativas++; throw eperm(); } };
  assert.throws(() => criarArquivo(dir, fsx).gravar('{"n":2}'), (e) => e.code === 'EPERM');
  assert.equal(tentativas, 5);
  assert.equal(ler(dir, 'jogo.json'), '{"n":1}');
  assert.equal(fs.existsSync(path.join(dir, 'jogo.tmp')), false);
});

test('não sobra jogo.tmp depois de gravar', () => {
  const dir = pasta();
  const a = criarArquivo(dir);
  a.gravar('{"n":1}');
  a.gravar('{"n":2}');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['jogo.bak.json', 'jogo.json']);
});
