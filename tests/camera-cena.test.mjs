import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/state.js';
import { CameraRig } from '../src/camera.js';

// mundo de mentira: chão plano em y = 0, sem troncos, água bem lá embaixo
function montar(x = 0) {
  G.world = { def: { waterLevel: -100 }, height: () => 0, blockedAt: () => false };
  const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 1000);
  const rig = new CameraRig(cam);
  const jogador = { pos: new THREE.Vector3(x, 0, 0), crouchK: 0, sprinting: false, aiming: false };
  rig.snap(jogador, 0);
  return { cam, rig, jogador };
}
const andar = (rig, jogador, dt, n = 1) => { for (let i = 0; i < n; i++) rig.update(dt, jogador, null); };
const perto = (a, b, eps = 1e-6) => assert.ok(a.distanceTo(b) < eps, `esperava ${b.toArray()} e veio ${a.toArray()}`);
const CENA = { pos: { x: 10, y: 5, z: 20 }, alvo: { x: 10, y: 5, z: 30 } };

test('cenaPara com duração 0 corta para a pose de cena e chama aoFim na hora', () => {
  const { cam, rig, jogador } = montar();
  let fim = 0;
  rig.cenaPara(CENA.pos, CENA.alvo, 0, () => { fim++; });
  assert.equal(fim, 1);
  andar(rig, jogador, 1 / 60);
  perto(cam.position, new THREE.Vector3(10, 5, 20));
  const dir = cam.getWorldDirection(new THREE.Vector3());
  perto(dir, new THREE.Vector3(0, 0, 1), 1e-5);   // olha para +Z, para o alvo
  assert.equal(rig.cenaAtiva, true);
});

test('cenaPara mistura suave da pose atual até a de cena, chama aoFim uma vez e fica nela', () => {
  const { cam, rig, jogador } = montar();
  const p0 = cam.position.clone();
  let fim = 0;
  rig.cenaPara(CENA.pos, CENA.alvo, 1, () => { fim++; });
  assert.equal(fim, 0);
  andar(rig, jogador, 0.5);                      // a meio caminho: a curva suave vale 0,5
  perto(cam.position, p0.clone().lerp(new THREE.Vector3(10, 5, 20), 0.5));
  assert.equal(fim, 0);
  andar(rig, jogador, 0.5);
  perto(cam.position, new THREE.Vector3(10, 5, 20));
  assert.equal(fim, 1);
  andar(rig, jogador, 1, 3);                     // fica na pose de cena e não chama aoFim de novo
  perto(cam.position, new THREE.Vector3(10, 5, 20));
  assert.equal(fim, 1);
});

test('um corte seguido na hora de uma subida: a subida parte do corte, não da câmera de antes', () => {
  const { cam, rig, jogador } = montar();
  const corte = new THREE.Vector3(10, 5, 20), fim = new THREE.Vector3(-30, 8, 4);
  rig.cenaPara({ x: corte.x, y: corte.y, z: corte.z }, { x: 10, y: 5, z: 30 }, 0, () => {});
  rig.cenaPara({ x: fim.x, y: fim.y, z: fim.z }, { x: 0, y: 1, z: 0 }, 2, () => {});     // nenhum quadro entre os dois: a cena final da Praça faz isto
  andar(rig, jogador, 1e-6);
  perto(cam.position, corte, 1e-3);              // o corte valeu: a subida começa nele
  andar(rig, jogador, 1);                        // a meio caminho (a curva suave vale 0,5)
  perto(cam.position, corte.clone().lerp(fim, 0.5), 1e-3);
});

test('cenaVoltar mistura de volta para a câmera do jogador, chama aoFim e devolve o seguimento', () => {
  const { cam, rig, jogador } = montar();
  const p0 = cam.position.clone();
  rig.cenaPara(CENA.pos, CENA.alvo, 0, () => {});
  andar(rig, jogador, 1 / 60);
  let fim = 0;
  rig.cenaVoltar(1, () => { fim++; });
  andar(rig, jogador, 0.5);
  perto(cam.position, new THREE.Vector3(10, 5, 20).lerp(p0, 0.5));
  assert.equal(fim, 0);
  andar(rig, jogador, 0.5);
  perto(cam.position, p0);
  assert.equal(fim, 1);
  assert.equal(rig.cenaAtiva, false);
});

test('uma chamada nova libera a anterior (aoFim nunca fica pendurado) e parte de onde a câmera está', () => {
  const { cam, rig, jogador } = montar();
  let a = 0, b = 0;
  rig.cenaPara(CENA.pos, CENA.alvo, 2, () => { a++; });
  andar(rig, jogador, 0.5);
  const aqui = cam.position.clone();
  rig.cenaPara({ x: -30, y: 8, z: 4 }, { x: 0, y: 1, z: 0 }, 2, () => { b++; });
  assert.equal(a, 1, 'a anterior foi liberada');
  assert.equal(b, 0);
  andar(rig, jogador, 0);                        // sem tempo passado, nada pula
  perto(cam.position, aqui);
  andar(rig, jogador, 2);
  perto(cam.position, new THREE.Vector3(-30, 8, 4));
  assert.equal(b, 1);
  assert.equal(a, 1);
});

test('cenaFim volta para o jogador na hora e libera quem esperava', () => {
  const { cam, rig, jogador } = montar();
  const p0 = cam.position.clone();
  let fim = 0;
  rig.cenaPara(CENA.pos, CENA.alvo, 5, () => { fim++; });
  andar(rig, jogador, 1);
  rig.cenaFim();
  assert.equal(fim, 1);
  assert.equal(rig.cenaAtiva, false);
  andar(rig, jogador, 1 / 60);
  perto(cam.position, p0);
});

test('cenaVoltar sem cena ativa chama aoFim na hora', () => {
  const { rig } = montar();
  let fim = 0;
  rig.cenaVoltar(1, () => { fim++; });
  assert.equal(fim, 1);
  assert.equal(rig.cenaAtiva, false);
});

test('a câmera de cena não perturba o seguimento: ao voltar, está onde a câmera normal estaria', () => {
  const a = montar();                            // com cena
  const b = montar();                            // sem cena (referência)
  const passo = (dt, n, mover) => {
    for (let i = 0; i < n; i++) {
      if (mover) { a.jogador.pos.x += 0.4 * dt; b.jogador.pos.x += 0.4 * dt; }
      a.rig.update(dt, a.jogador, null); b.rig.update(dt, b.jogador, null);
    }
  };
  a.rig.cenaPara(CENA.pos, CENA.alvo, 1, () => {});
  passo(1 / 60, 90, true);                       // o jogador anda 1,5 s durante a cena
  a.rig.cenaVoltar(1, () => {});
  passo(1 / 60, 60, true);                       // 1 s de volta, ainda andando
  assert.equal(a.rig.cenaAtiva, false);
  perto(a.cam.position, b.cam.position, 1e-9);
});
