import { petalas } from './margens.js';
import { fazendas } from './campos.js';
// Vale-Claro. Posições relativas à praça, orientação local para +Z.
import { mulberry32 } from '../util.js';
import { PISO, PEDRA, TABUA, TELHA, TECIDO, ARDOSIA, PALHA } from './superficies.js';
import { Construcao, luz } from './construcao.js';

const PI = Math.PI, lados = [-1,1];
const madeira = 0x62402e, trave = 0x402b24, ripas = 0x955e38, pedra = 0x837a70;
const ouro = 0xeab755, ferro = 0x34363c, cal = 0xf2d6a3, lousa = 0x38516a;
const lampiao = luz(0xffb14a,1.85);
const janela = luz(0xffb457, 0.93), fogo = luz(0xff7822, 3.4), vela = luz(0xffd672, 4);
const telha = 0xa73e27, musgo = 0x497563, anil = 0x365882;

const tipoTelhado=cor=>cor===lousa||cor===0x37445b?ARDOSIA:cor===0x936531||cor===0x97582d?PALHA:TELHA;
const materiais = new Map([
  [lousa,ARDOSIA], [0xb15137,TELHA],
  [madeira,TABUA], [trave,TABUA], [ripas,TABUA], [pedra,PEDRA],
  [0xc2ab8a,PEDRA], [0xd7be96,PEDRA], [0x6c6260,PEDRA], [0x6c6462,PEDRA],
]);

function telhado(p, w, d, y, h, cor) {
  const a = w/2 + 0.62, b = h + 0.44, l = Math.hypot(a,b), incl = Math.atan2(b,a);
  for (const s of lados) {
    p.caixa(s*a/2, y+h-b/2,0, l,0.23,d+1.1, cor, -s*incl,0,0,tipoTelhado(cor));
    p.caixa(s*a,y-0.48,0, 0.21,0.24,d+1.22,trave);
    for (const ponta of lados) {
      p.viga(0,y+h+0.09,ponta*(d/2+0.56),s*(a+0.07),y-0.5,ponta*(d/2+0.56),0.22,madeira);
    }
    if (!p.perto) continue;
    // Caibros salientes e testeira. A fileira de telhas é desenhada no material.
    for(let i=-Math.floor(d/2);i<=Math.floor(d/2);i++) {
      p.caixa(s*(a-.31),y-.42,i,.86,.18,.2,madeira,-s*incl);
    }
  }
  p.caixa(0,y+h+0.08,0,0.35,0.3,d+1.45,madeira);
}

function floreira(p,x,y,z) {
  p.caixa(x,y,z,1.35,0.24,0.38,ripas);
  for(const s of lados) p.folhas(x+s*.36,y+.21,z,.45,.24,0x79a039);
  p.caixa(x,y+0.12,z,1.44,0.06,0.42,madeira);
  for(let i=-3; i<=3; i++) {
    p.rocha(x+i*0.18,y+0.21,z,0.23,0.19,0.25,i%2?0x587d30:0x39653e);
    p.rocha(x+i*0.19,y+0.33+0.04*(i%2),z+0.15,0.11,0.1,0.12,i%2?0xffdb68:0xe16b75);
  }
}

function vidraca(p,x,y,z,cor,especial=false) {
  p.caixa(x,y,z,1.16,1.37,0.15,trave);
  p.caixa(x,y,z+0.085,0.95,1.12,0.035,especial?0x31232b:janela);
  if (!p.perto) return;
  for (const s of lados) {
    p.caixa(x+s*0.79,y,z+0.12,0.4,1.26,0.09,cor);
    for(const t of lados) p.caixa(x+s*0.79,y+t*0.42,z+0.18,0.41,0.069,0.06,trave);
  }
  p.caixa(x,y,z+0.13,0.07,1.21,0.06,madeira);
  p.caixa(x,y+0.09,z+0.13,1.1,0.08,0.06,madeira);
  p.caixa(x,y-0.69,z+0.13,1.36,0.12,0.4,madeira);
  if (especial) {
    p.cilindro(x+0.21,y-0.42,z+0.22,0.06,0.42,cal);
    p.rocha(x+0.21,y-0.12,z+0.22,0.054,0.134,0.054,vela);
    p.ponto(x+0.21,y-0.08,z+0.46,0xff9f42,2.2,2.9);
    // A fita azul na janela identifica a casa de Aveline.
    p.caixa(x-0.8,y-0.76,z+0.28,0.14,1.1,0.06,anil,-0.13);
  } else floreira(p,x,y-0.83,z+0.28);
}

function porta(p,z,cor) {
  p.caixa(0,1.2,z,1.84,2.52,0.22,trave);
  p.caixa(0,1.15,z+0.12,1.47,2.31,0.12,cor);
  if (!p.perto) return;
  for (let i=-2; i<=2; i++) p.caixa(i*0.29,1.14,z+0.19,0.025,2.27,0.018,madeira);
  for (const s of lados) p.caixa(0,1.16+s*0.72,z+0.24,1.48,0.118,0.08,ferro);
  p.rocha(-0.48,1.1,z+0.3,0.09,0.09,0.09,ouro);
  p.caixa(0,0.07,z+0.37,2.1,0.2,0.82,pedra);
  p.caixa(0,2.54,z+0.49,2.36,0.16,1.27,madeira,0,0.22);
  for (const s of lados) p.viga(s*0.88,1.97,z,s*0.88,2.48,z+0.91,0.12,trave);
}

