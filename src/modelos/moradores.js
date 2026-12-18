// O Diretor escolhe a ação de cada morador. Aqui só há aparência e pose.
import { Vector3 } from 'three';
import { Rig, makePose, setPose, JOINTS, SCALARS } from '../rig.js';
import { applyMasked, deathAnim, sampleKF, staggerAnim } from '../anim.js';
import { clamp, mulberry32, smooth, TAU } from '../util.js';
import { Oficina, junta } from './oficina.js';

const ouro=0xcd8635,brilho=0xffdf92,linho=0xffe5ba,couro=0x482720,mel=0x93512c;
const trajes=[
  [0x224457,0x468991,0xe4b753],[0x633044,0xab5250,0xf0b366],
  [0x29533d,0x6b8a45,0xf0994d],[0x493054,0x725589,0xeca661],
  [0x824120,0xc88941,0x2f5656],[0x2b3961,0x4a719d,0xffedb5]
];
const peles=[[0xb96643,0xffc894],[0x793d2c,0xd18153],[0x8b492e,0xe79869],[0x552821,0xaa6445]];
const cabelos=[[0x27191c,0x613721],[0x5c2416,0xb7572c],[0x36211e,0x72432e],[0x8e6843,0xddae6b]];
const queda=deathAnim(),dor=staggerAnim(),inteiro=[...JOINTS,...SCALARS],repouso=makePose();

export function rosto(b,c,olhos,pele,cabelo,crianca,barba,coque,ferreira){
  const [s,l]=pele,[fio,mecha]=cabelo;
  const castanho=0x331c1b;
  b.oval(c,0,.155,-.003,.146,.172,.14,s,l,0,0,0,3);
  b.oval(c,0,.094,.049,.119,.108,.103,s,l,0,0,0,3);
  b.oval(c,0,.121,.146,.019,.028,.021,s,l);
  b.oval(c,0,.078,.153,.022,.005,.004,0x672e25,0xab523a);
  for(const d of [-1,1])b.barra(c,.014*d,.078,.154,.035*d,.085,.147,.005,.002,0x7f3a27,0x802e1d);
  for(const lado of [-1,1]){
    b.oval(c,lado*.136,.127,-.002,.026,.043,.024,s,l);
    b.oval(c,lado*.142,.13,.017,.012,.021,.007,s);
    b.oval(c,lado*.076,.112,.122,.029,.013,.005,s,0xe38964,0,lado*.49);
    // A sobrancelha permanece no lugar ao piscar.
    const x=lado*.055;
    b.oval(c,x,.202,.135,.035,.007,.007,fio,mecha,0,lado*.31,lado*.06);
    b.oval(olhos,x,.004,.137,.033,.023,.012,castanho,0x492925,0,lado*.31);
    b.oval(olhos,x,0,.139,.031,.022,.012,0xe9b899,0xfff3d6,0,lado*.31);
    b.oval(olhos,x-lado*.002,0,.15,.016,.021,.007,crianca?0x4b8956:0xb17731,0x301619);
    b.oval(olhos,x-lado*.002,.003,.155,.01,.015,.005,0x201419);
    b.oval(olhos,x-.006,.011,.16,.005,.005,.002,0xfff9dd);
    if(ferreira||coque)b.oval(c,lado*.149,.089,.015,.013,.024,.015,ouro,brilho);
    if(crianca||ferreira)for(let k=0;k<3;k++){
      b.oval(c,lado*(.049+.012*k),.121+.005*(k%2),.143-.006*k,.003,.003,.003,0x90412b);
    }
    if(barba){
      b.oval(c,.037*lado,.086,.154,.052,.023,.027,fio,mecha,0,0,-lado*.25);
      for(let i=0;i<5;i++){
        const u=i/5;
        b.barra(c,lado*.119*(1-u),.097-.05*u,.069+u*.071,lado*.103*(1-u),.009-u*.089,.113+.016*u,.037,.011,mecha,fio);
      }
    }
  }
  b.oval(c,0,.21,-.048,.157,.166,.135,fio,mecha,0,0,0,2);
  for(let i=0;i<17;i++){
    const a=i*TAU/17,x=Math.sin(a),z=Math.cos(a);
    const alto=smooth(.24,.79,z),y=.14+.15*alto+.021*Math.sin(i*4.1);
    b.oval(c,x*.122,y,z*.123-.024,.049,.124-.046*alto,.057,fio,mecha,-.21*z,a,.29,1);
  }
  for(let i=0;i<4;i++)b.oval(c,-.095+.052*i,.279-.009*i,.101,.072,.039,.047,fio,mecha,.2,0,.41);
  if(coque||ferreira){
    b.oval(c,0,.284,-.157,.106,.111,.101,fio,mecha,0,0,0,2);
    b.barra(c,0,.236,-.118,0,.255,-.131,.097,.094,ouro,brilho);
  }
}

