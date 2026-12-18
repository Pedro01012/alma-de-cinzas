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
for(const id of ['samambaia','cogumelos']){
  const sp=valdoria.flora.species.find(s=>s.sp===id);
  assert.equal(sp.maxLod,0);
  assert(!sp.regiao(-80,700) && sp.regiao(-741,194));
  const {geo,r}=cache.getSpecies(id,0);
  assert.equal(r,0);
  for(const a of Object.values(geo.attributes))assert(a.array.every(Number.isFinite));
  const n=geo.attributes.normal;
  assert(n.count===geo.attributes.position.count);
  assert((geo.index?.count??n.count)<3200);
  console.log(id,(geo.index?.count??n.count)/3,'triângulos por grupo');
  geo.dispose();
}

import { BufferGeometry,Float32BufferAttribute } from 'three';
import { alturaTriangulo,serrapilheira } from '../src/realms/sub-bosque.js';
const geometry=new BufferGeometry();
geometry.setAttribute('position',new Float32BufferAttribute([0,0,0,4,2,0,0,1,4,4,6,4],3));
const ch={x0:-4,z0:-4,size:4,divisoes:1,mesh:{geometry}};
assert.equal(alturaTriangulo(ch,-3,-3),.75);
assert.equal(alturaTriangulo(ch,-1,-1),3.75);
const folhas=serrapilheira(ch,[[-2,0,-2,73,36]]);
const pos=folhas.geometry.attributes.position;
for(let i=0;i<pos.count;i++){
  const h=pos.getY(i)-alturaTriangulo(ch,pos.getX(i),pos.getZ(i));
  assert(h>.008 && h<.04);
  assert(folhas.geometry.attributes.normal.getY(i)>0);
}
assert(folhas.userData.ownGeo && folhas.userData.ownMat);
folhas.geometry.dispose();folhas.material.dispose();geometry.dispose();
