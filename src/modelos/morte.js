// A Morte do roteiro §8.3. O corvo é outro ator, com encaixe próprio no ombro.
import * as T from 'three';
import { Oficina,junta } from './oficina.js';
import { montarPeca } from './peca.js';
import { rosto } from './moradores.js';
import { clamp, smooth } from '../util.js';

const tinta=0x211d34,cinza=0x69667c,prata=0xe9dff5,metal=0x917246,ouro=0xffdb84;
const pele=[0x966869,0xf4d5c1],cabelo=[0x534e67,0xc6becf];
const lados=[-1,1];

// Cada perfil é um anel de tecido com pregas e abertura variáveis.
function tecido(b,no,aneis,escuro,claro,ondas){
  const pts=[],idx=[],n=80;
  for(const [y,w,r,z,fenda,vinco] of aneis){
    const base=pts.length/3;
    for(let i=0;i<=n;i++){
      const a=fenda+(Math.PI-fenda)*2*i/n;
      const k=1+vinco*(Math.cos(ondas*a)+.42*Math.sin(a*3));
      pts.push(Math.sin(a)*w*k,y+vinco*.23*Math.sin(6*a),Math.cos(a)*r*k+z);
      const j=base+i;
      if(base && i)idx.push(j-n-2,j-n-1,j,j-n-2,j,j-1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  g.setIndex(idx);g.computeVertexNormals();
  b.somar(no,g,new T.Matrix4(),escuro,claro);
}

function relogio(no,m,areia){
  for(const s of lados){
    for(const j of [0,1]){
      const y=s*(.191+j*.026);
      m.barra(no,0,y-.011,0,0,y+.011,0,.135-j*.023,.135-j*.023,metal,ouro,24);
    }
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3,x=Math.sin(a)*.117,z=Math.cos(a)*.117;
      m.barra(no,x,0,z,x,s*.19,z,.007,.009,metal,ouro);
      m.oval(no,x,s*.153,z,.015,.019,.015,metal,ouro);
    }
  }
  const perfil=[[-.18,.05],[-.165,.083],[-.122,.097],[-.08,.081],[-.018,.017],[0,.012],
    [.018,.017],[.08,.081],[.122,.097],[.165,.083],[.18,.05]];
  const vidro=new T.Mesh(new T.LatheGeometry(perfil.map(([y,r])=>new T.Vector2(r,y)),24),
    new T.MeshStandardMaterial({color:0xc8e4ff,transparent:true,opacity:.23,roughness:.15,metalness:.26,depthWrite:false}));
  no.add(vidro);
  areia.barra(no,0,.014,0,0,.114,0,.008,.083,0xf4972b,0xffce59,18);
  areia.barra(no,0,-.161,0,0,-.104,0,.081,.009,0xffbc56,0xffdb88,18);
  areia.barra(no,0,-.126,0,0,.02,0,.003,.003,ouro);
  m.barra(no,0,-.018,0,0,.018,0,.024,.024,metal,ouro,14);
  return ()=>{vidro.geometry.dispose();vidro.material.dispose();};
}

function sustentar(b,no){
  b.oval(no,0,-.244,.009,.099,.038,.085,...pele);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.039;
    b.barra(no,x,-.255,.048,x,-.214,.111,.018,.013,...pele);
  }
}

function criar({escala=1,semente=0}={}){
  const root=new T.Group(), corpo=junta(root),capa=junta(corpo,0,0,-.01);
  const cabeca=junta(corpo,0,1.822),olhos=junta(cabeca,0,.159);
  const ampulheta=junta(corpo,-.406,1.465,.343);
  const peito=junta(corpo,0,1.59,.163),pouso=junta(corpo,.343,1.777,.035);
  root.name='A Morte';root.scale.setScalar(escala);pouso.name='pouso';
  const pano=new Oficina(),b=new Oficina(),m=new Oficina(),areia=new Oficina();
  const trajes=new T.MeshStandardMaterial({vertexColors:true,roughness:.76,side:T.DoubleSide});
  // Luz rasante nas fibras do manto. O padrão é ancorado na roupa.
  trajes.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec3 vTecido;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vTecido=position;');
    sh.fragmentShader='varying vec3 vTecido;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      float seda=pow(1.-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),3.);
      float dobra=sin(vTecido.y*210.+vTecido.x*13.);
      float fibra=sin(430.*vTecido.y+sin(42.*vTecido.x))*(1.-smoothstep(.001,.01,fwidth(vTecido.y)));
      outgoingLight=outgoingLight*(1.+.04*dobra+.064*fibra)+vec3(.061,.048,.106)*seda;
      #include <opaque_fragment>`);
  };
  const peleFosca=new T.MeshStandardMaterial({vertexColors:true,roughness:.64});
  const adornos=new T.MeshStandardMaterial({vertexColors:true,metalness:.64,roughness:.28});
  const lume=new T.MeshBasicMaterial({vertexColors:true});lume.color.setScalar(1.87);
  tecido(pano,corpo,[[.022,.55,.45,-.024,0,.086],[.53,.399,.35,-.019,0,.074],
    [1.09,.232,.197,0,0,.051],[1.32,.18,.152,0,0,.032],[1.59,.264,.186,0,0,.019],
    [1.718,.31,.156,0,0,.014],[1.796,.093,.109,0,0,0]],0x171427,0x544264,13);
  tecido(pano,capa,[[.035,.873,.72,-.31,.91,.123],[.46,.71,.6,-.233,.93,.111],
    [1.14,.476,.459,-.15,.93,.084],[1.59,.377,.281,-.043,.87,.044],
    [1.749,.355,.237,-.032,.21,.024],[1.854,.122,.153,0,.04,0]],0x252138,0xb7b6cc,11);
  b.barra(corpo,0,1.72,0,0,1.91,0,.077,.058,...pele,14);
  rosto(b,cabeca,olhos,pele,cabelo,false,false,false,false);
  pano.oval(cabeca,0,.154,-.071,.225,.255,.191,tinta,cinza,0,0,0,4);
  // Capuz desenhado em torno da abertura do rosto. A borda e o forro
  // usam seções iguais para que o brocado acompanhe a dobra.
  const arco=[];
  for(let j=0;j<=42;j++){
    const a=-2.53+j*5.06/42, x=.207*Math.sin(a),y=.152+.237*Math.cos(a);
    const z=.072+.066*Math.cos(a);
    arco.push(new T.Vector3(x,y,z));
  }
  function borda(oficina,r,d,cor,alta){
    const curva=new T.CatmullRomCurve3(arco);
    oficina.somar(cabeca,new T.TubeGeometry(curva,60,r,12,false),new T.Matrix4().makeTranslation(0,0,d),cor,alta);
  }
  borda(pano,.047,0,0x393346,0x8a8196);
  borda(m,.006,.046,metal,ouro);
  tecido(pano,corpo,[[1.64,.369,.221,-.008,.09,.03],[1.724,.339,.246,-.02,.03,.042],
    [1.814,.227,.181,-.019,.08,.028],[1.854,.138,.147,-.012,.09,.026]],0x383243,0x776a89,9);
  for(const d of lados){
    const elegante=[
      [0,1.604,.241],[d*.14,1.661,.231],[d*.238,1.731,.167],[d*.24,1.771,.102],
      [d*.19,1.83,.066],[d*.13,1.857,.034]];
    for(let j=0;j<2;j++){
      const pontos=elegante.map(([x,y,z])=>new T.Vector3(x,y-j*.017,z));
      m.somar(corpo,new T.TubeGeometry(new T.CatmullRomCurve3(pontos),26,.0047-j*.002,6,false),new T.Matrix4(),metal,ouro);
    }
  }
  m.oval(corpo,.343,1.747,.032,.092,.037,.106,metal,ouro);
  m.placa(cabeca,0,.362,.187,.045,.045,.021,metal,ouro,0,0,.785);
  for(const d of lados){
    const ombro=d*.283,cotovelo=d*.38;
    pano.oval(corpo,ombro,1.631,0,.143,.173,.16,tinta,cinza,0,0,d*.13,2);
    pano.barra(corpo,ombro,1.65,0,cotovelo,1.23,.065,.109,.131,0x292337,cinza,14);
    pano.oval(corpo,cotovelo,1.23,.065,.137,.131,.135,0x342b46,0x524861,0,0,0,2);
    const x=d<0?-.405:.27, y=d<0?1.207:.955,z=d<0?.325:.177;
    pano.barra(corpo,cotovelo,1.23,.064,x,y,z,.135,.095,tinta,cinza,12);
    m.barra(corpo,x,y,z,x,y+.024,z,.1,.101,metal,ouro,18);
    if(d===1){
      b.oval(corpo,x,.878,z,.052,.103,.037,...pele);
      for(let i=0;i<4;i++)b.barra(corpo,x+.022*i-.035,.858,z,x+.022*i-.035,.764,z+.028,.013,.009,...pele);
    }
    for(let j=0;j<7;j++){
      const t=j/7;
      m.oval(corpo,d*(.031+.269*t),1.62+.094*t*t,.217-.097*t*t,.016,.013,.014,metal,ouro);
    }
    for(let j=0;j<3;j++){
      b.oval(cabeca,d*(.138+j*.015),.066,.092-j*.019,.024,.184-j*.017,.031,cabelo[0],prata,0,0,d*.17,2);
    }
    m.barra(corpo,0,1.617,.216,d*.142,1.451,.173,.009,.009,metal,ouro);
    m.barra(corpo,d*.142,1.451,.173,d*.198,1.327,.118,.009,.009,metal,ouro);
    m.barra(corpo,d*.198,1.327,.118,0,1.259,.186,.015,.015,metal,ouro);
    m.barra(corpo,d*.023,1.235,.196,d*.153,.158,.418,.009,.018,metal,ouro);
  }
  m.placa(corpo,0,1.617,.235,.092,.092,.028,metal,ouro,0,0,.785);
  areia.placa(corpo,0,1.617,.253,.053,.053,.013,0xb599ed,prata,0,0,.785);
  for(let i=0;i<5;i++){
    const y=1.178-.166*i;
    m.placa(corpo,0,y,.205+i*.033,.033,.033,.014,metal,ouro,0,0,.785);
  }
  const antiga=junta(ampulheta);
  sustentar(b,ampulheta);
  const soltar=[relogio(antiga,m,areia),pano.montar(trajes),b.montar(peleFosca),m.montar(adornos),areia.montar(lume)];
  const luz=new T.PointLight(0xffb254,.39,1.43);
  luz.position.set(.058,.095,.055);
  ampulheta.add(luz);
  soltar.push(montarPeca(ampulheta,'ampulheta',[antiga],peca=>{
    peca.traverse(o=>{if(o.material?.name==='Cristal')o.material.depthWrite=false;});
  }));
  let olharGLB=null;
  soltar.push(montarPeca(cabeca,'capuz',cabeca.children.filter(o=>o.isMesh || o===olhos),peca=>{
    olharGLB=peca.getObjectByName('Olhos');
  }));
  const pontos={cabeca,peito,boca:junta(cabeca,0,.064,.14),pouso,ombro:pouso,ampulheta,
    mao_d:junta(ampulheta,0,-.241),mao_e:junta(corpo,.27,.878,.177)};
  const alvo=new T.Vector3();
  let t=semente*.031,clarao=0,removida=false;
  function animar(e,dt){
    t+=dt;
    const a=e.pose,olhar=a?.olhar;
    const resp=Math.sin(t*1.57),fala=a?.anim==='falar'?Math.sin(t*5.77):0;
    let giro=0,inclinar=.067;
    if(olhar){
      root.worldToLocal(alvo.copy(olhar));
      giro=clamp(Math.atan2(alvo.x,alvo.z),-.61,.61);
      inclinar=clamp(Math.atan2(1.99-alvo.y,Math.hypot(alvo.x,alvo.z)),-.18,.29);
    }
    const k=1-Math.exp(-dt*5.7);
    cabeca.rotation.y+=(giro-cabeca.rotation.y)*k;
    cabeca.rotation.x+=(inclinar+.031*fala+.012*resp-cabeca.rotation.x)*k;
    olhos.scale.y=.85-.81*smooth(.985,1,Math.cos(t*1.27));
    if(olharGLB){
      olharGLB.scale.y=1-.95*smooth(.985,1,Math.cos(t*1.27));
      olharGLB.position.y=.148*(1-olharGLB.scale.y);
    }
    corpo.position.y=.019+.014*resp;
    capa.rotation.y=.03*Math.sin(t*.87);
    capa.rotation.x=-.029+.019*Math.cos(t*1.13);
    luz.intensity=.39+.022*Math.sin(t*3);
    ampulheta.position.y=1.465+.014*resp+.007*fala;
    ampulheta.rotation.z=.028*Math.sin(t*1.26);
    if(clarao>0 && (clarao-=dt)<=0)trajes.emissive.setHex(0);
  }
  return {root,animar,pouso,
    ponto(nome,out){const no=pontos[nome];return no?.isObject3D?no.getWorldPosition(out):null;},
    piscar(r,g,b,t){clarao=t;trajes.emissive.setRGB(r,g,b);},
    descartar(){
      if(removida)return;
      removida=true;root.removeFromParent();
      for(const f of soltar)f();
      for(const m of [trajes,peleFosca,adornos,lume])m.dispose();
    }};
}
export default {id:'morte',criar};
