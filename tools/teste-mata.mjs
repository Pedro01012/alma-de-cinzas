// Exercita a geração das malhas da mata sem criar uma janela.
import assert from 'node:assert/strict';
import { Flora } from '../src/flora.js';
import valdoria from '../src/realms/valdoria.js';
const cache=Object.assign(Object.create(Flora.prototype),{def:valdoria.flora,geoCache:new Map(),q:{grass:1}});
for(const cartoes of [false,true]){
  cache.folhas=cartoes?{agulhas:true}:null;
  for(const especie of ['oak','birch']){
    const t=[];
    for(let nivel=0;nivel<3;nivel++){
      const entrada=cache.getSpecies(especie,nivel);
      assert.equal(entrada,cache.getSpecies(especie,nivel));
      for(const a of Object.values(entrada.geo.attributes))assert(a.array.every(Number.isFinite));
      const g=entrada.geo;
      t.push((g.index?.count??g.attributes.position.count)/3);
      assert(g.boundingSphere.radius>1 && entrada.r>0);
      g.dispose();
    }
    assert(t[0]>t[1] && t[1]>t[2]);
    console.log(especie,cartoes?'com folhas recortadas':'sem cartões',t);
  }
  cache.geoCache.clear();
}
