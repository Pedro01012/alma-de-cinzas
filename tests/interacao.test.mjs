// Interação [E] (src/logica/interacao.js) e NPCs (src/logica/npcs.js).
// Roda em Node puro: o mundo é falso (só a altura do chão) e a cena é uma THREE.Scene, sem navegador.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { escolher, Interacao } from '../src/logica/interacao.js';
import { Npc, atualizarNpcs } from '../src/logica/npcs.js';
import { Eventos } from '../src/logica/eventos.js';
import { MODELOS } from '../src/modelos/catalogo.js';
import { angDiff } from '../src/util.js';
import { G } from '../src/state.js';

// o catálogo do GPT ganha modelos a cada entrega: estes testes cobrem a lógica com o kit e o boneco provisórios
MODELOS.length = 0;

const tick = () => new Promise((r) => setImmediate(r));
// roda `fn` com console.error em silêncio e devolve quantas vezes ele foi chamado
async function semErros(fn) {
  const m = mock.method(console, 'error', () => {});
  try { await fn(); return m.mock.callCount(); } finally { m.mock.restore(); }
}

const jogador = (x = 0, z = 0, yaw = 0, extra = {}) => ({ pos: new THREE.Vector3(x, 0, z), yaw, state: 'free', aiming: false, charging: false, ...extra });
// entrada falsa: `e` é a tecla E neste quadro; `x` e `lb` são o botão X e o LB do controle
const entrada = () => {
  const i = { e: false, x: false, lb: false, hit: (c) => c === 'KeyE' && i.e, ghit: (b) => b === 'X' && i.x, gdown: (b) => b === 'LB' && i.lb };
  return i;
};
const ponto = (o = {}) => ({ id: 'p', x: 0, z: 2, raio: 3, texto: 'Falar', usar: () => {}, ...o });

// ---------- escolher (puro) ----------

test('escolher: escolhe o ponto mais próximo dentro do raio e à frente', () => {
  const longe = ponto({ id: 'longe', x: 0, z: 5, raio: 3 });          // à frente, mas fora do raio dele
  const medio = ponto({ id: 'medio', x: 0, z: 2.5, raio: 3 });
  const perto = ponto({ id: 'perto', x: 0.5, z: 1, raio: 3 });
  assert.equal(escolher([longe, medio, perto], 0, 0, 0), perto);
  assert.equal(escolher([perto, longe, medio], 0, 0, 0), perto, 'a ordem da lista não decide');
  assert.equal(escolher([longe], 0, 0, 0), null, 'à frente mas fora do raio não vale');
});

test('escolher: o raio é de cada ponto e vale até o limite (d <= raio)', () => {
  assert.ok(escolher([ponto({ x: 0, z: 2, raio: 2 })], 0, 0, 0), 'no limite ainda vale');
  assert.equal(escolher([ponto({ x: 0, z: 2, raio: 1.99 })], 0, 0, 0), null);
  const grande = ponto({ id: 'grande', x: 0, z: 9, raio: 10 });
  assert.equal(escolher([ponto({ id: 'pequeno', x: 0, z: 3, raio: 1 }), grande], 0, 0, 0), grande, 'cada ponto usa o próprio raio');
});

test('escolher: ignora pontos atrás do jogador', () => {
  const atras = ponto({ x: 0, z: -1.5 });
  assert.equal(escolher([atras], 0, 0, 0), null);
  assert.equal(escolher([atras], 0, 0, Math.PI), atras, 'virado para trás, o mesmo ponto passa a estar à frente');
  // yaw π/2 olha para +X
  assert.ok(escolher([ponto({ x: 12, z: 10 })], 10, 10, Math.PI / 2));
  assert.equal(escolher([ponto({ x: 8, z: 10 })], 10, 10, Math.PI / 2), null);
});

test('escolher: "à frente" é produto escalar maior que 0,3 (uns 72° de cada lado)', () => {
  const emAngulo = (graus) => { const r = graus * Math.PI / 180; return ponto({ x: Math.sin(r) * 2, z: Math.cos(r) * 2 }); };
  assert.ok(escolher([emAngulo(60)], 0, 0, 0), '60° vale');
  assert.ok(escolher([emAngulo(-60)], 0, 0, 0), '-60° vale');
  assert.equal(escolher([emAngulo(80)], 0, 0, 0), null, '80° não vale');
  assert.equal(escolher([emAngulo(90)], 0, 0, 0), null, 'ao lado não vale');
});

