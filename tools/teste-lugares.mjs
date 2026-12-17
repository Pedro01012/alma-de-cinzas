// Usa os colisores do jogo para verificar o alcance da janela, da estaca e da mesa.
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { LUGARES } from '../src/mundo/catalogo.js';
import { World } from '../src/world.js';
import valdoria from '../src/realms/valdoria.js';

const mundo=Object.assign(Object.create(World.prototype),{cell:8,colliders:new Map(),def:valdoria});
const grupo=new Group(),altura=()=>2;
const quantidade=()=>new Set([...mundo.colliders.values()].flat()).size;
for(const l of LUGARES){
  for(const yaw of [0,Math.PI/2,-.737]){
    const p={id:l.id,x:13,z:2,yaw},espaco={world:mundo,grupo,marcadores:[p],altura};
    l.montar(espaco);
    const obj=l.montar(espaco);
    assert.equal(grupo.children.length,1);
    assert.equal(grupo.children[0].position.y,2);
    const materiais=new Set(),geometrias=new Set();
    grupo.traverse(o=>{if(o.isMesh){materiais.add(o.material);geometrias.add(o.geometry);}});
    for(const o of [...materiais,...geometrias])o.addEventListener('dispose',()=>{
      assert(materiais.delete(o)||geometrias.delete(o));
    });
    if(l.id==='estaca'){
      assert.equal(quantidade(),1);
      assert(!mundo.resolve({x:p.x,z:p.z},.45));
      assert(mundo.resolve({x:p.x-.64*Math.sin(yaw),z:p.z-.64*Math.cos(yaw)},.24));
    }else if(l.id==='mesa'){
      assert.equal(quantidade(),3);
      assert(!mundo.resolve({x:p.x+1.55*Math.sin(yaw),z:p.z+1.55*Math.cos(yaw)},.45));
      const lanterna=obj.lanterna;
      assert(!lanterna.chama.visible);
      lanterna.acender(true);lanterna.animar(.15);
      assert(lanterna.chama.visible);
      assert(Math.abs(lanterna.pouso.getWorldPosition(new Vector3()).y-3.44)<.001);
      lanterna.acender(false);assert(!lanterna.chama.visible);
    }
    l.desmontar();l.desmontar();
    assert.equal(quantidade(),0);assert.equal(grupo.children.length,0);
    assert.equal(materiais.size+geometrias.size,0);
  }
  console.log(l.id+' passou em três rotações, remontagem, acesso, colisão e descarte.');
}

const chunk={x0:-128,z0:640,size:128,colliders:[]};
valdoria.chunkProps(mundo,chunk,grupo,0);
const janela=(d)=>({x:-95+2.73*Math.cos(1.8)+d*Math.sin(1.8),z:703-2.73*Math.sin(1.8)+d*Math.cos(1.8)});
const chama=janela(3.72),interacao=janela(4.85);
for(let d=4.85;d<7;d+=.05)assert(!mundo.resolve(janela(d),.45),'Acesso à vela bloqueado');
assert(Math.hypot(chama.x-interacao.x,chama.z-interacao.z)<2.5);
console.log('Janela de Aveline. Posição da chama',chama,'ponto livre de interação',interacao);
