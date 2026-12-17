// Testa a vila ocupada nos dois LODs, entrada, saída, poço e pátio central.
import { Group, Vector3 } from 'three';
import assert from 'node:assert/strict';
import { World } from '../src/world.js';
import { stepBody } from '../src/body.js';
import { G } from '../src/state.js';
import valdoria, { PLACES, ROADS } from '../src/realms/valdoria.js';

const {x,z}=PLACES.pedraFria;
function vila(tamanho) {
  const mundo=G.world=Object.assign(Object.create(World.prototype),
    {def:valdoria,colliders:new Map(),cell:8});
  const lista=[];
  for(let i=384;i<576;i+=tamanho) for(let j=256;j<512;j+=tamanho) {
    const ch={x0:i,z0:j,size:tamanho,colliders:[]}, grupo=new Group();
    valdoria.chunkProps(mundo,ch,grupo,tamanho===64?0:1);
    assert(grupo.children.length<=2);
    for (const {geometry:g} of grupo.children) {
      for (const a of Object.values(g.attributes)) assert(a.array.every(Number.isFinite));
      assert(g.index.array.every(k=>k<g.attributes.position.count));
      g.dispose();
    }
    lista.push(...ch.colliders);
  }
  assert(lista.length>30);
  const a=Math.atan2(-80,50);
  assert(mundo.blockedAt(x-9.3*Math.cos(a)+2.83*Math.sin(a),z+2.83*Math.cos(a)+9.3*Math.sin(a)));
  for(let u=-6;u<=6;u+=.5) for(let v=-6;v<=6;v+=.5) {
    if(u*u+v*v<=36) assert(!mundo.resolve({x:x+u,z:z+v},.45),'Pátio bloqueado');
  }
  for(const [tx,tz] of [ROADS[0].at(-2),ROADS[2][1]]) {
    const dir=new Vector3(tx-x,0,tz-z).normalize();
    for(const lado of [-1.3,0,1.3]) {
      const pos=new Vector3(x+dir.z*lado,mundo.height(x,z),z-dir.x*lado);
      const corpo={pos,vel:dir.clone().multiplyScalar(5),grounded:true,radius:.52};
      const inicio=pos.clone();
      for(let k=0;k<780;k++) {
        stepBody(corpo,1/60);
        assert(corpo.grounded);
        const erro=Math.hypot(pos.x-inicio.x-dir.x*(k+1)/12,pos.z-inicio.z-dir.z*(k+1)/12);
        assert(erro<.02,'Passagem bloqueada em '+[pos.x,pos.z]);
      }
    }
  }
  for(const c of lista) mundo.removeCollider(c);
  assert.equal(mundo.colliders.size,0);
  return lista.length;
}
const n=vila(64);
assert.equal(vila(128),n);
console.log('Pedra-Fria com',n,'colisores. Testados os dois portões, o pátio, o poço e o descarte nos dois LODs.');
