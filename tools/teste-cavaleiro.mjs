import assert from 'node:assert/strict';
import { Rig } from '../src/rig.js';
import { vestirCavaleiro } from '../src/modelos/cavaleiro.js';

function contar(rig){
  let n=0;
  rig.root.traverse(o=>{if(o.isMesh)n++;});
  return n;
}
for(const nome of ['knight','legion']){
  const rig=new Rig(nome),anterior=contar(rig);
  vestirCavaleiro(rig,'alto');
  const vestido=contar(rig);
  assert.equal(vestido>anterior,nome==='knight');
  vestirCavaleiro(rig,'alto');
  assert.equal(contar(rig),vestido);
  rig.dispose();
  assert.equal(contar(rig),anterior);
}
console.log('Armadura instalada uma vez, descarte e isolamento do legionário conferidos.');
