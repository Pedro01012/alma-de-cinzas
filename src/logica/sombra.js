// A Sombra (desenho §5.7): onde Aldren caiu, depois do pacto, levando Cinzas. Tocá-la a menos de 1,5 m devolve as Cinzas.
// `dados` é o próprio `G.prog.sombra` ({ reino, x, z, cinzas }): a Sombra existe enquanto o progresso a guarda.
// Só aparece, e só pode ser tocada, no reino dela (`G.reino`). Avisa `sombra:recuperada {cinzas}` e `cinzas {total, delta}`.
import { criarSombra } from '../modelos/sombra.js';
import * as THREE from 'three';
import { G } from '../state.js';
import { recuperarSombra } from './progresso.js';

export const RAIO_DO_TOQUE = 1.5;   // m, no chão (a altura não conta)

const quebrado = (msg) => { throw new TypeError(`Sombra: ${msg}`); };

export class Sombra {
  constructor(dados) {
    if (!dados || typeof dados !== 'object') quebrado('os dados precisam ser um objeto { reino, x, z, cinzas }');
    if (typeof dados.reino !== 'string' || !dados.reino) quebrado('falta o reino (texto)');
    if (!Number.isFinite(dados.x) || !Number.isFinite(dados.z)) quebrado('x e z precisam ser números');
    if (!Number.isFinite(dados.cinzas)) quebrado('cinzas precisa ser um número');
    this.dados = dados;
    this._t = 0;
    this._morta = false;

    this.grupo = new THREE.Group();
    this.grupo.name = 'sombra';
    this.visual = criarSombra(this.grupo);
    this.grupo.position.set(dados.x, G.world ? G.world.height(dados.x, dados.z) : 0, dados.z);
    this.grupo.visible = G.reino === dados.reino;          // já nasce escondida em outro reino: sem um quadro piscando
    G.scene.add(this.grupo);
  }

  // Todo quadro de jogo. `jogador`: pos, dead. Sem alocação.
  update(dt, jogador) {
    if (this._morta) return;
    const prog = G.prog;
    if (!prog || prog.sombra !== this.dados) {             // o progresso já não a guarda (a Morte cobrou, outro jogo começou): some, sem devolver nada
      this._soltar();
      return;
    }
    const aqui = G.reino === this.dados.reino;
    this.grupo.visible = aqui;
    if (!aqui) return;
    this._t += dt;
    this.visual.animar(this._t);
    if (jogador && !jogador.dead) {
      const dx = jogador.pos.x - this.dados.x, dz = jogador.pos.z - this.dados.z;
      if (dx * dx + dz * dz < RAIO_DO_TOQUE * RAIO_DO_TOQUE) this._recuperar();
    }
  }

  _recuperar() {
    const cinzas = recuperarSombra(G.prog);
    this._soltar();
    if (G.events) {
      G.events.emit('sombra:recuperada', { cinzas });
      G.events.emit('cinzas', { total: G.prog.cinzas, delta: cinzas });
    }
  }

  // sai de G (se ainda é a Sombra do jogo) e da cena
  _soltar() {
    if (G.sombra === this) G.sombra = null;
    this.dispose();
  }

  dispose() {
    if (this._morta) return;
    this._morta = true;
    if (G.scene) G.scene.remove(this.grupo);
    this.visual.descartar();
  }
}

// Faz `G.sombra` refletir `G.prog.sombra`: cria se falta (continuar um jogo salvo), troca se mudou, tira se o progresso não tem.
export function sincronizarSombra() {
  const dados = G.prog ? G.prog.sombra : null;
  if (!dados) {
    if (G.sombra) { G.sombra.dispose(); G.sombra = null; }
    return;
  }
  if (G.sombra && G.sombra.dados === dados) return;
  if (G.sombra) G.sombra.dispose();
  G.sombra = new Sombra(dados);
}
