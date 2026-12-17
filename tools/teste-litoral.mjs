// Percorre o centro da estrada e usa a física do jogo para atravessar o cais.
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { World } from '../src/world.js';
import { stepBody } from '../src/body.js';
import { G } from '../src/state.js';
import valdoria, { PLACES, ROADS } from '../src/realms/valdoria.js';

G.scene=new Scene();
const mundo=G.world=new World(valdoria);
const { x, z }=PLACES.farol;
const rota=ROADS.find(r=>r.at(-1)[0]===x && r.at(-1)[1]===z);
const trechos=[];
for (let i=1;i<rota.length;i++) {
  const [u,v]=rota[i-1],[a,b]=rota[i], d=Math.hypot(a-u,b-v);
  for (let j=0;j<d;j+=.25) {
    const px=u+(a-u)*j/d, pz=v+(b-v)*j/d;
    if(Math.hypot(px-x,pz-z)<7.2) break;
    assert(mundo.height(px,pz)>0);
    assert(mundo.normalAt(px,pz).y>.9);
    trechos.push([px,pz]);
  }
}
for (const [u,v] of [rota[0],rota[3],rota.at(-1)]) {
  mundo.preload(u,v);
  for (const [px,pz] of trechos) {
    if (Math.hypot(px-u,pz-v)>156) continue;
    assert(!mundo.resolve({x:px,z:pz},.52), 'Obstáculo em '+[px,pz]);
  }
}
assert.equal(Math.round(mundo.height(x,z)),8);
assert(mundo.blockedAt(x,z));
assert(mundo.def.height(-347,1008)<-1.2);
assert(!mundo.inWater(-347,1008));
const corpo={pos:new Vector3(-363,mundo.height(-363,1008),1008), vel:new Vector3(3,0,0), radius:.42, grounded:true};
for(let i=0;i<360;i++) {
  stepBody(corpo,1/60);
  assert(corpo.grounded && corpo.pos.y>=1.17);
}
assert(Math.abs(corpo.pos.x+345)<.01);
let liberadas=0, margens=0;
for(const ch of mundo.chunks.values()) if(ch.margem) {
  margens++;
  ch.margem.geometry.addEventListener('dispose',()=>liberadas++);
}
assert(mundo.water.mesh.isReflector && mundo.water.trechos.length>0);
mundo.dispose();
assert.equal(mundo.water.trechos.length,0);
for(const qualidade of ['baixo','medio','ultra']) {
  G.settings.quality=qualidade;
  const outro=new World(valdoria);
  assert.equal(!!outro.water.mesh.isReflector,qualidade==='ultra');
  outro.dispose();
}
assert(margens>0 && liberadas===margens);
assert.equal(mundo.colliders.size,0);
console.log('Farol, estrada, 18 m de caminhada até o fim do cais e descarte de',margens,'margens conferidos.');
