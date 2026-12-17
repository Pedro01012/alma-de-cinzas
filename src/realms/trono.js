// O salgueiro-catedral enquadra a clareira pelo norte. Troncos curvos, nervuras,
// joias e ramos ficam nos mesmos dois lotes das construções do setor.
import * as T from 'three';
import { mulberry32, TAU } from '../util.js';
import { luz } from './construcao.js';

const prata=0xcbddff, madreperola=0xfbf4ed, cinza=0x797590, escuro=0x3e345f;
const ouro=0xe5b779, turquesa=luz(0x61edff,1.8), rosa=luz(0xff88cd,1.4);
const lados=[-1,1];

function ramo(p,pontos,inicio,fim,cor,n=12) {
  const curva=new T.CatmullRomCurve3(pontos.map(x=>new T.Vector3(...x)));
  const partes=p.perto?n:Math.max(4,Math.round(n*.6)), lados=p.perto?7:5;
  const tubo=new T.TubeGeometry(curva,partes,1,lados,false);
  const pos=tubo.attributes.position, normal=tubo.attributes.normal;
  const centro=new T.Vector3();
  for(let i=0;i<=partes;i++) {
    const t=i/partes;
    curva.getPointAt(t,centro);
    const raio=inicio+(fim-inicio)*t;
    for(let j=0;j<=lados;j++) {
      const k=i*(lados+1)+j;
      pos.setXYZ(k,centro.x+raio*normal.getX(k),centro.y+raio*normal.getY(k),centro.z+raio*normal.getZ(k));
    }
  }
  p.giro.identity();
  p.peca(tubo,0,0,0,1,1,1,cor);
}
function aneis(p,raio,y,cor) {
  for(let i=0;i<64;i++) {
    const a=i*TAU/64;
    p.caixa(raio*Math.sin(a),y,raio*Math.cos(a),raio*.099,.018,.114,cor,0,0,a);
  }
}
function assento(p) {
  p.colisor(0,0,3.6,2.7);
  p.cilindro(0,.06,0,2.22,.26,cinza,2.16,0,20);
  p.cilindro(0,.26,0,1.86,.17,prata,1.8,0,20);
  p.caixa(0,.68,0,1.62,.68,1.19,escuro);
  p.caixa(0,1,0,1.74,.14,1.34,0x785299);
  p.caixa(0,1.78,-.58,1.64,2.28,.3,0x664280,0,-.095);
  for(let i=-4;i<=4;i++) {
    const h=5.1-.57*Math.abs(i);
    p.rocha(i*.28,h*.5+.46,-.95,.33,h*.59,.32,i%2?prata:madreperola);
    p.rocha(i*.28,h+.58,-.94,.091,.25,.1,rosa);
  }
  for(const s of lados) {
    ramo(p,[[s*.87,.33,.68],[s*.99,1.2,.53],[s*.97,1.4,-.39],[s*.74,2.91,-.61],[0,3.56,-.68]],.18,.066,ouro);
    p.rocha(s*.97,1.28,.5,.19,.3,.19,turquesa);
  }
  p.rocha(0,3.21,-.38,.3,.59,.15,turquesa);
  p.ponto(0,2,2,0xffbfda,22,6);
}
function portalDeRamos(p,lado) {
  const s=lado;
  p.colisor(s*9,0,3.52,3.57);
  ramo(p,[[s*10,-.82,0],[s*9,3.5,0],[s*9.2,9,-.5],[s*6,13,-1],[0,17,-1.72]],1.77,.23,prata);
  ramo(p,[[s*8,.12,0],[s*8,5,.5],[s*7.23,9,.4],[s*3.8,12.1,-.2],[0,16.75,-1.56]],.32,.11,ouro);
  ramo(p,[[s*9,2,0],[s*11,8,-1],[s*15,12,-2],[s*19,16,-3]],.95,.24,cinza);
  for(let j=0;j<4;j++) {
    const k=s*(9.2+j*.68);
    ramo(p,[[s*9,5,0],[k,2,j*.49],[k+s*1.4,.38,2+j],[k+s*3,-.26,3+j]],.73,.1,j%2?prata:cinza,8);
  }
  p.rocha(s*8.92,4.6,1.05,.43,1.41,.39,luz(0x73ccff,1.28));
  p.ponto(s*8.5,4,2.15,0x74dbff,27,9);
}
function rosacea(p) {
  p.local(0,10.2,-9.65,0,()=>{
    for(const r of [2.41,2.78,3.26])for(let i=0;i<40;i++) {
      const a=TAU*i/40;
      p.caixa(r*Math.sin(a),r*Math.cos(a),0,.16*r,.13,.17,r===2.78?turquesa:ouro,-a);
    }
    for(let i=0;i<12;i++) {
      const a=TAU*i/12;
      const c=Math.cos(a),s=Math.sin(a);
      for(const d of lados) {
        const x=s*1.58+c*d*.42,y=c*1.58-s*d*.42;
        p.viga(.37*s,.37*c,0,x,y,0,.08,prata);
        p.viga(x,y,0,s*2.46,c*2.46,0,.08,prata);
      }
      p.rocha(s*3.24,c*3.24,0,.18,.18,.2,i%2?rosa:turquesa);
    }
    p.rocha(0,0,0,.6,.93,.45,rosa);
  });
}

