// Vila murada da Legião. A rua principal aponta para Vale-Claro (+Z local).
import { Construcao, luz } from './construcao.js';
import { PISO, PEDRA, TABUA, ARDOSIA, TECIDO } from './superficies.js';
import { arvore, barril, carroca, casa } from './vale-claro.js';
import { mulberry32 } from '../util.js';

const PI=Math.PI, lados=[-1,1], giro=Math.atan2(-80,50), c=Math.cos(giro), s=Math.sin(giro);
const granito=0x706c72, ardósia=0x37445b, pedra=0xa09283, cal=0xc9bba6, escuro=0x3c363e;
const ouro=0xdb9d48, ferro=0x282430, carvalho=0x523326, cedro=0x875139, rubro=0x921e29;
const chama=luz(0xff7229,3), brasa=luz(0xffc04a,3.1), vidro=luz(0xffae5b,1.18);
const materiais=new Map([[ardósia,ARDOSIA],[granito,PEDRA],[pedra,PEDRA],[cal,PEDRA],[escuro,PEDRA],
  [carvalho,TABUA],[cedro,TABUA],[rubro,TECIDO],[0x402b24,TABUA],[0x62402e,TABUA],[0x837a70,PEDRA]]);

export function dentroDaVila(dx,dz) {
  return Math.abs(dx*c-dz*s)<50 && Math.abs(dz*c+dx*s)<47;
}

function estandarte(p,x,y,z,t) {
  p.caixa(x,y,z,1.68*t,4.17*t,.09,rubro);
  p.caixa(x,y+2.1*t,z,2.19*t,.119*t,.21,ouro);
  for(const l of lados) {
    p.caixa(x+l*.76*t,y,z+.064,.048*t,4.16*t,.036,ouro);
    p.viga(x+l*.61*t,y+.7*t,z+.111,x,y-.82*t,z+.111,.11*t,cal);
    p.viga(x+l*.48*t,y+.86*t,z+.12,x,y+1.31*t,z+.12,.095*t,ouro);
  }
  p.caixa(x,y+.45*t,z+.12,.55*t,.55*t,.058,ouro,PI/4);
  p.caixa(x,y+.45*t,z+.155,.33*t,.33*t,.062,ferro,PI/4);
  for (let i=-4;i<=4;i++)
    p.caixa(x+i*.185*t,y-2.04*t,z,.187*t,(1.06-.18*Math.abs(i))*t,.09,rubro);
}

function braseiro(p) {
  p.colisor(0,0,1.02,1.02,true);
  p.cilindro(0,.6,0,.61,1.33,granito,.42,0,8);
  p.cilindro(0,1.27,0,.45,.47,ferro,.82,0,8);
  p.cilindro(0,1.52,0,.79,.16,ouro,.79,0,8);
  p.cilindro(0,1.63,0,.68,.18,chama);
  for(let i=0;i<9;i++) {
    const a=i*2.4;
    p.rocha(.43*Math.cos(a),1.77,.43*Math.sin(a),.17,.35+.38*Math.sin(a)**2,.21,i%2?brasa:chama,a);
  }
  p.fumaca(0,1.82,0,.84);
  p.fumaca(0,1.7,0,1.2,true);
  p.ponto(0,2.26,0,0xff7624,46,9);
}

