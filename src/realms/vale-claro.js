// Vale-Claro. Posições relativas à praça, orientação local para +Z.
import { mulberry32 } from '../util.js';
import { Construcao, luz } from './construcao.js';

const PI = Math.PI, lados = [-1,1];
const madeira = 0x62402e, trave = 0x402b24, ripas = 0x955e38, pedra = 0x837a70;
const ouro = 0xeab755, ferro = 0x34363c, cal = 0xf2d6a3, lousa = 0x38516a;
const lampiao = luz(0xffb14a,1.85);
const janela = luz(0xffb457, 0.93), fogo = luz(0xff7822, 3.4), vela = luz(0xffd672, 4);
const telha = 0xa73e27, musgo = 0x497563, anil = 0x365882;

function telhado(p, w, d, y, h, cor) {
  const a = w/2 + 0.62, b = h + 0.44, l = Math.hypot(a,b), incl = Math.atan2(b,a);
  for (const s of lados) {
    p.caixa(s*a/2, y+h-b/2,0, l,0.23,d+1.1, cor, -s*incl);
    p.caixa(s*a,y-0.48,0, 0.21,0.24,d+1.22,trave);
    for (const ponta of lados) {
      p.viga(0,y+h+0.09,ponta*(d/2+0.56),s*(a+0.07),y-0.5,ponta*(d/2+0.56),0.22,madeira);
    }
    if (!p.perto) continue;
    const n = Math.ceil(l/0.48);
    for (let i=1; i<n; i++) {
      const t = (i+0.5)/n;
      p.caixa(s*(a*t+0.09), y+h-b*t+0.1,0, l/n+0.04,0.08,d+1.07, cor, -s*(incl-0.09));
    }
  }
  p.caixa(0,y+h+0.08,0,0.35,0.3,d+1.45,madeira);
}

