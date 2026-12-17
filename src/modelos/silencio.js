// Silêncio, o corvo da Morte. A raiz é o ponto de pouso no ombro ou na Lanterna.
// O diretor de cena controla o deslocamento e o eventual grasnido.
import * as T from 'three';
import { clamp, mulberry32, smooth, TAU } from '../util.js';
import { junta, Oficina } from './oficina.js';

const pena=0x191929,breu=0x0a0c15,azul=0x354769,lilas=0x454061,garra=0x333035;

function criar({escala=1,semente=0}={}){
  const root=new T.Group(),corpo=junta(root),cabeca=junta(corpo,0,.104,.112);
  const bico=junta(cabeca,0,-.017,.056),cauda=junta(corpo,0,-.004,-.129);
  root.name='Silêncio';root.scale.setScalar(escala);
  const sorte=mulberry32(semente+192), fase=sorte()*TAU;
  const b=new Oficina(),asas=[],pernas=[];
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.61,metalness:.13});
  b.perfil(corpo,[[-.194,-.015,.022,.032],[-.13,-.014,.069,.064],[-.037,-.003,.088,.092],
    [.053,.015,.094,.111],[.111,.03,.074,.096],[.151,.055,.032,.054]],breu,azul);
  b.oval(cabeca,0,.012,0,.071,.076,.088,pena,0x384362);
  // Bico com a ponta recurvada e a mandíbula inferior móvel.
  b.perfil(cabeca,[[.039,.001,.05,.031],[.078,.001,.035,.029],[.129,-.003,.017,.016],
    [.153,-.011,.008,.009],[.157,-.02,.002,.003]],breu,0x3b3a40,8);
  b.perfil(bico,[[0,-.006,.036,.018],[.046,-.003,.027,.012],[.096,.002,.002,.002]],breu,0x272832,8);
  for(let i=-4;i<=4;i++){
    b.barra(cauda,0,0,0,i*.021,-.051,-.261+.014*Math.abs(i),.036,.014,breu,i%2?azul:pena,5);
  }
  for(const s of [-1,1]){
    b.oval(cabeca,s*.059,.019,.032,.018,.018,.016,breu);
    b.oval(cabeca,s*.068,.02,.038,.01,.01,.009,0x86521a,0xf1c36f);
    b.oval(cabeca,s*.073,.021,.04,.006,.007,.006,breu);
    b.oval(cabeca,s*.077,.024,.043,.002,.002,.002,0xffeccc);
    b.oval(cabeca,s*.023,.009,.096,.004,.003,.011,breu,breu,0,-.43*s);
    for(let i=0;i<9;i++){
      const u=i/9;
      b.barra(cabeca,s*.048*u,-.032,.033,s*.068*u,-.099-sorte()*.037,.041-.055*u,.02,.001,pena,i%2?lilas:azul);
    }
    const asa=junta(corpo,s*.057,.036,.054),ponta=junta(asa,s*.25,.006,-.021);
    asas.push({asa,ponta,s});
    b.oval(asa,.111*s,0,-.021,.171,.055,.083,breu,azul);
    for(let i=0;i<10;i++){
      const t=i/9,x=s*(.037+.218*t);
      b.barra(asa,x,0,-.02,x+s*.071,-.019,-.206+.029*t,.034,.013,breu,i%2?azul:pena,6);
      b.barra(asa,x,.029,-.004,x+s*.046,.012,-.125,.031,.006,pena,i%2?lilas:azul,5);
    }
    for(let i=0;i<10;i++){
      const t=i/9;
      b.barra(ponta,.007*s,.007,.015-.094*t,s*(.349-.176*t*t),-.041-.028*t,
        -.007-.254*t,.032,.008,breu,i%2?0x25283d:azul,6);
      b.barra(ponta,.013*s,.018,.027-.09*t,s*(.18-.08*t*t),.007,-.008-.158*t,.026,.007,pena,i%2?azul:lilas,5);
    }
    for(let i=0;i<4;i++){
      const x=s*(.088+.046*i);
      b.oval(asa,x,.033,.034,.096,.022,.033,pena,i%2?lilas:azul,0,-s*.12,-s*.12);
    }
    const perna=junta(corpo,.043*s,-.049,.007),pe=junta(perna,0,-.122,.005);
    pernas.push({perna,pe,s});
    b.oval(perna,0,-.014,0,.028,.049,.036,breu,pena,.25);
    b.barra(perna,0,0,.003,0,-.06,-.026,.017,.009,pena,garra);
    b.barra(perna,0,-.06,-.026,0,-.122,.005,.009,.006,garra,breu);
    for(let i=-1;i<=1;i++){
      b.barra(pe,0,0,0,i*.026,-.003,.052,.007,.004,garra,breu);
      b.barra(pe,i*.026,-.003,.052,i*.027,-.01,.058,.004,.001,breu);
    }
    b.barra(pe,0,0,0,0,-.008,-.031,.007,.002,garra,breu);
  }
  const liberar=b.montar(material);
  const pontos={cabeca,peito:corpo,boca:junta(cabeca,0,-.021,.155),cauda:junta(cauda,0,-.051,-.261),
    pata_d:pernas[0].pe,pata_e:pernas[1].pe};
  const alvo=new T.Vector3(),cor=new T.Color();
  let brilho=0,tempo=1;
  function animar(e,dt){
    const {anim,dur,olhar}=e.pose,t=anim==='morto'?0:e.pose.t,u=dur>0?clamp(t/dur,0,1):0;
    const queda=anim==='morto'?1:anim==='morrer'?smooth(0,.83,u):0;
    const voo=anim==='voar'||anim==='correr'?1:anim==='pousar'?1-smooth(.13,.95,u):0;
    const ciclo=TAU*t*3.6, batida=Math.sin(ciclo)*voo;
    const passo=anim==='andar'?Math.sin(t*14):0;
    corpo.position.y=.181+.025*batida-.087*queda+.004*Math.abs(passo);
    corpo.rotation.set(.23*voo-.31*queda,0,queda*1.55);
    let giro=.22*Math.sin(t*2.1+fase),altura=.032*Math.sin(t*2.6+fase);
    if(olhar){
      root.worldToLocal(alvo.copy(olhar));
      giro=clamp(Math.atan2(alvo.x,alvo.z-.106),-1.2,1.2);
      altura=clamp(Math.atan2(.28-alvo.y,Math.hypot(alvo.x,alvo.z-.106)),-.59,.7);
    }
    cabeca.rotation.set((altura-.17*voo)*(1-queda),giro*(1-queda),anim==='observar'?.48:.046*(1-queda));
    bico.rotation.x=anim==='grasnar'?.38*Math.sin(Math.PI*u):0;
    cauda.rotation.x=.09*batida-.21*voo;
    for(let i=0;i<2;i++){
      const {asa,ponta,s}=asas[i],{perna,pe}=pernas[i];
      asa.rotation.set(-.24*(1-voo),s*(1.44-1.31*voo),s*(.88*batida-.26*(1-voo)),'YZX');
      asa.scale.set(.51+.49*voo,1,.41+.59*voo);
      ponta.rotation.z=s*(.38*Math.sin(ciclo-.89)*voo-.05*(1-voo));
      perna.rotation.x=1.1*voo+.31*s*passo;
      pe.rotation.x=-.13*voo-.31*s*passo;
      perna.position.y=-.049+.031*Math.max(0,s*passo);
    }
    if(brilho>0){brilho=Math.max(0,brilho-dt);material.emissive.copy(cor).multiplyScalar(brilho/tempo);}
  }
  animar({pose:{anim:'parado',t:0}},0);
  return {root,animar,
    piscar(r,g,b,t=.12){cor.setRGB(r,g,b);brilho=tempo=Math.max(.001,t);material.emissive.copy(cor);},
    ponto(nome,out){const no=pontos[nome];return no?.isObject3D?no.getWorldPosition(out):null;},
    descartar(){root.removeFromParent();liberar();material.dispose();}
  };
}
export default {id:'silencio',criar};