function torre(p,h) {
  p.colisor(0,0,6.62,6.62);
  p.caixa(0,h/2-.25,0,6.45,h+.5,6.45,granito);
  p.caixa(0,.71,0,7,1.69,7,escuro);
  p.caixa(0,h-.08,0,7.76,.58,7.76,carvalho);
  for(let f=0;f<4;f++) p.local(0,0,0,f*PI/2,()=>{
    for(let i=-2;i<=2;i++) {
      p.viga(i*1.42,h-1.61,3.12,i*1.42,h,3.86,.31,carvalho);
      p.caixa(i*1.42,h+1.6,3.51,.25,3.52,.25,carvalho);
    }
    p.caixa(0,h+3.17,3.58,7.53,.34,.26,cedro);
    p.caixa(0,h+.64,3.58,7.43,1.03,.27,cedro);
    p.caixa(0,h+1.24,3.58,7.7,.19,.34,carvalho);
    for(const l of lados) {
      p.viga(l*3.54,h+1.15,3.58,l*1.72,h+3.19,3.58,.21,carvalho);
      p.caixa(l*3.11,h/2,3.16,.52,h,.41,pedra);
      p.caixa(l*2.08,h*.52,3.26,.59,2.08,.18,escuro);
      p.caixa(l*2.08,h*.52,3.38,.19,1.69,.076,vidro);
    }
    if(f===0 || f===2) estandarte(p,0,h-2.77,3.33,1.24);
  });
  p.local(0,h+3.28,0,PI/4,()=>{
    p.cilindro(0,1.27,0,6.29,2.61,ardósia,2.71,0,4);
    p.cilindro(0,4.21,0,2.81,3.37,ardósia,.036,0,4);
    for(const l of lados) {
      p.viga(l*6.3,0,0,l*2.73,2.59,0,.16,cedro);
      p.viga(0,0,l*6.3,0,2.59,l*2.73,.16,cedro);
    }
  });
  p.cilindro(0,h+9.92,0,.097,2.72,ouro);
  p.rocha(0,h+9.13,0,.33,.48,.33,ouro);
  p.painel([0,h+11.15,0],[3.96,h+11.7,.52],[2.8,h+10.68,.21],[0,h+9.92,0],rubro,TECIDO);
}

function muralha(p,w) {
  p.colisor(0,0,w,1.81);
  p.caixa(0,1.96,0,w,4.38,1.64,granito);
  p.caixa(0,.45,0,w,1.25,2.05,escuro);
  p.caixa(0,4.18,0,w,.38,2.03,pedra);
  const n=Math.ceil(w/2.45), passo=w/n;
  for(let i=0;i<n;i++) {
    const x=(i+.5)*passo-w/2;
    p.caixa(x,4.77,0,passo*.57,.96,1.66,granito);
    p.caixa(x,5.29,0,passo*.61,.16,1.84,pedra);
    if(i%4===1) {
      p.caixa(x,2.13,0,1.34,4.64,2.61,escuro);
      p.caixa(x,4.43,0,1.5,.21,2.76,pedra);
    }
  }
}

function portal(p) {
  // Os dois arcos têm passagem livre. A grade permanece erguida.
  for(const l of lados) {
    p.local(l*7.98,0,0,0,()=>torre(p,9.8));
    p.local(l*6.64,0,4.5,0,()=>braseiro(p));
  }
  p.caixa(0,8.28,0,10.3,2.42,5.52,granito);
  for(let i=-9;i<=9;i++) {
    const a=PI*i/19;
    const x=4.96*Math.sin(a), y=2.62+4.96*Math.cos(a);
    p.caixa(x,y,0,.834,.96,5.92,i%2?pedra:cal,-a);
    if(Math.abs(i)>2) p.caixa(x,(y+8.4)/2,0,.845,8.4-y,5.39,granito);
    if(i%2===0 && Math.abs(i)<=6) p.caixa(x,y-.31,1.35,.21,1.28,.22,ferro);
  }
  p.caixa(0,9.61,0,10.6,.36,6.04,escuro);
  for(let i=-2;i<=2;i++) p.caixa(i*1.85,10.24,2.61,1.16,.94,.82,granito);
  p.caixa(0,8.58,3,.99,.99,.36,ouro,PI/4);
  p.caixa(0,8.58,3.21,.67,.67,.17,rubro,PI/4);
}

