// Ruínas do Pântano. O caminho entra pelo norte, na estrada da Encruzilhada.
// O piso navegável é o próprio terreno. A cantaria só cobre a parte plana.
import { lerp, smooth, mulberry32, noise2 } from '../util.js';
import { Construcao, luz } from './construcao.js';
import { PEDRA, PISO } from './superficies.js';
import { bruma } from './bruma.js';
import { lirio, touceira } from './margens.js';

const granito=0x747174, cinza=0x908675, escuro=0x504957, limo=0x515c33, ferro=0x312739;
const materiais=new Map([[granito,PEDRA],[cinza,PEDRA],[escuro,PEDRA]]);
const chama=luz(0xff962e,2.12), lados=[-1,1];

export function leito(x,z,h){
  if(Math.abs(x)>98 || Math.abs(z)>86)return h;
  const n=noise2(x*.068,z*.068),d=Math.hypot(x*.84,z);
  const ilha=1-smooth(0,5,Math.max(Math.abs(x)-7,Math.abs(z)-12)+n*1.4);
  const aterro=(1-smooth(2.9,6.8,Math.abs(x)+n*.37))*smooth(-75,-55,z)*(1-smooth(0,10,z));
  const agua=-1.23+1.12*n+.45*noise2(x*.18,z*.18);
  const fundo=lerp(agua,h,smooth(38,71,d+n*10));
  return lerp(fundo,.87,Math.max(ilha,aterro));
}

function musgo(p,x,y,z,n,sorte){
  if(!p.perto)return;
  for(let i=0;i<n;i++){
    const a=sorte()*6.28,u=x+.68*Math.cos(a),v=z+.68*Math.sin(a);
    const h=.28+sorte()*1.84;
    p.viga(u,y,v,u+.03,y-h,v,.033,0x3d4932);
    for(let j=0;j<5;j++){
      const k=1-j*.135;
      p.rocha(u+(j%2?.06:-.06),y-j*h/5,v,k*.154,k*.28,k*.152,j%2?0x69753d:limo,a);
    }
  }
}

function pilastra(p,x,z,h,sorte,partida=false){
  p.colisor(x,z,1.85,1.85);
  p.caixa(x,-.54,z,2.14,2.47,2.14,escuro);
  p.caixa(x,.84,z,1.9,.32,1.9,cinza);
  p.cilindro(x,h*.5+.39,z,.79,h-.65,granito,.68,0,8);
  for(const s of lados)for(const t of lados){
    p.cilindro(x+s*.48,h*.5+.45,z+t*.48,.196,h-.88,cinza,.17,0,7);
  }
  for(let i=2;i<h-.4;i+=2.85)p.cilindro(x,i,z,.82,.13,escuro,.82,0,8);
  p.caixa(x,h-.36,z,1.8,.31,1.8,escuro);
  p.caixa(x,h-.06,z,1.96,.32,1.96,granito);
  if(partida){
    for(let j=0;j<7;j++)p.rocha(x+sorte()-.5,h+.1,z+sorte()-.5,.44,.21+sorte()*.68,.45,granito,j);
    p.rocha(x,h+.24,z,1.22,.34,1.26,limo);
  }else{
    p.caixa(x,h+.34,z,1.51,.52,1.51,cinza);
    p.cilindro(x,h+1.88,z,1.013,2.75,escuro,.031,0,4);
  }
  musgo(p,x,h,z,7,sorte);
}

// Cada fiada encontra a seguinte na ponta do arco. A falha em uma
// das metades deixa os blocos interrompidos sem fechar a passagem.
function ogiva(p,w,h,y,prof,quebra=0,semApoio=false){
  for(const s of lados){
    if(semApoio && s===quebra)continue;
    const n=12;
    function curva(t){
      return [s*w*(1-t*t),y+h*(1.44*t-.44*t*t)];
    }
    for(let i=0;i<(s===quebra?4:quebra?7:n);i++){
      const [x1,y1]=curva(i/n),[x2,y2]=curva((i+1)/n);
      const a=Math.atan2(y2-y1,x2-x1), l=Math.hypot(x1-x2,y1-y2);
      const x=(x1+x2)*.5,y=(y1+y2)*.5;
      p.caixa(x,y,0,l+.033,.86,prof,i%3?granito:cinza,a);
      for(const t of lados)p.caixa(x,y,t*prof*.52,l+.04,.29,.18,escuro,a);
    }
  }
  if(!quebra)p.caixa(0,y+h,0,.85,1.23,prof+.32,cinza,Math.PI/4);
}

function rosacea(p,x,y,z,r){
  const pi=Math.PI;
  for(let i=0;i<24;i++){
    const a=i*pi/12;
    p.caixa(x+r*Math.sin(a),y+r*Math.cos(a),z,.28*r,.184*r,.78,i%2?granito:cinza,-a);
    if(i%2)continue;
    const u=Math.sin(a),v=Math.cos(a);
    for(const s of lados){
      const m=x+u*r*.57+s*v*r*.15,n=y+v*r*.57-s*u*r*.15;
      p.viga(x+.16*u*r,y+.16*v*r,z,m,n,z,.13,cinza,.27);
      p.viga(m,n,z,x+u*r,y+v*r,z,.125,cinza,.27);
    }
  }
  p.cilindro(x,y,z,r*.18,.62,escuro,r*.18,pi/2);
  p.cilindro(x,y,z,r*.11,.72,cinza,r*.11,pi/2);
}

