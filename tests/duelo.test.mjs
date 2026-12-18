// O duelo impossível (src/historia/duelo.js, desenho §5.6): arena, barra de chefe, piso de vida, dicas e o fim, sempre.
// Roda em Node puro: o Gorthak é falso nos testes de regra (e o Enemy de verdade no de integração); o jogador é um espelho
// de `Player.damage` → `_perderVida` (src/player.js), que só roda no navegador.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/state.js';
import { Enemy } from '../src/enemies/enemy.js';
import { GORTHAK } from '../src/enemies/gorthak.js';
import { Duelo, ARENA, DICAS, TEMPO_DO_DUELO, PRAZO_DO_GOLPE, ESPERA_INICIAL } from '../src/historia/duelo.js';
import { prepararG, limparG } from './_falsos.mjs';

const CENTRO = { x: 100, z: 200 };
const girar = () => new Promise((resolver) => setImmediate(resolver));
let m;          // o que o prepararG devolve (avisos, ordem)
let duelo;

// Aldren como o duelo o enxerga: vida 100, o piso de vida e o golpe direto (espelho de Player.damage).
function aldren() {
  const j = G.player;
  Object.assign(j, { hp: 100, maxHp: 100, radius: 0.42, guard: false, state: 'free', invuln: false, graceT: 0, hpPiso: 0, grounded: false, vel: new THREE.Vector3(), alive: true });
  j.pos.set(CENTRO.x, 0, CENTRO.z - 6.5);
  j.damage = (quanto) => {
    if (j.state === 'dead' || j.invuln || !(quanto > 0)) return false;
    const piso = j.hpPiso * j.maxHp, antes = j.hp;
    j.hp = Math.max(Math.min(antes, piso), antes - quanto);
    if (j.hpPiso > 0 && antes - quanto <= piso) G.events.emit('jogador:piso', {});
    return true;
  };
  return j;
}

function gorthakFalso() {
  const g = {
    cfg: { id: 'gorthak' }, nome: 'Gorthak, o Rei-Lobo', hp: 3000, maxHp: 3000, hpMin: 0, alive: true, radius: 0.85, height: 2.8, rig: null,
    pos: new THREE.Vector3(CENTRO.x, 0, CENTRO.z - 1.9), vel: new THREE.Vector3(), yaw: Math.PI, state: 'idle', atkCool: 1, grounded: false,
    acordou: 0, paz: 0, golpeImparavel: null,
    wake() { g.acordou++; g.state = 'chase'; },
    pacificar() { g.paz++; g.state = 'idle'; g.golpeImparavel = null; },
  };
  return g;
}

const passar = (segundos, dt = 1 / 30) => { for (let t = 0; t < segundos - 1e-9; t += dt) duelo.update(dt); };
const golpe = { nome: 'Queda do Juramento', reach: 3.3, hit: [0.55, 0.7], dmg: 1.6, stagger: 3 };

beforeEach(() => {
  m = prepararG({ pacto: false });
  aldren();
  G.chefe = null; G.ajuda = ''; G.camRig = null; G.fx = null; G.grade = null;
  duelo = new Duelo({ x: CENTRO.x, z: CENTRO.z });
});

afterEach(() => { duelo.cancelar(); limparG(); G.ajuda = ''; });

// ---------- começar ----------

test('iniciar: barra de chefe, piso de 10 %, dicas, piso de vida do Gorthak e o aviso chefe:inicio', () => {
  const g = gorthakFalso();
  duelo.iniciar(g);
  assert.equal(G.chefe, g);
  assert.equal(G.player.hpPiso, 0.1);
  assert.equal(G.ajuda, 'Botão direito: guarda · Espaço: rolar · Guarda no instante do golpe: aparar');
  assert.equal(G.ajuda, DICAS);
  assert.equal(g.hpMin, 2550, '85 % de 3000');
  assert.deepEqual(m.avisos('chefe:inicio'), [{ id: 'gorthak', nome: 'Gorthak, o Rei-Lobo' }]);
  assert.equal(duelo.fase, 'ativo');
});

test('iniciar duas vezes não faz nada na segunda', () => {
  const g = gorthakFalso();
  duelo.iniciar(g);
  duelo.iniciar(gorthakFalso());
  assert.equal(G.chefe, g);
  assert.equal(m.avisos('chefe:inicio').length, 1);
});

