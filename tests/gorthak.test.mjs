// Gorthak, o Rei-Lobo (src/enemies/gorthak.js) e os campos novos do Enemy que ele usa: `passivo`, `semCambalear`, `aparado`, `danoFixo`
// e `golpeImparavel` (desenho §5.6). Roda em Node puro: o Enemy é o de verdade (corpo e animações provisórios); o mundo, o combate
// e o jogador são falsos.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/state.js';
import { Enemy } from '../src/enemies/enemy.js';
import { TIPOS, spawn } from '../src/enemies/index.js';
import { GORTHAK } from '../src/enemies/gorthak.js';
import { SOLDADO } from '../src/enemies/legion.js';
import { getWeapon } from '../src/weapons.js';

const TIPOS_DE_DANO = ['phys', 'fire', 'ice', 'lightning', 'holy', 'shadow'];
let melee;       // o que o combate falso recebeu: { base, golpe, dano }
let jogador;

beforeEach(() => {
  melee = [];
  G.scene = new THREE.Scene();
  G.world = { def: { size: 100000, waterLevel: -1000 }, height: () => 0, normalAt: (x, z, out) => out.set(0, 1, 0), resolve() {} };
  G.fx = null; G.events = null;
  G.enemies = [];
  G.combat = {
    ents: G.enemies, add: (e) => G.enemies.push(e), remove: (e) => { const i = G.enemies.indexOf(e); if (i >= 0) G.enemies.splice(i, 1); },
    claim: (e) => { e.token = true; return true; }, release: (e) => { e.token = false; }, alert() {},
    melee: (att, m, base) => melee.push({ base, golpe: m.nome, dano: base * m.dmg }),
  };
  jogador = {
    pos: new THREE.Vector3(0, 0, 2.6), radius: 0.4, alive: true, state: 'free', m: null, atkId: 0, guard: false, team: 'player',
  };
  G.player = jogador;
});

afterEach(() => {
  for (const e of G.enemies.slice()) e.dispose();
  G.scene = null; G.world = null; G.combat = null; G.player = null; G.enemies = [];
});

const nascer = (ficha, x = 0, z = 0, yaw = 0) => new Enemy(ficha, x, z, yaw, 7);
const passos = (e, s, dt = 1 / 60) => { for (let t = 0; t < s; t += dt) e.update(dt); };
// um pacote de dano como o combate.js monta
const pacote = (extra = {}) => ({
  dmg: 100, stagger: 1, kind: 'phys', from: { pos: new THREE.Vector3(0, 0, 3), team: 'player', radius: 0.4 }, m: null,
  crit: false, back: false, guardBreak: false, pierceGuard: false, proj: false, nx: 0, nz: -1, x: 0, y: 1, z: 0, ...extra,
});

// ---------- a ficha ----------

test('a ficha: kit gorthak, montante, sem escudo, 3000 de vida e o nome da barra de chefe', () => {
  assert.equal(GORTHAK.kit, 'gorthak');
  assert.equal(GORTHAK.weapon, 'montante');
  assert.ok(!GORTHAK.shield, 'sem escudo');
  assert.equal(GORTHAK.hp, 3000);
  assert.equal(GORTHAK.nome, 'Gorthak, o Rei-Lobo');
  assert.equal(GORTHAK.id, 'gorthak');
});

test('a ficha: cada golpe leve do montante tem de 0,6 a 0,9 s de aviso (hit[0] / windSpeed)', () => {
  const leves = getWeapon(GORTHAK.weapon).lightC;
  assert.ok(leves.length >= 3, 'o montante tem três golpes leves');
  for (let i = 0; i < 3; i++) {
    const aviso = leves[i].hit[0] / (GORTHAK.windSpeeds ? GORTHAK.windSpeeds[i] : GORTHAK.windSpeed);
    assert.ok(aviso >= 0.6 && aviso <= 0.9, `golpe ${i} (${leves[i].nome}): ${aviso.toFixed(3)} s`);
  }
});

test('a ficha: cada acerto tira de 20 a 25 dos 100 de vida de Aldren, qualquer que seja o golpe (danoFixo)', () => {
  assert.ok(GORTHAK.dmg >= 20 && GORTHAK.dmg <= 25, `dmg ${GORTHAK.dmg}`);
  assert.equal(GORTHAK.danoFixo, true);
});

