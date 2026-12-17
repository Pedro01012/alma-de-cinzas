// A estrada de Vale-Claro encontra o rio ao norte da encruzilhada inicial.
import { Construcao, luz } from './construcao.js';
import { PEDRA, TABUA, TELHA, TECIDO } from './superficies.js';

const PI=Math.PI, angulo=Math.atan2(30,-140), sen=Math.sin(angulo), cos=Math.cos(angulo);
const centroX=-60+48*30/140, centroZ=472;
const cantaria=0x9c8770, granito=0x686068, carvalho=0x673a23, bronze=0xb48342;
const ferro=0x292435, telha=0xa8452c, azul=0x305181, ouro=0xffc65e, vidro=luz(0xffaf40,2.6);
const paleta=new Map([[cantaria,PEDRA],[granito,PEDRA],[carvalho,TABUA],[azul,TECIDO]]);
const lados=[-1,1];
const altura=t=>3.88-2.55*(t/42)**2;
const meiaLargura=3.26;

export function pisoPonte(x,z,h) {
  const dx=x-centroX,dz=z-centroZ;
  if (Math.abs(dx)>14 || Math.abs(dz)>43) return h;
  const t=dx*sen+dz*cos;
  if (Math.abs(t)>42 || Math.abs(dx*cos-dz*sen)>meiaLargura) return h;
  return Math.max(h,altura(t));
}

function lampiao(p,x,y,z) {
  p.cilindro(x,y+.53,z,.117,1.25,ferro);
  p.cilindro(x,y+1.13,z,.38,.17,bronze);
  p.cilindro(x,y+1.58,z,.28,.76,vidro,.36,0,6);
  p.ponto(x*.87,y+1.42,z,0xffb456,33,7.3,true);
  p.cilindro(x,y+2.08,z,.53,.33,ferro,.07,0,6);
  if(p.perto) for(let i=0;i<6;i++) {
    const a=i*PI/3;
    p.caixa(x+.32*Math.sin(a),y+1.58,z+.32*Math.cos(a),.043,.84,.043,ferro);
  }
}

function portico(p,z) {
  const y=altura(z);
  for(const s of lados) {
    const x=s*3.12;
    p.caixa(x,y+2.7,z,.53,5.58,.58,carvalho);
    p.caixa(x,y+.7,z,1.09,1.75,1.2,granito);
    p.caixa(x,y+1.65,z,1.18,.17,1.31,cantaria);
    p.colisor(x,z,1.1,1.21);
    p.viga(x,y+3.13,z,s*1.35,y+5,z,.32,carvalho);
    p.caixa(s*2.02,y+5.88,z,4.57,.26,3.5,telha,-s*.45,0,0,TELHA);
    for(const t of lados) {
      p.caixa(s*2.02,y+5.86,z+t*1.76,4.72,.27,.24,carvalho,-s*.45);
      p.caixa(s*2.02,y+5.86,z+t*1.92,4.66,.077,.058,bronze,-s*.45);
    }
    p.caixa(x,y+3.45,z,.81,2.82,.66,azul);
    for(const t of lados) {
      p.caixa(x,y+3.63,z+t*.35,.44,.44,.053,ouro,PI/4);
      p.caixa(x,y+2.31,z+t*.35,.82,.13,.054,ouro);
    }
  }
  p.caixa(0,y+5,z,8.7,.42,1.17,carvalho);
  p.oitao(0,y+5.17,z,7.56,1.65,2.88,azul);
  p.caixa(0,y+6.93,z,.28,.32,3.96,bronze);
  for(const s of lados) {
    p.caixa(0,y+5.57,z+s*1.54,1.12,1.12,.23,bronze,PI/4);
    p.caixa(0,y+5.57,z+s*1.69,.69,.69,.12,ouro,PI/4);
    p.caixa(0,y+5.57,z+s*1.77,.48,.48,.06,azul,PI/4);
  }
}

function construir(p) {
  // O eixo local Z acompanha a estrada. O piso tem o mesmo perfil da física.
  const n=p.perto?126:42, passo=84/n;
  for(let i=0;i<n;i++) {
    const z=-42+i*passo, y0=altura(z), y1=altura(z+passo);
    const meio=z+passo/2, y=(y0+y1)*.5, rx=-Math.atan2(y1-y0,passo);
    p.caixa(0,y-.42,meio,6.52,.75,passo+.1,granito,0,rx);
    p.caixa(0,y-.099,meio,6.49,.198,passo-.012,i%3?0xa78e71:0x8a775e,0,rx);
    if(p.perto) for(const s of lados) {
      p.caixa(s*2.53,y+.009,meio,.16,.038,passo-.027,0xc4ac8e,0,rx);
    }
  }
  // Seis vãos. As aduelas acompanham a inclinação local do tabuleiro.
  for(let i=-3;i<3;i++) {
    const t=i*14+7;
    for(let j=-8;j<=8;j++) {
      const a=j*PI/17;
      const z=t+6.54*Math.sin(a), y=altura(z)-3.85+2.99*Math.cos(a);
      const inclinacao=Math.atan2(2.99*Math.sin(a),6.54*Math.cos(a));
      const compr=Math.hypot(6.54*Math.cos(a),2.99*Math.sin(a))*PI/17;
      p.caixa(0,y,z,6.86,.86,compr+.056,j%2?cantaria:0xb6a186,0,inclinacao);
      const vazio=altura(z)-.64-y;
      if(vazio>.49) p.caixa(0,y+vazio*.5,z,6.31,vazio,compr+.11,granito);
    }
  }
  for (let i=-3;i<=3;i++) {
    const z=i*14;
    p.caixa(0,altura(z)-3.63,z,6.47,6.28,1.45,granito);
  }
  for(const s of lados) {
    p.colisor(s*3.09,0,.47,83.9);
    for(let i=-12;i<=12;i++) {
      const z=i*3.5, y=altura(z), x=s*3.07;
      p.caixa(x,y+.58,z,.39,1.38,.41,carvalho);
      p.caixa(x,y+1.32,z,.47,.14,.48,bronze);
      if(i<12) {
        const y1=altura(z+3.5);
        for(const h of [.38,1.11]) p.viga(x,y+h,z,x,y1+h,z+3.5,.17,carvalho);
        if (p.perto) for(const e of lados)
          p.viga(x,y+.74+e*.36,z,x,y1+.74-e*.36,z+3.5,.1,carvalho);
      }
      if(i%4===0) {
        p.caixa(x,y-2.33,z,1.65,6.43,1.72,granito);
        p.caixa(x,y+.78,z,1.78,.26,1.87,cantaria);
        p.colisor(x,z,1.65,1.72);
        lampiao(p,x,y+.94,z);
      }
    }
    portico(p,s*35);
  }
}

export function ponte(mundo,chunk,grupo,lod) {
  if (centroX<chunk.x0 || centroX>=chunk.x0+chunk.size ||
      centroZ<chunk.z0 || centroZ>=chunk.z0+chunk.size) return;
  const p=new Construcao(mundo,chunk,grupo,lod,paleta);
  p.colocar(centroX,centroZ,angulo,()=>p.local(0,-altura(0),0,0,()=>construir(p)));
  p.concluir();
}
