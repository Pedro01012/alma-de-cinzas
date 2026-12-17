// Farol e enseada de Joaquim. A torre permanece no ponto do roteiro.
import { Construcao, luz } from './construcao.js';
import { casa } from './vale-claro.js';
import { PEDRA, TABUA, TECIDO } from './superficies.js';
import { mulberry32 } from '../util.js';

const PI=Math.PI, lados=[-1,1];
const marfim=0xe9cfaa, rocha=0x786e69, basalto=0x574e4c, ferrugem=0xa03e2c;
const pinho=0x985f38, madeira=0x62402e, ferro=0x2d3540, cobre=0x397575, ouro=0xe3ac52;
const chama=luz(0xffb032,5), lente=luz(0xffde78,3.2), vidro=luz(0xffab48,1.38);
const materiais=new Map([[marfim,PEDRA],[rocha,PEDRA],[basalto,PEDRA],[ferrugem,PEDRA],
  [pinho,TABUA],[madeira,TABUA],[0x402b24,TABUA],[0x837a70,PEDRA]]);

const CAIS={ x:-362, z:1008, largura:3.6, comprimento:18, altura:1.32 };
export function pisoCais(x,z,h) {
  if(x>=CAIS.x && x<=CAIS.x+CAIS.comprimento && Math.abs(z-CAIS.z)<=CAIS.largura/2)
    return Math.max(h,CAIS.altura);
  return h;
}

function farol(p) {
  p.colisor(0,0,9.15,9.15);
  p.cilindro(0,1.68,0,5.72,4.52,basalto,5,0,16);
  p.cilindro(0,3.96,0,5.37,.53,rocha,5.1,0,16);
  for(let i=0;i<5;i++) {
    const r=4.88-i*.38;
    p.cilindro(0,6.3+i*4.4,0,r,4.4,i%2?ferrugem:marfim,r-.38,0,16);
    p.cilindro(0,4.23+i*4.4,0,r+.14,.25,rocha,r+.09,0,16);
    for(let j=0;j<4;j++) p.local(0,0,0,j*PI/2+i*PI/4,()=>{
      const y=6.39+i*4.4;
      p.caixa(0,y,r-.18,1.02,2.05,.32,basalto,0,-.086);
      p.caixa(0,y,r,.65,1.74,.11,vidro,0,-.086);
      p.caixa(0,y,r+.09,.1,1.82,.08,ferro,0,-.086);
      p.caixa(0,y-.98,r+.13,1.25,.17,.56,rocha);
    });
  }
  // Galeria sobre mísulas, guarda-corpo e lanterna de cobre.
  p.cilindro(0,26.09,0,3.08,1.3,basalto,4.37,0,16);
  p.cilindro(0,26.84,0,4.63,.42,rocha,4.63,0,16);
  p.cilindro(0,27.19,0,2.58,.54,ferro);
  p.cilindro(0,29,0,1.68,3.24,chama);
  for(let i=-3;i<=3;i++) p.cilindro(0,29+i*.38,0,2.08-i*i*.04,.24,lente);
  for(let i=0;i<16;i++) p.local(0,0,0,i*PI/8,()=>{
    p.viga(0,24.88,3,0,26.63,4.4,.37,rocha);
    p.caixa(0,27.75,4.38,.12,1.54,.12,ferro);
    p.caixa(0,28.47,4.3,1.77,.115,.18,ferro);
    if(i%2===0) p.caixa(0,29.1,2.37,.22,3.9,.24,ferro);
  });
  p.cilindro(0,30.89,0,3,.47,ferro);
  p.cilindro(0,32.52,0,3.45,3,cobre,.45,0,16);
  p.cilindro(0,34.96,0,.15,2.54,ouro);
  p.rocha(0,34.02,0,.5,.5,.5,ouro);
  p.caixa(1.31,35.46,0,2.58,.83,.08,ferrugem,.06,0,0,TECIDO);
  p.ponto(0,29,0,0xffbd57,94,11);
  // Portal em arco. A entrada do interior pertence à cena da Memória.
  p.caixa(0,1.55,5.46,2.36,3.24,.25,madeira);
  for(const s of lados) {
    p.caixa(s*1.24,1.21,5.49,.36,2.47,.57,rocha);
    p.caixa(0,1.52+s*.77,5.63,2.23,.155,.12,ferro);
  }
  for(let i=-5;i<=5;i++) {
    const a=i*PI/11;
    p.caixa(1.24*Math.sin(a),2.3+1.24*Math.cos(a),5.45,.35,.43,.63,marfim,-a);
  }
  p.caixa(0,.08,5.98,3.36,.21,1.12,rocha);
  for(let i=1;i<8;i++) p.local(0,0,0,i*PI/4,()=>{
    p.caixa(0,1.76,5.36,.91,4.35,1.1,rocha,0,-.19);
    p.caixa(0,.36,5.65,1.34,1.4,1.24,basalto);
  });
}

