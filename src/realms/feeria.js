// Feéria — o caminho de musgo une o arco e o Trono de Prata entre dois lagos.
import { salgueiro } from './trono.js';
import { veu, vagalumes } from './encantos.js';
import { Vector3 } from 'three';
import { C, fbm, gauss, lerp, noise2, smooth } from '../util.js';
import { makeAtmo } from '../sky.js';
import { Construcao, luz } from './construcao.js';

export const ARCO={x:0,z:104}, TRONO={x:0,z:-104};
export function eixo(z) { return 7*Math.sin(z*Math.PI/104)*Math.sin(z*Math.PI/52); }
function trilha(x,z) { return Math.hypot(x-eixo(z),Math.max(0,Math.abs(z)-104)); }
const clareira=(x,z)=>Math.min(Math.hypot(x,z+104)-29,Math.hypot(x,z-104)-13);
function altura(x,z) {
  const d=trilha(x,z), r=Math.hypot(x,z);
  const ondula=fbm(x*.012+11,z*.012,3);
  const bosques=8+13*ondula+2.8*noise2(x*.037,z*.037);
  const vale=19*gauss(x,z,48,-30,48)+18*gauss(x,z,-46,36,47);
  const serra=smooth(152,385,r)*(71+65*fbm(x*.006,z*.006,4));
  const ilhas=13*gauss(x,z,49,-32,9)+14*gauss(x,z,-44,46,12);
  const margem=1.15+2.55*smooth(36,73,Math.abs(z));
  return lerp(margem,bosques+serra+ilhas-vale,smooth(0,15,Math.min(d-4.6,clareira(x,z))));
}

const bosque=C('#386967'), mata=C('#26597c'), pedra=C('#78688b'), areia=C('#57b8b8'), caminho=C('#c3a2ae');
function cor(x,z,h,ny,out) {
  const d=trilha(x,z);
  out.copy(bosque).lerp(mata,.46+.45*noise2(x*.043,z*.043))
    .lerp(areia,1-smooth(-.65,1.05,h)).lerp(pedra,1-smooth(.64,.9,ny))
    .lerp(caminho,(1-smooth(1.55,3.64,d+.61*noise2(x*.18,z*.18)))*.93);
  return d;
}
const mataLivre=(x,z,h,ny)=>h>.62 && ny>.76 && trilha(x,z)>6.4 && clareira(x,z)>2;
const prado=(x,z,h,ny)=>h>.14 && h<42 && ny>.82 && trilha(x,z)>2.6 && clareira(x,z)>-1;
const flora={
  seed:170316,
  palette:{
    fey:{barkLo:'#715392',barkHi:'#e6e3ff',leafLo:'#423579',leafHi:'#db99c6',glow:'#ffcbfe'},
    shroom:{stemLo:'#555582',stemHi:'#efc7fd',capLo:'#304ca9',capHi:'#36dcec',glow:'#82fff6'},
  },
  species:[
    {sp:'fey',cell:11.3,scale:[.8,1.65],big:true,w:(x,z,h,ny)=>mataLivre(x,z,h,ny)?.68:0},
    {sp:'shroom',cell:4.5,maxLod:1,scale:[.09,.48],w:(x,z,h,ny)=>mataLivre(x,z,h,ny)?.36:0},
    {sp:'crystal',cell:7.1,scale:[.31,1.14],w:(x,z,h,ny)=>mataLivre(x,z,h,ny)?.16:0},
    {sp:'flores',cell:2.36,maxLod:0,shadow:false,w:(x,z,h,ny)=>prado(x,z,h,ny)?.57:0},
  ],
  grass:{count:1350,lo:C('#63afbf'),hi:C('#95e6cf'),w:(x,z,h,ny)=>prado(x,z,h,ny)?.86:0}
};

const prata=0xc2cffc, sombra=0x665182, gemea=luz(0x78eaff,1.7), violeta=luz(0xff8bea,1.4);
function retorno(p) {
  veu(p,5.6,4,3.55,0,false);
  for(const s of [-1,1]) {
    p.colisor(s*3,0,1.58,1.8);
    p.cilindro(s*3,1.75,0,.79,4.5,sombra,.42);
    for(const y of [.35,3.75,4]) p.cilindro(s*3,y,0,y<1?.96:.63,.26,prata);
    p.rocha(s*3,2,0,.14,1.36,.73,gemea);
    p.ponto(s*2.6,2,-.5,0x7ecaff,23,6);
    for(let i=0;i<7;i++) {
      const a=i/7*Math.PI/2,b=(i+1)/7*Math.PI/2;
      const x=s*3*Math.cos(a),y=4+3.7*Math.sin(a);
      p.viga(x,y,0,s*3*Math.cos(b),4+3.7*Math.sin(b),0,.57,prata,.94);
      p.rocha(x,y,-.5,.13,.13,.13,violeta);
    }
  }
  for(let j=-2;j<=2;j++)p.rocha(.43*j,7.9-.14*j*j,0,.35,1.66-.45*Math.abs(j),.53,j%2?gemea:violeta);
}
function farolete(p) {
  p.colisor(0,0,.62,.62,true);
  p.cilindro(0,.49,0,.32,1.17,sombra,.11,0,6);
  p.cilindro(0,1,0,.18,.17,prata,.38,0,6);
  p.rocha(0,1.42,0,.22,.52,.22,gemea);
  p.ponto(0,1.45,0,0x72f6ff,9,4.5);
  for(let i=0;i<4;i++)p.local(0,0,0,i*Math.PI/2,()=>{
    p.viga(.22,1,0,.37,1.47,0,.078,prata);
    p.viga(.37,1.47,0,0,2.11,0,.065,prata);
  });
}
function chunkProps(mundo,ch,grupo,lod) {
  vagalumes(mundo,ch,grupo,lod);
  const p=new Construcao(mundo,ch,grupo,lod);
  p.colocar(TRONO.x,TRONO.z,0,salgueiro);
  p.colocar(ARCO.x,ARCO.z,0,retorno);
  for(let i=-4;i<=5;i++) {
    const z=i*16+3;
    for(const s of [-1,1])p.colocar(eixo(z)+s*3.86,z,0,farolete);
  }
  p.concluir();
}

export default {
  id:'feeria',name:'Feéria',size:420,dayCycle:false,music:'feeria',height:altura,color:cor,flora,chunkProps,
  spawns:{chegada:{x:0,z:97,yaw:Math.PI}},
  waterLevel:0,waterStyle:{style:0,deep:'#25347c',shallow:'#3c99ce',glow:'#287fd8',glowAmt:.26,opacity:.92,speed:.51},
  atmoFixed:makeAtmo({
    top:'#241455',mid:'#754b9b',horizon:'#ffbbca',ground:'#3c2967',sunDir:new Vector3(-.38,.27,-1),
    sunCol:'#ffcfde',sunInt:2.34,sunSize:.045,hemiSky:'#d8c6ff',hemiGround:'#7591cb',hemiInt:1.34,
    cloudCol:'#ffcef0',cloudShade:'#735299',cloud:.39,stars:.95,fogCol:'#9d80c8',fogDen:.0054,
    envInt:.57,bloomS:.37,bloomT:.92,sat:1.09,exposure:1.04
  })
};