// Um só lote para as trepadeiras, as pedras de cantaria e os vitrais.
function hera(p,x,y,z,comprimento,semente) {
  const rng=mulberry32(semente);
  for(let j=-2;j<=2;j++) {
    const n=Math.floor(comprimento*(.4+rng()*.65)/.18);
    for(let i=0;i<n;i++) {
      const a=x+j*.19+.095*Math.sin(j+i*.71);
      const b=y-i*.18+.04*rng();
      p.rocha(a,b,z,.18,.21,.135,[0x3e622e,0x829732,0x527734][(i+j+3)%3],i);
      if (rng()<.13) p.rocha(a+.04,b-.05,z+.105,.071,.085,.066,0xce5877);
    }
  }
}

function ornamentos(p) {
  const calcario=0xe6cc9f;
  const vitrais=[luz(0x29cacc,1.36),luz(0xbd3856,1.73),luz(0xffb02c,1.8)];
  for(let i=0;i<12;i++) {
    const a=i*PI/6+PI/12, x=Math.sin(a), y=Math.cos(a);
    p.caixa(x*1.66,5.8+y*1.66,8.36,.85,.22,.34,calcario,-a);
    p.caixa(x*.96,5.8+y*.96,8.47,.275,.51,.087,vitrais[i%3],-a);
    p.caixa(x*.74,5.8+y*.74,8.53,.21,.21,.078,ouro,PI/4-a);
    p.rocha(x*1.67,5.8+y*1.67,8.52,.087,.087,.087,ouro);
  }
  // Arco da entrada e contrafortes.
  for(let i=-5;i<=5;i++) {
    const a=PI*i/11;
    p.caixa(1.29*Math.sin(a),1.7+1.28*Math.cos(a),8.55,.353,i===0?.48:.32,.51,calcario,-a);
  }
  for(const s of lados) {
    p.caixa(1.29*s,.8,8.55,.32,1.72,.51,calcario);
    for (const y of [.19,1.64]) p.caixa(1.29*s,y,8.55,.53,.31,.7,pedra);
    for (const y of [1.04,3.52,8.54,10.07]) p.caixa(2*s,y,8,.66,.18,.74,calcario);
    p.caixa(s*3.09,3.68,6.62,1.24,3.8,.28,trave);
    p.caixa(s*3.09,3.68,6.8,.93,3.58,.14,anil);
    for (const y of [2.05,5.3]) p.caixa(s*3.09,y,6.91,.92,.074,.09,ouro);
    for(const t of lados) p.caixa(s*3.09,3.8,6.91,.096,1.54,.07,ouro,t*.44);
    p.rocha(s*3.09,3.8,7,.19,.19,.11,ouro);
    hera(p,s*3.94,5.88,6.72,4,43+s);
    hera(p,s*2,8.16,8.29,s===1?2:3.4,5+s);
    for (const t of lados) {
      p.viga(0,13.17,6+t*1.66,s*1.66,11.77,6+t*1.66,.22,trave);
      p.viga(s*2.72,13.46,6+t*2.72,s*1.49,15.06,6+t*1.49,.126,ouro);
      p.viga(s*1.49,15.06,6+t*1.49,0,20.1,6,.126,ouro);
    }
  }
  for(let i=0;i<3;i++) p.caixa(0,.065-i*.056,8.87+i*.32,3.42+i*.47,.16,.5,0xae9781);
}

function mansarda(p,x,y,z,cor) {
  p.caixa(x,y,z,1.88,1.49,1.91,cal);
  p.oitao(x,y+.74,z,1.88,1.1,1.91,cal);
  p.caixa(x,y,z+.98,1.06,1.22,.13,trave);
  p.caixa(x,y,z+1.06,.85,.98,.06,janela);
  p.caixa(x,y,z+1.1,.078,1,.034,madeira);
  p.caixa(x,y,z+1.1,.87,.09,.034,madeira);
  for(const s of lados) {
    p.caixa(x+s*.89,y,z+.99,.16,1.56,.16,madeira);
    p.caixa(x+s*.59,y+1.22,z,1.8,.16,2.4,cor,-s*.82,0,0,tipoTelhado(cor));
    p.caixa(x+s*.59,y+1.22,z+1.2,1.93,.19,.18,trave,-s*.82);
  }
  p.caixa(x,y-.61,z+1.16,2,.19,.48,madeira);
}

