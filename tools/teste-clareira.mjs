// A trilha inteira, o alvo da Lanterna e a porta precisam continuar acessíveis.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Group } from 'three';
import { World } from '../src/world.js';
import valdoria, { PLACES, roadD } from '../src/realms/valdoria.js';
import { clareira, TRILHA } from '../src/realms/arvore-morta.js';

function montar(lod){
  const mundo=Object.assign(Object.create(World.prototype),{def:valdoria,cell:8,colliders:new Map()});
  const size=64<<lod, hash=createHash('sha256'), solidos=[];
  let triangulos=0;
  for(let x0=-size*Math.ceil(320/size);x0<20;x0+=size)for(let z0=-256;z0<0;z0+=size){
    const ch={x0,z0,size,colliders:[],copas:[]}, grupo=new Group();
    clareira(mundo,ch,grupo,lod,PLACES.arvore);
    solidos.push(...ch.colliders);
    assert(grupo.children.length<=2);
    for(const malha of grupo.children){
      const g=malha.geometry;
      assert(malha.userData.ownGeo);
      for(const a of [...Object.values(g.attributes),g.index]){
        assert(a.array.every(Number.isFinite));
        hash.update(a.array);
      }
      assert(g.index.array.every(i=>i<g.attributes.position.count));
      triangulos+=g.index.count/3;
      g.dispose();
    }
  }
  assert.equal(solidos.length,2);
  for(const c of solidos)assert(mundo.resolve({x:c.x,z:c.z},.43));
  for(let i=1;i<TRILHA.length;i++){
    const [a,b]=TRILHA[i-1],[u,v]=TRILHA[i];
    for(let j=0;j<=320;j++){
      const x=a+(u-a)*j/320,z=b+(v-b)*j/320;
      assert(roadD(x,z)<.01 && mundo.height(x,z)>.4 && !mundo.resolve({x,z},1.36));
    }
  }
  for(let x=-3;x<=3;x+=.2)for(let z=-3;z<=3;z+=.2)
    if(x*x+z*z<9)assert(!mundo.resolve({x:x-300,z:z-250},.55));
  for(let j=0;j<=100;j++)assert(!mundo.resolve({x:-300-.059*j,z:-250-.012*j},.45));
  for(const c of solidos)mundo.removeCollider(c);
  assert.equal(mundo.colliders.size,0);
  return {triangulos,solidos,hash:hash.digest('hex')};
}
const a=montar(0), b=montar(1);
assert.deepEqual(a,montar(0));
assert.deepEqual(a.solidos,b.solidos);
assert(a.triangulos>b.triangulos);
console.log('Clareira e trilha livres. Triângulos perto/longe',a.triangulos,b.triangulos);