function roupa(rig,b,tons,pele,ferreira,crianca,saia){
  const {j}=rig,[s,l]=pele,[pano,claro,vivo]=tons,largura=ferreira?1.02:saia||crianca?.84:.93;
  b.oval(j.spine,0,.35,0,.248*largura,.255,.164,pano,claro,0,0,0,2);
  b.oval(j.spine,0,.123,0,.188*largura,.162,.142,pano,claro,0,0,0,2);
  b.barra(j.spine,0,.517,0,0,.687,0,.088,.072,s,l,12);
  b.oval(j.spine,0,.543,0,.195*largura,.055,.145,pano,vivo,0,0,0,2);
  b.oval(j.spine,0,.573,0,.147,.036,.114,vivo,linho);
  b.barra(j.hips,0,.022,0,0,.104,0,.206,.19,couro,mel,16);
  b.placa(j.hips,0,.062,.198,.115,.077,.023,ouro,brilho);
  b.placa(j.hips,0,.062,.214,.079,.042,.014,couro,mel);
  b.oval(j.hips,.204,.005,.034,.079,.104,.084,couro,mel);
  b.oval(j.hips,.207,.027,.103,.063,.044,.023,mel,0xcb8d58);
  b.oval(j.hips,.207,.004,.122,.012,.012,.009,ouro,brilho);
  if(saia){
    b.barra(j.hips,0,.047,0,0,-.79,0,.187,.359,claro,pano,18);
    // Fole da saia e faixa tecida à mão.
    for(let i=0;i<18;i++){
      const a=i*TAU/18,u=Math.cos(a),v=Math.sin(a);
      b.barra(j.hips,u*.161,-.061,v*.161,u*.338,-.716,v*.338,.023,.02,pano,claro,6);
    }
    for(let i=-4;i<=4;i++){
      const a=i*.22;
      b.placa(j.hips,Math.sin(a)*.349,-.65,Math.cos(a)*.349,.029,.029,.011,linho,vivo,0,a,.785);
    }
    for(let i=0;i<2;i++)b.barra(j.hips,0,-.75+i*.046,0,0,-.768+i*.046,0,.359-i*.01,.362-i*.01,vivo,linho,18);
    b.barra(j.spine,0,.175,0,0,0,0,.162,.179,couro,mel,12);
  }else b.barra(j.hips,0,.035,0,0,-.152,0,.194,.232,pano,claro,16);
  if(ferreira){
    b.placa(j.spine,0,.248,.151,.322,.392,.048,couro,mel);
    b.placa(j.hips,0,-.163,.213,.342,.35,.048,couro,mel,-.12);
    b.placa(j.hips,0,-.139,.251,.278,.18,.033,0x713c28,0xa15831,-.12);
    for(let k=0;k<5;k++)b.oval(j.hips,(k-2)*.055,-.066,.264,.008,.008,.007,ouro,brilho);
    b.placa(j.spine,0,.361,.18,.071,.071,.016,ouro,brilho,0,0,.785);
    b.placa(j.spine,0,.361,.191,.042,.042,.014,couro,mel,0,0,.785);
    b.barra(rig.handR,0,0,-.174,0,0,.279,.029,.031,couro,mel);
    b.placa(rig.handR,0,0,.236,.137,.279,.119,0x2b303d,0x8994a1);
    b.placa(rig.handR,0,.022,.236,.152,.058,.132,ouro,brilho);
  }else{
    for(let i=0;i<4;i++)b.oval(j.spine,0,.226+.071*i,.163,.013,.013,.014,ouro,brilho);
    b.barra(j.spine,.161,.533,.083,.04,.351,.178,.028,.025,mel,couro);
    b.barra(j.spine,.04,.351,.178,-.127,.036,.175,.025,.025,mel,couro);
    b.oval(j.spine,.079,.405,.169,.029,.029,.016,ouro,brilho);
    b.oval(j.hips,-.147,-.012,.133,.098,.086,.068,couro,mel);
    b.barra(j.hips,-.214,.034,.174,-.069,.034,.188,.028,.026,mel,0xc88941);
    b.oval(j.hips,-.145,.008,.203,.012,.011,.007,ouro,brilho);
  }
  for(const lado of [-1,1]){
    const k=lado>0?'L':'R',ombro=j['s'+k],ante=j['e'+k],mao=rig['hand'+k];
    ombro.position.x=lado*.26*largura;
    ombro.scale.set(largura,1,largura);
    b.oval(ombro,-lado*.017,-.061,0,.106,.149,.112,pano,claro,0,0,0,2);
    b.oval(j.spine,lado*.157*largura,.479,0,.126*largura,.085,.122,pano,claro,0,0,-lado*.19,2);
    for(let i=0;i<3;i++){
      const u=.154+i*.024;
      b.barra(ombro,0,-u,0,0,-u-.009,0,.106-i*.004,.106-i*.004,pano,vivo,12);
    }
    b.barra(ombro,0,-.157,0,0,-.292,0,.103,.072,claro,pano,12);
    b.barra(ombro,0,-.217,0,0,-.242,0,.096,.092,vivo,linho,12);
    b.barra(ante,0,0,0,0,-.269,0,.076,.054,l,s,12);
    b.oval(ante,0,-.015,0,.077,.084,.078,s,l);
    b.barra(ante,0,-.155,0,0,-.251,0,.068,.06,couro,mel,12);
    b.barra(ante,0,-.173,0,0,-.185,0,.071,.069,ouro,brilho,12);
    b.oval(mao,0,-.002,0,.059,.069,.061,s,l);
    for(let i=0;i<4;i++)b.oval(mao,-.029*lado,-.033,.04-i*.026,.027,.048,.017,s,l);
    b.oval(mao,-.043*lado,.001,.045,.023,.042,.03,s,l);
    if(ferreira){
      b.barra(j.spine,.117*lado,.427,.151,.165*lado,.546,.069,.028,.031,mel,couro);
      b.oval(j.spine,.117*lado,.407,.177,.013,.014,.011,ouro,brilho);
    }
    const perna=j['h'+k],joelho=j['k'+k],pe=j['f'+k];
    b.barra(perna,0,0,0,0,-.447,0,.113,.078,0x584445,0x352c38,10);
    b.oval(joelho,0,-.018,0,.081,.092,.085,0x392935,0x584445);
    b.barra(joelho,0,-.015,0,0,-.424,0,.081,.058,couro,mel,10);
    b.barra(joelho,0,-.331,0,0,-.377,0,.074,.072,0x2e2021,couro,12);
    b.placa(joelho,lado*.04,-.349,.061,.047,.031,.012,ouro,brilho,0,lado*.44);
    for(let i=0;i<3;i++)b.oval(joelho,0,-.166-i*.046,.077-i*.003,.008,.008,.012,ouro,brilho);
    b.barra(joelho,0,-.074,0,0,-.134,0,.102,.092,0x905839,0x532e23,12);
    b.oval(pe,0,.011,.065,.084,.068,.16,couro,mel,-.13,0,0,2);
    b.oval(pe,0,-.036,.065,.089,.025,.166,0x281c1b,couro,0,0,0,2);
  }
}