test('escolher: ignora ponto com pode() falso e consulta o pode() a cada chamada', () => {
  let liberado = false;
  const p = ponto({ pode: () => liberado });
  assert.equal(escolher([p], 0, 0, 0), null);
  liberado = true;
  assert.equal(escolher([p], 0, 0, 0), p);
  const bloqueado = ponto({ id: 'bloqueado', x: 0, z: 1, pode: () => false });
  assert.equal(escolher([bloqueado, p], 0, 0, 0), p, 'o bloqueado não esconde o seguinte');
});

test('escolher: sem pontos devolve null', () => {
  assert.equal(escolher([], 0, 0, 0), null);
});

test('escolher: pode() que lança conta como falso e não derruba a escolha', async () => {
  const bom = ponto({ id: 'bom', x: 0, z: 2 });
  const ruim = ponto({ id: 'ruim', x: 0, z: 1, pode: () => { throw new Error('defeito'); } });
  let r;
  const erros = await semErros(() => { r = escolher([ruim, bom], 0, 0, 0); escolher([ruim, bom], 0, 0, 0); });
  assert.equal(r, bom);
  assert.equal(erros, 1, 'avisa uma vez por ponto, não a cada quadro');
});

test('escolher: empate de distância fica com o primeiro da lista', () => {
  const a = ponto({ id: 'a', x: 1, z: 1 }), b = ponto({ id: 'b', x: -1, z: 1 });
  assert.equal(escolher([a, b], 0, 0, 0), a);
  assert.equal(escolher([b, a], 0, 0, 0), b);
});

test('escolher: jogador em cima do ponto conta como à frente; coordenada inválida nunca escolhe', () => {
  const p = ponto({ x: 3, z: 3 });
  assert.equal(escolher([p], 3, 3, 1.2), p);
  assert.equal(escolher([p], NaN, 3, 0), null);
  assert.equal(escolher([ponto({ x: NaN, z: 1 })], 0, 0, 0), null);
  assert.equal(escolher([p], 3, 3, NaN), p, 'yaw inválido não impede quem está em cima do ponto');
});

// ---------- Interacao ----------

test('Interacao: atual é o ponto escolhido e some quando o jogador se afasta', () => {
  const inter = new Interacao(), j = jogador(), inp = entrada(), p = ponto();
  inter.registrar(p);
  inter.update(j, inp);
  assert.equal(inter.atual, p);
  j.pos.set(0, 0, -20);
  inter.update(j, inp);
  assert.equal(inter.atual, null);
});

test('Interacao: E chama usar() uma vez e avisa o evento interacao {id}', () => {
  const ev = new Eventos(), avisos = [];
  ev.on('interacao', (d) => avisos.push(d));
  const inter = new Interacao(ev);
  let usos = 0;
  inter.registrar(ponto({ id: 'mesa', usar: () => { usos++; } }));
  const j = jogador(), inp = entrada();
  inter.update(j, inp);
  assert.equal(usos, 0, 'sem apertar E nada acontece');
  inp.e = true;
  inter.update(j, inp);
  assert.equal(usos, 1);
  assert.deepEqual(avisos, [{ id: 'mesa' }]);
  j.pos.set(0, 0, -20);
  inter.update(j, inp);
  assert.equal(usos, 1, 'E longe de qualquer ponto não faz nada');
});

test('Interacao: o botão X do controle vale, menos com o LB segurado', () => {
  const inter = new Interacao();
  let usos = 0;
  inter.registrar(ponto({ usar: () => { usos++; } }));
  const j = jogador(), inp = entrada();
  inp.x = true; inp.lb = true;
  inter.update(j, inp);
  assert.equal(usos, 0, 'LB + X é outro comando');
  inp.lb = false;
  inter.update(j, inp);
  assert.equal(usos, 1);
});

