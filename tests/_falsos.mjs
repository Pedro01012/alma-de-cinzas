// Peças falsas para testar Velas, Cinzas, morte e Sombra no Node: o estado global G com o mínimo que a lógica toca.
// (Não tem ".test." no nome: o `npm test` não o roda como teste.)
import * as THREE from 'three';
import { G } from '../src/state.js';
import { Eventos, NOMES } from '../src/logica/eventos.js';
import { Interacao } from '../src/logica/interacao.js';
import { Gatilhos } from '../src/logica/gatilhos.js';
import { novoProgresso } from '../src/logica/progresso.js';

// O cavaleiro como a lógica o enxerga. `recuperar()` conta quantas vezes o descanso o chamou.
export function jogadorFalso(extra = {}) {
  const j = {
    pos: new THREE.Vector3(0, 0, 0), yaw: 0, state: 'free', aiming: false, charging: false,
    dead: false, deadT: 0, hp: 40, maxHp: 100, target: null,
    spawn: { x: 1, z: 2, yaw: 3 },
    recuperou: 0,
    recuperar() { j.recuperou++; j.hp = j.maxHp; },
    teleport(x, z, yaw = j.yaw) { j.pos.set(x, 0, z); j.yaw = yaw; },        // o de verdade também zera a velocidade; aqui só a posição conta
    ...extra,
  };
  return j;
}

// Põe G num jogo limpo e devolve o que os testes precisam olhar.
//   pacto: o progresso já fez o pacto (a Marca existe). `prog: null` = campo de treino.
export function prepararG({ pacto = true, prog } = {}) {
  const visto = [], saves = [], telas = [];
  G.events = new Eventos();
  for (const nome of NOMES) G.events.on(nome, (d) => visto.push({ nome, d }));
  G.interacao = new Interacao(G.events);
  G.gatilhos = new Gatilhos();
  G.reino = 'valdoria';
  G.prog = prog === undefined ? { ...novoProgresso(), flags: pacto ? { pacto: true } : {} } : prog;
  G.scene = new THREE.Scene();
  G.world = { id: 'valdoria', height: () => 0 };
  G.sombra = null;
  G.player = jogadorFalso();
  G.menus = {
    mostrarMorte: (a) => telas.push({ acao: 'mostrar', args: a }),
    ocultarMorte: () => telas.push({ acao: 'ocultar' }),
  };
  // o salvar de verdade grava o progresso como JSON: guardamos uma cópia do que foi gravado, na hora da chamada
  G.jogo = { salvarAgora: async (motivo) => { saves.push({ motivo, prog: JSON.parse(JSON.stringify(G.prog)) }); return true; } };
  return {
    saves, telas, visto, jogador: G.player,
    avisos: (nome) => visto.filter((v) => v.nome === nome).map((v) => v.d),
    ordem: () => visto.filter((v) => !ENTRADAS.has(v.nome)).map((v) => v.nome),   // o que a lógica avisou (sem os dois avisos do Player, que são a entrada)
  };
}
const ENTRADAS = new Set(['jogador:morreu', 'jogador:reviveu']);

export function limparG() {
  if (G.sombra) { G.sombra.dispose(); G.sombra = null; }
  G.prog = null; G.events = null; G.interacao = null; G.gatilhos = null; G.player = null; G.menus = null; G.jogo = null; G.scene = null; G.world = null;
  G.reino = 'valdoria';
  if (desfazerCosturas) { desfazerCosturas(); desfazerCosturas = null; }
  G.npcs = []; G.enemies = []; G.combat = null; G.powers = null; G.arrows = null; G.camRig = null; G.palco = null; G.light = null; G.sky = null;
  G.audio = null; G.chefe = null; G.mode = 'title'; G.lugares = null; G.duelo = null; G.ajuda = '';
}

// O Player de verdade avisa assim quando cai e quando renasce.
export const morrerEm = (x, z) => G.events.emit('jogador:morreu', { x, z });
export const renascer = () => { G.player.dead = false; G.player.deadT = 0; G.events.emit('jogador:reviveu', {}); };

// ---------- troca de reino (src/logica/reinos.js) ----------

// Um mundo que só registra o que a troca faz com ele. `def` é a definição do reino (id, height); `reg` é o registro, em ordem.
export function mundoFalso(def, reg) {
  const m = {
    id: def.id, def, morto: false, pbr: undefined,
    height: (x, z) => def.height(x, z),
    preload(x, z) { reg.push(`preload:${def.id}:${x},${z}`); },
    dispose() { m.morto = true; reg.push(`dispose:${def.id}`); },
  };
  return m;
}

// O palco: escurecer e clarear devolvem uma promessa. Com `adiar` ela só se resolve quando o teste chama `liberar()`.
export function palcoFalso(reg, { adiar = false } = {}) {
  const esperando = [];
  const fade = (nome, dur) => {
    reg.push(`palco:${nome}:${dur}`);
    return adiar ? new Promise((resolver) => esperando.push(resolver)) : Promise.resolve();
  };
  return {
    escurecer: (dur) => fade('escurecer', dur),
    clarear: (dur) => fade('clarear', dur),
    liberar() { while (esperando.length) esperando.shift()(); },
    get esperando() { return esperando.length; },
  };
}

