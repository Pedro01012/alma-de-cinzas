// Peças provisórias dos Lugares do prólogo (desenho §5.10): cinza neutro, só o que o jogo precisa para funcionar sem o visual do GPT.
// O carregador (lugares.js) só monta uma peça daqui quando o catálogo do GPT (src/mundo/catalogo.js) não tem o Lugar com o mesmo id,
// ou quando o Lugar dele lança ao montar. Cada peça tem a forma de um Lugar do §9.1: { id, reino, x, z, raio, montar(ctx), desmontar() }
// e `montar` devolve os objetos da peça (aqui sempre vazio: sem Lanterna na mesa, quem a usa trata a falta dela).
// As três casas e a vela da janela de Aveline NÃO estão aqui: o reino já constrói as de Vale-Claro (src/realms/vale-claro.js, com colisores
// e a vela na janela) e o GPT pediu que as peças provisórias não as dupliquem.
import * as THREE from 'three';

const CINZA = 0x8c8c90;

// Uma peça no marcador do mesmo id (ou no ponto dela). `construir({ malha, colisor })` desenha no sistema do marcador:
// origem no chão, frente para +Z; `colisor(dx, dz, r)` e `malha(geometria, x, y, z)` já acompanham o giro do marcador.
function peca(id, reino, x, z, raio, construir) {
  let ativa = null;

  function desmontar() {
    if (!ativa) return;
    const a = ativa; ativa = null;
    a.grupo.removeFromParent();
    for (const c of a.corpos) a.world.removeCollider(c);
    for (const r of a.recursos) r.dispose();
  }

  function montar(ctx) {
    desmontar();
    const lista = ctx.marcadores;
    const ponto = (Array.isArray(lista) ? lista.find((p) => p.id === id) : null) ?? { x, z };
    const yaw = ponto.yaw ?? 0, c = Math.cos(yaw), s = Math.sin(yaw);
    const grupo = new THREE.Group();
    grupo.name = `provisório:${id}`;
    grupo.position.set(ponto.x, ctx.altura(ponto.x, ponto.z), ponto.z);
    grupo.rotation.y = yaw;
    const material = new THREE.MeshStandardMaterial({ color: CINZA, roughness: 0.9 });
    const a = ativa = { grupo, world: ctx.world, corpos: [], recursos: [material] };
    const colisor = (dx, dz, r) => {
      const corpo = { x: ponto.x + dx * c + dz * s, z: ponto.z + dz * c - dx * s, r };
      ctx.world.addCollider(corpo);
      a.corpos.push(corpo);
    };
    const malha = (geometria, mx, my, mz) => {
      a.recursos.push(geometria);
      const m = new THREE.Mesh(geometria, material);
      m.position.set(mx, my, mz);
      m.castShadow = m.receiveShadow = true;
      grupo.add(m);
    };
    try {
      const objetos = construir({ malha, colisor });
      ctx.grupo.add(grupo);
      return objetos ?? {};
    } catch (erro) {
      desmontar();
      throw erro;
    }
  }

  return { id, reino, x, z, raio, provisorio: true, montar, desmontar };
}

// O poste fica 64 cm atrás de quem está no marcador (a atriz), como o do GPT; o cilindro é de 0,15 m de raio por 3 m.
export const estaca = peca('estaca', 'valdoria', -80, 700, 4, ({ malha, colisor }) => {
  malha(new THREE.CylinderGeometry(0.15, 0.15, 3, 12), 0, 1.5, -0.64);
  colisor(0, -0.64, 0.2);
});

// A mesa do pacto e as duas cadeiras, dos lados; o acesso de Aldren fica livre pelo lado +Z.
export const mesa = peca('mesa', 'limbo', 0, 0, 5, ({ malha, colisor }) => {
  malha(new THREE.CylinderGeometry(0.8, 0.8, 0.9, 20), 0, 0.45, 0);
  colisor(0, 0, 0.81);
  for (const lado of [-1, 1]) {
    malha(new THREE.BoxGeometry(0.5, 0.9, 0.5), lado * 1.26, 0.45, 0);
    colisor(lado * 1.26, 0, 0.4);
  }
});

export const PROVISORIOS = [estaca, mesa];
