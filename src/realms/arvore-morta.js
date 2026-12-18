// A clareira do Eremita fica no fim de uma picada que sai da estrada da fortaleza.
import * as T from 'three';
import { mulberry32 } from '../util.js';
import { Construcao, luz } from './construcao.js';
import { PEDRA, TABUA, PALHA, CAL, CASCA } from './superficies.js';
import { petalas, touceira } from './margens.js';

export const TRILHA=[[10,-100],[-32,-106],[-66,-107],[-104,-141],[-145,-147],
  [-192,-183],[-232,-185],[-270,-205],[-289,-222],[-300,-250]];
const viga=0x69402a, pedra=0x9e9176, palha=0xba893d, cal=0xf3d49d, ferro=0x332930;
const materiais=new Map([[viga,TABUA],[pedra,PEDRA],[palha,PALHA],[cal,CAL]]);
const mel=luz(0xffac44,3.6), volta=Math.PI*2;
const flores=[0xbb71e6,0xdfa2ff,0xfff0ff], trigo=[0xffac32,0xffdf72,0xfff1aa];

// Anéis perpendiculares à curva. A casca afina com o ramo, com sulcos que
// espiralam de uma seção para a seguinte. A costura de UV fica no mesmo raio.
function ramo(p,nos,cor=0x544138){
  const eixo=new T.CatmullRomCurve3(nos.map(([x,y,z])=>new T.Vector3(x,y,z)));
  const n=(nos.length-1)*(nos[0][3]<.1?1:p.perto?4:2);
  const lados=nos[0][3]<.1?5:nos[0][3]>.8?(p.perto?32:16):(p.perto?10:6);
  const {normals,binormals}=eixo.computeFrenetFrames(n,false);
  const lote=p.opaco, tinta=new T.Color(cor), ponto=new T.Vector3();
  const compr=eixo.getLength(), base=lote.pos.length/3;
  for(let i=0;i<=n;i++){
    const t=i/n, centro=eixo.getPointAt(t);
    const u=eixo.getUtoTmapping(t)*(nos.length-1), k=Math.min(nos.length-2,Math.floor(u));
    const r=T.MathUtils.lerp(nos[k][3],nos[k+1][3],u-k);
    for(let j=0;j<=lados;j++){
      const a=volta*j/lados, ang=a+t*.93;
      const sulco=Math.sin(a*3+t*4)*.08+Math.cos(a*7+t*3)*.075+.037*Math.sin(12*a+t*9);
      ponto.copy(centro).addScaledVector(normals[i],Math.cos(ang)*r*(1+sulco))
        .addScaledVector(binormals[i],Math.sin(ang)*r*(1+sulco)).applyMatrix4(p.origem);
      const l=(1+sulco*.84)*(.49+.51*Math.min(1,Math.max(0,centro.y*.6)));
      lote.pos.push(ponto.x,ponto.y,ponto.z);
      lote.cor.push(tinta.r*l,tinta.g*l,tinta.b*l);
      lote.sup.push(t*compr,a*nos[0][3]*.65,CASCA);
      if(i<n && j<lados){
        const b=base+i*(lados+1)+j, c=b+lados+1;
        lote.idx.push(b,b+1,c,c,b+1,c+1);
      }
    }
  }
}

function lampiao(p,x,y,z,queda){
  const h=y-queda;
  p.viga(x,y,z,x,h+.23,z,.027,ferro);
  p.cilindro(x,h,z,.149,.4,mel,.149,0,6);
  p.cilindro(x,h+.27,z,.237,.16,ferro,.06,0,6);
  p.cilindro(x,h-.235,z,.145,.09,ferro,.198,0,6);
  if(p.perto)for(let j=0;j<6;j++){
    const a=j*volta/6;
    p.caixa(x+.15*Math.cos(a),h,z+.15*Math.sin(a),.024,.49,.024,ferro);
  }
  p.ponto(x,h,z,0xffa039,3.9,5,true);
}

