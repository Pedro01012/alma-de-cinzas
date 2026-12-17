// Marcos de Valdoria. Cada conjunto pertence ao chunk da sua origem.
import { veu } from './encantos.js';
import { Construcao, luz } from './construcao.js';
import { PEDRA } from './superficies.js';
import { mulberry32 } from '../util.js';

const PI = Math.PI;
const cinza = 0x655d60, basalto = 0x3c3944, aco = 0x262736, ferro = 0x221f27;
const cobre = 0xa56742, brasa = luz(0xff8126, 2.6), chama = luz(0xffc264, 3.1);
const materiais = new Map([[cinza,PEDRA], [basalto,PEDRA]]);
const lados = [-1,1];

function estandarte(p,x,y,z,escala) {
  const s=escala;
  p.caixa(x,y,z,2.2*s,5*s,0.12,0x7c141b);
  p.caixa(x,y+2.5*s,z,2.9*s,0.15,0.24,cobre);
  for(const lado of lados) {
    p.caixa(x+lado*0.99*s,y,z+0.07,0.063*s,5*s,0.06,cobre);
    p.viga(x+lado*0.71*s,y+0.72*s,z+0.21,x,y-0.86*s,z+0.21,0.15*s,0xd2c8b8);
  }
  p.caixa(x,y+0.71*s,z+0.21,0.64*s,0.64*s,0.15,0xd2c8b8,PI/4);
}

function torre(p,r,h,agulha) {
  p.colisor(0,0,r*1.85,r*1.85);
  p.cilindro(0,h*0.5-0.4,0,r,h+0.9,cinza);
  p.cilindro(0,1,0,r*1.17,3.6,basalto,r);
  for(const y of [3,h*0.57,h-1]) p.cilindro(0,y,0,r*1.055,0.58,basalto);
  p.cilindro(0,h,0,r,1.55,basalto,r*1.16);
  for(let i=0;i<12;i++) p.local(0,0,0,i*PI/6+PI/12,()=>{
    p.caixa(0,h+1.56,r,0.37*r,1.83,0.29*r,cinza);
    if(i%2===0) {
      p.caixa(0,h-4,r*0.965,0.83,2.58,0.22,ferro);
      p.caixa(0,h-4,r*0.97+0.13,0.33,1.86,0.12,brasa);
      if (p.perto) p.caixa(0,h-5.4,r*0.97,1.32,0.24,0.54,basalto);
    }
  });
  if (!agulha) return;
  p.cilindro(0,h+2,0,r*0.94,3.6,basalto);
  p.cilindro(0,h+4.5,0,r*1.19,1.86,aco,r*0.83);
  p.cilindro(0,h+5.39+r,0,r*0.85,2*r,aco,0.15);
  p.cilindro(0,h+5.39+2*r,0,0.26,1.45,cobre,0.02);
}

function muralha(p,l,h) {
  p.colisor(0,0,l,3.18);
  p.caixa(0,h*0.5-0.36,0,l,h+0.8,3.18,cinza);
  p.caixa(0,0.94,0,l,2.54,3.81,basalto);
  p.caixa(0,h-0.36,0,l,0.91,3.95,basalto);
  const n=Math.floor(l/2.8);
  for(let i=0;i<n;i++) {
    const x=l*((i+0.5)/n-0.5);
    p.caixa(x,h+0.78,1.21,1.76,1.6,1.38,cinza);
    if (i%3===1) {
      p.caixa(x,h*0.45,1.8,1.26,h*0.98,1.33,basalto);
      p.caixa(x,h-1.55,1.81,1.63,0.61,1.64,cobre);
    }
  }
  if (!p.perto) return;
  const rng = mulberry32(71+l);
  for(let i=0;i<l*2;i++) {
    p.caixa((rng()-0.5)*(l-1.6),2.7+rng()*(h-4),1.6,0.7+rng(),0.43,0.086,i%2?0x756962:0x554f56);
  }
}

function braseiro(p) {
  p.colisor(0,0,1.6,1.6);
  p.caixa(0,0.73,0,1.45,1.76,1.45,basalto);
  p.cilindro(0,1.88,0,0.74,0.77,ferro,1.28);
  p.cilindro(0,2.28,0,1.3,0.15,cobre);
  for(let i=-2;i<=2;i++) p.rocha(i*0.32,2.75,0,0.47,1.37-Math.abs(i)*0.32,0.55,i%2?chama:brasa);
  p.ponto(0,3.2,0,0xff762e,48,10);
}