test('a ficha: dano recebido ×0,05 em todos os tipos, sem nenhum outro', () => {
  assert.deepEqual(Object.keys(GORTHAK.res).sort(), TIPOS_DE_DANO.slice().sort());
  for (const k of TIPOS_DE_DANO) assert.equal(GORTHAK.res[k], 0.05, k);
});

test('a ficha: nasce passivo, não cambaleia, aparado o faz recuar 1 s, e matá-lo não paga Cinzas', () => {
  assert.equal(GORTHAK.passivo, true);
  assert.equal(GORTHAK.semCambalear, true);
  assert.equal(GORTHAK.aparado, 1.0);
  assert.ok(!GORTHAK.cinzas, 'sem Cinzas');
});

test('TIPOS.gorthak é a ficha e spawn() o põe no combate', () => {
  assert.equal(TIPOS.gorthak, GORTHAK);
  const e = spawn('gorthak', 3, -4, Math.PI, 11);
  assert.equal(e.cfg, GORTHAK);
  assert.ok(G.enemies.includes(e));
  assert.equal(e.nome, 'Gorthak, o Rei-Lobo');
  assert.equal(e.passivo, true);
});

test('um golpe forte de Aldren (100 de dano) tira só 5 da vida dele', () => {
  const e = nascer(GORTHAK);
  assert.equal(e.takeHit(pacote()), 1);
  assert.ok(Math.abs(e.hp - (GORTHAK.hp - 5)) < 1e-9, `hp ${e.hp}`);
});

test('hpMin: a cena segura a vida acima do piso, mesmo com golpes enormes e com dano contínuo', () => {
  const e = nascer(GORTHAK);
  e.hpMin = e.maxHp * 0.85;
  for (let i = 0; i < 50; i++) e.takeHit(pacote({ dmg: 5000 }));
  assert.equal(e.hp, 2550);
  assert.equal(e.alive, true);
  e.hurtDot(99999, 'fire');
  assert.equal(e.hp, 2550);
  assert.ok(e.hp / e.maxHp >= 0.85);
});

test('controle: sem hpMin um golpe enorme o mata (e a morte não paga Cinzas)', () => {
  const e = nascer(GORTHAK);
  e.takeHit(pacote({ dmg: 100000 }));
  assert.equal(e.alive, false);
});

// ---------- passivo ----------

test('passivo: não percebe o jogador nem a 2 m; wake() o acorda e tira o passivo', () => {
  const e = nascer(GORTHAK);
  jogador.pos.set(0, 0, 2);
  passos(e, 1);
  assert.equal(e.aggro, false);
  assert.equal(e.state, 'idle');
  e.wake();
  assert.equal(e.aggro, true);
  assert.equal(e.passivo, false);
  assert.equal(e.state, 'chase');
});

test('controle: um soldado (sem passivo) acorda sozinho com o jogador a 3 m', () => {
  const e = nascer(SOLDADO);
  jogador.pos.set(0, 0, 3);
  passos(e, 0.2);
  assert.equal(e.aggro, true);
});

// ---------- não cambaleia ----------

test('semCambalear: stagger() e golpe pesado (stagger 3) não o fazem cambalear', () => {
  const e = nascer(GORTHAK);
  e.wake();
  assert.equal(e.state, 'chase');
  e.stagger(2);
  assert.equal(e.state, 'chase');
  e.takeHit(pacote({ stagger: 3, guardBreak: true }));
  assert.notEqual(e.state, 'stagger');
  e.poise = 0;
  e.takeHit(pacote({ stagger: 2 }));
  assert.notEqual(e.state, 'stagger');
});

test('controle: o soldado cambaleia com o mesmo golpe pesado', () => {
  const e = nascer(SOLDADO);
  e.wake();
  e.takeHit(pacote({ dmg: 10, stagger: 3 }));
  assert.equal(e.state, 'stagger');
});

// ---------- aparado ----------

