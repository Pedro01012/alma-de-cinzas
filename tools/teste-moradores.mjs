// Integração com a classe real usada pelo Diretor, incluindo a saída da cena.
import assert from 'node:assert/strict';
import { Scene, Vector3, Box3 } from 'three';
import { G } from '../src/state.js';
import { Npc, atualizarNpcs } from '../src/logica/npcs.js';
import valdoria from '../src/realms/valdoria.js';

G.scene=new Scene();G.world=valdoria;
const jogador={pos:new Vector3(-80,valdoria.height(-80,701),701)};
const p=new Vector3(),caixa=new Box3();
for(const modelo of ['hilda','tobias','aldeao','aldea']){
  const npc=new Npc({id:modelo,modelo,x:-80,z:706,semente:13});
  assert.equal(npc.corpo.root.name,modelo,'O catálogo recorreu ao modelo provisório');
  npc.irPara(-80,703);
  for(let i=0;i<145;i++)atualizarNpcs(G.npcs,1/60,jogador);
  assert(npc.chegou && npc.estado.pose.olhar);
  npc.olhar({x:-78,z:705});
  for(const anim of ['falar','cabecaBaixa','forjar','parado']){
    npc.pose(anim);
    for(let i=0;i<90;i++)atualizarNpcs(G.npcs,1/60,jogador);
    assert.equal(npc.estado.pose.anim,anim);
    assert.equal(npc.corpo.ponto('boca',p),p);
    assert(Number.isFinite(p.lengthSq()));
    const base=caixa.setFromObject(npc.corpo.root,true).min.y-npc.pos.y;
    assert(Math.abs(base)<.036,modelo+' deslocou os pés '+base);
    assert.equal(npc._animarFalhou,false);
  }
  npc.dispose();npc.dispose();
  assert.equal(G.scene.children.length,0);assert.equal(G.npcs.length,0);
}
console.log('Quatro moradores testados pelo carregador e pela classe Npc. Caminhada, chegada, olhar, poses, chão e descarte conferidos.');
