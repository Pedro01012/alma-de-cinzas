// Boneco de teste: o corpo que a lógica mostra quando não há modelo nem kit (docs/ARQUITETURA.md §9.1).
// Cápsula cinza de 0,35 m de raio e 1,7 m de altura, com um cone na frente (+Z) e uma etiqueta com o id.
import * as THREE from 'three';
import { damp } from '../util.js';

const RAIO = 0.35, ALTURA = 1.7;

// etiqueta com o id (sprite de canvas, até 128×32); sem canvas (testes em Node) não há etiqueta
function etiqueta(texto) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 32;
  const c = cv.getContext('2d'); if (!c) return null;
  c.fillStyle = 'rgba(14,16,22,.78)'; c.fillRect(0, 0, 128, 32);
  c.strokeStyle = 'rgba(216,192,138,.65)'; c.strokeRect(0.5, 0.5, 127, 31);
  c.fillStyle = '#f3e6c4'; c.textAlign = 'center'; c.textBaseline = 'middle';
  let px = 20; c.font = `${px}px sans-serif`;
  while (px > 9 && c.measureText(texto).width > 116) { px--; c.font = `${px}px sans-serif`; }
  c.fillText(texto, 64, 17, 120);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(1.0, 0.25, 1); sp.position.set(0, ALTURA + 0.3, 0); sp.name = 'etiqueta';
  return sp;
}

export function criarBoneco(id, { escala = 1 } = {}) {
  const root = new THREE.Group(); root.name = 'boneco-' + id; root.scale.setScalar(escala);
  const tronco = new THREE.Group(); root.add(tronco);                  // gira inteiro ao morrer; a etiqueta fica de fora
  const matCorpo = new THREE.MeshStandardMaterial({ color: 0x8a8e96, roughness: 0.85, metalness: 0 });
  const matNariz = new THREE.MeshStandardMaterial({ color: 0xd9dce2, roughness: 0.7, metalness: 0 });
  const mats = [matCorpo, matNariz];
  for (const m of mats) m.emissive = new THREE.Color(0, 0, 0);
  const geoCorpo = new THREE.CapsuleGeometry(RAIO, ALTURA - 2 * RAIO, 4, 14), geoNariz = new THREE.ConeGeometry(0.13, 0.36, 12);
  const corpo = new THREE.Mesh(geoCorpo, matCorpo); corpo.position.y = ALTURA / 2; corpo.castShadow = true; tronco.add(corpo);
  const nariz = new THREE.Mesh(geoNariz, matNariz); nariz.rotation.x = Math.PI / 2; nariz.position.set(0, 1.35, RAIO + 0.14); nariz.castShadow = true; tronco.add(nariz);   // a ponta do cone aponta para +Z
  const rotulo = etiqueta(id); if (rotulo) root.add(rotulo);

  // encaixes no espaço do tronco (a direita do personagem é −X); acompanham a queda
  const encaixes = new Map([['cabeca', [0, 1.5, 0]], ['peito', [0, 1.15, 0]], ['mao_d', [-0.4, 0.95, 0.15]], ['mao_e', [0.4, 0.95, 0.15]]]);
  let queda = 0, brilhoT = 0, brilhoMax = 0.12, descartado = false;
  const brilhoCor = new THREE.Color();

  return {
    root,
    animar(e, dt) {
      const anim = e.pose ? e.pose.anim : 'parado';
      queda = damp(queda, anim === 'morrer' || anim === 'morto' ? 1 : 0, 6, dt);          // tomba para trás e fica deitado; ao sair da morte levanta
      tronco.rotation.x = -queda * Math.PI / 2; tronco.position.y = RAIO * queda;
      if (brilhoT > 0) {
        brilhoT -= dt; const k = Math.max(0, brilhoT / brilhoMax);
        for (const m of mats) m.emissive.copy(brilhoCor).multiplyScalar(k * 0.9);
      }
    },
    piscar(r, g, b, t = 0.12) { brilhoCor.setRGB(r, g, b); brilhoT = brilhoMax = t; },
    ponto(nome, out) {
      const p = encaixes.get(nome); if (!p) return null;
      tronco.updateWorldMatrix(true, false);
      return (out || new THREE.Vector3()).set(p[0], p[1], p[2]).applyMatrix4(tronco.matrixWorld);
    },
    descartar() {
      if (descartado) return; descartado = true;
      geoCorpo.dispose(); geoNariz.dispose(); for (const m of mats) m.dispose();
      if (rotulo) { rotulo.material.map.dispose(); rotulo.material.dispose(); }
    },
  };
}