test('Interacao: enquanto a promessa de usar() está pendente, outro E é ignorado', async () => {
  const inter = new Interacao();
  let usos = 0, concluir;
  inter.registrar(ponto({ usar: () => { usos++; return new Promise((r) => { concluir = r; }); } }));
  const j = jogador(), inp = entrada();
  inp.e = true;
  inter.update(j, inp);
  inter.update(j, inp);
  assert.equal(usos, 1);
  assert.equal(inter.atual, null, 'a dica some enquanto a ação roda');
  concluir();
  await tick();
  inter.update(j, inp);
  assert.equal(usos, 2, 'concluída a promessa, o E volta a valer');
});

test('Interacao: usar() que lança, ou cuja promessa falha, é registrado e não trava o E', async () => {
  const inter = new Interacao();
  let usos = 0, modo = 'lanca';
  inter.registrar(ponto({ usar: () => { usos++; if (modo === 'lanca') throw new Error('síncrono'); return Promise.reject(new Error('assíncrono')); } }));
  const j = jogador(), inp = entrada();
  inp.e = true;
  const erros = await semErros(async () => {
    inter.update(j, inp);                       // lança
    modo = 'rejeita';
    inter.update(j, inp);                       // promessa rejeitada
    await tick();
    inter.update(j, inp);                       // de novo: o E tem de ter sido liberado
    await tick();
  });
  assert.equal(usos, 3);
  assert.equal(erros, 3, 'cada falha é registrada');
});

test('Interacao: só interage com o jogador livre (rolando, golpeando, mirando ou carregando, não)', () => {
  const inter = new Interacao();
  let usos = 0;
  inter.registrar(ponto({ usar: () => { usos++; } }));
  const inp = entrada();
  inp.e = true;
  for (const extra of [{ state: 'roll' }, { state: 'attack' }, { state: 'cast' }, { state: 'hurt' }, { state: 'dead' }, { aiming: true }, { charging: true }]) {
    inter.update(jogador(0, 0, 0, extra), inp);
    assert.equal(inter.atual, null, JSON.stringify(extra));
  }
  assert.equal(usos, 0);
  inter.update(jogador(), inp);
  assert.equal(usos, 1);
});

test('Interacao: registrar valida o ponto e troca o de mesmo id', () => {
  const inter = new Interacao();
  const ruins = [
    ponto({ id: '' }), ponto({ id: undefined }), ponto({ x: NaN }), ponto({ z: Infinity }), ponto({ raio: 0 }), ponto({ raio: -1 }),
    ponto({ usar: undefined }), ponto({ usar: 'abrir' }), ponto({ pode: 'sim' }), ponto({ texto: undefined }), ponto({ texto: 5 }), null, undefined,
  ];
  for (const p of ruins) assert.throws(() => inter.registrar(p), TypeError, JSON.stringify(p));
  assert.equal(inter.pontos.length, 0, 'ponto inválido não fica registrado');
  inter.registrar(ponto({ id: 'a', texto: 'um' }));
  inter.registrar(ponto({ id: 'b', x: 0, z: 2.5, texto: 'outro' }));
  inter.registrar(ponto({ id: 'a', texto: 'dois' }));
  assert.equal(inter.pontos.length, 2);
  inter.update(jogador(), entrada());
  assert.equal(inter.atual.texto, 'dois', 'o novo "a" tomou o lugar do antigo');
});

test('Interacao: remover e limpar tiram pontos', () => {
  const inter = new Interacao();
  inter.registrar(ponto({ id: 'a' })); inter.registrar(ponto({ id: 'b', z: 2.5 }));
  inter.remover('a'); inter.remover('nao-existe');
  assert.deepEqual(inter.pontos.map((p) => p.id), ['b']);
  inter.update(jogador(), entrada());
  assert.equal(inter.atual.id, 'b');
  inter.limpar();
  assert.equal(inter.pontos.length, 0);
  assert.equal(inter.atual, null, 'limpar tira também a escolha atual');
});