export function casa(p,w,d,y,cor,portada,especial=false) {
  const h=w*0.5, a=w/2, b=d/2;
  p.colisor(0,0,w+0.12,d+0.12);
  p.caixa(0,0.2,0,w+0.3,1.02,d+0.24,pedra);
  p.caixa(0,y/2,0,w,y,d,especial?0xffe0af:0xe7c99c);
  p.oitao(0,y,0,w,h,d,cal);
  telhado(p,w,d,y,h,cor);
  for (const s of lados) {
    p.caixa(0,y,s*b,w+0.32,0.24,0.24,trave);
    p.caixa(0,y+h/2,s*b,0.21,h,0.16,madeira);
    for(const t of lados) {
      p.caixa(t*a,y/2,s*b,0.28,y+0.1,0.28,trave);
      p.viga(t*(a-0.15),y+0.1,s*b,t*0.1,y+h*0.98,s*b,0.17,madeira);
      if(p.perto) p.viga(t*1.28,y,s*b,t*1.28,y+h-1.27,s*b,0.14,madeira);
    }
    p.caixa(s*a,y/2,0,0.21,y,0.23,trave);
    p.caixa(s*a,0.73,0,0.16,0.17,d,madeira);
    if (y>4) p.caixa(s*a,2.99,0,0.2,0.24,d,trave);
    p.local(s*a,0,0,s*PI/2,()=>{
      for(const t of lados) {
        vidraca(p,t*d*0.25,1.88,0,portada);
        if(y>4) vidraca(p,t*d*0.25,y-1.36,0,portada);
      }
    });
  }
  p.caixa(0,y>4?2.99:0.7,b,w,0.21,0.18,madeira);
  porta(p,b,portada);
  if(p.perto) {
    for (const s of lados) {
      p.viga(s*(a-.18),y-1.4,b+.06,s*(a-1.4),y,b+.06,.16,madeira);
      p.viga(s*.95,y,b+.06,s*(a-1.48),y+h*.38,b+.06,.15,madeira);
      p.caixa(s*1.22,y*.5,b+.055,.15,y,.14,trave);
      if (y>4) p.viga(s*.13,3,b+.08,s*1.22,y-.02,b+.08,.136,madeira);
      for(let i=0;i<5;i++) p.caixa(s*a,.25+i*.415,b,i%2?.51:.71,.38,i%2?.66:.44,0x988678);
    }
    hera(p,-a+.43,y-.15,b+.16,2.6,Math.floor(w*63+y));
    if (w>=8 || h>3.65) p.local(0,0,0,PI/2,()=>mansarda(p,0,y+h*.44,w*.23,cor));
  }
  p.local(0,0,-b,PI,()=>{
    p.caixa(0,y/2,0,0.19,y,0.19,madeira);
    p.caixa(0,y>4?2.99:0.7,0,w,0.21,0.18,madeira);
    for (const s of lados) vidraca(p,s*a*0.51,1.88,0,portada);
  });
  for (const s of lados) {
    vidraca(p,s*a*0.63,1.83,b,portada,especial && s===1);
    if (y>4) vidraca(p,s*a*0.63,y-1.34,b,portada);
  }
  p.caixa(0,y+h*0.39,b+0.11,0.82,0.82,0.12,trave,PI/4);
  p.caixa(0,y+h*0.39,b+0.18,0.54,0.54,0.07,janela,PI/4);
  p.caixa(-a*0.53,y+h-1.04,-d*0.26,0.86,3.36,0.89,pedra);
  p.caixa(-a*0.53,y+h+0.65,-d*0.26,1.07,0.27,1.08,trave);
  if(!especial) p.fumaca(-a*.53,y+h+.76,-d*.26,.83);
  if(p.perto) {
    for(const s of lados) {
      p.caixa(-a*.53+s*.3,y+h+.99,-d*.26,.16,.46,.63,pedra);
      p.caixa(s*.64,2.7,b+.49,.115,.21,1.18,madeira,0,.22);
    }
    p.caixa(-a*.53,y+h+1.25,-d*.26,1.03,.16,.91,lousa);
    p.ponto(-a*.63,1.81,b+.53,0xffb14d,10,4.1,true);
  }
}

