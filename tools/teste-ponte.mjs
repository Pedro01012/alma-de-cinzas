// Travessia de 100 m nos dois sentidos pela mesma simulação de chão do jogador.
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { G } from '../src/state.js';
import { World } from '../src/world.js';
import { stepBody } from '../src/body.js';
import valdoria from '../src/realms/valdoria.js';

G.scene=new Scene();
const mundo=G.world=new World(valdoria);
const x=-60+48*30/140, z=472;
const frente=new Vector3(30,0,-140).normalize();
const lado=new Vector3(frente.z,0,-frente.x);
mundo.preload(x,z);
assert(mundo.def.height(x,z)<-1.2);
assert(mundo.height(x,z)>3.8 && !mundo.inWater(x,z));
for (const d of [-1,1]) {
  const poste=new Vector3(x,0,z).addScaledVector(lado,d*3.1);
  assert(mundo.resolve(poste,.42));
  for (const faixa of [-1.57,0,1.57]) {
    const meio=new Vector3(x,0,z).addScaledVector(lado,faixa);
    const pos=meio.clone().addScaledVector(frente,-50*d);
    pos.y=mundo.height(pos.x,pos.z);
    const corpo={pos,vel:frente.clone().multiplyScalar(6*d),radius:.42,grounded:true};
    for(let i=0;i<1000;i++) {
      stepBody(corpo,1/60);
      assert(corpo.grounded && pos.y>1);
      assert(Math.abs(pos.y-mundo.height(pos.x,pos.z))<.001);
    }
    const alvo=meio.clone().addScaledVector(frente,d*50);
    assert(Math.hypot(pos.x-alvo.x,pos.z-alvo.z)<.02);
  }
}
mundo.dispose();
console.log('Seis travessias de 100 m na ponte, piso, profundidade e guarda-corpos conferidos.');