function copa(p,rng) {
  // O salgueiro cresce atrás do trono. As cortinas pendem fora do corredor central.
  for(let j=0;j<14;j++) {
    const a=TAU*j/14, s=Math.sin(a), c=Math.cos(a), r=13+rng()*8;
    const x=r*s, z=r*c*.72-14, y=19+8*rng();
    ramo(p,[[0,11,-17],[x*.33,18,-16+c*5],[x*.72,y+1,-14+c*r*.49],[x,y-2,z]],1.37,.28,j%2?prata:cinza);
    p.rocha(x,y,z,6.4,3.8,4.9,j%2?0x7d4382:0x595191,a);
    p.folhas(x,y,z,7.5,5.8,j%2?0xfdbcee:0xb7c8ff);
    const fios=p.perto?17:7;
    for(let k=0;k<fios;k++) {
      const dx=x+8*rng()-4,dz=z+5*rng()-2.5;
      const fundo=Math.max(Math.abs(dx)<5 && dz>-14?16:4,y-6-rng()*14);
      p.viga(dx,y,dz,dx+.26,fundo,dz,.058,0x8375a0);
      if(p.perto)for(let b=fundo+.14;b<y-1;b+=.82) {
        const d=rng()*.35-.17;
        p.rocha(dx+d+.15,b,dz,.21,.72,.16,rng()>.46?0xb871bd:0x726ba9,a);
      }
      if(k%3===0)p.rocha(dx+.26,fundo,dz,.113,.32,.113,j%2?rosa:turquesa);
    }
  }
  for(let i=0;i<7;i++) {
    const a=2.4*i;
    p.folhas(7*Math.cos(a),27+4*Math.sin(a),-14+6*Math.sin(a),10,7,0xffcfe7);
    p.rocha(7*Math.cos(a),27+4*Math.sin(a),-14+6*Math.sin(a),8,5,7,0x83588d,a);
  }
}
export function salgueiro(p) {
  const rng=mulberry32(154827);
  p.colisor(0,-17,10,9);
  for(let i=0;i<7;i++) {
    const a=i*TAU/7;
    const curva=[];
    for(let j=0;j<6;j++) {
      const b=a+j*.57,r=j===0?5.4:3.38;
      curva.push([r*Math.cos(b),j*5-.92,r*Math.sin(b)-17]);
    }
    ramo(p,curva,2.79,1.27,i%3?cinza:prata,19);
  }
  for(const s of lados) {
    p.local(0,0,-10,0,()=>portalDeRamos(p,s));
    for(let i=0;i<4;i++) {
      const x=s*(15+i*2.29),z=4-i*4;
      p.colisor(x,z,2,2);
      ramo(p,[[x,-1,z],[x,6,z],[x*.86,11,-4+z],[x*.5,16,-12],[0,18,-17]],1.16,.21,i%2?cinza:prata);
      p.rocha(x,2.8,z+.81,.46,1.12,.53,i%2?turquesa:rosa);
      p.cilindro(x,.44,z,1.42,1.04,escuro,1.17,0,8);
      p.cilindro(x,1,z,1.28,.17,ouro,1.28,0,8);
      p.ponto(x,2.8,z+1.58,i%2?0x64eafa:0xfe94fa,20,7);
    }
  }
  copa(p,rng);
  p.local(0,0,-9,0,assento);
  rosacea(p);
  // O círculo de luta tem piso nivelado, sem colisor atravessando a área útil.
  p.cilindro(0,-.19,3,11.93,.4,escuro,11.93,0,64);
  p.local(0,0,3,0,()=>{
    aneis(p,11.7,.04,prata);
    aneis(p,10.9,.041,ouro);
    aneis(p,3.3,.041,prata);
    for(let i=0;i<24;i++) {
      p.local(0,0,0,TAU*i/24,()=>{
        p.caixa(0,.041,11.32,.43,.023,.43,i%3?prata:turquesa,0,0,Math.PI/4);
        if(i%2===0)for(const s of lados) {
          p.viga(0,.038,3.5,s*.97,.038,6,.066,ouro,.025);
          p.viga(s*.97,.038,6,0,.038,10.12,.066,ouro,.025);
        }
      });
    }
  });
}