// As bifurcações finas só aparecem no setor de maior detalhe.
// O vetor herdado preserva o gesto do ramo principal em cada extremidade.
function ramificar(p,origem,vetor,raio,n,sorte){
  const meio=origem.clone().addScaledVector(vetor,.54);
  meio.x+=vetor.length()*(sorte()-.5)*.28;
  meio.z+=vetor.length()*(sorte()-.5)*.32;
  const fim=origem.clone().add(vetor);
  ramo(p,[[...origem,raio],[...meio,raio*.74],[...fim,n?raio*.51:.004]],0x493d38);
  if(!n)return;
  const k=vetor.length();
  for(const lado of [-1,1]){
    const a=sorte()*volta;
    const ramoFilho=new T.Vector3(Math.sin(a),sorte()*.82-.22,Math.cos(a));
    ramoFilho.multiplyScalar(k*(lado<0?.46:.79)).add(vetor).normalize()
      .multiplyScalar(k*(.53+sorte()*.34));
    ramificar(p,lado<0?fim:meio,ramoFilho,raio*.57,n-1,sorte);
  }
}

function arvore(p){
  const sorte=mulberry32(73162), raiz=mulberry32(824);
  p.colisor(0,0,3.35,3.2);
  ramo(p,[[0,-.6,0,2.5],[0,1,0,1.88],[-.6,4,.12,1.43],[.54,7,-.3,1.12],
    [.15,10,.52,.76],[1.6,13,0,.53],[1.15,16,-.1,.27],[2.1,18,.6,.16],[1.9,20,.5,.017]]);
  ramo(p,[[0,4.2,0,1.1],[-2.8,6.6,.5,.88],[-3.5,9,.8,.6],[-6.4,10.8,.4,.38],
    [-7.1,14,-.1,.22],[-9.5,16,0,.04]]);
  ramo(p,[[.3,6,0,.93],[3.3,7.9,1,.75],[6.45,8.5,2,.54],[8,11,1.9,.36],
    [11,12,2.5,.21],[12.8,14,2,.03]]);
  ramo(p,[[1,12.7,0,.43],[-1.6,14,.45,.35],[-2.1,16,1,.25],[-4,17.5,1.1,.15],[-4.5,20,1,.02]]);
  ramo(p,[[-3.3,8.4,.8,.49],[-5.5,8.9,3.3,.36],[-8,8.8,3.8,.18],[-10.5,10.4,4.6,.02]]);
  ramo(p,[[.6,9.7,0,.61],[3.4,11.9,-2,.39],[6.5,13,-3,.25],[6.3,16,-2.9,.15],[8,18,-2,.02]]);
  for(const [x,y,z,r,a] of [[-6.2,10.8,.4,.27,3],[-7,13.5,.1,.19,-.7],[1.2,15.9,-.1,.18,1.4],
    [-2.2,16,.9,.19,1.76],[6.4,13,-3,.19,-.5],[10.9,12,2.5,.19,1.7],[7.9,10.8,2,.22,2.6],
    [-7.9,8.8,3.8,.16,2.2],[3.2,8,1,.34,1.2],[-.4,3.2,.2,.53,-1.6],[-3.4,8.7,.8,.3,-1.2]]){
    p.local(x,y,z,a,()=>{
      ramo(p,[[0,0,0,r],[1.5,.8,0,r*.7],[2.25,2.5,.2,r*.42],[3.6,3.4,-.5,.015]]);
      ramo(p,[[1.5,.8,0,r*.59],[2.9,.76,.4,r*.32],[4.2,1.56,.12,.012]]);
      if(p.perto)ramo(p,[[2.24,2.46,.2,.082],[2,3.5,.55,.055],[2.35,4,.8,.01]]);
    });
  }
  if(p.perto)for(const [x,y,z] of [[1.9,19.1,.49],[-4.15,18.3,1],[7,17,-2.36],[-8,14.9,-.11],[11.8,12.7,2.34]]){
    for(const s of [-1,1])p.local(x,y,z,s*(sorte()+1),()=>{
      ramo(p,[[0,0,0,.113],[.67,.86,0,.084],[1.86,1.52,.18,.051],[2.43,2.6,.38,.009]]);
      ramo(p,[[1.75,1.48,.18,.051],[2.35,1.66,.1,.031],[3.38,1.85,.28,.008]]);
    });
  }
  if(p.perto){
    const galhos=mulberry32(17611);
    for(const [x,y,z] of [[1.9,20,.5],[-9.5,16,0],[12.8,14,2],[-4.5,20,1],
      [-10.5,10.4,4.6],[8,18,-2],[-7.1,14,-.1],[11,12,2.5],[8,11,1.9],
      [1.15,16,-.1],[-2.1,16,1],[-6.4,10.8,.4],[6.5,13,-3],[1.6,13,0]]){
      for(let i=0;i<3;i++){
        const a=galhos()*volta;
        const v=new T.Vector3(Math.cos(a)*1.63,galhos()*1.94-.42,Math.sin(a)*1.52);
        ramificar(p,new T.Vector3(x,y,z),v,.074,4,galhos);
      }
    }
  }
  for(let i=0;i<12;i++){
    const a=i*volta/12, d=3.9+raiz()*2.6;
    p.local(0,0,0,a,()=>{
      ramo(p,[[.6,1.9,.1,.88],[1.7,1,0,.68],[2.7,.41,.48,.47],[d-.4,.11,.32,.25],[d+.68,-.19,-.2,.06]]);
      if(p.perto){
        ramo(p,[[2.66,.52,.46,.27],[3.25,.3,-.24,.17],[4.68,-.05,-.58,.03]],0x563933);
        for(let j=0;j<6;j++){
          const x=1.75+sorte()*1.7;
          p.rocha(x,2.29-x*.47,.28,.52,.26,.39,j%2?0x748038:0x55622b,j);
        }
      }
    });
  }
  // Orelhas-de-pau em degraus no tronco.
  if(p.perto)for(let i=0;i<16;i++){
    const a=.08*i+.23, x=-.44+Math.cos(a)*1.46,z=.18+Math.sin(a)*1.46;
    p.rocha(x,2+i*.14,z,.43,.13,.42,0xd18a45,a);
    p.rocha(x,1.97+i*.14,z,.45,.067,.44,0xf4d38d,a);
  }
  for(const a of [[-5.5,8.9,3.3,3.8],[-7.9,8.8,3.8,1.87],[6.45,8.5,2,4.89],
    [4.1,8.2,1.3,2.7],[8,11,1.9,3.63],[-3.5,9,.8,2.6]])lampiao(p,...a);
}