test('Interacao: limpar solta a ação pendente e a resposta tardia da antiga não trava a nova', async () => {
  const inter = new Interacao();
  let concluirA, usosB = 0, concluirB;
  inter.registrar(ponto({ id: 'a', usar: () => new Promise((r) => { concluirA = r; }) }));
  const j = jogador(), inp = entrada();
  inp.e = true;
  inter.update(j, inp);                                              // "a" fica pendente
  inter.limpar();                                                    // ex.: voltar ao título e começar de novo
  inter.registrar(ponto({ id: 'b', usar: () => { usosB++; return new Promise((r) => { concluirB = r; }); } }));
  inter.update(j, inp);
  assert.equal(usosB, 1, 'depois de limpar, o E volta a valer sem esperar a promessa antiga');
  concluirA(); await tick();                                         // a antiga termina tarde
  inter.update(j, inp);
  assert.equal(usosB, 1, 'a promessa antiga não solta a ação nova');
  concluirB(); await tick();
  inter.update(j, inp);
  assert.equal(usosB, 2);
});

// ---------- Npc ----------

function montar() {
  G.scene = new THREE.Scene();
  G.world = { height: () => 0 };
  G.npcs = []; G.enemies = [];
}
// roda `seg` segundos de quadros de 1/60 s; sem jogador à vista (1000 m) o NPC não olha para ninguém
function rodar(npc, seg, j = jogador(1000, 1000)) {
  for (let i = 0; i < Math.round(seg * 60); i++) npc.update(1 / 60, j);
}
const novo = (o = {}) => new Npc({ id: 'tobias', modelo: 'tobias', x: 0, z: 0, ...o });

test('Npc: entra em G.npcs e na cena, fica fora de G.enemies e na altura do chão', () => {
  montar();
  G.world.height = (x) => 2 + x * 0.1;
  const n = novo({ x: 10, z: 5, yaw: 1 });
  assert.deepEqual(G.npcs, [n]);
  assert.equal(G.enemies.length, 0, 'NPC não é inimigo');
  assert.equal(n.corpo.root.parent, G.scene);
  assert.ok(Math.abs(n.pos.y - 3) < 1e-9);
  assert.equal(n.yaw, 1);
  assert.equal(n.chegou, true, 'sem destino, já está onde tem de estar');
  assert.deepEqual([n.hp, n.maxHp, n.alive], [1, 1, true]);
});

test('Npc: o construtor recusa dados inválidos sem deixar rastro', () => {
  montar();
  assert.throws(() => new Npc({ id: 'x', modelo: '', x: 0, z: 0 }), TypeError);
  assert.throws(() => new Npc({ id: 'x', modelo: 'tobias', x: NaN, z: 0 }), TypeError);
  assert.throws(() => new Npc({ id: '', modelo: 'tobias', x: 0, z: 0 }), TypeError);
  assert.throws(() => new Npc(), TypeError);
  assert.equal(G.npcs.length, 0);
  assert.equal(G.scene.children.length, 0);
});

test('Npc: a raiz do corpo segue a posição e o giro a cada quadro', () => {
  montar();
  const n = novo({ x: 3, z: 4, yaw: 0.5 });
  n.irPara(3, 20);
  rodar(n, 0.5);
  assert.ok(Math.abs(n.corpo.root.position.z - n.pos.z) < 1e-9 && n.pos.z > 4.5);
  assert.equal(n.corpo.root.position.x, n.pos.x);
  assert.equal(n.corpo.root.rotation.y, n.yaw);
});

test('Npc: irPara zera chegou na hora, anda a 1,6 m/s e chega a 0,4 m do destino', () => {
  montar();
  const n = novo();
  n.irPara(0, 8);
  assert.equal(n.chegou, false, 'chegou cai antes mesmo do primeiro update');
  rodar(n, 1);
  assert.ok(Math.abs(n.pos.z - 1.6) < 0.05, `andou ${n.pos.z} m em 1 s`);
  assert.ok(Math.abs(n.vel.z - 1.6) < 1e-6 && Math.abs(n.vel.x) < 1e-6, 'a velocidade é a de mundo, para o modelo posar a passada');
  rodar(n, 4);
  assert.equal(n.chegou, true);
  const d = Math.hypot(n.pos.x, n.pos.z - 8);
  assert.ok(d <= 0.4 + 1e-9, `parou a ${d} m do destino`);
  assert.equal(n.vel.length(), 0, 'parado ao chegar');
  const z = n.pos.z;
  rodar(n, 1);
  assert.equal(n.pos.z, z, 'depois de chegar, não anda mais');
});

