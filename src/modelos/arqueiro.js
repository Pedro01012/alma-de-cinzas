import { humano } from './humano.js';
import { MeshBasicMaterial } from 'three';

function vestir({j,metal:m,tecido:b,eq,pontos,sorte}){
  const bronze=0xba7844,couro=0x462a24,vermelho=0x961e25;
  // Gargantilha em três voltas, fecho no lado da mão da corda.
  for(let i=0;i<3;i++)b.oval(j.spine,.019*i,.536+i*.03,.027,.236-i*.024,.064,.16,0x5e1421,vermelho,.1,.05,.12*(i-1));
  b.placa(j.spine,-.119,.441,.154,.09,.22,.023,0x61171c,vermelho,0,0,-.23);
  b.placa(j.spine,.015,.32,.145,.063,.495,.023,couro,0x875633,0,0,-.69);
  for(let i=-2;i<3;i++)m.oval(j.spine,.015+i*.059,.32+i*.071,.16,.009,.009,.006,bronze);
  m.oval(j.spine,-.114,.536,.179,.042,.044,.016,0x6f3824,0xe2b866);
  b.oval(j.head,0,.061,.105,.121,.062,.06,0x320e17,vermelho);
  for(let i=0;i<11;i++){
    const t=i*.26+.27;
    b.barra(j.head,.13*Math.cos(t),.12+.143*Math.sin(t),.091,.107*Math.cos(t),.119+.129*Math.sin(t),.115,.005,.004,bronze);
  }
  for(const s of [-1,1]){
    b.placa(j.hips,.066*s,-.084,.146,.116,.25,.034,0x391919,vermelho,0,0,s*.06);
    b.oval(j.spine,.17*s,.46,.005,.105,.121,.133,couro,0x764638);
    m.oval(j.spine,.192*s,.446,.104,.017,.017,.013,bronze);
    b.oval(j.head,s*.055,.154,.137,.066,.021,.029,0x15151b,0x262734,0,.22*s,.24*s);
  }
  for(let i=0;i<6;i++){
    const x=-.093-.013*i,z=-.145-.028*(i%3),h=.717+.09*sorte();
    b.barra(j.spine,-.059,.45,-.15,x,h,z,.006,.004,couro);
    b.placa(j.spine,x+.009,h-.048,z,.006,.086,.031,i%2?vermelho:0xcc9b73,0xffdeac,0,0,.22);
  }
  // Só a cor dos vértices desta instância muda. Preserva o Arco de Luar do jogador.
  eq.bow.traverse(o=>{
    if(!o.isMesh||!o.geometry.attributes.color)return;
    const c=o.geometry.attributes.color;
    for(let i=0;i<c.count;i++){
      const v=c.getZ(i);
      if(v>.27)c.setXYZ(i,v*.65,v*.19,v*.057);
    }
  });
  const corda=new MeshBasicMaterial({color:0xffb275});
  for(const o of eq.string)o.material=corda;
  pontos.arco=eq.bow;
  return {liberar(){corda.dispose();}};
}
export default humano('arqueiro','legiao_arqueiro','arco',vestir);
