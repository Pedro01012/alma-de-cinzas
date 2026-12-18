import assert from 'node:assert/strict';
import { Group } from 'three';
import { createHash } from 'node:crypto';
import { World } from '../src/world.js';
import valdoria,{ PLACES } from '../src/realms/valdoria.js';
import { pantano } from '../src/realms/pantano.js';

const centro=PLACES.pantano;
function montar(lod){
  const mundo=Object.assign(Object.create(World.prototype),{def:valdoria,cell:8,colliders:new Map()});
  const size=64<<lod,hash=createHash('sha256'),solidos=[];
  let total=0;
  for(let i=Math.floor((centro.x-90)/size);i<=Math.floor((centro.x+90)/size);i++)
    for(let j=Math.floor((centro.z-86)/size);j<=Math.floor((centro.z+86)/size);j++){
      const grupo=new Group(),ch={x0:size*i,z0:size*j,size,colliders:[]};
      pantano(mundo,ch,grupo,lod,centro);
      solidos.push(...ch.colliders);
      for(const malha of grupo.children){
        assert(malha.userData.ownGeo);
        const g=malha.geometry;
        for(const a of Object.values(g.attributes)){
          assert(a.array.every(Number.isFinite));
          hash.update(a.array);
        }
        if(g.index){
          assert(g.index.array.every(i=>i<g.attributes.position.count));
          total+=g.index.count/3;
        }
        g.dispose();
      }
    }
  assert.equal(solidos.length,18);
  for(const c of solidos)assert(mundo.resolve({x:c.x,z:c.z},.42));
  // Caminho inteiro da bifurcação até o outro lado da rosácea.
  for(let x=-1;x<=1;x+=.25)for(let z=-55;z<=11;z+=.125){
    const pos={x:centro.x+x,z:centro.z+z};
    assert(!mundo.resolve(pos,.48));
    assert(mundo.height(pos.x,pos.z)>.71);
  }
  for(let x=-3;x<=3;x+=.2)for(let z=-3;z<=3;z+=.2){
    assert(!mundo.resolve({x:centro.x+x,z:centro.z+z},.49));
    assert(Math.abs(mundo.height(centro.x+x,centro.z+z)-.87)<.01);
  }
  for(const x of [-20,20])assert(mundo.inWater(centro.x+x,centro.z,.1));
  for(const c of solidos)mundo.removeCollider(c);
  assert.equal(mundo.colliders.size,0);
  return {total,solidos,hash:hash.digest('hex')};
}
const a=montar(0),b=montar(1);
assert.deepEqual(a,montar(0));
assert.deepEqual(a.solidos,b.solidos);
assert(a.total>b.total);
console.log('Pântano com acesso seco e 18 colisores. Triângulos perto/longe',a.total,b.total);

import { bruma } from '../src/realms/bruma.js';
import { G } from '../src/state.js';
const grupo=new Group();
const mundo={height:valdoria.height,ambiente:{mat:{uniforms:{}}}};
const q=G.settings.quality;
G.settings.quality='baixo';
bruma(mundo,grupo,centro);
assert.equal(grupo.children.length,0);
G.settings.quality='alto';
bruma(mundo,grupo,centro);
assert.equal(grupo.children.length,1);
const nevoa=grupo.children[0];
assert(nevoa.userData.ownGeo && nevoa.userData.ownMat);
assert(nevoa.geometry.instanceCount>0 && nevoa.geometry.instanceCount<=52);
assert(nevoa.geometry.attributes.banco.array.every(Number.isFinite));
nevoa.material.dispose();nevoa.geometry.dispose();
G.settings.quality=q;
