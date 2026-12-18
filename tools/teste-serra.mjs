import assert from 'node:assert/strict';
import { Group } from 'three';
import { malhaDaSerra, instalarSerra } from '../src/realms/cordilheira.js';

for (const simples of [false,true]) {
  const g=malhaDaSerra(simples);
  const pontos=g.attributes.position;
  const n=g.attributes.normal;
  const repetida=malhaDaSerra(simples);
  assert.deepEqual(pontos.array,repetida.attributes.position.array);
  for(let i=0;i<pontos.count;i++){
    const x=pontos.getX(i), y=pontos.getY(i), z=pontos.getZ(i);
    assert(Math.max(Math.abs(x), Math.abs(z))>1300, 'A serra invadiu a área de jogo');
    assert(z<0 || Math.abs(x)>z, 'A costa sul foi fechada');
    assert(Number.isFinite(y) && n.getY(i)>0);
  }
  assert(g.index.array.every(i=>i<pontos.count));
  assert(g.index.count/3<=(simples?18500:101000));
  console.log('Serra',simples?'reduzida':'completa',g.index.count/3,'triângulos');
  g.dispose();
  repetida.dispose();
}
const grupo=new Group();
const sair=instalarSerra(grupo,{uniforms:{}},'alto');
let descartes=0;
for(const r of [grupo.children[0].geometry,grupo.children[0].material])
  r.addEventListener('dispose',()=>descartes++);
sair();
assert.equal(descartes,2);
assert.equal(grupo.children.length,0);