test('Gorthak fica passivo por um instante e depois acorda, uma vez só', () => {
  const g = gorthakFalso();
  duelo.iniciar(g);
  passar(ESPERA_INICIAL - 0.2);
  assert.equal(g.acordou, 0);
  passar(0.4);
  assert.equal(g.acordou, 1);
  passar(10);
  assert.equal(g.acordou, 1);
});

// ---------- a vida dele ----------

test('a vida do Gorthak nunca fica abaixo de 85 %', () => {
  const g = gorthakFalso();
  duelo.iniciar(g);
  g.hp = 100;
  duelo.update(1 / 60);
  assert.equal(g.hp, 2550);
  g.hp = 2900;
  duelo.update(1 / 60);
  assert.equal(g.hp, 2900, 'acima do piso não mexe');
});

// ---------- as dicas ----------

test('as dicas ficam até o jogador bloquear e não voltam', () => {
  duelo.iniciar(gorthakFalso());
  passar(5);
  assert.equal(G.ajuda, DICAS, 'ele ainda não fez nada');
  G.player.guard = true;
  duelo.update(1 / 60);
  assert.equal(G.ajuda, '');
  G.player.guard = false;
  passar(1);
  assert.equal(G.ajuda, '');
});

test('as dicas somem depois da primeira rolagem', () => {
  duelo.iniciar(gorthakFalso());
  G.player.state = 'roll';
  duelo.update(1 / 60);
  assert.equal(G.ajuda, '');
});

// ---------- o fim: o piso ----------

test('quando o piso é atingido o duelo termina: piso zerado, barra fora, chefe:fim e duelo:fim, nessa ordem', async () => {
  const g = gorthakFalso();
  const vistos = [];
  G.events.on('duelo:fim', () => vistos.push({ piso: G.player.hpPiso, chefe: G.chefe, ajuda: G.ajuda }));
  duelo.iniciar(g);
  let resolveu = false;
  duelo.terminou.then(() => { resolveu = true; });
  G.player.damage(500);                                           // o golpe que levaria Aldren abaixo de 10 %: o piso o segura
  assert.equal(G.player.hp, 10);
  duelo.update(1 / 60);
  assert.equal(duelo.fase, 'fim');
  assert.equal(G.player.hpPiso, 0);
  assert.equal(G.chefe, null);
  assert.equal(G.ajuda, '');
  assert.equal(g.paz, 1, 'Gorthak larga a luta');
  assert.deepEqual(m.ordem().filter((n) => n === 'chefe:inicio' || n === 'chefe:fim' || n === 'duelo:fim'), ['chefe:inicio', 'chefe:fim', 'duelo:fim']);
  assert.deepEqual(m.avisos('chefe:fim'), [{ id: 'gorthak' }]);
  assert.deepEqual(vistos, [{ piso: 0, chefe: null, ajuda: '' }], 'no duelo:fim já está tudo desfeito');
  await girar();
  assert.equal(resolveu, true);
  assert.equal(G.player.hp, 10);
});

test('depois do fim, um segundo piso ou mais quadros não repetem nada', () => {
  duelo.iniciar(gorthakFalso());
  G.player.damage(500);
  duelo.update(1 / 60);
  G.events.emit('jogador:piso', {});
  passar(3);
  assert.equal(m.avisos('duelo:fim').length, 1);
  assert.equal(m.avisos('chefe:fim').length, 1);
});

test('Aldren nunca morre: golpes de 22 o levam a 10 de vida e o quinto acaba o duelo (100 → 78 → 56 → 34 → 12 → 10)', () => {
  duelo.iniciar(gorthakFalso());
  let golpes = 0;
  while (duelo.fase === 'ativo' && golpes < 20) { G.player.damage(22); golpes++; duelo.update(1 / 60); }
  assert.equal(golpes, 5);
  assert.equal(G.player.hp, 10);
  assert.equal(G.player.state, 'free');
  assert.equal(m.avisos('jogador:morreu').length, 0);
});

// ---------- o fim: o tempo ----------

test('antes dos 100 s nada está armado; aos 100 s Gorthak ganha o golpe final e ataca já', () => {
  const g = gorthakFalso();
  duelo.iniciar(g);
  passar(TEMPO_DO_DUELO - 1);
  assert.equal(g.golpeImparavel, null);
  g.atkCool = 5;
  passar(1.2);
  assert.equal(typeof g.golpeImparavel, 'function');
  assert.equal(g.atkCool, 0);
});