function abrigo(p){
  p.colisor(0,0,5.8,4.8);
  p.caixa(0,.36,0,5.92,1,4.86,pedra);
  p.caixa(0,1.7,0,5.72,1.94,4.72,cal);
  p.oitao(0,2.66,0,5.73,2.57,4.72,cal);
  for(const s of [-1,1]){
    p.caixa(s*1.66,3.75,0,4.51,.35,6.25,palha,-s*.735);
    p.viga(s*3.43,2.28,3.1,-s*.36,5.67,3.1,.19,viga);
    p.viga(s*2.72,2.66,2.43,0,5.12,2.43,.17,viga);
    p.caixa(s*2.83,2.47,0,.21,.22,6.4,viga);
    for(const z of [-2.36,0,2.36])p.caixa(s*2.82,1.33,z,.24,2.8,.24,viga);
    p.caixa(s*2.86,1.1,0,.18,.19,4.75,viga);
    p.viga(s*2.74,1.5,2.43,s*1.94,2.6,2.43,.13,viga);
    p.viga(s*2.75,1.3,.04,s*2.75,2.6,1.32,.15,viga);
    p.caixa(s*.74,1.4,2.43,.18,2.8,.22,viga);
    p.caixa(s*1.71,1.69,2.42,1.04,1.22,.14,viga);
    p.caixa(s*1.71,1.69,2.51,.87,1.01,.06,mel);
    for(let j=-1;j<=1;j++){
      p.caixa(s*1.71+.22*j,1.69,2.56,.04,1,.05,viga);
      p.caixa(s*1.71,1.69+.25*j,2.56,.92,.04,.05,viga);
    }
    p.caixa(s*1.71,1.07,2.65,1.3,.13,.46,viga);
  }
  p.caixa(0,2.65,2.43,5.97,.24,.22,viga);
  p.caixa(0,4,2.4,.22,2.55,.2,viga);
  p.cilindro(0,5.29,0,.22,6.4,viga,.22,Math.PI/2);
  p.cilindro(0,3.74,2.56,.59,.17,viga,.59,Math.PI/2);
  p.cilindro(0,3.74,2.68,.46,.08,mel,.46,Math.PI/2);
  for(let i=0;i<4;i++)p.caixa(0,3.74,2.74,.06,.96,.06,viga,i*Math.PI/4);
  for(let i=-3;i<=3;i++)p.caixa(i*.18,1.12,2.419,.17,2.24,.1,i%2?0x3d604d:0x456953);
  p.caixa(0,2.32,2.53,1.54,.19,.23,viga);
  p.caixa(0,.066,2.76,1.54,.17,.73,pedra);
  p.rocha(.42,1.01,2.57,.095,.095,.12,0xe3b361);
  p.caixa(1.83,3.6,-.99,.83,4.06,.86,pedra);
  p.caixa(1.83,5.7,-.99,1.04,.24,1.09,pedra);
  p.cilindro(1.83,6,-.99,.34,.4,0x9b4532,.27);
  p.fumaca(1.83,6.2,-.99,.69);
  lampiao(p,-.84,2.7,2.92,.95);
  p.viga(-.84,2.65,2.4,-.84,2.7,3.15,.097,viga);
  if(!p.perto)return;
  const sorte=mulberry32(147);
  // Caniços soltos na beirada da cobertura, sem multiplicar chamadas de desenho.
  for(const s of [-1,1])for(let i=0;i<90;i++){
    const z=-3.08+i*.069;
    p.viga(s*2.9,2.91,z,s*(3.33+sorte()*.22),2.16+sorte()*.24,z,.07,i%3?0xb38743:0xdcb361);
  }
  for(let i=0;i<13;i++){
    const x=1.22+sorte()*.93, z=2.62+sorte()*.14, y=1.25+sorte()*.37;
    p.viga(x,1.1,z,x-.09,y,z,.02,0x385e28);
    petalas(p,x-.09,y,z,.09,i%3?flores:trigo);
  }
  for(let i=0;i<5;i++){
    const x=-2.19+i*.236, r=.069+sorte()*.049,h=.13+sorte()*.1;
    p.cilindro(x,1.14+h/2,2.71,r,h,[0x356d63,0x993632,0x4a445e][i%3],r*.69);
    p.cilindro(x,1.14+h,2.71,.041,.14,0xb88258);
    p.cilindro(x,1.16+h,2.71,.061,.043,0xc69e4b);
  }
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const x=s*(1.14+i*.47), z=2.91, y=2.82-sorte()*.21;
    p.viga(x,3.4,z,x,y,z,.017,0xab8a56);
    for(let j=-2;j<=2;j++){
      p.viga(x,y+.06,z,x+j*.062,y-.31,z,.028,0x647236);
      p.rocha(x+j*.062,y-.31,z,.066,.132,.048,j%2?0x9375ad:0x79783d);
    }
    p.caixa(x,y,z,.109,.064,.092,0xc49252);
  }
  p.caixa(0,3.33,2.91,4.56,.075,.075,viga);
  for(const s of [-1,1])p.viga(s*2.1,3.33,2.42,s*2.1,3.33,3,.09,viga);
}