function capela(p) {
  p.colisor(0,0,8.6,13);
  p.caixa(0,3,0,8.4,6.45,13,0xc2ab8a);
  p.oitao(0,6.2,0,8.4,4.6,13,cal);
  telhado(p,8.4,13,6.2,4.6,lousa);
  for (const s of lados) {
    p.local(s*4.2,0,0,s*PI/2,()=>{
      for(let i=-2; i<=2; i++) {
        p.caixa(i*3,2.53,0.22,0.6,5.3,0.76,pedra);
        p.caixa(i*3,0.7,0.29,0.9,1.7,0.98,0x6c6462);
        if(i===2) continue;
        const x=i*3+1.5;
        p.caixa(x,3.25,0,1.24,3.14,0.25,trave);
        p.caixa(x,3.25,0.15,0.95,2.91,0.08,janela);
        p.caixa(x,3.25,0.22,0.09,3.1,0.08,trave);
        p.caixa(x,4.64,0.08,0.99,0.99,0.12,trave,PI/4);
      }
    });
  }
  // Campanário e rosácea sobre o pórtico.
  p.colisor(0,6,4.4,4.4);
  p.caixa(0,5.15,6,4.3,10.6,4.3,0xd7be96);
  for(const s of lados) for(const t of lados) {
    p.caixa(s*2,5.2,6+t*2,0.42,10.55,0.42,pedra);
    p.caixa(s*1.66,11.78,6+t*1.66,0.37,3.2,0.37,madeira);
  }
  for(const y of [3.25,8.28,10.3,13.3]) p.caixa(0,y,6,4.92,0.34,4.92,trave);
  p.cilindro(0,11.8,6,1.1,1.65,0xaf7531,0.47);
  p.cilindro(0,11.03,6,1.2,0.2,ouro);
  p.rocha(0,10.86,6,0.23,0.33,0.23,ferro);
  p.local(0,13.46,6,PI/4,()=>{
    p.cilindro(0,0.79,0,3.87,1.65,lousa,2.07,0,4);
    p.cilindro(0,4.14,0,2.12,5.14,lousa,0.02,0,4);
  });
  p.rocha(0,20.06,6,0.37,0.42,0.37,ouro);
  p.caixa(0,20.84,6,0.14,1.62,0.14,ouro);
  p.caixa(0,21.02,6,1.06,0.14,0.14,ouro);
  porta(p,8.16,madeira);
  for(const s of lados) {
    p.ponto(s*1.77,2.38,8.86,0xffad48,21,5.4,true);
    p.caixa(s*1.78,2.63,8.47,.18,.18,.77,ferro);
    p.cilindro(s*1.78,2.26,8.81,.21,.63,lampiao,.26,0,6);
    p.cilindro(s*1.78,2.61,8.81,.36,.24,ferro,.08,0,6);
    p.cilindro(s*1.78,1.91,8.81,.27,.11,ouro);
  }
  if (p.perto) ornamentos(p);
  p.cilindro(0,5.8,8.19,1.54,0.22,trave,1.54,PI/2,16);
  p.cilindro(0,5.8,8.33,1.33,0.13,janela,1.33,PI/2,16);
  for(let i=0;i<6;i++) p.caixa(0,5.8,8.44,0.1,2.8,0.1,madeira,i*PI/6);
  p.caixa(0,5.8,8.52,0.86,0.86,0.12,anil,PI/4);
  p.caixa(0,5.8,8.61,0.48,0.48,0.1,ouro,PI/4);
}

export function barril(p,x,z) {
  p.cilindro(x,0.26,z,0.38,0.56,ripas,0.48);
  p.cilindro(x,0.81,z,0.48,0.56,0x845233,0.38);
  for(const y of [0.15,0.54,0.96]) p.cilindro(x,y,z,y===0.54?0.5:0.43,0.085,ferro);
  p.cilindro(x,1.09,z,0.33,0.03,madeira);
}

function banca(p,cor) {
  p.colisor(0,0,4.2,2.2);
  p.caixa(0,0.49,0.49,4,0.98,1.1,madeira);
  if (p.perto) {
    for(let i=-6;i<=6;i++) p.caixa(i*.305,.51,1.07,.29,.94,.084,ripas);
    for(const s of lados) {
      p.caixa(0,.46+s*.34,1.14,4.1,.116,.1,trave);
      barril(p,s*1.62,-.37);
    }
  }
  p.caixa(0,0.95,0.49,4.25,0.16,1.28,ripas);
  for(const s of lados) {
    for(const t of lados) p.caixa(s*1.94,1.52,t*0.91,0.12,3.2,0.12,trave);
    p.viga(s*1.94,2.45,1,s*1.94,3.3,0,0.13,madeira);
  }
  for(let i=-4; i<=4; i++) {
    const tecido = i%2 ? 0xf7db9b : cor;
    for(const s of lados) p.caixa(i*0.51,3.04,s*0.69,0.51,0.095,1.55,tecido,0,s*0.45,0,TECIDO);
    p.caixa(i*0.51,2.58,1.39,0.51,0.29,0.068,tecido);
    p.rocha(i*0.51,2.44,1.39,0.29,0.16,0.06,tecido);
  }
  if (!p.perto) return;
  for(let i=-1; i<=1; i++) {
    p.caixa(i*1.26,1.09,0.5,1.16,0.21,1,0xb2814f);
    for(let a=-2;a<=2;a++) for(let b=-1;b<=1;b++)
      p.rocha(i*1.26+a*0.205,1.25+0.04*(2-Math.abs(a)),0.52+b*0.24,0.135,0.14,0.13,[0xbb3425,0x9fb439,0xf7a129][i+1],a+b);
  }
}

