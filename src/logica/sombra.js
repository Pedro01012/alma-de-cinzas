// A Sombra (desenho §5.7): onde Aldren caiu, depois do pacto, levando Cinzas. Tocá-la a menos de 1,5 m devolve as Cinzas.
// `dados` é o próprio `G.prog.sombra` ({ reino, x, z, cinzas }): a Sombra existe enquanto o progresso a guarda.
// Só aparece, e só pode ser tocada, no reino dela (`G.reino`). Avisa `sombra:recuperada {cinzas}` e `cinzas {total, delta}`.
// O visual é PROVISÓRIO: uma cápsula violeta translúcida que flutua (o visual final é do GPT).
import * as THREE from 'three';
import { G } from '../state.js';
import { recuperarSombra } from './progresso.js';

export const RAIO_DO_TOQUE = 1.5;   // m, no chão (a altura não conta)
const ALTURA_DO_CORPO = 1.05;       // m: do chão ao centro da cápsula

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
    // corpo: cápsula violeta translúcida; miolo: a mesma forma menor e mais clara, que brilha; chão: um disco de luz sob os pés
    this._corpo = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.34, 1.0, 4, 14),
      new THREE.MeshBasicMaterial({ color: 0x6b3fd6, transparent: true, opacity: 0.45, depthWrite: false }),
    );
    this._miolo = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.17, 0.8, 4, 10),
      new THREE.MeshBasicMaterial({ color: 0xb894ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this._chao = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 28),
      new THREE.MeshBasicMaterial({ color: 0x7c4dff, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this._chao.rotation.x = -Math.PI / 2;
    this._chao.position.y = 0.04;
    this._corpo.position.y = this._miolo.position.y = ALTURA_DO_CORPO;
    this.grupo.add(this._chao, this._corpo, this._miolo);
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
    const k = Math.sin(this._t * 2.1);
    this._corpo.position.y = ALTURA_DO_CORPO + 0.08 * k;
    this._miolo.position.y = ALTURA_DO_CORPO + 0.08 * k;
    this._corpo.material.opacity = 0.4 + 0.08 * k;
    this._miolo.scale.setScalar(1 + 0.12 * Math.sin(this._t * 3.4));
    this._chao.scale.setScalar(1 + 0.05 * k);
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
    for (const m of [this._corpo, this._miolo, this._chao]) { m.geometry.dispose(); m.material.dispose(); }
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
