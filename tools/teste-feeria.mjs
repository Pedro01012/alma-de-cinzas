// Percurso entre o arco e o trono, com a mesma física de chão do cavaleiro.
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { G } from '../src/state.js';
import { World } from '../src/world.js';
import { stepBody } from '../src/body.js';
import feeria, { eixo } from '../src/realms/feeria.js';

G.scene=new Scene();
const mundo=G.world=new World(feeria);
const corpo={pos:new Vector3(),vel:new Vector3(),radius:.42,grounded:true};
const {pos,vel}=corpo;
for(const lado of [-1,1]) {
  for(let i=0;i<2060;i++) {
    const z=lado*(i*.1-103), x=eixo(z);
    if(i%500===0)mundo.preload(x,z);
    if(!i)pos.set(x,mundo.height(x,z),z);
    vel.x=(eixo(z+.1*lado)-x)*60;
    vel.z=6*lado;
    stepBody(corpo,1/60);
    assert(corpo.grounded && !mundo.inWater(pos.x,pos.z,0),'Água ou desnível na trilha');
    assert(Math.abs(pos.x-eixo(pos.z))<.01 && Math.abs(pos.z-z-.1*lado)<.01,'Obstáculo em '+z);
  }
}
mundo.preload(0,-104);
assert(mundo.blockedAt(0,-113,.42),'Assento sem colisor');
for(let i=0;i<32;i++) {
  const a=i*Math.PI/16;
  const x=9*Math.sin(a),z=-101+9*Math.cos(a);
  assert(!mundo.blockedAt(x,z,.42),'Arena bloqueada');
  assert(Math.abs(mundo.height(x,z)-3.7)<1e-6,'Piso da arena irregular');
}
mundo.preload(0,104);
const trechos=[...mundo.chunks.values()].filter(ch=>ch.flora);
const objetos=trechos.flatMap(ch=>ch.flora.children);
const veus=objetos.filter(o=>o.name==='Véu entre os reinos');
assert.equal(veus.length,1);
let cortina=0,insetos=0;
veus[0].material.addEventListener('dispose',()=>cortina++);
mundo.ambiente.vagalumes.addEventListener('dispose',()=>insetos++);
mundo.dispose();
assert.equal(cortina,1);
assert.equal(insetos,1);
assert.equal(G.scene.children.length,0);
console.log('Feéria com duas travessias de 206 m sem obstáculos. Conferidos arco único, descarte do véu e dos vaga-lumes.');