function forja(p) {
  p.caixa(0,3.47,5.64,8.94,0.3,3.89,lousa,0,0.24);
  p.caixa(0,2.99,7.42,9.06,0.24,0.23,madeira);
  for (const s of lados) {
    p.caixa(s*4,1.53,7.1,0.28,3.16,0.28,trave);
    p.viga(s*4,2.04,7.1,s*3.04,3,7.1,0.23,madeira);
    p.colisor(s*4,7.1,0.3,0.3);
  }
  p.colisor(2.56,4.99,2.4,2.04);
  p.caixa(2.56,1.28,4.95,2.36,2.68,1.88,pedra);
  p.caixa(2.56,1.23,5.93,1.67,1.57,0.12,ferro);
  p.caixa(2.56,0.52,6.04,2.56,0.77,0.61,0x574743);
  p.caixa(2.56,1.04,6.06,1.45,0.21,0.42,fogo);
  for (let i=-2;i<=2;i++) p.rocha(2.56+i*0.24,1.14,6.05,0.21,0.64-0.13*Math.abs(i),0.12,i%2?vela:fogo);
  p.ponto(2.56,1.6,6.5,0xff7628,28,7.4);
  p.fumaca(2.56,6.75,5.04,1.3);
  p.fumaca(2.56,1.01,6.2,.87,true);
  p.caixa(2.56,4.5,5.04,1.29,4,1.3,0x6c6260);
  p.caixa(2.56,6.55,5.04,1.56,0.33,1.6,ferro);
  p.colisor(-1.26,6.58,1.29,0.87,true);
  p.cilindro(-1.26,0.37,6.58,0.53,0.83,ripas,0.45);
  p.caixa(-1.26,0.94,6.58,0.52,0.44,0.43,ferro);
  p.caixa(-1.26,1.21,6.58,1.36,0.22,0.53,ferro);
  p.oitao(-0.44,1.1,6.58,0.55,0.21,0.38,ferro);
  p.colisor(-3,4.75,1.8,0.94,true);
  barril(p,-3.45,4.75);
  barril(p,-2.48,4.75);
  // Placa suspensa com a silhueta da bigorna em latão.
  for(const i of [-0.55,0.55]) p.caixa(i,2.76,7.59,0.06,0.64,0.06,ferro);
  p.caixa(0,2.38,7.59,1.72,0.87,0.13,madeira);
  p.caixa(0,2.38,7.67,1.58,0.75,0.06,ferro);
  for (const y of [2.17,2.55]) p.caixa(0,y,7.73,y>2.3?1.12:0.66,0.13,0.06,ouro);
  p.caixa(0,2.35,7.73,0.36,0.38,0.06,ouro);
}

// Pedras soltas se misturam ao calçamento da praça nas quatro saídas.
function caminhos(p) {
  if (!p.perto) return;
  const rng=mulberry32(711);
  const cores=[0xa88c70,0x887466,0x948575,0xc0a17c,0x796252];
  for(const a of [0,Math.PI-.1,Math.atan2(100,-40),Math.atan2(-50,-60)]) {
    p.local(0,0,0,a,()=>{
      for(let i=0;i<52;i++) {
        const z=9.55+i*.49;
        const borda=.28+i*.012;
        for(let j=-5;j<=5;j++) {
          if (rng() < borda+.025*Math.abs(j)) continue;
          const x=(j+.43*(i%2))*.64;
          const cor=cores[Math.floor(rng()*cores.length)];
          p.caixa(x,-.056+rng()*.017,z,.49+rng()*.146,.14,.375+rng()*.093,cor,0,0,.16*rng()-.08,PISO);
        }
        for(const s of lados) {
          const x=s*(2.8+1.88*rng());
          p.rocha(x,.026,z,.12+rng()*.2,.061+rng()*.087,.1+rng()*.13,cores[i%5],rng()*PI);
          if(rng()<.62) for(let j=0;j<6;j++) {
            const tx=x+s*rng()*.51,tz=z+.35*rng();
            p.viga(tx,-.05,tz,tx+rng()*.27-.13,.11+.22*rng(),tz+.11,.036,0x748834,.064);
          }
        }
      }
    });
  }
}

function praca(p) {
  caminhos(p);
  if(p.perto){
    // Folhas secas acumuladas nas beiradas e nos vãos do calçamento.
    const sorte=mulberry32(271);
    for(let k=0;k<31;k++){
      const t=sorte()*2*PI,r=8+sorte()*4, x=Math.sin(t)*r, z=Math.cos(t)*r;
      for(let j=0;j<14;j++){
        const u=x+sorte()*2-1,v=z+sorte()*2-1,a=sorte()*PI*2;
        const dx=Math.sin(a)*.086,dz=Math.cos(a)*.086;
        p.painel([u-dx,.031,v-dz],[u-dz*.53,.041,v+dx*.53],[u+dx,.054,v+dz],
          [u+dz*.46,.038,v-dx*.46],j%3===0?0xc89135:j%3===1?0x86602e:0x716735,0);
      }
    }
  }
  const rng = mulberry32(701);
  const cores = [0x98816c,0xa88f75,0x877769,0x9b8a74,0xad957f];
  // Cada anel tem juntas desencontradas. O miolo fica livre para o duelo.
  for(let i=0; i<15; i++) {
    const r=1.66+i*0.55, n=Math.round(PI*2*r/0.85);
    if(!p.perto && i>0 && i<14) continue;
    for(let j=0;j<n;j++) {
      const a=(j+0.5*(i%2))*PI*2/n;
      const destaque=i===0||i===13;
      if (!destaque && i>8 && rng()<0.13*(i-8)) continue;
      const cor=destaque?0x736255:cores[Math.floor(rng()*cores.length)];
      p.caixa(Math.sin(a)*r,-0.039+0.01*rng(),Math.cos(a)*r,2*PI*r/n-0.035,0.12,0.516,cor,0,0,a,PISO);
    }
  }
  p.cilindro(0,-0.04,0,1.48,0.13,0x655348,1.48,0,32);
  for(let i=0; i<8; i++) p.local(0,0,0,i*PI/4,()=>{
    p.caixa(0,0.029,0.74,0.054,0.016,1.14,0xc19c60);
    p.caixa(0,0.031,0.94,0.22,0.016,0.22,0xd3ae6c,0,0,PI/4);
  });
  p.cilindro(0,0.044,0,0.41,0.025,0xd8ac61);
}