test('o golpe final leva Aldren ao piso mesmo com guarda e rolagem, e o duelo termina', () => {
  const g = gorthakFalso();
  duelo.iniciar(g);
  passar(TEMPO_DO_DUELO + 0.5);
  G.player.pos.set(g.pos.x, 0, g.pos.z + 2.6);
  G.player.guard = true; G.player.invuln = true; G.player.graceT = 0.2;       // guardando, rolando e com a graça de um golpe anterior
  assert.equal(g.golpeImparavel(g, golpe), true);
  assert.equal(G.player.hp, 10);
  assert.equal(G.player.invuln, false);
  duelo.update(1 / 60);
  assert.equal(duelo.fase, 'fim');
  assert.equal(m.avisos('duelo:fim').length, 1);
  assert.equal(g.golpeImparavel, null);
});

test('o golpe final cai no ar se Aldren está longe demais; continua armado', () => {
  const g = gorthakFalso();
  duelo.iniciar(g);
  passar(TEMPO_DO_DUELO + 0.5);
  G.player.pos.set(g.pos.x, 0, g.pos.z + 9);
  assert.equal(g.golpeImparavel(g, golpe), false);
  assert.equal(G.player.hp, 100);
  assert.equal(typeof g.golpeImparavel, 'function');
  duelo.update(1 / 60);
  assert.equal(duelo.fase, 'ativo');
});

test('depois dos 100 s Gorthak corre atrás de Aldren mais depressa do que o jogador foge', () => {
  const g = gorthakFalso();
  duelo.iniciar(g);
  passar(TEMPO_DO_DUELO + 0.5);
  g.state = 'chase';
  G.player.pos.set(CENTRO.x, 0, CENTRO.z + 5);
  g.pos.set(CENTRO.x, 0, CENTRO.z - 5);
  const antes = G.player.pos.distanceTo(g.pos);
  passar(1);
  const depois = G.player.pos.distanceTo(g.pos);
  assert.ok(antes - depois >= 3, `a distância foi de ${antes.toFixed(2)} a ${depois.toFixed(2)}`);
  g.state = 'attack';
  const parado = g.pos.clone();
  passar(0.5);
  assert.ok(g.pos.distanceTo(parado) < 1e-9, 'não se arrasta durante o golpe');
});

test('rede de segurança: se o golpe não cair até o prazo, o duelo leva Aldren ao piso e termina mesmo assim', async () => {
  const g = gorthakFalso();
  duelo.iniciar(g);
  passar(TEMPO_DO_DUELO + PRAZO_DO_GOLPE - 1);
  assert.equal(duelo.fase, 'ativo');
  G.player.guard = true;
  passar(1.5);
  assert.equal(G.player.hp, 10);
  assert.equal(duelo.fase, 'fim');
  await duelo.terminou;
  assert.equal(G.chefe, null);
});

// ---------- a arena ----------

test('a arena tem 16 m de diâmetro: quem passa da borda volta para dentro, com a velocidade para fora cortada', () => {
  assert.equal(ARENA.raio * 2, 16);
  const g = gorthakFalso();
  duelo.iniciar(g);
  const P = G.player;
  P.pos.set(CENTRO.x + 20, 0, CENTRO.z);
  P.vel.set(5, 0, 1);
  duelo.update(1 / 60);
  assert.ok(Math.abs(P.pos.x - (CENTRO.x + ARENA.raio - P.radius)) < 1e-9, `x ${P.pos.x}`);
  assert.equal(P.vel.x, 0, 'não continua empurrando para fora');
  assert.equal(P.vel.z, 1, 'o que anda ao longo da borda fica');
  g.pos.set(CENTRO.x, 0, CENTRO.z + 30);
  duelo.update(1 / 60);
  assert.ok(Math.abs(g.pos.z - (CENTRO.z + ARENA.raio - g.radius)) < 1e-9);
});

test('a estaca no centro é um pilar: ninguém passa por ela', () => {
  duelo.iniciar(gorthakFalso());
  const P = G.player;
  P.pos.set(CENTRO.x + 0.2, 0, CENTRO.z);
  duelo.update(1 / 60);
  assert.ok(Math.hypot(P.pos.x - CENTRO.x, P.pos.z - CENTRO.z) >= ARENA.pilar + P.radius - 1e-9);
  P.pos.set(CENTRO.x + 3, 0, CENTRO.z - 3);
  const antes = P.pos.clone();
  duelo.update(1 / 60);
  assert.ok(P.pos.distanceTo(antes) < 1e-9, 'dentro da arena não mexe');
});

