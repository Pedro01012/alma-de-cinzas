// Lobo cinzento. O dorso é +Y, a frente é +Z e o chão coincide com a origem.
// O modelo recebe os tempos da entidade. Não tenta decidir alcance ou acerto.
import * as T from 'three';
import { clamp, mulberry32, smooth, TAU } from '../util.js';
import { Oficina, junta } from './oficina.js';

const preto=0x181b22, marfim=0xe5ddd0, sombra=0x343842;
const costas=[0x414957,0x514b48,0x303844], pelagem=[0x87929c,0x9e9286,0x66717b];

function criar({escala=1,semente=0,variante=0}={}) {
  const sorte=mulberry32(semente+731), v=Math.abs(variante|0)%3;
  const escuro=costas[v], pelo=pelagem[v], peito=0xc4c2b9;
  const root=new T.Group(), corpo=junta(root), pescoco=junta(corpo,0,.048,.425);
  root.name='Lobo cinzento';
  root.scale.setScalar(escala);
  const cranio=junta(pescoco,0,.186,.258), mandibula=junta(cranio,0,-.093,.053);
  const cauda=junta(corpo,0,.054,-.48), ponta=junta(cauda,0,-.205,-.358);
  const b=new Oficina(), garras=[], orelhas=[];
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,flatShading:true});
  // Quadril estreito, flanco recolhido, caixa torácica mais funda na frente.
  b.perfil(corpo,[[-.602,.007,.064,.079],[-.47,-.006,.202,.207],[-.31,.01,.193,.201],
    [-.12,.026,.164,.156],[.19,-.003,.222,.239],[.39,.026,.237,.292],[.55,.061,.188,.233],[.64,.112,.056,.11]],peito,escuro);
  b.perfil(corpo,[[-.53,.14,.073,.022],[-.43,.148,.16,.067],[-.13,.149,.129,.053],
    [.24,.203,.164,.083],[.42,.236,.141,.112],[.55,.221,.077,.05]],escuro,sombra);
  b.barra(pescoco,0,-.039,-.06,0,.184,.276,.257,.157,pelo,escuro,12);
  b.oval(pescoco,0,.004,.126,.184,.265,.136,v===2?0x898e93:peito,marfim,-.57);
  // A máscara clara sob os olhos segue as maçãs do rosto.
  b.oval(cranio,0,0,.012,.179,.173,.197,pelo,escuro);
  b.perfil(cranio,[[.034,-.026,.129,.098],[.15,-.037,.118,.074],[.268,-.054,.083,.057],[.301,-.054,.071,.049]],marfim,pelo);
  b.oval(cranio,0,-.032,.301,.078,.047,.049,preto,0x2c3036);
  b.oval(mandibula,0,-.034,.132,.084,.041,.131,peito,marfim);
  b.oval(mandibula,0,-.012,.14,.086,.025,.133,preto,0x44242b);
  b.oval(mandibula,0,.002,.148,.05,.011,.098,0x8d3f4b);
  for(const s of [-1,1]) {
    const o=junta(cranio,s*.100,.101,-.041);
    orelhas.push(o);
    b.barra(o,0,-.013,0,.035*s,.189,-.026,.083,.007,escuro,preto,5);
    b.barra(o,0,.013,.037,.032*s,.164,-.006,.049,.002,0x96696e,0x4c323c,4);
    b.oval(cranio,s*.108,-.059,.086,.08,.074,.096,peito,marfim,0,.34*s);
    b.oval(cranio,s*.092,.013,.14,.065,.034,.039,preto,preto,0,.44*s,.26*s);
    b.oval(cranio,s*.093,.013,.163,.035,.021,.023,0xd86511,0xffd661,0,.49*s,.24*s);
    b.oval(cranio,s*.096,.014,.181,.009,.018,.008,preto);
    b.oval(cranio,s*.09,.022,.19,.004,.004,.004,0xfff9bf);
    b.oval(cranio,s*.1,.052,.127,.076,.021,.039,escuro,pelo,0,.58*s,.31*s);
    b.barra(cranio,s*.064,-.086,.252,s*.063,-.14,.243,.014,.001,marfim);
    for(let i=0;i<4;i++)b.barra(cranio,s*.12,-.012+i*.021,.06,s*(.20+.017*i),-.144+i*.041,-.023*i,.062,.003,i<2?peito:pelo);
    for(let i=0;i<12;i++){
      const t=i/11, y=.16*t, z=.16*t;
      b.barra(pescoco,s*.127,y,z,s*(.245+.035*sorte()),y-.105,z-.153,.085,.004,t>.57?escuro:pelo,t>.55?pelo:peito);
    }
    for(let i=0;i<7;i++){
      const x=.033*i, y=.199-.042*i;
      b.barra(pescoco,s*x*.68,y-.078,.151,s*x,y-.25,.153,.062,.002,peito,marfim);
    }
    for(let i=0;i<8;i++) {
      const z=-.43+i*.106;
      b.barra(corpo,s*.094,.106,z,s*(.177+.024*sorte()),.024+sorte()*.055,z-.134,.071,.002,escuro,pelo);
    }
    for(const frente of [true,false]) {
      const z=frente?.375:-.394, a=junta(corpo,.148*s,-.018,z), meio=junta(a,0,-.35,0);
      const pata=junta(meio,0,-.37,0);
      garras.push({a,meio,pata,frente,s});
      b.oval(a,0,-.076,0,.102,.238,frente?.126:.165,pelo,escuro);
      b.barra(a,0,-.148,0,0,-.35,0,.098,.054,pelo,peito);
      b.oval(meio,0,0,0,.06,.069,.065,pelo);
      b.barra(meio,0,0,0,0,-.369,0,.058,.034,pelo,marfim);
      b.oval(pata,0,-.008,.031,.069,.056,.096,peito,marfim);
      for(let i=-1;i<=1;i++) {
        b.oval(pata,i*.041,-.029,.086,.028,.032,.052,pelo,peito);
        b.oval(pata,i*.041,-.035,.131,.009,.01,.018,preto);
      }
    }
  }
  b.barra(cauda,0,0,0,0,-.21,-.37,.065,.124,escuro,pelo);
  b.barra(ponta,0,0,0,0,-.158,-.236,.123,.081,pelo,escuro);
  b.barra(ponta,0,-.146,-.217,0,-.183,-.397,.081,.002,escuro,preto);
  for(let i=0;i<12;i++) {
    const t=i/12;
    b.barra(ponta,0,-t*.14,-t*.18,.08*Math.sin(i*2.4),-.187-t*.05,-.16-t*.18,.061,.003,pelo,escuro);
  }
  const liberar=b.montar(mat);
  const pontos={cabeca:cranio,boca:junta(cranio,0,-.09,.28),peito:pescoco,cauda:junta(ponta,0,-.183,-.397),
    pata_d:garras[0].pata,pata_e:garras[2].pata};
  const alvo=new T.Vector3();
  const atraso=sorte()*TAU;
  let brilho=0, duracao=1;
  const cor=new T.Color();
  function animar(e,dt) {
    const pose=e.pose, anim=pose.anim, t=anim==='morto'?0:pose.t, u=pose.dur>0?clamp(t/pose.dur,0,1):0;
    const fim=anim==='morto'?1:anim==='morrer'?smooth(.02,.88,u):0;
    const correr=anim==='correr', andar=anim==='andar', mov=correr||andar;
    const ciclo=t*(correr?2.57:1.41), onda=Math.sin(ciclo*TAU);
    const recuo=anim==='preparar'?smooth(0,1,u):anim==='golpe'?1-smooth(0,.39,u):0;
    const bote=anim==='golpe'?Math.sin(u*Math.PI):0;
    const uivo=anim==='uivar'?(pose.dur?Math.sin(u*Math.PI):1):0;
    const dor=anim==='cambalear'?Math.sin(u*Math.PI):anim==='atordoado'?.73:0;
    const folego=.007*Math.sin(3.1*t+atraso)*(1-fim);
    corpo.position.set(.075*fim,.713+folego+(correr?.041:andar?.015:0)*onda-.122*recuo+.067*bote-.105*dor-.435*fim,.157*bote-.091*recuo);
    corpo.rotation.set(.09*recuo-.088*bote+.11*dor,.035*onda*(mov?1:0),-1.54*fim);
    pescoco.rotation.x=.12+recuo*.41+bote*.18-uivo*.92+dor*.31+fim*.38+folego*3;
    let giro=0, elevacao=0;
    if(pose.olhar && !fim) {
      alvo.copy(pose.olhar);
      root.worldToLocal(alvo);
      giro=clamp(Math.atan2(alvo.x,alvo.z-.6),-.71,.71);
      elevacao=clamp(Math.atan2(.95-alvo.y,Math.hypot(alvo.x,alvo.z-.6)),-.4,.36);
    }
    cranio.rotation.set(elevacao-.1-.43*uivo,giro,dor*.31);
    mandibula.rotation.x=.048+.21*recuo+.57*bote+.48*uivo+(correr?.19:0)+fim*.085;
    for(let i=0;i<2;i++)orelhas[i].rotation.x=-.66*recuo-.5*dor+.088*Math.sin(4*t+atraso+2*i)*(1-fim);
    cauda.rotation.set(-.16+.066*Math.sin(4*t+atraso)*(1-fim)+.37*recuo,.21*Math.sin(t*3.1+atraso)*(1-fim),0);
    ponta.rotation.y=.18*Math.sin(t*3.1+atraso+.78)*(1-fim);
    // Dos pontos de contato à articulação intermediária por cinemática inversa.
    for(let i=0;i<4;i++) {
      const {a,meio,pata,frente,s}=garras[i];
      const fase=(ciclo+(s<0?0:correr?.14:.5)+(frente?0:correr?.54:.5))%1;
      const apoio=correr?.41:.62, passo=fase<apoio?fase/apoio:1-(fase-apoio)/(1-apoio);
      const sobe=mov&&fase>apoio?Math.sin(Math.PI*passo)*(correr?.19:.109):0;
      const z=(mov?(.5-passo)*(correr?.52:.32):0)+(frente?.031:-.052)+(frente?.22:-.16)*bote;
      const inclinacao=corpo.rotation.x;
      const y=(corpo.position.y-.061-sobe-(a.position.z+z)*Math.sin(inclinacao))/Math.cos(inclinacao)-.018;
      const d=clamp(Math.hypot(y,z),.206,.719);
      const ang=-Math.atan2(z,y)+(frente?1:-1)*Math.acos(clamp((d*d-.0144)/(.7*d),-1,1));
      a.rotation.x=ang;
      meio.rotation.x=-Math.atan2(z+.35*Math.sin(ang),y-.35*Math.cos(ang))-ang;
      pata.rotation.x=-ang-meio.rotation.x-inclinacao+.19*sobe;
    }
    if(brilho>0) {
      brilho=Math.max(0,brilho-dt);
      mat.emissive.copy(cor).multiplyScalar(brilho/duracao);
    }
  }
  animar({pose:{anim:'parado',t:0}},0);
  return {root,animar,
    piscar(r,g,b,t=.12){cor.setRGB(r,g,b);brilho=duracao=Math.max(.001,t);mat.emissive.copy(cor);},
    ponto(nome,out){const no=pontos[nome];return no?.isObject3D?no.getWorldPosition(out):null;},
    descartar(){root.removeFromParent();liberar();mat.dispose();}
  };
}
export default {id:'lobo',criar};