export function morador(id){
  const crianca=id==='tobias',ferreira=id==='hilda',saia=id==='aldea';
  function criar({semente=0,escala=1,variante=0}={}){
    const rng=mulberry32(semente*971+variante*143+216),fase=rng()*TAU;
    const rig=new Rig(crianca?'boy':ferreira?'smith':'fisher',{scale:escala*(crianca||ferreira?1:.91+rng()*.12)});
    // Reutiliza a hierarquia do Rig sem sobrepor a malha provisória.
    for(const parte of rig.parts)parte.removeFromParent();
    const {root,j,pose:p}=rig, b=new Oficina();
    root.name=id;
    const c=junta(j.head,0,.036),olhos=junta(c,0,.159,0);
    c.scale.setScalar(crianca?1.27:1);
    const pele=peles[crianca?0:ferreira?2:Math.floor(rng()*peles.length)];
    const tons=trajes[crianca?2:ferreira?1:saia?(semente%2===0?5:3):Math.floor(rng()*trajes.length)];
    const cabelo=cabelos[ferreira?1:crianca?2:saia?0:Math.floor(rng()*cabelos.length)];
    rosto(b,c,olhos,pele,cabelo,crianca,id==='aldeao'&&rng()<.66,saia,ferreira);
    roupa(rig,b,tons,pele,ferreira,crianca,saia);
    if(saia){
      b.oval(c,0,.299,-.026,.197,.148,.219,tons[0],linho,0,0,0,2);
      b.barra(c,0,.247,0,0,.31,0,.197,.202,tons[0],tons[1],24);
      for(let i=0;i<9;i++){
        const a=.27*(i-4);
        b.oval(c,.201*Math.sin(a),.278,.201*Math.cos(a),.007,.01,.007,ouro,brilho);
      }
    }
    if(ferreira){
      b.barra(c,0,.225,0,0,.266,0,.17,.164,tons[0],tons[2],20);
      b.oval(c,.146,.243,.07,.049,.044,.047,tons[0],tons[1]);
    }
    if(id==='aldeao'&&rng()<.63){
      b.barra(c,0,.235,0,0,.256,0,.254,.269,0x9a642f,0xe8b252,20);
      b.barra(c,0,.25,0,0,.42,0,.192,.16,0xae6929,0xefbd6c,16);
      b.barra(c,0,.25,0,0,.299,0,.198,.19,tons[0],tons[1],16);
    }
    if(crianca){
      // Raminhos no alforje de quem aprendeu com Aveline a reconhecer ervas.
      for(let i=-2;i<=2;i++){
        b.barra(j.hips,.208,.023,.062,.242+i*.031,.213,.091,.006,.003,0x447630,0x85a53d);
        b.oval(j.hips,.242+i*.031,.214,.094,.021,.053,.018,0x336635,0x9aad3a,0,0,-.41*i);
      }
    }
    const soltar=b.montar(rig.matCloth),alvo=new Vector3(),amostra=makePose();
    const pontos={cabeca:junta(c,0,.15,0),boca:junta(c,0,.08,.157),peito:junta(j.spine,0,.339,.148),mao_d:rig.handR,mao_e:rig.handL};
    function animar(e,dt){
      const {anim,t,dur,olhar}=e.pose;
      const correr=anim==='correr',mov=anim==='andar'||correr,baixo=anim==='cabecaBaixa'||anim==='cabeca_baixa';
      const ciclo=t*(correr?11.5:7.2)+fase,passo=mov?Math.sin(ciclo):0;
      const folego=Math.sin(t*2.5+fase),u=dur>0?clamp(t/dur,0,1):0;
      setPose(p,repouso);
      p.hy=mov?-.022-passo*passo*(correr?.127:.067):.004*folego;
      p.spine[0]=baixo?.19:correr?.18:.021*folego;
      p.spine[1]=.128*passo;p.hips[1]=-.103*passo;
      p.head[0]=baixo?.47:-.021*folego;p.head[1]=.06*Math.sin(t*.91+fase);
      if(olhar&&!baixo){
        root.worldToLocal(alvo.copy(olhar));
        p.head[1]=clamp(Math.atan2(alvo.x,alvo.z)-p.spine[1],-.62,.62);
        p.head[0]=clamp(Math.atan2(1.76-alvo.y,Math.hypot(alvo.x,alvo.z)),-.51,.47);
      }
      for(let s=-1;s<=1;s+=2){
        const ombro=s>0?p.sL:p.sR,ante=s>0?p.eL:p.eR;
        const coxa=s>0?p.hL:p.hR,joelho=s>0?p.kL:p.kR,pe=s>0?p.fL:p.fR;
        coxa[0]=s*passo*(correr?.81:.44);
        joelho[0]=mov?Math.max(0,-s*Math.cos(ciclo))*(correr?1.08:.57):0;
        pe[0]=-coxa[0]-.67*joelho[0];
        ombro[2]=s*(.155+.013*folego);ombro[0]=-s*passo*.37;
        ante[0]=correr?-.85:-.32;
      }
      if(ferreira){p.sR[2]=-.29;p.eR[0]=-.66+passo*.16;}
      if(anim==='falar'){p.eL[0]=-1.09+.22*Math.sin(t*5);p.sL[2]=.31;p.head[0]+=.047*Math.sin(t*5.6);}
      if(anim==='forjar'&&ferreira){
        const braco=Math.cos(t*5);
        p.sR[0]=-.56-.56*braco;p.eR[0]=-.8-.41*braco;p.spine[0]=.19-.14*braco;
      }
      if(anim==='morrer'||anim==='morto')applyMasked(p,sampleKF(amostra,queda,anim==='morto'?1:u),inteiro,1);
      if(anim==='cambalear'||anim==='atordoado')applyMasked(p,sampleKF(amostra,dor,anim==='atordoado'?.33:u),inteiro,1);
      olhos.scale.y=anim==='morto'?.035:1-.96*smooth(.989,1,Math.cos(t*1.47+fase));
      rig.apply(p);rig.update(dt);
    }
    return {root,animar,
      ponto(nome,out){const no=pontos[nome];return no?.isObject3D?no.getWorldPosition(out):null;},
      piscar(r,g,b,t=.12){rig.flash(r,g,b,t);rig.update(0);},
      descartar(){root.removeFromParent();soltar();rig.dispose();}
    };
  }
  return {id,criar};
}