// O Poço dos Desejos, a oeste do espaço reservado ao Capitão.
function poco(p) {
  p.colisor(0,0,4.38,4.38);
  p.cilindro(0,.32,0,1.92,.66,0x234350,1.92,0,24);
  for(let j=0;j<4;j++) for(let i=0;i<18;i++) {
    const a=PI*(i+j*.5)/9;
    p.caixa(1.93*Math.sin(a),.14+j*.32,1.93*Math.cos(a),.748,.306,j===3?.64:.45,
      j===3?cal:(i+j)%2?granito:pedra,0,0,a);
  }
  for(const l of lados) {
    p.caixa(l*1.85,2.25,0,.37,4.84,.41,carvalho);
    p.viga(l*1.87,3.08,0,l*.82,4.36,0,.22,cedro);
    p.caixa(l*1.43,4.96,0,3.4,.27,4.66,ardósia,-l*.49,0,0,ARDOSIA);
    for(const t of lados) p.caixa(l*1.43,4.96,t*2.33,3.53,.23,.21,cedro,-l*.49);
  }
  p.viga(-2.51,2.87,0,2.51,2.87,0,.24,cedro);
  p.caixa(2.34,2.53,0,.15,.74,.16,ferro);
  p.caixa(2.65,2.21,0,.7,.15,.16,carvalho);
  p.caixa(.42,2.05,0,.059,1.63,.059,0xd0a16b);
  p.cilindro(.42,1.27,0,.34,.59,cedro,.44);
  p.cilindro(.42,1.57,0,.46,.075,ferro);
  p.caixa(0,5.76,0,.29,.22,4.82,carvalho);
}

function salao(p) {
  p.colisor(0,0,17.4,12.4);
  p.caixa(0,4.49,0,17,9.45,12,granito);
  p.oitao(0,9,0,17,6.77,12,cal);
  for(const l of lados) {
    p.caixa(l*4.59,12.33,0,11.92,.44,13.77,ardósia,-l*.656,0,0,ARDOSIA);
    p.caixa(l*4.59,12.33,6.91,12.07,.38,.32,carvalho,-l*.656);
    for(let i=1;i<5;i++) {
      const h=6.73-i*1.29;
      p.caixa(l*i*1.6,9+h/2,6.09,.29,h,.32,carvalho);
    }
    for(const x of [3.27,7.95]) {
      p.caixa(x*l,4.62,6.21,.86,9.6,.81,pedra);
      p.caixa(x*l,.7,6.25,1.12,1.7,1.14,escuro);
    }
    estandarte(p,l*5.63,6.2,6.2,1.45);
    p.local(l*3.14,0,8.51,0,()=>braseiro(p));
    p.local(l*8.53,0,0,l*PI/2,()=>{
      for(let i=-2;i<=2;i++) {
        p.caixa(i*2.4,5.65,0,1.4,3.83,.26,escuro);
        p.caixa(i*2.4,5.65,.161,.94,3.31,.18,vidro);
        p.caixa(i*2.4,5.65,.27,.11,3.44,.13,ferro);
      }
    });
  }
  p.caixa(0,9.23,6.24,17.93,.45,.57,carvalho);
  p.caixa(0,2.45,6.18,5.05,5.13,.34,escuro);
  for(let i=-5;i<=5;i++) p.caixa(i*.396,2.26,6.39,.37,4.58,.21,carvalho);
  for(const y of [.71,2.12,3.86]) p.caixa(0,y,6.57,4.59,.22,.16,ferro);
  p.caixa(0,5.06,7.34,7.63,.44,3.53,cedro);
  for(let i=-6;i<=6;i++) p.caixa(i*.585,5.92,9.02,.13,1.58,.15,carvalho);
  p.caixa(0,6.66,9.02,7.66,.18,.22,carvalho);
  p.cilindro(0,11.54,6.33,1.97,.32,carvalho,1.97,PI/2,16);
  p.cilindro(0,11.54,6.53,1.66,.17,vidro,1.66,PI/2,16);
  for(let i=0;i<6;i++) p.caixa(0,11.54,6.67,.131,3.44,.092,ferro,i*PI/6);
}

export { giro };
export const casas=[
  [-15,30,-.17],[-28,31,-.34],[-34,18,1.45],[-34,4,1.37],[-35,-10,1.44],[-34,-23,1.42],
  [17,29,-.45],[31,27,-1.44],[32,12,-1.87],[34,-4,-1.11],[32,-19,-1.23],[27,-32,-.38],
  [-17,15,1.87],[16,11,-1.38],[18,-4,-1.9],[-21,-5,.62],
];