export function carroca(p) {
  p.colisor(0,0,2.24,3.34,true);
  p.caixa(0,0.89,0,1.91,0.28,3.21,madeira);
  for (const s of lados) {
    p.caixa(s*0.68,0.8,2.34,0.13,0.16,2.1,trave);
    for(let i=0;i<3;i++) {
      p.caixa(s*0.88,1.16+i*0.25,0,0.12,0.21,3.16,ripas);
      p.caixa(0,1.16+i*0.25,-1.55,1.85,0.21,0.14,ripas);
    }
    for(const t of lados) p.caixa(s*0.93,1.34,t*1.39,0.15,1.14,0.15,trave);
    p.local(s*1.15,0.83,0,PI/2,()=>{
      p.cilindro(0,0,0,0.2,0.4,trave,0.2,PI/2);
      for(let i=0;i<12;i++) {
        const a=i*PI/6;
        p.caixa(Math.cos(a)*0.75,Math.sin(a)*0.75,0,0.14,0.43,0.19,ferro,a);
        if(i<6) p.caixa(0,0,0,0.08,1.46,0.09,madeira,a);
      }
    });
  }
  for(let i=-1;i<=1;i++) p.rocha(0,1.56,i*0.87,0.87,0.69,0.68,0xc7a058,i);
}

function cerca(p,n) {
  const l=n*2.4;
  p.colisor(0,0,l,0.2,true);
  for(let i=0;i<=n;i++) p.caixa(i*2.4-l/2,0.57,0,0.19,1.28,0.19,madeira);
  for(const y of [0.42,0.91]) p.caixa(0,y,0.11,l,0.14,0.13,ripas);
}

function haste(p) {
  p.colisor(0,0,0.48,0.48);
  p.cilindro(0,0.31,0,0.41,0.75,pedra,0.27);
  p.caixa(0,1.91,0,0.18,3.91,0.18,trave);
  p.caixa(0.38,3.53,0,1.22,0.12,0.14,madeira);
  p.viga(0,2.85,0,0.64,3.51,0,0.12,trave);
  p.caixa(0.81,3.29,0,0.05,0.48,0.05,ferro);
  p.caixa(0.81,2.94,0,0.36,0.5,0.36,lampiao);
  p.ponto(.81,2.62,0,0xffa447,46,8.8,true);
  for(const s of lados) {
    p.caixa(0.81,2.94+s*0.28,0,0.51,0.085,0.51,ferro);
    for(const t of lados) p.caixa(0.81+s*0.18,2.94,t*0.18,0.04,0.54,0.04,ferro);
  }
  p.cilindro(0.81,3.35,0,0.33,0.24,ferro,0,0,4);
}

// Bordas baixas, ramos e grupos de folhas quebram o contorno das copas.
export function arvore(p,altura,semente) {
  const rng=mulberry32(semente), folhas=mulberry32(semente+38);
  p.colisor(0,0,0.68,0.68);
  p.cilindro(0,altura*.3,0,.51,altura*.68,madeira,.18);
  const verde=[0x507138,0x6d913d,0x89a53e,0xa3b843];
  for(let i=0;i<12;i++) {
    const a=i*2.4, r=i>8?rng():1.45+rng()*1.5;
    const x=r*Math.cos(a), z=r*Math.sin(a), y=altura*((i>8?.96:.65)+.2*rng());
    p.viga(0,altura*.38,0,x,y,z,.217,madeira);
    p.rocha(x,y,z,2,1.43+rng()*.53,2,verde[i>8?2:1],a);
    p.folhas(x,y,z,2.62,1.96,i>8?0xaec850:0x88ab3d);
    if(!p.perto) continue;
    // As folhas recortadas já formam as bordas das copas nas qualidades com cartões.
    if(p.chunk.copas)continue;
    for(let k=0;k<14;k++) {
      const b=k*2.4+a, h=folhas()*2.7-1.25;
      const d=(1.85+folhas()*.44)*Math.sqrt(1-h*h/2.42);
      const u=x+Math.sin(b)*d, v=z+Math.cos(b)*d;
      const cor=verde[Math.floor((h+1.25)*.97+folhas())];
      p.rocha(u,y+h,v,.74+folhas()*.43,.53+folhas()*.37,.81,cor,b);
      for(let t=0;t<3;t++) p.rocha(u+folhas()*1.6-.8,y+h+folhas()-.55,v+folhas()*1.6-.8,
        .4,.25,.36,cor,b+t);
    }
  }
  if(p.perto) for(let i=0;i<11;i++){
    const a=i*2.4, r=.98+rng()*.82;
    p.viga(0,.86,0,Math.cos(a)*r,-.12,Math.sin(a)*r,.29,madeira);
    p.rocha(r*Math.cos(a),.22,r*Math.sin(a),.55,.43,.52,verde[i%3],a);
  }
}

