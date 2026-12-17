// O Rei-Lobo usa o ritmo de duas mãos do montante previsto no prólogo.
// A malha do machado é independente da arma que resolve alcance e dano.
import * as T from 'three';
import { humano } from './humano.js';
import { junta } from './oficina.js';

function machado(cabo,m,b){
  const aco=0x627083,ferro=0x242732,bronze=0x9b6339,prata=0xe0ebef;
  b.barra(cabo,0,0,-.364,0,0,1.17,.034,.043,0x42291e,0x845631,10);
  for(let i=0;i<12;i++){
    const z=-.29+i*.09;
    m.barra(cabo,0,0,z,0,0,z+.018,.043,.043,ferro,i%3?aco:bronze,10);
  }
  m.oval(cabo,0,0,-.378,.072,.072,.095,ferro,bronze);
  m.barra(cabo,0,0,.804,0,0,1.187,.061,.069,ferro,aco,10);
  m.barra(cabo,0,0,1.18,0,0,1.378,.065,.001,aco,prata,6);
  // Leito de aço escurecido e gume chanfrado. A coordenada X é a espessura.
  function lamina(forma,esp,cor,clara,bisel){
    const g=new T.ExtrudeGeometry(forma,{depth:esp,bevelSegments:1,bevelSize:bisel,bevelThickness:bisel,curveSegments:10});
    const mat=new T.Matrix4().set(0,0,1,-esp/2, 1,0,0,0, 0,1,0,0, 0,0,0,1);
    m.somar(cabo,g,mat,cor,clara);
  }
  const gume=new T.Shape();
  gume.moveTo(.375,.535);gume.quadraticCurveTo(.615,1,.329,1.363);
  gume.quadraticCurveTo(.376,.972,.375,.535);
  lamina(gume,.018,aco,prata,.008);
  const corpo=new T.Shape();
  corpo.moveTo(-.294,1.168);corpo.lineTo(-.084,1.016);corpo.lineTo(.085,1.002);
  corpo.bezierCurveTo(.29,.956,.368,.799,.383,.567);
  corpo.quadraticCurveTo(.515,1.017,.333,1.341);
  corpo.quadraticCurveTo(.202,1.159,.035,1.16);corpo.lineTo(-.114,1.134);
  corpo.lineTo(-.294,1.168);
  lamina(corpo,.066,ferro,aco,.016);
  for(const s of [-1,1]){
    m.placa(cabo,s*.057,.02,1.07,.031,.162,.166,0x48301e,bronze,.785);
    m.oval(cabo,s*.083,.02,1.066,.03,.05,.053,0x70221c,0xfa5929);
    for(let i=0;i<3;i++){
      const y=.198+i*.061;
      m.placa(cabo,.052*s,y,1.06,.01,.018,.084+i*.04,0xb44123,0xf78b3c,-.57);
    }
  }
}
function vestir({rig,eq,metal:m,tecido:b,j,pontos,sorte}){
  const sombra=0x353138,pelo=0x837267,osso=0xe1d3b9,ferro=0x242833,bronze=0xb4804a;
  eq.objs[0].visible=false;
  const cabo=junta(rig.wpnR);
  cabo.rotation.z=-.56;
  machado(cabo,m,b);
  pontos.arma=cabo;pontos.gume=junta(cabo,0,.464,1.02);
  // Juba em camadas, mandíbula de lobo e uma presa partida.
  for(const s of [-1,1]){
    const ombro=s<0?j.sR:j.sL,coxa=s<0?j.hR:j.hL;
    // Cada metade da sobreveste acompanha uma coxa para a joelheira não atravessar o tecido.
    b.placa(coxa,-.028*s,-.191,.141,.159,.373,.026,0x41151a,0x88222a,-.05,0,.03*s);
    m.placa(coxa,-.028*s,-.375,.158,.156,.016,.013,0x75512f,bronze);
    m.placa(coxa,.034*s,-.19,.164,.012,.357,.011,0x75512f,bronze);
    b.barra(coxa,-.033*s,-.123,.161,-.039*s,-.27,.17,.029,.001,osso,0x988171);
    for(let i=0;i<3;i++)m.oval(j.spine,.083*s,.118+i*.046,.123,.114,.034,.048,ferro,0x785447,0,.19*s,.17*s);
    for(let i=0;i<18;i++){
      const a=i*.32,x=.25+.109*Math.cos(a),z=.136*Math.sin(a);
      const y=.562+.041*sorte();
      b.barra(j.spine,s*x,y,z,s*(x+.09+.074*sorte()),y-.18*sorte(),z*1.72,.093,.004,sombra,i%3?pelo:0x51474a);
    }
    b.oval(j.spine,s*.147,.562,.043,.154,.087,.153,sombra,pelo,.22,0,.31*s);
    m.oval(ombro,.043*s,.063,.026,.155,.11,.168,ferro,0x6e727a);
    for(let i=-1;i<=1;i++){
      m.barra(ombro,s*.116,.112,.09*i,s*(.207+.047*(1-Math.abs(i))),.237,.148*i,.046,.002,ferro,0xa69e93);
    }
    for(let i=0;i<7;i++){
      const t=i/6;
      b.barra(j.spine,s*.199*t,.326+.195*t*t,.192,s*.225*t,.256+.143*t*t,.205,.024,.002,0x8f7763,osso);
    }
    b.barra(j.head,s*.109,.258,0,s*.174,.441,-.105,.084,.012,sombra,0x11131a,5);
    m.barra(j.head,s*.109,.261,.043,s*.156,.398,-.02,.062,.003,ferro,0x878482,4);
    m.oval(j.head,s*.079,.204,.147,.133,.034,.063,ferro,0x989c9e,0,.43*s,.26*s);
    m.oval(j.head,s*.062,.159,.171,.042,.012,.017,0xed2e13,0xffab41,0,.41*s,.29*s);
    m.barra(j.head,s*.126,.139,.122,s*.05,.052,.213,.057,.036,0x4a505c,0x8b8683,7);
    b.barra(j.head,s*.086,.092,.198,s*.082,s>0?-.014:.051,.219,.023,s>0?.002:.016,0x8f7d6c,osso);
    for(let i=0;i<3;i++)m.placa(j.head,s*.119,.066+i*.042,.119,.065,.018,.028,ferro,bronze,.18,.54*s,.29*s);
  }
  m.oval(j.head,0,.113,.19,.078,.054,.073,ferro,0x626776);
  m.oval(j.head,0,.136,.248,.051,.033,.023,0x15141b,ferro);
  m.placa(j.head,0,.247,.142,.075,.075,.034,ferro,bronze,0,0,.785);
  return {posar(e){
    const furia=e.pose.fase>=3;
    if(e.pose.anim==='parado'){
      j.hR.rotation.z-=.13;j.hL.rotation.z+=.13;
      j.fR.rotation.z+=.13;j.fL.rotation.z-=.13;
    }
    if(furia)rig.j.spine.rotation.x+=.096;
    cabo.rotation.z=-.56+(furia?.16:0);
  }};
}
export default humano('gorthak','rei_lobo','montante',vestir);