test('aparado: larga o golpe, recua 1 s em recover, sem ficar atordoado nem aberto a golpe crítico', () => {
  const e = nascer(GORTHAK);
  e.wake();
  e._startAttack(0);
  assert.equal(e.state, 'attack');
  e.stun(1.5);                                   // é o que Player.takeHit chama ao aparar (1,3 + 0,2 × stagger)
  assert.equal(e.state, 'recover');
  assert.equal(e.m, null, 'largou o golpe');
  assert.equal(e.recT, 1.0);
  assert.equal(e.stunned, false, 'nada de janela de dano');
  assert.equal(e.stunT, 0);
  passos(e, 0.8);
  assert.equal(e.state, 'recover');
  passos(e, 0.4);
  assert.notEqual(e.state, 'recover', 'depois de 1 s ele volta a lutar');
});

test('aparado: o empurra para longe de quem aparou', () => {
  const e = nascer(GORTHAK, 0, 0);
  e.wake();
  jogador.pos.set(0, 0, 3);
  e._startAttack(1);
  e.stun(1.5);
  assert.ok(e.vel.z < -1, `vz ${e.vel.z}`);       // Aldren está ao sul (+z): Gorthak vai para o norte
});

test('controle: o soldado aparado fica atordoado (janela de dano aberta)', () => {
  const e = nascer(SOLDADO);
  e.wake();
  e.stun(1.5);
  assert.equal(e.stunned, true);
});

// ---------- danoFixo e golpe imparável ----------

// Deixa o golpe `i` correr até a janela de acerto e devolve o que o combate recebeu.
function golpe(e, i) {
  melee.length = 0;
  e._startAttack(i);
  for (let n = 0; n < 400 && !melee.length && e.state === 'attack'; n++) e.update(1 / 60);
  return melee[0];
}

test('danoFixo: os três golpes leves tiram exatamente o dmg da ficha, mesmo com multiplicadores 1,0 · 1,1 · 1,6', () => {
  const e = nascer(GORTHAK);
  e.wake();
  for (let i = 0; i < 3; i++) {
    jogador.pos.set(0, 0, 2.6);
    e.state = 'chase'; e.token = true;
    const g = golpe(e, i);
    assert.ok(g, `o golpe ${i} chegou à janela de acerto`);
    assert.ok(Math.abs(g.dano - GORTHAK.dmg) < 1e-9, `${g.golpe}: ${g.dano}`);
  }
});

test('controle: sem danoFixo (soldado) o multiplicador do golpe vale', () => {
  const e = nascer(SOLDADO);
  e.wake();
  const g = golpe(e, 0);
  assert.ok(g);
  assert.equal(g.base, SOLDADO.dmg);
});

test('golpeImparavel: roda na janela de acerto, no lugar do combate; se devolver true, ninguém mais bate', () => {
  const e = nascer(GORTHAK);
  e.wake();
  const chamadas = [];
  e.golpeImparavel = (quem, m) => { chamadas.push([quem === e, m.nome]); e.golpeImparavel = null; return true; };
  e._startAttack(0);
  for (let n = 0; n < 400 && e.state === 'attack'; n++) e.update(1 / 60);
  assert.equal(chamadas.length, 1);
  assert.deepEqual(chamadas[0], [true, 'Talho Diagonal']);
  assert.equal(melee.length, 0, 'o combate não bateu');
});

test('golpeImparavel: se devolver false, o golpe segue normal', () => {
  const e = nascer(GORTHAK);
  e.wake();
  e.golpeImparavel = () => false;
  e._startAttack(0);
  for (let n = 0; n < 400 && e.state === 'attack'; n++) e.update(1 / 60);
  assert.ok(melee.length >= 1);
});

// ---------- pacificar ----------

test('pacificar(): larga o golpe e a ficha de ataque, fica parado e passivo; wake() o traz de volta', () => {
  const e = nascer(GORTHAK);
  e.wake();
  e._startAttack(2);
  e.golpeImparavel = () => true;
  e.pacificar();
  assert.equal(e.aggro, false);
  assert.equal(e.passivo, true);
  assert.equal(e.state, 'idle');
  assert.equal(e.m, null);
  assert.equal(e.golpeImparavel, null);
  assert.equal(e.token, false);
  jogador.pos.set(0, 0, 1.5);
  passos(e, 2);
  assert.equal(e.state, 'idle', 'continua parado com o jogador colado nele');
  assert.equal(melee.length, 0, 'não bateu em ninguém');
  e.wake();
  assert.equal(e.aggro, true);
});
