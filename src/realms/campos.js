// Lavouras entre as estradas da floresta, do norte e de Pedra-Fria.
// As bordas compartilham coordenadas com a terra preparada e com as cercas.
import { hash2 } from '../util.js';

export const talhoes=[
  [-54,590,-19,631],[-53,635,-21,665],
  [-104,575,-82,611],[-151,680,-129,715],
];

// Distância positiva no interior. O teste grosseiro evita percorrer a lista no restante do reino.
export function cultivo(x,z) {
  if(x< -155 || x> -15 || z<570 || z>720) return -10;
  let d=-10;
  for(let i=0;i<talhoes.length;i++) {
    const t=talhoes[i];
    d=Math.max(d,Math.min(x-t[0],z-t[1],t[2]-x,t[3]-z));
  }
  return d;
}

// Grade absoluta para manter a posição dos pés ao carregar e descarregar o terreno.
export function semear(ch,mundo) {
  const linhas=[];
  for(const [x0,z0,x1,z1] of talhoes) {
    if(ch.x0>=x1 || ch.x0+ch.size<=x0 || ch.z0>=z1 || ch.z0+ch.size<=z0) continue;
    for(let i=0;x0+.6+i*.74<x1-.3;i++) {
      const x=x0+.6+i*.74;
      for(let j=0;z0+.55+j*.65<z1-.3;j++) {
        const a=hash2(i,j,x0+1000), b=hash2(i,j,z0);
        const px=x+.28*(b-.5), pz=z0+.55+j*.65+.37*(a-.5);
        if(px<ch.x0 || px>=ch.x0+ch.size || pz<ch.z0 || pz>=ch.z0+ch.size) continue;
        linhas.push([px,mundo.height(px,pz)-.075,pz,a,b]);
      }
    }
  }
  return linhas;
}

function cerca(p,x,z,dx,dz,n) {
  for(let i=0;i<n;i++) {
    if(Math.abs(i-n/2)<1) continue; // abertura para entrar a pé
    const a=x+dx*(i+.5), b=z+dz*(i+.5);
    p.colocar(a,b,-Math.atan2(dz,dx),()=>{
      const l=Math.hypot(dx,dz), base=p.mundo.height(a,b);
      const h0=p.mundo.height(a-dx/2,b-dz/2)-base;
      const h1=p.mundo.height(a+dx/2,b+dz/2)-base;
      p.colisor(0,0,l,.18,true);
      for(const s of [-1,1]) p.caixa(s*(l/2-.06),.52+(s<0?h0:h1),0,.13,1.31,.21,0x62402e);
      for(const h of [.4,.91]) p.viga(-l/2,h0+h,.088,l/2,h1+h,.088,.13,0x955e38);
      if(i%3===1) p.viga(-l/2,h0+.4,-.074,l/2,h1+.91,-.074,.1,0x62402e);
    });
  }
}

function feno(p) {
  p.colisor(0,0,2.9,2.9);
  p.cilindro(0,.85,0,1.78,2.06,0xa96d25,1.41,0,14);
  p.cilindro(0,2.5,0,1.7,1.54,0xd69c36,.39,0,14);
  p.caixa(0,3.31,0,.15,1.13,.15,0x62402e);
  // Palha em camadas sobrepostas com fibras finas caindo pelas bordas.
  for(let j=0;j<5;j++) {
    const y=.28+j*.63, r=j<3?1.89-j*.1:1.52-(j-3)*.51;
    p.cilindro(0,y,0,r,.8,j%2?0xcb8e2d:0xe1a945,r-(j>2?.62:.34),0,17);
    if(p.perto) for(let i=0;i<29;i++) {
      const a=i*2.4+j, c=Math.cos(a), s=Math.sin(a);
      p.viga((r+.066)*c,y-.49,(r+.066)*s,(r-.29)*c,y+.14,(r-.29)*s,.044,
        i%2?0xe9b654:0xad7121);
    }
  }
}

export function fazendas(p) {
  for(const [x,z,u,v] of talhoes) {
    const n=Math.round((v-z)/2.7), m=Math.round((u-x)/2.7);
    cerca(p,x-.45,z,0,(v-z)/n,n);
    cerca(p,x,v+.45,(u-x)/m,0,m);
  }
  for(const [x,z] of [[-58,649],[-57.5,617],[-48,669],[-125,704],[-98,615]])
    p.colocar(x,z,0,feno);
}
