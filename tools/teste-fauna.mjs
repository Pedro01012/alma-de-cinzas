import assert from 'node:assert/strict';
import { Group, Matrix4, Vector3 } from 'three';
import { G } from '../src/state.js';
import valdoria from '../src/realms/valdoria.js';
import { Fauna } from '../src/realms/fauna.js';

const grupo=new Group(),v=new Vector3(),m=new Matrix4(),cam=new Vector3(-72,1,493);
let saltos=0,ondas=0;
const sons=[];
G.mode='play';G.audio={sfx(id){sons.push(id);}};
for(const qualidade of ['baixo','medio','alto','ultra']){
  const fauna=new Fauna(grupo,valdoria.height,qualidade);
  let liberados=0;
  for(const lote of fauna.lotes){
    for(const recurso of [lote,lote.material,lote.geometry])recurso.addEventListener('dispose',()=>liberados++);
  }
  for(const [x,z] of fauna.rios){
    cam.set(x,1,z);
    for(let k=0;k<500;k++){
      fauna.atualizar(1/60,cam,0);
      for(const lote of fauna.lotes){
        assert(lote.count<=lote.instanceMatrix.count);
        if(lote===fauna.ondas&&lote.count)ondas++;
        for(let i=0;i<lote.count;i++){
          lote.getMatrixAt(i,m);
          assert(m.elements.every(Number.isFinite));
          if(lote===fauna.peixes){
            v.setFromMatrixPosition(m);
            if(k%12===0)assert(valdoria.height(v.x,v.z)<v.y,'Peixe sob o leito em '+v.toArray());
            if(v.y>.3)saltos++;
          }
        }
      }
    }
  }
  cam.set(-80,7,700);
  fauna.atualizar(.1,cam,0);
  assert.equal(fauna.aves.count,fauna.n);
  assert.equal(fauna.peixes.count,0);
  fauna.atualizar(.1,cam,1);assert.equal(fauna.aves.count,0);
  cam.set(-1000,20,-900);fauna.atualizar(.1,cam,0);
  assert(fauna.lotes.every(l=>!l.visible));
  fauna.dispose();
  assert.equal(grupo.children.length,0);
  assert.equal(liberados,12);
}
assert(ondas&&saltos);
for(const id of ['andorinha','mergulho','folhas'])assert(sons.includes(id));
console.log('Fauna de Valdoria nos quatro presets. Leito, saltos, ondas, som, noite, alcance e descarte conferidos.');