test('Npc: correr anda a 4 m/s; irPara de novo troca o destino e chegou volta a falso', () => {
  montar();
  const n = novo();
  n.irPara(100, 0, { correr: true });
  rodar(n, 1);
  assert.ok(Math.abs(n.pos.x - 4) < 0.1, `correu ${n.pos.x} m em 1 s`);
  n.irPara(n.pos.x, n.pos.z);                         // destino em cima de si mesmo
  assert.equal(n.chegou, false);
  rodar(n, 0.1);
  assert.equal(n.chegou, true);
  n.irPara(n.pos.x, n.pos.z + 30);
  assert.equal(n.chegou, false);
  rodar(n, 1);
  assert.ok(n.pos.z > 1 && n.pos.z < 2, 'a velocidade de volta é a de andar');
});

test('Npc: um quadro enorme não passa do destino', () => {
  montar();
  const n = novo();
  n.irPara(0, 3);
  n.update(10, jogador(1000, 1000));
  assert.ok(n.pos.z <= 3 + 1e-9 && n.pos.z > 2.5, `parou em z = ${n.pos.z}`);
  assert.equal(n.chegou, true);
});

test('Npc: irPara recusa destino inválido', () => {
  montar();
  const n = novo();
  assert.throws(() => n.irPara(NaN, 3), TypeError);
  assert.throws(() => n.irPara(3, Infinity), TypeError);
  assert.throws(() => n.irPara(undefined, undefined), TypeError);
  assert.equal(n.chegou, true, 'o destino inválido não mexe no estado');
});

test('Npc: anda de frente para onde vai e segue a altura do chão', () => {
  montar();
  G.world.height = (x) => x * 0.5;
  const n = novo();
  n.irPara(10, 0);
  rodar(n, 1);
  assert.ok(Math.abs(angDiff(n.yaw, Math.PI / 2)) < 0.1, `yaw ${n.yaw}`);
  assert.ok(Math.abs(n.pos.y - n.pos.x * 0.5) < 1e-9);
  assert.ok(n.pos.y > 0.5);
});

test('Npc: anima andar e correr, e volta à pose-base ao parar; pose(anim) muda a base', () => {
  montar();
  const n = novo();
  assert.equal(n.estado.pose.anim, 'parado');
  n.pose('ler');
  rodar(n, 0.1);
  assert.equal(n.estado.pose.anim, 'ler');
  const t0 = n.estado.pose.t;
  rodar(n, 0.1);
  assert.ok(n.estado.pose.t > t0, 't avança enquanto a pose segue');
  n.irPara(0, 10);
  rodar(n, 0.1);
  assert.equal(n.estado.pose.anim, 'andar');
  assert.ok(n.estado.pose.t > 0 && n.estado.pose.t <= 0.11, 't recomeça ao mudar de pose');
  n.irPara(0, 10, { correr: true });
  rodar(n, 0.1);
  assert.equal(n.estado.pose.anim, 'correr');
  n.irPara(n.pos.x, n.pos.z);
  rodar(n, 0.1);
  assert.equal(n.estado.pose.anim, 'ler', 'parou: volta à pose-base');
  n.pose(42);
  rodar(n, 0.1);
  assert.equal(n.estado.pose.anim, 'parado', 'pose inválida vira parado');
});

test('Npc: parado, olha para o jogador a menos de 6 m; mais longe, ou com olharAuto desligado, não', () => {
  montar();
  const perto = novo({ id: 'perto' });
  rodar(perto, 2, jogador(4, 0));                           // 4 m a leste: yaw tem de ir para π/2
  assert.ok(Math.abs(angDiff(perto.yaw, Math.PI / 2)) < 0.05, `yaw ${perto.yaw}`);
  const olhar = perto.estado.pose.olhar;
  assert.ok(olhar && Math.abs(olhar.x - 4) < 1e-9 && olhar.y > 1 && olhar.y < 2, 'a cabeça recebe o ponto, à altura dos olhos');
  rodar(perto, 0.1, jogador(4, 0));
  assert.equal(perto.estado.pose.olhar, olhar, 'o mesmo objeto a cada quadro: nada de alocar');

  const borda = novo({ id: 'borda' });
  rodar(borda, 2, jogador(5.9, 0));
  assert.ok(Math.abs(angDiff(borda.yaw, Math.PI / 2)) < 0.05, 'a 5,9 m olha');
  const fora = novo({ id: 'fora' });
  rodar(fora, 2, jogador(6.1, 0));
  assert.equal(fora.yaw, 0, 'a 6,1 m não olha');
  assert.equal(fora.estado.pose.olhar, null);

  const desligado = novo({ id: 'desligado' });
  desligado.olharAuto = false;
  rodar(desligado, 2, jogador(4, 0));
  assert.equal(desligado.yaw, 0);
  assert.equal(desligado.estado.pose.olhar, null);
});

