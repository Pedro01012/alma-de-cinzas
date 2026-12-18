// A Sombra no ponto da queda. A lógica continua dona da posição, do toque e das Cinzas.
import * as T from 'three';
import { Oficina, junta } from './oficina.js';
import { M4 } from '../flora.js';
import { hash2 } from '../util.js';

const volta = 2 * Math.PI;
const fundo = 0x100d28, sombra = 0x352467, borda = 0x9272dc, prata = 0xd3baff;

function manto(lote, corpo) {
  // Um pano pregueado que se desfaz em pontas antes de chegar ao chão.
  const pontos = [], indices = [], n = 72;
  for (const [y, largura, fundoZ, abertura, rasgo] of [
    [.18, .37, .28, .47, .26], [.73, .32, .226, .44, .04],
    [1.09, .236, .186, .3, 0], [1.44, .33, .214, .8, 0], [1.57, .16, .156, .89, 0],
  ]) {
    const base = pontos.length / 3;
    for (let i = 0; i <= n; i++) {
      const a = abertura + (volta - 2 * abertura) * i / n;
      const k = 1 + .075 * Math.cos(12 * a) + .04 * Math.sin(7 * a);
      const ponta = .45 + .35 * Math.sin(11 * a) + .2 * Math.cos(19 * a);
      pontos.push(largura * k * Math.sin(a), y + rasgo * ponta, fundoZ * k * Math.cos(a) - rasgo * .85);
      const j = base + i;
      if (i && base) indices.push(j - n - 2, j - n - 1, j, j - n - 2, j, j - 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pontos, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  lote.somar(corpo, geo, new T.Matrix4(), borda, fundo);
}

function cavaleiro(forma, luz, corpo) {
  manto(forma, corpo);
  forma.oval(corpo, 0, 1.275, 0, .248, .328, .174, fundo, sombra);
  // Elmo inclinado sobre o punho da espada.
  forma.oval(corpo, 0, 1.73, .072, .166, .2, .176, fundo, borda, .27, 0, 0, 2);
  forma.oval(corpo, 0, 1.664, .14, .155, .147, .132, fundo, sombra, .25);
  forma.placa(corpo, 0, 1.708, .266, .021, .207, .025, sombra, prata, .24);
  for (const lado of [-1, 1]) {
    forma.placa(corpo, lado * .075, 1.72, .234, .155, .058, .035, fundo, fundo, .16, lado * .38, lado * .16);
    luz.placa(corpo, lado * .069, 1.722, .26, .1, .01, .012, borda, prata, .16, lado * .38, lado * .16);
    forma.barra(corpo, lado * .156, 1.72, .201, lado * .009, 1.766, .257, .01, .017, sombra, prata);
    for (let k = 0; k < 3; k++) {
      const x = lado * (.032 + k * .025);
      forma.placa(corpo, x, 1.634, .272 - .01 * k, .009, .064 - k * .006, .013, fundo, fundo, .28, lado * .23);
    }
    for (let i = 0; i < 3; i++) {
      forma.oval(corpo, lado * (.296 + i * .013), 1.49 - i * .056, .019,
        .162 - .007 * i, .089, .192 - .004 * i, fundo, i ? sombra : borda, 0, 0, -lado * .32);
      forma.oval(corpo, lado * (.309 + i * .013), 1.472 - i * .056, .019,
        .161 - .007 * i, .025, .198 - .004 * i, sombra, prata, 0, 0, -lado * .32);
      forma.barra(corpo, lado * .219, 1.476 - i * .082, .101, 0, 1.365 - i * .086, .194,
        .026, .012, sombra, borda);
    }
    const y = 1.142 + lado * .054;
    forma.barra(corpo, lado * .3, 1.432, 0, lado * .286, 1.073, .134, .102, .074, fundo, sombra);
    forma.barra(corpo, lado * .286, 1.073, .134, lado * .058, y, .338, .097, .068, sombra, borda);
    for (let i = 0; i < 3; i++) {
      const x = lado * (.102 + i * .043), h = y + (1.073 - y) * (.18 + i * .19), z = .298 - i * .039;
      forma.barra(corpo, x, h, z, x + lado * .017, h, z - .015, .082, .082, sombra, prata, 10);
    }
    forma.oval(corpo, lado * .038, y, .345, .083, .067, .073, fundo, borda);
    forma.barra(corpo, 0, 1.007, .344, .209 * lado, .93, .344, .039, .016, sombra, prata);
    luz.barra(corpo, 0, 1.01, .375, .19 * lado, .94, .361, .007, .004, borda, prata);
  }
  forma.barra(corpo, 0, 1, .343, 0, 1.31, .343, .026, .023, fundo, borda);
  luz.oval(corpo, 0, 1.301, .343, .039, .061, .039, borda, prata, 0, 0, 0, 0);
  forma.somar(corpo, new T.CylinderGeometry(.063, .003, .88, 4),
    M4(0, .548, .344, 0, 0, 0, 1, 1, .46), borda, prata);
  luz.barra(corpo, 0, .109, .349, 0, .985, .374, .003, .009, borda, prata);
}

export function criarSombra(grupo) {
  const corpo = junta(grupo), selo = junta(grupo, 0, .058);
  const forma = new Oficina(), luz = new Oficina();
  cavaleiro(forma, luz, corpo);
  for (let i = 0; i < 12; i++) {
    const a = i * volta / 12;
    const arco = new T.RingGeometry(.677, .69, 12, 1, a + .046, volta / 12 - .092);
    luz.somar(selo, arco, M4(0, 0, 0, -Math.PI / 2, 0, 0), borda);
    luz.placa(selo, .685 * Math.cos(a), 0, -.685 * Math.sin(a),
      i % 3 ? .045 : .107, .012, .019, borda, prata, 0, a, 0);
  }
  const bruma = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .81,
    side: T.DoubleSide, forceSinglePass: true, depthWrite: true });
  const brilho = new T.MeshBasicMaterial({ vertexColors: true, transparent: true,
    side: T.DoubleSide, forceSinglePass: true, depthWrite: false, blending: T.AdditiveBlending });
  brilho.color.setScalar(2.6);
  const tirarForma = forma.montar(bruma), tirarLuz = luz.montar(brilho);
  grupo.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = false;
    o.renderOrder = o.material === bruma ? 1 : 2;
  });
  // Uma única chamada para os fragmentos que sobem e desaparecem.
  const lasca = new T.OctahedronGeometry(1);
  const cores = new T.BufferAttribute(new Float32Array(lasca.attributes.position.count * 3), 3);
  for (let i = 0; i < cores.count; i++) cores.setXYZ(i, .51, .36, 1);
  lasca.setAttribute('color', cores);
  const poeira = new T.InstancedMesh(lasca, brilho, 48);
  const matriz = new T.Matrix4();
  poeira.instanceMatrix.setUsage(T.DynamicDrawUsage);
  poeira.boundingSphere = new T.Sphere(new T.Vector3(0, 1.1, 0), 1.5);
  poeira.renderOrder = 2;
  grupo.add(poeira);
  function animar(t) {
    const onda = Math.sin(t * 2.1);
    corpo.position.y = .046 + .043 * onda;
    corpo.rotation.y = .08 * Math.sin(t * .72);
    selo.rotation.y = t * .19;
    brilho.opacity = .77 + .16 * onda;
    for (let i = 0; i < poeira.count; i++) {
      const f = (t * (.21 + .019 * (i % 5)) + hash2(i, 3, 172)) % 1;
      const a = volta * hash2(i, 4, 172) + t * .61 + f * 1.7;
      const r = .52 + .13 * Math.sin(3 * a) + .09 * hash2(i, 5, 172) - .14 * f;
      const s = (.004 + .0018 * (i % 4)) * Math.sin(Math.PI * f);
      matriz.makeScale(s, 2.3 * s, s).setPosition(r * Math.cos(a), .06 + 2.07 * f, r * Math.sin(a));
      poeira.setMatrixAt(i, matriz);
    }
    poeira.instanceMatrix.needsUpdate = true;
  }
  animar(0);
  return {
    animar,
    descartar() {
      tirarForma();
      tirarLuz();
      poeira.removeFromParent();
      poeira.dispose();
      poeira.geometry.dispose();
      bruma.dispose();
      brilho.dispose();
      corpo.removeFromParent();
      selo.removeFromParent();
    },
  };
}
