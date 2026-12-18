// Moldes reutilizados em Vale-Claro e Pedra-Fria. As juntas têm profundidade
// real, com os cantos gastos e uma faixa mais clara na aresta superior.
import * as T from 'three';
import { mulberry32 } from '../util.js';

function talhar(i){
  const pts=[],idx=[],rng=mulberry32(912+i);
  const canto=()=>.31+rng()*.15;
  const base=[[-canto(),.5],[canto(),.5],[.5,canto()],[.5,-canto()],
    [canto(),-.5],[-canto(),-.5],[-.5,-canto()],[-.5,canto()]];
  for(let k=0;k<3;k++){
    for(let n=0;n<8;n++){
      const [x,z]=base[n], j=k*8+n, t=k*8+(n+1)%8;
      pts.push(x*(k===2?.92:1), k===0?-.5:k===1?.19+rng()*.16:.47+rng()*.03, z*(k===2?.88:1));
      if(k<2)idx.push(j,t,j+8,j+8,t,t+8);
      else idx.push(24,j,t);
    }
  }
  pts.push(0,.53,0);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}
const moldes=Array.from({length:9},(_,i)=>talhar(i));
export function laje(x,z){
  return moldes[Math.floor(Math.abs(x*13.37+z*47.2))%moldes.length];
}
