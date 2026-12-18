import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Group } from 'three';
import { G } from '../src/state.js';
import { World } from '../src/world.js';
import valdoria from '../src/realms/valdoria.js';

const mundo=Object.assign(Object.create(World.prototype),{def:valdoria,cell:8,colliders:new Map()});
function montar(qualidade,lod){
  G.settings.quality=qualidade;
  const grupo=new Group(), ch={x0:-128,z0:448,size:64,colliders:[]};
  valdoria.chunkProps(mundo,ch,grupo,lod);
  const lotes=grupo.children.filter(m=>m.name==='Seixos, taboas e nenúfares');
  assert.equal(lotes.length,lod?0:1);
  assert.equal(ch.colliders.length,0);
  if(lod)return;
  const g=lotes[0].geometry;
  const pos=g.attributes.position.array;
  assert(pos.every(Number.isFinite));
  assert(g.index.array.every(i=>i>=0 && i<pos.length/3));
  const assinatura=createHash('sha256').update(pos).digest('hex');
  const faces=g.index.count/3;
  g.dispose();
  return {faces,assinatura};
}
const alto=montar('alto',0);
assert.deepEqual(alto,montar('alto',0));
assert(montar('baixo',0).faces<alto.faces);
montar('alto',1);
console.log('Margem oeste da ponte com',alto.faces,'triângulos no alto. Semente, densidade, índices, distância e passagem conferidos.');