function floreira(p,x,y,z) {
  p.caixa(x,y,z,1.35,0.24,0.38,ripas);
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

function casa(p,w,d,y,cor,portada,especial=false) {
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
  p.cilindro(0,5.8,8.19,1.54,0.22,trave,1.54,PI/2,16);
  p.cilindro(0,5.8,8.33,1.33,0.13,janela,1.33,PI/2,16);
  for(let i=0;i<6;i++) p.caixa(0,5.8,8.44,0.1,2.8,0.1,madeira,i*PI/6);
  p.caixa(0,5.8,8.52,0.86,0.86,0.12,anil,PI/4);
  p.caixa(0,5.8,8.61,0.48,0.48,0.1,ouro,PI/4);
}

function barril(p,x,z) {
  p.cilindro(x,0.26,z,0.38,0.56,ripas,0.48);
  p.cilindro(x,0.81,z,0.48,0.56,0x845233,0.38);
  for(const y of [0.15,0.54,0.96]) p.cilindro(x,y,z,y===0.54?0.5:0.43,0.085,ferro);
  p.cilindro(x,1.09,z,0.33,0.03,madeira);
}

function banca(p,cor) {
  p.colisor(0,0,4.2,2.2);
  p.caixa(0,0.49,0.49,4,0.98,1.1,madeira);
  p.caixa(0,0.95,0.49,4.25,0.16,1.28,ripas);
  for(const s of lados) {
    for(const t of lados) p.caixa(s*1.94,1.52,t*0.91,0.12,3.2,0.12,trave);
    p.viga(s*1.94,2.45,1,s*1.94,3.3,0,0.13,madeira);
  }
  for(let i=-4; i<=4; i++) {
    const tecido = i%2 ? 0xf7db9b : cor;
    for(const s of lados) p.caixa(i*0.51,3.04,s*0.69,0.51,0.095,1.55,tecido,0,s*0.45);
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
  p.ponto(2.56,1.6,6.5,0xff7628,17,6.8);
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

function praca(p) {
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
      p.caixa(Math.sin(a)*r,-0.039+0.01*rng(),Math.cos(a)*r,2*PI*r/n-0.035,0.12,0.516,cor,0,0,a);
    }
  }
  p.cilindro(0,-0.04,0,1.48,0.13,0x655348,1.48,0,32);
  for(let i=0; i<8; i++) p.local(0,0,0,i*PI/4,()=>{
    p.caixa(0,0.029,0.74,0.054,0.016,1.14,0xc19c60);
    p.caixa(0,0.031,0.94,0.22,0.016,0.22,0xd3ae6c,0,0,PI/4);
  });
  p.cilindro(0,0.044,0,0.41,0.025,0xd8ac61);
}

function carroca(p) {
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
  for(const s of lados) {
    p.caixa(0.81,2.94+s*0.28,0,0.51,0.085,0.51,ferro);
    for(const t of lados) p.caixa(0.81+s*0.18,2.94,t*0.18,0.04,0.54,0.04,ferro);
  }
  p.cilindro(0.81,3.35,0,0.33,0.24,ferro,0,0,4);
}

function arvore(p,altura,semente) {
  const rng=mulberry32(semente);
  p.colisor(0,0,0.68,0.68);
  p.cilindro(0,altura*0.32,0,0.49,altura*0.72,madeira,0.2);
  for(let i=0;i<9;i++) {
    const a=i*2.4, r=1.5+rng()*1.25;
    const x=r*Math.cos(a), z=r*Math.sin(a), y=altura*(0.66+0.29*rng());
    p.viga(0,altura*0.42,0,x,y,z,0.25,madeira);
    p.rocha(x,y,z,2.3,1.5+rng(),2.34,[0x799339,0x607f38,0x9aa840][i%3],a);
  }
  if(p.perto) for(let i=0;i<18;i++){
    const a=i*2.4,r=0.55+rng()*0.76;
    p.rocha(r*Math.cos(a),0.24,r*Math.sin(a),0.48,0.4,0.44,i%2?0x657e35:0x597031,a);
  }
}

function jardim(p,n) {
  if (!p.perto) return;
  const rng = mulberry32(n*73);
  for (let i=0;i<n;i++) {
    const x=(i-n/2)*0.44, z=rng()-0.5;
    p.rocha(x,0.21,z,0.66,0.24+0.51*rng(),0.46,i%2?0x617729:0x738940,rng()*PI);
    for(let j=0;j<3;j++) {
      p.rocha(x+rng()*0.51,0.43+0.18*rng(),z+0.21,0.087,0.14,0.09,j===0?0xffbc31:0xbd91ba);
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
    p.caixa(x+d/2,y-0.16,0,d*0.73,0.38,0.032,cor);
    p.caixa(x+d/2,y-0.34,0,d*0.51,d*0.51,0.034,cor,PI/4);
  }
}

function moinho(p) {
  p.colisor(0,0,6.55,6.55);
  p.cilindro(0,5.7,0,3.93,12.8,cal,2.46);
  p.cilindro(0,0.8,0,4.1,2.4,pedra,3.87);
  p.cilindro(0,12.3,0,3.51,0.51,madeira);
  p.cilindro(0,14.34,0,3.55,3.98,telha,0.18);
  for(const y of [4,8,11.8]) p.cilindro(0,y,0,4.03-y*0.115,0.29,madeira);
  porta(p,3.8,madeira);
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
const casas = [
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
  if (chunk.x0 > x+45 || chunk.x0+chunk.size <= x-45 ||
      chunk.z0 > z+45 || chunk.z0+chunk.size <= z-60) return;
  const p = new Construcao(mundo,chunk,grupo,lod);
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
  em(-0.8,15.3,0.06,p=>bandeiras(p,13.7));
  em(-14.6,-11.1,-0.85,p=>bandeiras(p,9.4));
  for(const [x,z,a,n] of [[-10.4,5.3,1.7,6],[-8.6,14.1,1.85,9],[8,14.3,1.22,8],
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