function pano(p,lado,topo,larg,base) {
  // A vela é uma superfície abaulada que afunila até o mastro.
  const vertice=(i,j)=>{
    const u=i/8,v=j/12;
    const z=.62+lado*(.16+larg*u*(1-v));
    const x=.51*Math.sin(u*PI)*(1-v)+.12*lado+.13*Math.sin(v*PI);
    return [x,base+topo*v+.13*u*(1-v),z];
  };
  for(let i=0;i<8;i++) for(let j=0;j<12;j++) {
    const cor=j===2 || i===7?ferrugem:marfim;
    p.painel(vertice(i,j),vertice(i+1,j),vertice(i+1,j+1),vertice(i,j+1),cor,TECIDO);
    if(i%3===0 && p.perto)
      p.viga(...vertice(i,j),...vertice(i,j+1),.019,0xb59365);
  }
}

function barco(p) {
  const casco=(i,t,s)=>{
    const u=i/9;
    return [s*(1.39-1.32*u*u)*(.47+.53*t),-.55+1.47*t+.45*u*u,u*(3.35+.94*t)];
  };
  for(let i=-9;i<9;i++) {
    for(const s of lados) {
      for(let j=0;j<6;j++)
        p.painel(casco(i,j/6,s),casco(i+1,j/6,s),casco(i+1,(j+1)/6,s),casco(i,(j+1)/6,s),
          j===5?cobre:(j%2?0x77432c:madeira),TABUA);
      p.viga(...casco(i,1,s),...casco(i+1,1,s),.11,pinho);
    }
    p.painel(casco(i,.82,-1),casco(i+1,.82,-1),casco(i+1,.82,1),casco(i,.82,1),pinho,TABUA);
    if(i%4===0) p.viga(...casco(i,.9,-1),...casco(i,.9,1),.16,madeira,.31);
  }
  p.cilindro(0,3.98,.62,.14,7.06,madeira,.078);
  p.viga(0,1.91,-3.34,0,1.91,.66,.13,madeira);
  pano(p,-1,5.13,3.68,1.99);
  pano(p,1,4.38,2.54,1.84);
  for(const s of lados) {
    p.viga(0,7.39,.62,0,1.32,s*4.2,.047,madeira);
    p.viga(0,6.47,.62,1.29*s,.96,0,.03,madeira);
  }
  p.caixa(0,7.36,.05,.05,.44,1.34,ferrugem);
  p.cilindro(0,1.36,.62,.19,.51,0xd8be8c);
}

function rede(p) {
  // Rede pendurada em duas travessas e boias de cortiça.
  for(const s of lados) {
    p.cilindro(s*2.51,1.16,0,.12,2.94,madeira,.08);
    p.viga(s*2.51,1.41,0,s*2.51,-.18,.82,.094,pinho);
    p.colisor(s*2.51,0,.34,.34);
  }
  const no=(i,j)=>{
    const t=i/18, h=j/7;
    return [5.04*t-2.52,2.39-1.51*h-.55*Math.sin(t*PI),.046*Math.sin(i+j)+.36*h*h];
  };
  for(let i=0;i<18;i++) {
    p.viga(...no(i,0),...no(i+1,0),.054,madeira);
    if(i%2===0) p.rocha(...no(i,0),.125,.15,.13,i%4?ferrugem:marfim);
    if(!p.perto) continue;
    for(let j=0;j<7;j++) {
      p.viga(...no(i,j),...no(i+1,j+1),.017,0x655340);
      p.viga(...no(i+1,j),...no(i,j+1),.017,0x655340);
    }
  }
  p.colisor(0,0,4.91,.45);
}