// Duas hortas de borda baixa e o caminho de lajes até a porta.
function horta(p){
  const sorte=mulberry32(8921);
  for(let i=0;i<10;i++){
    const x=i*-.61,z=.5-i*.24;
    p.rocha(x,.015,z,.52+sorte()*.25,.065,.55+sorte()*.25,0xa08e76,i*.76);
  }
  for(let i=0;i<2;i++){
    p.local(i?9:-6.9,0,i?.55:3.8,i?-.5:.33,()=>{
      for(const s of [-1,1]){
        for(let j=-4;j<=4;j++)p.rocha(j*.62,.08,s*1.43,.49,.27+sorte()*.16,.32,0x776855,sorte());
        for(let j=-1;j<=1;j++)p.rocha(s*2.82,.14,j*.73,.4,.32,.57,0x756658,j);
        p.viga(s*2.43,0,-1.68,s*2.49,1.23,-1.68,.1,viga);
        p.viga(s*2.45,.84,-1.68,0,.75,-1.68,.09,viga);
        p.viga(s*2.45,.44,-1.68,0,.31,-1.68,.09,viga);
        p.caixa(s*1.25,.48,-1.68,.1,1.03,.1,viga);
      }
      for(let j=-3;j<=3;j++)for(const s of [-1,1]){
        const x=j*.69+sorte()*.15, z=s*.65;
        if(p.perto)touceiraLocal(p,x,z,sorte);
        else p.rocha(x,.26,z,.67,.59,.61,0x548034);
      }
    });
  }
  for(let i=0;i<81;i++){
    const a=i*2.4, d=10.9+sorte()*3.75, x=d*Math.sin(a), z=d*Math.cos(a);
    if(z>0 && Math.abs(x-.39*z)<3)continue;
    const k=.5+sorte()*.7;
    p.rocha(x,.09,z,k,.69*k,k*.85,0x857764,a);
    p.rocha(x,.36*k,z,.89*k,.44*k,.74*k,i%2?0x64773b:0x495f30,a);
    if(i%2)p.folhas(x,.44,z,1.18*k,k,0x83a737);
    if(p.perto && i%3===0)touceiraLocal(p,x*.89,z*.89,sorte);
  }
}
function touceiraLocal(p,x,z,sorte){
  p.local(x,0,z,sorte()*volta,()=>touceira(p,sorte,true));
  p.folhas(x,.22,z,.72,.56,0xb3be49);
}

