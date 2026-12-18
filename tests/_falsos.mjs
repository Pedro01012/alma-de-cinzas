// Peças falsas para testar Velas, Cinzas, morte e Sombra no Node: o estado global G com o mínimo que a lógica toca.
// (Não tem ".test." no nome: o `npm test` não o roda como teste.)
import * as THREE from 'three';
import { G } from '../src/state.js';
import { Eventos, NOMES } from '../src/logica/eventos.js';
import { Interacao } from '../src/logica/interacao.js';
import { novoProgresso } from '../src/logica/progresso.js';

// O cavaleiro como a lógica o enxerga. `recuperar()` conta quantas vezes o descanso o chamou.
export function jogadorFalso(extra = {}) {
  const j = {
    pos: new THREE.Vector3(0, 0, 0), yaw: 0, state: 'free', aiming: false, charging: false,
    dead: false, deadT: 0, hp: 40, maxHp: 100,
    spawn: { x: 1, z: 2, yaw: 3 },
    recuperou: 0,
    recuperar() { j.recuperou++; j.hp = j.maxHp; },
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
  G.reino = 'valdoria';
  G.prog = prog === undefined ? { ...novoProgresso(), flags: pacto ? { pacto: true } : {} } : prog;
  G.scene = new THREE.Scene();
  G.world = { height: () => 0 };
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
  G.prog = null; G.events = null; G.interacao = null; G.player = null; G.menus = null; G.jogo = null; G.scene = null; G.world = null;
  G.reino = 'valdoria';
}

// O Player de verdade avisa assim quando cai e quando renasce.
export const morrerEm = (x, z) => G.events.emit('jogador:morreu', { x, z });
export const renascer = () => { G.player.dead = false; G.player.deadT = 0; G.events.emit('jogador:reviveu', {}); };