function fortaleza(p) {
  // A entrada fica em +Z, de frente para a estrada. O pátio central é a futura arena.
  for(const s of lados) {
    p.local(s*29,0,0,s*PI/2,()=>muralha(p,46,11));
    p.local(s*18.5,0,23,0,()=>muralha(p,21,10));
    p.local(s*29,0,23,0,()=>torre(p,5,15,true));
    p.local(s*29,0,-23,0,()=>torre(p,5,18,true));
    p.local(s*8,0,23,0,()=>torre(p,4,17,false));
    p.local(s*6,0,30,0,()=>braseiro(p));
    estandarte(p,s*8,9,27.08,1.45);
    estandarte(p,s*20,6,25.8,1.1);
    p.local(s*11,0,-12,0,()=>torre(p,4.4,23,true));
  }
  p.local(0,0,-23,PI,()=>muralha(p,58,12));
  p.colisor(0,-17,22,12);
  p.caixa(0,10,-17,22,20.8,12,basalto);
  p.caixa(0,20.3,-17,23,1.04,13,cinza);
  p.local(0,0,-18,0,()=>torre(p,6.7,30,true));
  for(let i=-2;i<=2;i++) {
    p.caixa(i*2.6,13,-10.94,1.32,5.8,0.35,ferro);
    p.caixa(i*2.6,13,-10.7,0.6,4.7,0.18,brasa);
  }
  // A grade suspensa deixa a estrada livre até existir o evento do Selo de Sangue.
  p.caixa(0,10.86,23,11,5.6,5.96,basalto);
  p.caixa(0,13.83,23,12,0.66,6.5,cinza);
  for(let i=-2;i<=2;i++) p.caixa(i*1.9,14.72,25,1.3,1.2,1.58,cinza);
  for(let i=-5;i<=5;i++) {
    const a=i*PI/12;
    p.caixa(4.28*Math.sin(a),5.1+4.28*Math.cos(a),25.64,1.09,0.9,1.34,cinza,-a);
    p.caixa(i*0.63,7.33,23,0.17,3.02,0.23,ferro);
    p.cilindro(i*0.63,5.52,23,0.035,0.68,ferro,0.21,0,5);
  }
  p.caixa(0,6.52,23,7.75,0.22,0.32,ferro);
  p.caixa(0,11.53,26.1,2.72,2.72,0.51,cobre,PI/4);
  p.caixa(0,11.53,26.43,1.91,1.91,0.25,ferro,PI/4);
  p.rocha(0,11.53,26.64,0.58,1.28,0.21,brasa);
}

const prata = 0xc0c3c4, runa = luz(0x5effea,1.8), violeta = luz(0xa77dff,1.6);

function circulo(p) {
  const rng=mulberry32(830150);
  // Eixo livre alinhado com a estrada da floresta.
  veu(p,6.12,4.76,3.16,-1.5,true);
  for(let i=0;i<12;i++) {
    if (i===0 || i===6) continue;
    p.local(0,0,0,PI*i/6,()=>{
      const h=3.1+rng()*2.9;
      p.colisor(0,10,1.96,1.82);
      p.caixa(0,h/2-0.27,10,1.76,h+0.7,1.61,0x716880);
      p.caixa(0,0.33,10,2.55,1.22,2.23,0x555168);
      p.caixa(0,h,10,2.14,0.46,1.93,prata,0.08);
      p.caixa(0,h*0.68,9.16,0.81,0.81,0.13,prata,PI/4);
      p.caixa(0,h*0.68,9.04,0.48,0.48,0.13,runa,PI/4);
      p.caixa(0,h*0.4,9.13,0.08,h*0.45,0.11,runa);
      p.rocha(0,h+0.27,10,1.45,0.51,1.2,0x548459,rng()*3);
      for(let j=0;j<6;j++){
        const x=rng()*2.8-1.4;
        p.rocha(x,0.23,8.85+rng(),0.62,0.69,0.61,j%2?0x347672:0x47675c,x);
        p.rocha(x,0.65,8.49,0.14,0.35+rng()*0.73,0.17,j%2?runa:violeta);
      }
    });
  }
  for(const s of lados) {
    p.colisor(s*3.73,-1.5,1.63,2.1);
    p.caixa(s*3.73,2.18,-1.5,1.61,5.34,1.93,0x645875);
    for(const y of [0.34,1.07,4.46]) p.caixa(s*3.73,y,-1.5,2.01,0.46,2.18,prata);
    p.caixa(s*3.73,2.8,-0.49,0.18,3.04,0.12,runa);
    p.ponto(s*3,2.6,0,0x50e7ef,19,6);
  }
  for(let i=-8;i<=8;i++){
    const a=i*PI/17, x=Math.sin(a), y=Math.cos(a);
    p.caixa(3.74*x,4.76+3.74*y,-1.5,0.68,1.57,1.83,i%2?0x79748e:0x958ba4,-a);
    p.caixa(3.28*x,4.76+3.28*y,-0.55,0.62,0.1,0.15,runa,-a);
    p.caixa(4.38*x,4.76+4.38*y,-0.55,0.62,0.12,0.15,prata,-a);
  }
  p.caixa(0,8.66,-0.35,1.74,1.74,0.7,prata,PI/4);
  p.caixa(0,8.66,0.05,1.27,1.27,0.31,violeta,PI/4);
  p.rocha(0,5.85,-1.5,0.55,1.36,0.55,runa);
  for(let i=0;i<45;i++) {
    const a=2*PI*i/45;
    p.caixa(5.73*Math.sin(a),-0.09,5.73*Math.cos(a),0.75,0.23,0.48,0x746b76,0,0,a);
  }
  if(p.perto) for(let i=0;i<140;i++) {
    const a=rng()*2*PI, r=rng()*11, s=0.018+rng()*0.038;
    p.rocha(r*Math.cos(a),rng()*6.8+0.22,r*Math.sin(a),s,s,s,i%3?chama:runa);
  }
}

export function marcos(mundo,chunk,grupo,lod,locais) {
  for(const [local,rotacao,fn] of [[locais.fortaleza,0,fortaleza],[locais.circulo,Math.atan2(130,60),circulo]]) {
    const {x,z}=local;
    if(x<chunk.x0 || x>=chunk.x0+chunk.size || z<chunk.z0 || z>=chunk.z0+chunk.size) continue;
    const p=new Construcao(mundo,chunk,grupo,lod,materiais);
    p.colocar(x,z,rotacao,fn);
    p.concluir();
  }
}