test('Npc: olhar(alvo) vale mesmo longe e acompanha um alvo vivo; olhar(null) solta', () => {
  montar();
  const n = novo();
  const alvo = { x: 0, z: -50 };
  n.olhar(alvo);
  rodar(n, 3);
  assert.ok(Math.abs(angDiff(n.yaw, Math.PI)) < 0.05, 'virou para o alvo, que está longe e atrás');
  assert.ok(n.estado.pose.olhar && n.estado.pose.olhar.z === -50);
  alvo.x = 50; alvo.z = 0;                                  // o alvo se mexeu: o NPC acompanha
  rodar(n, 3);
  assert.ok(Math.abs(angDiff(n.yaw, Math.PI / 2)) < 0.05);
  n.olhar(null);
  const yaw = n.yaw;
  rodar(n, 1);
  assert.equal(n.yaw, yaw, 'sem alvo e sem jogador por perto, fica como está');
  assert.equal(n.estado.pose.olhar, null);
  n.olhar({ x: 1, y: 30, z: 1 });
  rodar(n, 0.1);
  assert.ok(n.estado.pose.olhar.y > 1 && n.estado.pose.olhar.y < 2, 'o alvo explícito é {x, z}: a cabeça olha na altura dos olhos, ignorando y');
  assert.throws(() => n.olhar({ x: NaN, z: 0 }), TypeError);
  assert.throws(() => n.olhar('o jogador'), TypeError);
});

test('Npc: andando, o olhar explícito mexe só a cabeça; o corpo vai para onde anda', () => {
  montar();
  const n = novo();
  n.olhar({ x: -30, z: 0 });
  n.irPara(0, 30);
  rodar(n, 1);
  assert.ok(Math.abs(angDiff(n.yaw, 0)) < 0.1, 'o corpo segue o caminho');
  assert.ok(n.estado.pose.olhar && n.estado.pose.olhar.x === -30, 'a cabeça segue o alvo');
});

test('Npc: andando não se vira para o jogador por perto; sem jogador, nada quebra', () => {
  montar();
  const n = novo();
  n.irPara(0, 30);
  rodar(n, 1, jogador(-4, 5));                              // jogador a 4 m, ao lado do caminho
  assert.ok(Math.abs(angDiff(n.yaw, 0)) < 0.1, 'o corpo segue o caminho, não o jogador');
  assert.equal(n.estado.pose.olhar, null);
  n.update(1 / 60, null);
  n.update(1 / 60, undefined);
  n.update(0, jogador());
  n.update(NaN, jogador());
  assert.ok(Number.isFinite(n.pos.x) && Number.isFinite(n.pos.z), 'dt inválido não suja a posição');
});

test('Npc: o corpo recebe o estado público do contrato (ARQUITETURA §9.1)', () => {
  montar();
  const n = novo();
  let visto = null;
  n.corpo.animar = (e) => { visto = e; };
  n.irPara(5, 0);
  rodar(n, 0.5);
  assert.ok(visto, 'animar é chamado a cada update');
  assert.equal(visto, n.estado);
  assert.equal(visto.pos, n.pos); assert.equal(visto.vel, n.vel);
  assert.equal(visto.yaw, n.yaw);
  assert.deepEqual([visto.hp, visto.maxHp, visto.alive], [1, 1, true]);
  assert.deepEqual(visto.st, {});
  assert.deepEqual(Object.keys(visto.pose).sort(), ['anim', 'dur', 'fase', 'golpe', 'olhar', 't']);
  assert.equal(visto.pose.dur, 0, 'andar e parar são laços');
});