export function pedraFria(mundo,ch,grupo,lod,centro) {
  const {x,z}=centro;
  if(ch.x0>x+70 || ch.x0+ch.size<=x-70 || ch.z0>z+70 || ch.z0+ch.size<=z-70) return;
  const p=new Construcao(mundo,ch,grupo,lod,materiais);
  const em=(a,b,r,fn)=>p.colocar(x+a*c+b*s,z+b*c-a*s,giro+r,fn);
  for(const l of lados) {
    for(const t of lados) em(l*45,t*42,l<0?PI/2:0,()=>torre(p,8.1));
    for(const t of lados) em(l*45,t*21,PI/2,()=>muralha(p,42));
  }
  for(const [portao,b] of [[0,42],[-25.67,-42]]) {
    em(portao,b,b>0?0:PI,portal);
    for(const l of lados) {
      const a=portao+l*10.54;
      em((a+l*45)/2,b,0,()=>muralha(p,Math.abs(l*45-a)));
    }
  }
  em(6,-26,0,salao);
  em(6,-35,0,()=>torre(p,16));
  em(-9.3,2.83,.3,poco);
  casas.forEach(([a,b,r],i)=>em(a,b,r,()=>{
    const h=i%3===0?4.3:5.8;
    casa(p,i%2?7:8.2,7,h,i%4?ardósia:0x71312d,i%3?0x5d5552:rubro);
    if(i%3!==0) estandarte(p,0,4.17,3.71,.61);
  }));
  em(10.7,22,-.54,carroca);
  em(-22,-17,-2.3,carroca);
  for(const [a,b] of [[-25,8],[24,20],[23,-12],[-36,34],[-10,34],[34,-30]])
    em(a,b,0,p=>arvore(p,6.7,220+a*42+b));
  for(const [a,b,r] of [[-11,10,.12],[12,-12,-1],[15,21,-1.17],[-28,-1,1.3],[-25,24,-.1]]) {
    em(a,b,r,()=>{
      p.colisor(0,0,3.75,1.66,true);
      barril(p,1.21,.18);
      barril(p,.24,-.15);
      for(let i=0;i<2;i++) {
        const h=.59+i*1.25;
        p.caixa(-1,h,0,1.29,1.19,1.34,cedro);
        for(const l of lados) {
          p.caixa(-1,h+l*.52,0,1.42,.13,1.46,carvalho);
          p.viga(-1.56,h-.55,l*.68,-.44,h+.55,l*.68,.14,carvalho);
        }
      }
    });
  }
  em(0,0,0,()=>{
    const rng=mulberry32(480420);
    // Duas faixas de lajotas gastas, alinhadas aos portões e interrompidas na praça.
    if(p.perto) for(const a of [0,PI+Math.atan2(25.67,42)]) p.local(0,0,0,a,()=>{
      const n=a?71:59;
      for(let i=0;i<n;i++) for(let j=-3;j<=3;j++) {
        if (rng()>.9-.12*Math.abs(j)) continue;
        p.caixa(j*.91+(i%2-.5)*.38,-.062,9+i*.59,.88,.16,.54,
          rng()>.42?0x877a6d:0xa48d74,0,0,.09*(rng()-.5),PISO);
      }
    });
    const piso=mulberry32(420480);
    for(let i=0;i<14;i++){
      const d=1.63+i*.54,n=Math.floor(2*PI*d/.88);
      for(let j=0;j<n;j++) {
        const a=j*2*PI/n;
        if (piso()<.24 || !p.perto && i%4) continue;
        p.caixa(Math.sin(a)*d,-.06,Math.cos(a)*d,.83,.16,.47,j%3?0x7b726c:0x998778,0,0,a,PISO);
      }
    }
    p.cilindro(0,-.037,0,1.46,.13,escuro,1.46,0,16);
    for(const l of lados) p.caixa(0,.037,0,.154,.028,2.38,ouro,0,0,l*PI/4);
  });
  p.concluir();
}
