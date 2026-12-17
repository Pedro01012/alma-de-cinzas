import { TorusGeometry } from 'three';
import { M4 } from '../flora.js';
import { mulberry32 } from '../util.js';
import { lugar } from './lugar.js';

// O marco é a posição da atriz. O poste fica atrás dela, sem cobrir os pés.
function construir({grupo,ferro:m,madeira:b,colisor}){
  const carvalho=0x764025,casca=0x39211b,corda=0xa87c46,aco=0x48434b;
  const z=-.64,sorte=mulberry32(317);
  b.barra(grupo,0,-.08,z,0,3.02,z,.152,.119,casca,carvalho,9);
  colisor(0,z,.156);
  for(let i=0;i<9;i++){
    const a=2*Math.PI*i/9,x=Math.sin(a),d=Math.cos(a);
    b.barra(grupo,.151*x,.06,z+.151*d,.119*x,2.94,z+.119*d,.009,.003,casca,carvalho);
  }
  for(const y of [.15,2.77]){
    m.barra(grupo,0,y,z,0,y+.081,z,.16,.16,0x251f25,aco,9);
    for(let i=-1;i<=1;i++)m.oval(grupo,.107*i,y+.041,z+.153-.046*Math.abs(i),.014,.016,.012,aco,0x817363);
  }
  for(const y of [.59,1.2,1.5,2.23]){
    for(let i=0;i<4;i++)b.somar(grupo,new TorusGeometry(.146,.022,5,16),M4(0,y+i*.036,z,1.57+.04*i,0,.11),carvalho,corda);
    b.oval(grupo,.123,y+.063,z+.094,.059,.05,.042,carvalho,corda);
    b.barra(grupo,.12,y+.05,z+.094,.197,y-.172,z+.125,.023,.013,carvalho,corda);
  }
  for(const s of [-1,1]){
    b.barra(grupo,.56*s,.06,z-.24,.066*s,.93,z,.081,.064,casca,carvalho,6);
    for(let i=0;i<9;i++){
      const y=.078+.078*Math.floor(i/3),d=z-.21+.13*(i%3);
      const l=.39+.34*sorte();
      b.barra(grupo,.158*s,y,d,l*s,y+.071*sorte(),d+.1*sorte(),.057,.041,casca,carvalho);
    }
  }
}
export default lugar('estaca','valdoria',-80,700,4,construir);