test('Npc: modelo que lança em animar não derruba o jogo, e só avisa uma vez', async () => {
  montar();
  const n = novo();
  n.corpo.animar = () => { throw new Error('modelo com defeito'); };
  const erros = await semErros(() => { rodar(n, 0.5); });
  assert.equal(erros, 1);
  assert.deepEqual(G.npcs, [n], 'o NPC continua no mundo');
  n.irPara(0, 5);
  rodar(n, 0.5);
  assert.ok(n.pos.z > 0.5, 'e continua andando');
});

// um ponto vivo falso: `onde(saida)` põe o ponto em `saida` ({x, y, z}) e devolve se há ponto
const pontoVivo = (x, y, z) => { const p = { x, y, z, ha: true }; p.onde = (s) => { if (!p.ha) return false; s.x = p.x; s.y = p.y; s.z = p.z; return true; }; return p; };

test('Npc.acompanhar: sem `suave` gruda no ponto vivo a cada quadro (no ar, sem pisar no chão), parado e na pose-base', () => {
  montar();
  const n = novo({ x: 8, z: 8 });
  const ponto = pontoVivo(1, 2.2, -3);
  n.acompanhar(ponto.onde);
  rodar(n, 0.1);
  assert.deepEqual([n.pos.x, n.pos.y, n.pos.z], [1, 2.2, -3], 'a posição é a do ponto, com a altura dele');
  assert.deepEqual([n.corpo.root.position.x, n.corpo.root.position.y, n.corpo.root.position.z], [1, 2.2, -3], 'o corpo vai junto');
  assert.equal(n.vel.length(), 0);
  assert.equal(n.chegou, true);
  assert.equal(n.estado.pose.anim, 'parado');
  ponto.x = 5; ponto.y = 3; ponto.z = 5;
  rodar(n, 1 / 60);
  assert.deepEqual([n.pos.x, n.pos.y, n.pos.z], [5, 3, 5], 'acompanha o ponto que anda, sem atraso');
});

test('Npc.acompanhar: com `suave` voa até o ponto (pose voar, chegou falso, de frente para onde vai) e ao chegar pousa na pose-base', () => {
  montar();
  const n = novo({ x: 0, z: 0 });
  n.acompanhar(pontoVivo(0, 1.8, 6).onde, { suave: 4 });
  assert.equal(n.chegou, false, 'chegou cai na hora');
  rodar(n, 0.15);
  assert.equal(n.estado.pose.anim, 'voar');
  assert.ok(n.pos.z > 0.5 && n.pos.z < 5.5 && n.pos.y > 0.2, `no caminho: (${n.pos.y}, ${n.pos.z})`);
  assert.ok(Math.abs(angDiff(n.yaw, 0)) < 0.2, `de frente para onde vai (yaw ${n.yaw})`);
  rodar(n, 3);
  assert.equal(n.chegou, true);
  assert.ok(Math.hypot(n.pos.y - 1.8, n.pos.z - 6) < 0.25, 'a menos de 25 cm do ponto');
  assert.equal(n.estado.pose.anim, 'parado', 'pousou: volta à pose-base');
});

test('Npc.acompanhar: com `suave`, um ponto que anda é seguido de longe (voa atrás), sem NaN nem salto', () => {
  montar();
  const n = novo();
  const ponto = pontoVivo(0, 1.5, 0);
  n.acompanhar(ponto.onde, { suave: 5 });
  rodar(n, 1);
  assert.equal(n.chegou, true);
  ponto.x = 12;
  rodar(n, 1 / 60);
  assert.equal(n.chegou, false, 'o ponto fugiu: o NPC voa atrás');
  assert.ok(n.pos.x > 0 && n.pos.x < 2, `um quadro anda pouco (${n.pos.x})`);
  rodar(n, 3);
  assert.ok(Math.abs(n.pos.x - 12) < 0.25 && Number.isFinite(n.pos.y));
});

