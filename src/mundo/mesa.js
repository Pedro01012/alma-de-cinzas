// Mesa e duas cadeiras do Limbo. O acesso de Aldren fica livre pelo lado +Z.
import { Color, TorusGeometry } from 'three';
import { M4 } from '../flora.js';
import { junta } from '../modelos/oficina.js';
import { criarLanterna } from './lanterna.js';
import { lugar } from './lugar.js';

function construir({grupo,ferro:m,madeira:b,liberar,colisor,world}){
  // A luz fria recorta o tampo sem acender a Lanterna antes do pacto.
  const focos=world.ambiente?.focos;
  if(focos){
    const foco={pos:grupo.position.clone(),cor:new Color(0xe5d5ff),raio:8,forca:12,noturno:false};
    foco.pos.y+=3.31;
    focos.push(foco);
    liberar.push(()=>{const i=focos.indexOf(foco);if(i>=0)focos.splice(i,1);});
  }
  const raiz=0x211420,noz=0x673f36,bronze=0x96613c,ouro=0xdfb26d,vinho=0x692537;
  const aro=(no,y,r,t)=>m.somar(no,new TorusGeometry(r,t,6,36),M4(0,y,0,Math.PI/2),bronze,ouro);
  b.barra(grupo,0,.828,0,0,.911,0,.803,.817,raiz,noz,36);
  b.barra(grupo,0,.062,0,0,.838,0,.173,.111,raiz,noz,10);
  for(const [h,r] of [[.086,.17],[.193,.171],[.711,.128],[.813,.258],[.844,.805],[.899,.819],[.913,.673]])aro(grupo,h,r,.014);
  for(let i=0;i<12;i++){
    const t=i*Math.PI/6,x=Math.sin(t),z=Math.cos(t);
    m.placa(grupo,x*.728,.916,z*.728,.052,.009,.052,bronze,ouro,0,t+.785);
    if(i%3===0){
      b.barra(grupo,0,.276,0,x*.494,.056,z*.494,.109,.054,raiz,noz,7);
      b.barra(grupo,0,.594,0,x*.456,.814,z*.456,.071,.043,raiz,noz,7);
      m.oval(grupo,x*.5,.048,z*.5,.066,.063,.066,bronze,ouro);
    }
  }
  colisor(0,0,.81);
  for(const s of [-1,1]){
    const cadeira=junta(grupo,s*1.26,0,0);
    cadeira.rotation.y=-s*1.41;
    colisor(s*1.26,0,.426);
    b.placa(cadeira,0,.501,0,.671,.086,.632,raiz,noz);
    b.oval(cadeira,0,.553,0,.362,.076,.334,0x2e1225,vinho);
    b.oval(cadeira,0,1.072,-.264,.265,.45,.062,0x2e1225,vinho,-.068);
    for(const a of [-1,1]){
      const x=a*.277;
      for(const d of [-1,1]){
        b.barra(cadeira,x*1.11,0,d*.284,x,.53,d*.249,.033,.048,raiz,noz,8);
        m.oval(cadeira,x*1.1,.056,d*.278,.043,.048,.043,bronze,ouro);
      }
      b.barra(cadeira,x,.536,-.259,x,1.532,-.33,.048,.034,raiz,noz);
      b.barra(cadeira,x,1.399,-.31,0,1.64,-.344,.043,.058,raiz,noz);
      b.barra(cadeira,x,.521,.167,x,.81,.171,.032,.04,raiz,noz);
      b.barra(cadeira,x,.778,-.258,x,.82,.263,.042,.048,raiz,noz);
      for(const y of [.87,1.47,1.56])m.oval(cadeira,x,y,-.325,.043,.037,.043,bronze,ouro);
      m.barra(cadeira,x*.79,1.381,-.232,0,1.56,-.275,.016,.009,bronze,ouro);
    }
    m.placa(cadeira,0,1.52,-.251,.094,.094,.031,bronze,ouro,0,0,.785);
    for(let i=0;i<4;i++)m.oval(cadeira,0,.872+i*.128,-.205,.019,.019,.013,bronze,ouro);
  }
  const lanterna=criarLanterna();
  lanterna.root.position.set(0,.914,0);
  grupo.add(lanterna.root);
  liberar.push(()=>lanterna.descartar());
  return {lanterna};
}
export default lugar('mesa','limbo',0,0,5,construir);