function jardim(p,n) {
  if (!p.perto) return;
  const rng = mulberry32(n*73);
  const cores=[0xffcf4a,0xffead3,0xb78cdb,0xf24d52];
  for (let i=0;i<n;i++) {
    const x=(i-n/2)*.44, z=rng()-.5;
    p.rocha(x,.13,z,.61,.27+rng()*.17,.52,i%2?0x426225:0x608039,rng()*PI);
    p.folhas(x,.25,z,.62,.38,0x7d9e36);
    p.rocha(x,.04,.59,.32,.15,.25,i%2?0x897767:0x72614e,rng()*PI);
    for(let j=0;j<7;j++) {
      const u=x+rng()*.64-.32, v=z+.55*rng(),h=.29+rng()*.37;
      p.rocha(u,h*.46,v,.127,h*.61,.14,j%2?0x5d8b35:0x97ac3e);
      if(j%3===0) continue;
      const cor=cores[(i+Math.floor(j/3))%4];
      petalas(p,u,h,v,.127,[cor,cor,0xffdfac]);
      for(const s of lados)p.painel([u,h*.44,v],[u+s*.067,h*.68,v-.058],
        [u+s*.18,h*.78,v],[u+s*.074,h*.62,v+.041],0x588833,0);
    }
  }
}

// Guirlanda de retalhos nas entradas do mercado. A passagem tem mais de 3 m.
function bandeiras(p,largura) {
  const n=17, altura=i=>5.2-1.08*Math.sin(PI*i/n);
  for(const s of lados) {
    p.caixa(s*largura/2,2.7,0,0.14,5.46,0.14,madeira);
    p.colisor(s*largura/2,0,0.18,0.18);
    p.rocha(s*largura/2,5.51,0,0.16,0.21,0.16,ouro);
  }
  for(let i=0;i<n;i++) {
    const x=largura*(i/n-0.5), d=largura/n;
    p.viga(x,altura(i),0,x+d,altura(i+1),0,0.041,trave);
    const cor=[anil,0xb85c2d,0xd5a540,musgo][i%4];
    const y=(altura(i)+altura(i+1))/2;
    p.caixa(x+d/2,y-0.16,0,d*0.73,0.38,0.032,cor,0,0,0,TECIDO);
    p.caixa(x+d/2,y-0.34,0,d*0.51,d*0.51,0.022,cor,PI/4,0,0,TECIDO);
    if (p.perto) for (const t of lados) {
      p.caixa(x+d/2,y-.05,.021*t,d*.71,.023,.009,cal);
      p.caixa(x+d/2,y-.257,.022*t,.156,.156,.012,cal,PI/4);
      p.caixa(x+d/2,y-.257,.03*t,.093,.093,.01,cor,PI/4);
    }
  }
}

function moinho(p) {
  p.colisor(0,0,6.55,6.55);
  p.cilindro(0,5.7,0,3.93,12.8,cal,2.46);
  p.cilindro(0,0.8,0,4.1,2.4,pedra,3.87);
  p.cilindro(0,12.3,0,3.51,0.51,madeira);
  p.cilindro(0,14.34,0,3.55,3.98,0xb15137,0.18);
  for(const y of [4,8,11.8]) p.cilindro(0,y,0,4.03-y*0.115,0.29,madeira);
  porta(p,3.8,madeira);
  // Galeria externa sob a passagem das pás. Vista para os talhões de trigo.
  p.cilindro(0,7.98,0,4.17,.22,ripas,4.22,0,16);
  for(let i=0;i<16;i++) p.local(0,0,0,i*PI/8,()=>{
    p.viga(0,6.54,3,0,7.94,4.06,.17,trave);
    p.caixa(0,8.55,4.1,.13,1.18,.13,madeira);
    for(const y of [8.51,9.11]) p.viga(0,y,4.1,1.57,y,3.79,.11,trave);
    p.viga(0,11.46,2.61,0,12.22,3.37,.14,madeira);
    p.viga(0,12.42,3.54,0,16.3,.19,.09,0x833124);
  });
  for(let i=0;i<6;i++) p.local(0,0,0,(i+.25)*PI/3,()=>{
    vidraca(p,0,5.52,3.27,anil);
    if(i!==0) vidraca(p,0,10.36,2.8,musgo);
    p.viga(1.62,4,3.04,1.41,7.91,2.61,.19,trave);
    p.viga(1.41,8.14,2.61,1.22,12,2.25,.18,madeira);
  });
  for(let i=0;i<7;i++) p.cilindro(0,12.52+i*.546,0,3.54-i*.466,.16,0x8b3325,3.47-i*.466);
  p.cilindro(0,16.88,0,.071,1.45,ferro);
  p.rocha(0,16.4,0,.35,.38,.35,ouro);
  p.painel([0,17.51,0],[2.52,17.64,.28],[1.9,17.13,.17],[0,16.84,0],anil,TECIDO);
  p.cilindro(0,10.7,3.7,0.5,3.4,trave,0.5,PI/2);
  // O Moinho Parado tem as pás fixas e entra no mesmo lote da torre.
  for(let i=0;i<4;i++) {
    const a=0.55+i*PI/2, c=Math.cos(a), s=Math.sin(a);
    const parte = (x,y,w,h,d,cor,z=0) => p.caixa(x*c-y*s,10.7+y*c+x*s,5.12+z,w,h,d,cor,a);
    parte(0,4.21,0.26,8.68,0.33,trave);
    parte(0.86,5.46,1.49,5.83,0.1,cal);
    parte(1.6,5.46,0.11,6.05,0.15,madeira);
    for(let k=0;k<7;k++) parte(0.83,2.53+k*0.98,1.87,0.09,0.18,madeira,0.07);
  }
  p.cilindro(0,10.7,5.12,0.74,0.88,madeira,0.53,PI/2);
}