test('quem começa onde o duelo começa (Aldren a 6,5 m do centro, Gorthak a 1,9 m) não é empurrado', () => {
  const g = gorthakFalso();
  duelo.iniciar(g);
  const a = G.player.pos.clone(), b = g.pos.clone();
  duelo.update(1 / 60);
  assert.ok(G.player.pos.distanceTo(a) < 1e-9);
  assert.ok(g.pos.distanceTo(b) < 1e-9);
});

// ---------- cancelar ----------

test('cancelar (voltar ao título): desfaz tudo, avisa chefe:fim, não avisa duelo:fim e terminou não se resolve', async () => {
  const g = gorthakFalso();
  duelo.iniciar(g);
  g.golpeImparavel = () => true;
  let resolveu = false;
  duelo.terminou.then(() => { resolveu = true; });
  duelo.cancelar();
  assert.equal(duelo.fase, 'cancelado');
  assert.equal(G.player.hpPiso, 0);
  assert.equal(G.chefe, null);
  assert.equal(G.ajuda, '');
  assert.equal(g.golpeImparavel, null);
  assert.equal(m.avisos('chefe:fim').length, 1);
  assert.equal(m.avisos('duelo:fim').length, 0);
  G.events.emit('jogador:piso', {});
  passar(TEMPO_DO_DUELO + 20);
  await girar();
  assert.equal(resolveu, false);
  assert.equal(m.avisos('duelo:fim').length, 0);
  duelo.cancelar();                                               // repetir é seguro
  assert.equal(m.avisos('chefe:fim').length, 1);
});

test('sem iniciar, update e cancelar não fazem nada nem lançam', () => {
  duelo.update(1);
  duelo.cancelar();
  assert.equal(duelo.fase, 'cancelado');
});

// ---------- com o Gorthak de verdade ----------

// O Gorthak e o combate de verdade; Aldren só guarda (e nada do que o combate falso faz o machuca). Só o golpe final pode acabar com o duelo.
test('com o Enemy de verdade: Aldren de guarda e invulnerável não segura o duelo além dos 100 s', async () => {
  G.scene = new THREE.Scene();
  G.world = { id: 'valdoria', height: () => 0, def: { size: 100000, waterLevel: -1000 }, normalAt: (x, z, out) => out.set(0, 1, 0), resolve() {} };
  G.enemies = [];
  const normais = [];
  G.combat = {
    ents: G.enemies, add: (e) => G.enemies.push(e), remove: (e) => { const i = G.enemies.indexOf(e); if (i >= 0) G.enemies.splice(i, 1); },
    claim: (e) => { e.token = true; return true; }, release: (e) => { e.token = false; }, alert() {},
    melee: (att, mv) => normais.push(mv.nome),                    // todo golpe normal é bloqueado
  };
  const P = G.player;
  P.guard = true; P.invuln = true; P.m = null; P.atkId = 0;
  P.pos.set(CENTRO.x, 0, CENTRO.z - 6.5);
  const g = new Enemy(GORTHAK, CENTRO.x, CENTRO.z - 1.9, Math.PI, 3);
  G.combat.add(g);
  duelo.iniciar(g);
  let t = 0;
  const dt = 1 / 30;
  while (duelo.fase === 'ativo' && t < TEMPO_DO_DUELO + PRAZO_DO_GOLPE + 5) { g.update(dt); duelo.update(dt); t += dt; }
  assert.equal(duelo.fase, 'fim', `terminou em ${t.toFixed(1)} s`);
  assert.ok(t >= TEMPO_DO_DUELO - 0.1, `não acaba antes dos 100 s sozinho (${t.toFixed(1)} s)`);
  assert.ok(t <= TEMPO_DO_DUELO + PRAZO_DO_GOLPE + 1, `${t.toFixed(1)} s`);
  assert.equal(P.hp, 10);
  assert.ok(normais.length > 0, 'ele atacou de verdade durante o duelo');
  assert.equal(G.chefe, null);
  assert.equal(g.aggro, false, 'e largou a luta');
  assert.ok(g.hp >= 2550);
  g.dispose();
});