function braseiro(p,x,z){
  p.colisor(x,z,1,1,true);
  p.caixa(x,.28,z,1.06,.93,1.06,escuro);
  p.caixa(x,.84,z,1.18,.22,1.18,cinza);
  p.cilindro(x,1.13,z,.31,.43,ferro,.65);
  p.cilindro(x,1.38,z,.67,.114,ferro);
  p.cilindro(x,1.47,z,.55,.1,chama);
  for(let j=0;j<6;j++){
    const a=j*2.4;
    p.rocha(x+Math.sin(a)*.31,1.61,z+Math.cos(a)*.31,.19,.38+.15*Math.sin(j),.16,chama,a);
  }
  p.ponto(x,1.91,z,0xff943d,7.2,6.1);
  p.fumaca(x,1.55,z,.65,true);
}

function ruinas(p){
  const sorte=mulberry32(326);
  for(let z=-49;z<=11;z+=1.25){
    const n=z< -11?1:3;
    for(let i=-n;i<=n;i++){
      if((sorte()<.086 || !p.perto) && i!==0)continue;
      p.caixa(i*1.37,-.067+sorte()*.018,z,1.34,.224,1.22,
        i%2?0x756e68:0x8a8274,0,0,(sorte()-.5)*.063,PISO);
    }
  }
  for(const s of lados){
    for(let j=0;j<4;j++){
      const z=-10+j*7, partida=(j===1 && s===1);
      pilastra(p,s*5.6,z,j===3?15.2:partida?3.35:8.4,sorte,partida);
      if(j===3)continue;
      p.local(s*5.6,0,z+3.5,Math.PI/2,()=>ogiva(p,3.5,4.8,7.7,1.11,s===1&&j<2?j===0?-1:1:0,true));
    }
    for(const z of [-13,-33,-49])braseiro(p,s*2.25,z);
    for(let j=0;j<9;j++){
      const z=-44+j*3.7;
      if(j!==4 && j!==6)p.caixa(s*2.52,.097,z,.37,.41,3.67,granito,0,0,.018*s);
      p.rocha(s*2.65,.19,z,.64,.43,.84,j%2?limo:escuro,z);
      if(p.perto && j%2===0)p.local(s*2.81,.03,z+.92,0,()=>touceira(p,sorte,true));
    }
  }
  p.local(0,0,-10,0,()=>ogiva(p,5.6,5.3,7.83,1.22));
  p.local(0,0,11,0,()=>{
    ogiva(p,5.6,5,5.6,1.63);
    ogiva(p,5.6,6.18,14.56,1.42);
    rosacea(p,0,14.53,0,3.71);
    for(const s of lados){
      p.caixa(s*4.64,10.3,0,1.21,8.75,1.28,granito);
      p.viga(s*4.86,10.32,0,s*2.22,11.89,0,.41,cinza,.87);
      p.viga(s*4.77,17.17,0,s*2.45,17.29,0,.36,cinza,.78);
      musgo(p,s*3.3,16.11,0,4,sorte);
    }
  });
  for(const s of lados){
    const z=s===1?12:-4;
    p.local(s*15,0,z,s*.24,()=>{
      pilastra(p,-4,0,5.61,sorte,true);
      pilastra(p,4,0,5.61,sorte,true);
      ogiva(p,4,4.7,5.42,1.07,s);
    });
  }
  for(let i=0;i<69;i++){
    const a=sorte()*6.28,r=9+sorte()*7,x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(Math.abs(x)<4)continue;
    p.rocha(x,-.6,z,.89+sorte()*.68,.84+sorte()*.73,1.38,i%4?granito:limo,a);
  }
}

export function pantano(mundo,ch,grupo,lod,centro){
  if(ch.x0>centro.x || ch.x0+ch.size<=centro.x || ch.z0>centro.z || ch.z0+ch.size<=centro.z)return;
  const p=new Construcao(mundo,ch,grupo,lod,materiais);
  p.colocar(centro.x,centro.z,0,()=>{
    ruinas(p);
    if(!p.perto)return;
    const sorte=mulberry32(721889), base=mundo.height(centro.x,centro.z);
    for(let j=0;j<76;j++){
      const a=sorte()*6.28;
      const x=12*Math.cos(a)+Math.sign(Math.cos(a))*sorte()*11;
      const z=17*Math.sin(a)+sorte()*7-4;
      const h=mundo.height(centro.x+x,centro.z+z);
      if(h<-.18){
        p.local(x,-base,z,a,()=>lirio(p,sorte));
      }
    }
  });
  bruma(mundo,grupo,centro);
  p.concluir();
}
