// Compara a lavoura inteira antes e depois de subdividir os setores do terreno.
import assert from 'node:assert/strict';
import { Group } from 'three';
import { World } from '../src/world.js';
import valdoria, { roadD } from '../src/realms/valdoria.js';
import { cultivo } from '../src/realms/campos.js';

function montar(size) {
  const mundo=Object.assign(Object.create(World.prototype),{def:valdoria,cell:8,colliders:new Map()});
  const plantas=[],colisores=[];
  for(let x0=-256;x0<0;x0+=size) for(let z0=512;z0<768;z0+=size) {
    const ch={x0,z0,size,colliders:[]},grupo=new Group();
    valdoria.chunkProps(mundo,ch,grupo,size===64?0:1);
    for(const m of grupo.children) m.geometry.dispose();
    colisores.push(...ch.colliders);
    for(const tupla of valdoria.flora.semear(ch,mundo)) {
      const [x,y,z]=tupla;
      assert(cultivo(x,z)>0 && tupla.every(Number.isFinite));
      assert(roadD(x,z)>5.5 && y>0);
      assert(x>=x0 && x<x0+size && z>=z0 && z<z0+size);
      plantas.push(tupla);
    }
  }
  assert(plantas.length>6000);
  for(let i=0;i<=96;i++)
    assert(!mundo.resolve({x:-70+i*.125,z:600-i},.52),'Estrada interrompida');
  for(const c of colisores) mundo.removeCollider(c);
  assert.equal(mundo.colliders.size,0);
  return plantas.sort((a,b)=>a[0]-b[0]||a[2]-b[2]);
}
const trigo=montar(64);
assert.deepEqual(montar(128),trigo);
console.log(trigo.length,'grupos de espigas verificados junto ao moinho nos dois níveis de detalhe.');
