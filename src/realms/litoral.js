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

function barco(p) {
  // Casco de tábuas e duas velas triangulares junto ao atracadouro.
  for(let i=-5;i<=5;i++) {
    const r=1.34-.039*i*i;
    p.caixa(0,.19+i*i*.008,i*.74,r*2,.8,.79,madeira);
    p.caixa(0,.63+i*i*.008,i*.74,r*1.94,.11,.76,pinho);
    for(const s of lados) p.caixa(s*r,.74+i*i*.008,i*.74,.16,.36,.89,cobre,0,0,-s*i*.103);
  }
  p.cilindro(0,3.98,.62,.14,7.06,madeira,.078);
  p.viga(-.17,2,-3.34,-.17,2.1,.66,.12,madeira);
  for(let i=0;i<18;i++){
    const t=i/18;
    p.caixa(-.21-.42*Math.sin(t*PI),2.21+t*5,.38-(1-t)*1.83,.096,.31,(1-t)*3.66,i===2?ferrugem:marfim,0,0,0,TECIDO);
    p.caixa(.14,2.03+t*3.8,.81+(1-t)*1.32,.1,.24,(1-t)*2.64,marfim,0,0,0,TECIDO);
  }
  for(const s of lados) p.viga(0,7.39,.62,0,1.04,s*3.8,.047,madeira);
  p.caixa(0,7.36,.05,.05,.44,1.34,ferrugem);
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
      p.cilindro(x,-1.61,s*1.68,.18,4.64,madeira);
      p.cilindro(x,.54,s*1.68,.207,.14,ferro);
      p.colisor(x,s*1.68,.32,.31,true);
      if(i===6 || i===0) {
        p.cilindro(x,1.41,s*1.68,.105,1.67,madeira);
        p.cilindro(x,2.51,s*1.68,.25,.64,vidro);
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
}

export function litoral(mundo,chunk,grupo,lod,centro) {
  const {x,z}=centro;
  if (chunk.x0>x+75 || chunk.x0+chunk.size<=x-55 || chunk.z0>z+55 || chunk.z0+chunk.size<=z-55) return;
  const p=new Construcao(mundo,chunk,grupo,lod,materiais);
  p.colocar(x,z,Math.atan2(26,-42),farol);
  p.colocar(x-11,z-6,1.13,()=>casa(p,7.2,6.4,3.9,0x963923,cobre));
  p.colocar(CAIS.x,CAIS.z,0,cais);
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
