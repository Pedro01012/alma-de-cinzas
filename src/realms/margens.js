// Plantas palustres das duas bacias de Valdoria. A cota do leito separa
// nenúfares, taboas e canteiros. As pedras e raízes ficam presas ao solo.
import * as T from 'three';
import { hash2, mulberry32 } from '../util.js';
import { G } from '../state.js';
import { Construcao } from './construcao.js';

const tau=Math.PI*2, rosa=[0xe34376,0xff94a5,0xffced7], marfim=[0xeaa47d,0xffe5bd,0xfff7e1];
const pedras=[0x827263,0x615750,0x908988,0xb49b7d,0x73746a];

export function petalas(p,x,y,z,r,paleta,camadas=1){
  for(let k=0;k<camadas;k++){
    const n=camadas===1?5:8-k;
    for(let i=0;i<n;i++){
      const a=tau*i/n+k*.46, u=Math.cos(a)*r, v=Math.sin(a)*r;
      const w=.39-.045*k,b=1-.2*k,h=r*(.29+.28*k);
      const raiz=[x,y,z],esq=[x+.56*u-w*v,y+h*.31,z+.56*v+w*u];
      const dir=[x+.56*u+w*v,y+h*.31,z+.56*v-w*u];
      p.painel(raiz,esq,[x+b*u,y+h,z+b*v],dir,paleta[Math.min(2,k+(i%2))],0);
    }
  }
  p.rocha(x,y+r*.18,z,r*.29,r*.24,r*.29,0xffb222);
}

export function lirio(p,rng){
  const r=.23+rng()*.18;
  for(let n=0;n<4;n++){
    const a=n*2.1+.8,u=n?Math.cos(a)*r*1.62:0,v=n?Math.sin(a)*r*1.62:0;
    const raio=n?r*.61:r, y=.016+n*.002;
    // O recorte radial diferencia a folha de um disco contínuo.
    for(let i=0;i<12;i++){
      const t=a+i*.48,b=t+.48;
      p.painel([u,y,v],[u+.96*raio*Math.cos(t),y+.014,v+.96*raio*Math.sin(t)],
        [u+raio*Math.cos(t+.24),y+.024,v+raio*Math.sin(t+.24)],
        [u+.96*raio*Math.cos(b),y+.014,v+.96*raio*Math.sin(b)],i%3?0x427b49:0x56874a,0);
    }
  }
  petalas(p,.02,.057,0,r*.59,rng()<.52?rosa:marfim,3);
}

export function touceira(p,rng,seca){
  const altura=.52+rng()*.57;
  for(let i=0;i<18;i++){
    const a=i*2.4,u=Math.cos(a),v=Math.sin(a),d=rng()*.49;
    const h=altura*(.65+rng()*.42-d*.75), w=.019+rng()*.031, r=d+.08+rng()*.23;
    const x=d*u,z=d*v,meio=h*.65,cor=i%3?0x639038:0x376536;
    const e=[r*u-w*v,meio,r*v+w*u],f=[r*u+w*v,meio,r*v-w*u];
    p.painel([x-w*v,-.13,z+w*u],e,f,[x+w*v,-.13,z-w*u],cor,0);
    const topo=r+d*.64+.05;
    p.painel(e,[(topo-.03)*u-w*.19*v,h, (topo-.03)*v+w*.19*u],[topo*u,h+.01,topo*v],f,i%3?0x97b645:0x5e982d,0);
  }
  const cores=rng()<.45?marfim:[0x6647b1,0x9361ed,0xd1a6ff];
  for(let i=0;i<(seca?7:4);i++){
    const x=rng()*.72-.36,z=rng()*.72-.36,h=altura*(.7+rng()*.64);
    p.cilindro(x,(h-.15)*.5,z,.012,h+.15,0x638335,.012,0,5);
    if(seca)petalas(p,x,h,z,.076+rng()*.044,cores);
    else{
      p.cilindro(x,h,z,.036,.222,0x803e22,.036,0,6);
      p.cilindro(x,h+.135,z,.011,.052,0xc39148,.011,0,5);
    }
  }
}

function seixos(p,rng){
  for(let i=0;i<10;i++){
    const r=.06+rng()*(i<2?.49:.15), x=(rng()-.5)*1.7,z=(rng()-.5)*1.5;
    p.rocha(x,-.024,z,r*1.34,r*.66,r*.89,pedras[Math.floor(rng()*pedras.length)],rng()*tau);
    if(i<2)p.rocha(x-.04,r*.32,z,r*.92,r*.29,r*.61,0x596d35);
  }
}

export function margens(mundo,ch,grupo,lod,distRio,distEstrada){
  if(lod!==0 || ch.z0>855 || distRio(ch.x0+ch.size/2,ch.z0+ch.size/2)>ch.size*.71+29)return;
  const p=new Construcao(mundo,ch,grupo,lod);
  const densidade=({baixo:.38,medio:.61,alto:.83,ultra:1})[G.settings.quality]??.83;
  // Grade global, inclusive para setores negativos e na emenda de dois setores.
  for(let i=Math.floor(ch.x0/2);i<(ch.x0+ch.size)/2;i++){
    for(let j=Math.floor(ch.z0/2);j<(ch.z0+ch.size)/2;j++){
      if(hash2(i,j,339)>densidade)continue;
      const x=i*2+hash2(i,j,103)*2,z=j*2+hash2(i,j,217)*2;
      if(x<ch.x0||z<ch.z0||x>=ch.x0+ch.size||z>=ch.z0+ch.size||z>855)continue;
      const d=distRio(x,z);
      if(d<5||d>27||distEstrada(x,z)<5)continue;
      const h=mundo.def.height(x,z);
      if(h<-.88||h>1.33)continue;
      const rng=mulberry32(Math.floor(hash2(i,j,781)*4294967296));
      if(h<-.17){
        if(rng()<.39)p.colocar(x,z,rng()*tau,()=>p.local(0,-h,0,0,()=>lirio(p,rng)));
      }else if(rng()<.31)p.colocar(x,z,rng()*tau,()=>seixos(p,rng));
      else if(h<.25||rng()<.44)p.colocar(x,z,rng()*tau,()=>touceira(p,rng,h>.21));
    }
  }
  if(!p.opaco.idx.length)return;
  p.concluir();
  const margem=grupo.children[grupo.children.length-1];
  margem.name='Seixos, taboas e nenúfares';
  margem.castShadow=false;
}