function cais(p) {
  const rng=mulberry32(1081);
  const n=45, l=CAIS.comprimento/n;
  for(let i=0;i<n;i++) {
    p.caixa(l*(i+.5),-.104,0,l-.018,.209,CAIS.largura+rng()*.14,i%3?pinho:0x865737);
  }
  for(const s of lados) {
    p.caixa(9,-.36,s*1.34,18,.36,.31,madeira);
    for(let i=0;i<=6;i++){
      const x=i*2.94+.17;
      const fundo=p.mundo.def.height(CAIS.x+x,CAIS.z+s*1.68)-CAIS.altura-1;
      p.cilindro(x,(fundo+.71)/2,s*1.68,.18,.71-fundo,madeira);
      if(i<6) p.viga(x,-1.56,s*1.64,x+2.94,-.34,s*1.64,.18,madeira);
      p.cilindro(x,.54,s*1.68,.207,.14,ferro);
      p.colisor(x,s*1.68,.32,.31,true);
      if(i===6 || i===0) {
        p.cilindro(x,1.41,s*1.68,.105,1.67,madeira);
        p.cilindro(x,2.51,s*1.68,.25,.64,vidro);
        p.ponto(x,2.12,s*1.68,0xffa94a,27,6.5,true);
        p.cilindro(x,2.92,s*1.68,.43,.32,ferro,.05);
      }
    }
  }
  for(let i=0;i<3;i++) {
    const x=2.93+i*.85;
    p.cilindro(x,.58,-1.15,.39,1.14,pinho);
    for(const y of [.12,.91]) p.cilindro(x,y,-1.15,.415,.091,ferro);
  }
  p.colisor(3.78,-1.15,2.53,.82,true);
  p.local(12,-CAIS.altura,3.75,-1.47,barco);
  for(const s of lados) {
    const x=12+s*4.06;
    p.viga(x,0,3.75+.4*s,x+s*.8,-.25,2.65,.038,0xb59263);
    p.viga(x+s*.8,-.25,2.65,s>0?17.81:6.05,.28,1.68,.038,0xb59263);
  }
}

export function litoral(mundo,chunk,grupo,lod,centro) {
  const {x,z}=centro;
  if (chunk.x0>x+75 || chunk.x0+chunk.size<=x-55 || chunk.z0>z+55 || chunk.z0+chunk.size<=z-55) return;
  const p=new Construcao(mundo,chunk,grupo,lod,materiais);
  p.colocar(x,z,Math.atan2(26,-42),farol);
  p.colocar(x-11,z-6,1.13,()=>casa(p,7.2,6.4,3.9,0x963923,cobre));
  p.colocar(CAIS.x,CAIS.z,0,cais);
  p.colocar(-364.2,1003.7,1.4,rede);
  const rng=mulberry32(4001000);
  for (let i=0;i<86;i++) {
    const a=i*2.4, d=33+rng()*15, r=1.27+rng()*3.65;
    const dx=Math.cos(a)*d, dz=Math.sin(a)*d, altura=r*(.74+rng()*.9);
    if ((dx>0 && dz<19 && dz> -10) || (dx>0 && Math.abs(dx*1.61+dz)<18)) continue;
    p.colocar(x+dx,z+dz,a,()=>{
      p.rocha(0,-.45,0,r,altura,r*.79,i%2?basalto:rocha,a);
      p.colisor(0,0,r*1.45,r*1.15);
      if (p.perto) p.rocha(.58*r,.06,.34*r,r*.56,altura*.58,r*.64,0x484754,a);
    });
  }
  p.concluir();
}