let desfazerCosturas = null;

// Põe em G o que a troca de reino toca (mundo, luz, céu, câmera, música, palco, Lugares, NPCs, inimigos, poderes, flechas, fichas de ataque)
// e liga `costuras.novoMundo` a mundos falsos e `costuras.achatar` a um registro. `limparG()` devolve as costuras ao que eram.
// O resto vem de `prepararG` (opções iguais).
//   reg: tudo o que a troca fez, em ordem, como texto ('dispose:valdoria', 'lugares:reiniciar', 'achatar', 'novoMundo:limbo', 'luz', 'ceu',
//        'preload:limbo:0,40', 'jogador:0,40', 'camera', 'lugares:0,40', 'musica:limbo', 'evento:reino', 'salvar:reino', 'palco:escurecer:0.6' ...).
export function prepararReinos({ costuras, adiar = false, ...opcoes } = {}) {
  const m = prepararG(opcoes);
  const reg = [], atmos = [], musicas = [], mundos = [];
  const temas = new Set(['valdoria', 'limbo']);
  const quebrar = new Map();         // id do reino -> quantas criações ainda vão falhar
  const pbrDe = new Map();           // id do reino -> promessa de `world.pbr.pronto` (sem entrada, o mundo não tem PBR, como o Limbo)

  G.mode = 'play'; G.phase = 2.55; G.chefe = null;
  G.npcs = []; G.enemies = [];
  G.combat = { attackers: 0 };
  G.powers = { clear: () => reg.push('poderes:limpos') };
  G.arrows = { clear: () => reg.push('flechas:limpas') };
  G.camRig = { lock: null, snap: () => reg.push('camera') };
  G.light = { apply: (a) => { atmos.push(a); reg.push('luz'); } };
  G.sky = { bakeEnv: () => reg.push('ceu') };
  G.audio = { music: (id) => { musicas.push(id); reg.push(`musica:${id}`); return id === null || temas.has(id); } };
  G.palco = palcoFalso(reg, { adiar });
  G.lugares = { reiniciar: () => reg.push('lugares:reiniciar'), update: (x, z) => reg.push(`lugares:${x},${z}`) };
  G.world = mundoFalso({ id: 'valdoria', height: () => 0 }, reg);
  G.player.teleport = ((original) => (x, z, yaw) => { original(x, z, yaw); reg.push(`jogador:${x},${z}`); })(G.player.teleport);
  G.events.on('reino', () => reg.push('evento:reino'));
  const salvar = G.jogo.salvarAgora;
  G.jogo.salvarAgora = async (motivo) => { reg.push(`salvar:${motivo}`); return salvar(motivo); };

  const original = costuras.novoMundo, achatarOriginal = costuras.achatar;
  costuras.achatar = () => reg.push('achatar');
  costuras.novoMundo = (def) => {
    reg.push(`novoMundo:${def.id}`);
    const faltam = quebrar.get(def.id) ?? 0;
    if (faltam > 0) { quebrar.set(def.id, faltam - 1); throw new Error(`sem WebGL para ${def.id}`); }
    const mundo = mundoFalso(def, reg);
    if (pbrDe.has(def.id)) mundo.pbr = { pronto: pbrDe.get(def.id) };
    mundos.push(mundo);
    return mundo;
  };
  desfazerCosturas = () => { costuras.novoMundo = original; costuras.achatar = achatarOriginal; };

  return Object.assign(m, {
    reg, atmos, musicas, mundos, temas, palco: G.palco,
    // o próximo `vezes` mundos desse reino lançam erro ao nascer
    falharAoCriar: (id, vezes = 1) => quebrar.set(id, vezes),
    // os mundos desse reino nascem com `pbr.pronto` = `promessa` (as texturas ainda carregando)
    pbrCarregando: (id, promessa) => pbrDe.set(id, promessa),
    // um NPC e um inimigo falsos, já na lista de G; `disposto` diz se a troca os descartou (o NPC de verdade sai de G.npcs sozinho)
    npc() {
      const n = { disposto: false, dispose() { n.disposto = true; const i = G.npcs.indexOf(n); if (i >= 0) G.npcs.splice(i, 1); } };
      G.npcs.push(n); return n;
    },
    inimigo() {
      const e = { disposto: false, dispose() { e.disposto = true; } };
      G.enemies.push(e); return e;
    },
  });
}

// ---------- câmera ----------

// Onde um ponto do mundo cai na tela de uma câmera em `pos` olhando para `alvo` (campo de visão vertical `fov` em graus): x em −1..1 (0 = meio da largura),
// y em −1..1 (0 = centro, 1 = topo) e `z` = a distância (m) ao longo do olhar. Os testes de planos de câmera conferem o foco com isto.
export function naTela(pos, alvo, ponto, fov = 62, aspecto = 16 / 9) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const f = norm(sub(alvo, pos)), dir = norm(cruz(f, [0, 1, 0])), cima = cruz(dir, f);
  const v = sub(ponto, pos), z = dot(v, f), t = Math.tan((fov * Math.PI) / 360);
  return { x: dot(v, dir) / z / (t * aspecto), y: dot(v, cima) / z / t, z };
}