// Mantém livres as saídas para a floresta, a encruzilhada e Pedra-Fria.
export const casas = [
  [-15,3,1.80, 8,7,4.0, lousa,anil], // Aveline
  [17,4.5,-1.86, 8.6,8,5.8, telha,madeira], // Hilda
  [10,-16,-0.55, 7,8,5.7, 0x98402b,musgo],
  [-22,-9,1.10, 8,7,5.6, 0x936531,anil],
  [-14,18,2.26, 7,8,5.4, telha,musgo],
  [13,18,-2.4, 8,7,4.1, lousa,telha],
  [-23,27,2.48, 7,8,3.8, lousa,musgo],
  [23,26,-2.6, 9,7,5.6, 0x97582d,anil],
  [25,-21,-0.97, 8,9,4.2, lousa,telha],
  [-7,-37,0.13, 7,8,4, telha,musgo],
  [11,-32,-0.21, 8,9,4, 0x855036,telha],
  [-31,12,1.53, 8,7,4.5, telha,musgo],
  [31,10,-1.41, 8,7,4.2, telha,anil],
];

export function valeClaro(mundo, chunk, grupo, lod, centro) {
  const { x, z } = centro;
  if (chunk.x0 > x+45 || chunk.x0+chunk.size <= x-76 ||
      chunk.z0 > z+45 || chunk.z0+chunk.size <= z-130) return;
  const p = new Construcao(mundo,chunk,grupo,lod,materiais);
  const em = (dx,dz,rot,fn) => p.colocar(x+dx,z+dz,rot,fn);
  em(-6.4,-23,0.32,capela);
  casas.forEach(([dx,dz,rot,w,d,y,cor,porta],i)=>{
    em(dx,dz,rot,()=>{
      casa(p,w,d,y,cor,porta,i===0);
      if (i===1) forja(p);
    });
  });
  em(0,0,0,praca);
  em(13,-57,-0.23,moinho);
  fazendas(p);
  em(22,-61,.17,carroca);
  em(-0.8,15.3,0.06,p=>bandeiras(p,13.7));
  em(-14.6,-11.1,-0.85,p=>bandeiras(p,9.4));
  for(const [x,z,a,n] of [[-5.1,13.4,1.03,10],[5.6,12.77,-1.36,9],[-10.4,5.3,1.7,6],[-8.6,14.1,1.85,9],[8,14.3,1.22,8],
    [-8,22.4,1.8,9],[8.1,24,1.34,8],[14.5,9,0.2,11],[-14,7.8,0.66,8],
    [-7.9,-15,0.36,5],[-1.2,-17,0.3,6],[7.3,-8.3,-0.35,5],[-17,-2.1,0,10]]) {
    em(x,z,a,p=>jardim(p,n));
  }

  em(-10.6,10.1,2.1,p=>banca(p,0xa83929));
  em(9.8,10,-2.16,p=>banca(p,0x357773));
  em(5.8,-11,-0.53,p=>banca(p,0xcb7d2e));
  em(-15,-5.3,1.19,carroca);
  em(5.6,20.5,0.28,carroca);
  for(const [x,z,a,n] of [[-9,21,1.77,3],[9,23,1.35,3],[-25,5,0.7,3],[21,11,0.4,3],[-4,31,1.42,4],[5,32,1.62,4]]) {
    em(x,z,a,p=>cerca(p,n));
  }
  for(const [x,z,a] of [[-8,7,-0.45],[7.6,7,PI],[4.8,-7.6,PI],[-10,-4,0],[-4.4,26,0],[4.6,27,PI]]) em(x,z,a,haste);
  for(const [x,z,h] of [[-20,11,7],[18,11,7],[-17,-26,8],[17,-13,8],[-6,23,6.8],[8,27,7],[-30,-4,7],[27,17,7],[18,-30,7],[-28,-22,8]]) {
    em(x,z,0,p=>arvore(p,h,312+x*13+z));
  }
  p.concluir();
}