export function clareira(mundo,ch,grupo,lod,centro){
  if(ch.x0>14 || ch.x0+ch.size< -320 || ch.z0> -92 || ch.z0+ch.size< -260)return;
  const p=new Construcao(mundo,ch,grupo,lod,materiais);
  p.colocar(centro.x,centro.z,0,()=>{
    horta(p);
    p.local(2,0,-6,0,arvore);
    p.local(-7.7,0,-4.4,.52,abrigo);
  });
  for(let i=1;i<TRILHA.length-1;i++){
    const [x,z]=TRILHA[i], [a,b]=TRILHA[i+1];
    const angulo=Math.atan2(a-x,b-z);
    p.colocar(x+Math.cos(angulo)*3.6,z-Math.sin(angulo)*3.6,angulo,()=>{
      for(let j=0;j<4;j++)p.rocha(0,j*.21,0,.56-j*.09,.23,.58-j*.1,0x847863,i+j);
      if(i%2===0){
        p.caixa(0,1.21,0,.14,2.44,.14,viga);
        p.caixa(-.35,2.22,0,1,.11,.14,viga);
        p.viga(0,1.87,0,-.4,2.21,0,.086,viga);
        lampiao(p,-.67,2.21,0,.68);
      }
    });
  }
  p.concluir();
}