test('Npc.acompanhar: ponto que some (false) deixa o NPC onde está; null o solta e ele volta ao chão e a andar', () => {
  montar();
  G.world.height = () => 0.5;
  const n = novo({ x: 2, z: 2 });
  const ponto = pontoVivo(2, 3, 2);
  n.acompanhar(ponto.onde);
  rodar(n, 0.1);
  ponto.ha = false;
  rodar(n, 0.2);
  assert.deepEqual([n.pos.x, n.pos.y, n.pos.z], [2, 3, 2], 'sem ponto, fica onde estava');
  n.acompanhar(null);
  rodar(n, 0.1);
  assert.ok(Math.abs(n.pos.y - 0.5) < 1e-9, 'solto, pisa no chão de novo');
  n.irPara(2, 6);
  rodar(n, 1);
  assert.ok(n.pos.z > 2.5, 'e anda');
});

test('Npc.acompanhar: irPara solta o ponto (quem manda andar quer andar); argumento inválido é recusado; descartado não segue', () => {
  montar();
  const n = novo();
  n.acompanhar(pontoVivo(0, 4, 0).onde);
  rodar(n, 0.1);
  n.irPara(0, 5);
  rodar(n, 0.5);
  assert.ok(n.pos.y < 1 && n.pos.z > 0.5, `andou pelo chão (${n.pos.y}, ${n.pos.z})`);
  assert.throws(() => n.acompanhar('aqui'), TypeError);
  assert.throws(() => n.acompanhar(() => true, { suave: -1 }), TypeError);
  n.dispose();
  n.acompanhar(pontoVivo(9, 9, 9).onde);
  rodar(n, 0.1);
  assert.notEqual(n.pos.x, 9, 'um NPC descartado não se mexe mais');
});

test('Npc.dispose: tira da cena e de G.npcs, descarta o corpo e é seguro repetir', async () => {
  montar();
  const n = novo(), outro = novo({ id: 'outro', x: 5 });
  let descartes = 0;
  const original = n.corpo.descartar;
  n.corpo.descartar = () => { descartes++; original.call(n.corpo); };
  n.dispose(); n.dispose();
  assert.deepEqual(G.npcs, [outro]);
  assert.equal(n.corpo.root.parent, null);
  assert.equal(descartes, 1);
  const z = n.pos.z;
  n.irPara(0, 10);
  n.update(1, jogador());
  assert.equal(n.pos.z, z, 'depois de descartado, update não faz nada');
  // quem espera `chegou` (uma cena) não fica preso se o NPC some no meio do caminho
  const preso = novo({ id: 'preso' });
  preso.irPara(0, 50);
  assert.equal(preso.chegou, false);
  preso.dispose();
  assert.equal(preso.chegou, true);
  // um corpo cujo descartar() lança também sai do mundo
  outro.corpo.descartar = () => { throw new Error('defeito ao descartar'); };
  const erros = await semErros(() => { outro.dispose(); });
  assert.equal(erros, 1);
  assert.equal(G.npcs.length, 0);
});

test('atualizarNpcs: atualiza cada NPC uma vez por quadro, mesmo se um descarta a si ou a outro no meio', () => {
  montar();
  const a = novo({ id: 'a' }), b = novo({ id: 'b' }), c = novo({ id: 'c' });
  const contagem = { a: 0, b: 0, c: 0 };
  for (const n of [a, b, c]) {
    const original = n.corpo.animar.bind(n.corpo);
    n.corpo.animar = (e, dt) => { contagem[n.id]++; original(e, dt); };
  }
  atualizarNpcs(G.npcs, 1 / 60, jogador());
  assert.deepEqual(contagem, { a: 1, b: 1, c: 1 });

  const a2 = a.corpo.animar;
  a.corpo.animar = (e, dt) => { a2(e, dt); a.dispose(); };      // o primeiro some durante o próprio update
  atualizarNpcs(G.npcs, 1 / 60, jogador());
  assert.deepEqual(contagem, { a: 2, b: 2, c: 2 });
  assert.deepEqual(G.npcs, [b, c]);

  const c2 = c.corpo.animar;
  c.corpo.animar = (e, dt) => { c2(e, dt); b.dispose(); };      // o último descarta o do meio, que já foi atualizado
  atualizarNpcs(G.npcs, 1 / 60, jogador());
  assert.deepEqual(contagem, { a: 2, b: 3, c: 3 });
  assert.deepEqual(G.npcs, [c]);
});
