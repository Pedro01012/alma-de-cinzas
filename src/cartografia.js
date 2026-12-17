// Carta de Valdoria em metros. Desenhada uma só vez, na primeira consulta.
import valdoria, { height, zones, roadD, riverD, RIVER1, RIVER2, ROADS } from './realms/valdoria.js';
import { mulberry32, noise2, clamp } from './util.js';

export const raio=valdoria.size;
const tinta='#523e2d', luz='#feebbc';
function trilha(c,pontos,cor,esp) {
  c.beginPath();
  for(const [x,z] of pontos) c.lineTo(x,z);
  c.lineJoin=c.lineCap='round';
  c.strokeStyle=cor;
  c.lineWidth=esp;
  c.stroke();
}

function montanha(c,x,y,l,aleatorio) {
  c.save();
  c.translate(x,y); c.scale(l,l);
  const pico=aleatorio()*.34-.16;
  const perfil=[[-.97,0],[-.62,-.33],[-.55,-.36],[pico,-1],[.42,-.6],[.5,-.57],[.94,0]];
  c.beginPath();
  for(const [u,v] of perfil) c.lineTo(u,v);
  c.fillStyle='#d8b982'; c.fill();
  c.beginPath();
  c.moveTo(pico,-1); c.lineTo(.1,-.52); c.lineTo(-.06,-.35); c.lineTo(.19,-.06);
  c.lineTo(.94,0); c.lineTo(.42,-.6);
  c.fillStyle='#725637ad'; c.fill();
  for(let i=1;i<9;i++) {
    const u=i*.088;
    trilha(c,[[u,-.86+u],[u-.08,-.63+u*.76]],'#52372199',.022);
  }
  c.beginPath();
  c.moveTo(pico,-1); c.lineTo(pico-.245,-.68); c.lineTo(pico-.05,-.77);
  c.lineTo(pico+.09,-.59); c.lineTo(pico+.1,-.76); c.lineTo(pico+.32,-.68);
  c.fillStyle=luz; c.fill();
  trilha(c,perfil,tinta,.033);
  trilha(c,[[-.69,.06],[-.13,.02],[.57,.06]],'#6c48258a',.014);
  c.restore();
}

function pinheiro(c,x,z,l) {
  c.save(); c.translate(x,z); c.scale(l,l);
  c.fillStyle='#523e2d'; c.fillRect(-.055,-.5,.11,.52);
  const perfil=[[-.41,-.15],[-.22,-.46],[-.32,-.44],[0,-1.13],[.32,-.44],[.22,-.46],[.41,-.15]];
  trilha(c,perfil,'#424631',.062);
  c.fillStyle='#657046'; c.fill();
  trilha(c,[[-.19,-.27],[-.04,-.65]],'#c7b478',.044);
  c.restore();
}

export function pintarCarta() {
  const tam=raio*2, n=336, passo=tam/n, rng=mulberry32(126112);
  const relevo=new OffscreenCanvas(n,n), pincel=relevo.getContext('2d');
  const img=pincel.createImageData(n,n), alturas=new Float32Array(n*n);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++)
    alturas[j*n+i]=height((i+.5)*passo-raio,(j+.5)*passo-raio);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const k=j*n+i, h=alturas[k], x=(i+.5)*passo-raio, z=(j+.5)*passo-raio;
    const f=zones(x,z), verde=f.forest*.64+f.swamp*.56, escura=f.burnt*.48+f.fort*.45;
    const sombra=clamp((h-alturas[k-(i?1:0)]+h-alturas[k-(j?n:0)])*2.75,-44,40);
    const mancha=13*noise2(x*.011,z*.011)+6*noise2(x*.04,z*.04)+7*rng();
    const mar=h<0, costa=clamp(1-Math.abs(h)*.25,0,1);
    const v=mar?mancha+30*costa:mancha+sombra-43*escura-14*costa;
    img.data.set([v+(mar?31:222-125*verde),v+(mar?91:193-68*verde-21*escura),
      v+(mar?100:134-55*verde-12*escura),255],k*4);
  }
  pincel.putImageData(img,0,0);
  const papel=new OffscreenCanvas(tam,tam), c=papel.getContext('2d');
  c.drawImage(relevo,0,0,tam,tam);
  c.translate(raio,raio);
  for(let z=-raio;z<raio;z+=18) for(let x=-raio;x<raio;x+=21) {
    const u=x+rng()*18,v=z+rng()*17, f=zones(u,v);
    const h=alturas[Math.floor((v+raio)/passo)*n+Math.floor((u+raio)/passo)];
    if(h<0) {
      if(rng()<.12) trilha(c,[[u-14,v],[u-5,v-1.8],[u+4,v],[u+11,v-1]],'#f2e4b568',1.6);
    } else if(h>55 && rng()<.125 && roadD(u,v)>42) {
      montanha(c,u,v,25+rng()*38+h*.15,rng);
    } else if(rng()<.046+.67*f.forest+.18*f.swamp && roadD(u,v)>18 && riverD(u,v)>16) {
      pinheiro(c,u,v,15+rng()*20);
    }
  }
  // A última curva do rio contorna o costão elevado do Farol.
  const foz=RIVER1.slice(0,-1);
  for(let z=910;z<=1000;z+=10) {
    let x=-385-(z-900)*40/180;
    while(height(x,z)>0 && x>-464)x-=2;
    foz.push([x,z]);
  }
  for(const rio of [foz,RIVER2]) {
    trilha(c,rio,'#34595d',17);
    trilha(c,rio,'#74adab',12);
    trilha(c,rio,'#ccdec7',2);
  }
  for(const rua of ROADS) trilha(c,rua,'#f1d49c',10);
  c.setLineDash([12,7]);
  for(const rua of ROADS) trilha(c,rua,'#88492e',4);
  c.setLineDash([]);
  // Marcas da grade e hachuras da linha costeira, a partir da altitude real.
  for(let k=-1000;k<=1000;k+=250) {
    trilha(c,[[k,-raio],[k,raio]],'#57361922',1.6);
    trilha(c,[[-raio,k],[raio,k]],'#57361922',1.6);
  }
  for(let i=0;i<n;i++) {
    let j=n-1;
    while(j>n*.79&&alturas[j*n+i]<0)j--;
    if(j<=n*.79 || j===n-1)continue;
    const x=(i+.5)*passo-raio, z=(j+1)*passo-raio;
    trilha(c,[[x,z],[x+1,z+5+rng()*11]],'#5d482f99',1.7);
    trilha(c,[[x-5,z+2],[x+6,z+2]],'#f3d799',3.1);
    if(rng()>.47)trilha(c,[[x-5,z+19],[x+6,z+19]],'#f3d7999b',1.8);
  }
  // Gravura de um barco no mar, fora dos caminhos exploráveis.
  c.save(); c.translate(436,1130); c.rotate(.067);
  const pena='#edd5a3';
  trilha(c,[[-93,4],[-48,14],[4,16],[82,8],[50,35],[-61,35],[-93,4]],pena,3);
  for(let i=0;i<3;i++)trilha(c,[[-63+i*3,20+5*i],[51-i*2,20+5*i]],pena,2.4);
  trilha(c,[[0,15],[0,-99],[35,-89],[0,-84]],pena,3);
  trilha(c,[[7,-72],[58,-49],[70,-4],[7,2],[7,-72]],pena,3);
  trilha(c,[[-6,-74],[-78,-2],[-5,3],[-6,-74]],pena,3);
  for(let i=0;i<8;i++)trilha(c,[[10+i*5,-66+i*2],[10+i*7,-4]],pena,1.2);
  for(let i=0;i<6;i++)trilha(c,[[-98+i*34,43],[-82+i*34,39],[-64+i*34,43]],pena,2);
  c.restore();
  // Grão do papel em escala de 1 m, sem leitura do framebuffer do jogo.
  const grao=new OffscreenCanvas(256,256), g=grao.getContext('2d'), a=g.createImageData(256,256);
  for(let i=0;i<a.data.length;i+=4) {
    const v=rng()*255;
    a.data[i]=a.data[i+1]=a.data[i+2]=v; a.data[i+3]=39;
  }
  g.putImageData(a,0,0);
  c.fillStyle=c.createPattern(grao,'repeat'); c.fillRect(-raio,-raio,tam,tam);
  return papel;
}

export function rosa(c,x,y,r) {
  c.save(); c.translate(x,y); c.scale(r/60,r/60);
  c.fillStyle='#f4db9bc2'; c.strokeStyle=tinta; c.lineWidth=1.4;
  for(const k of [45,41,29]) {
    c.beginPath(); c.arc(0,0,k,0,2*Math.PI); if(k===45) c.fill(); c.stroke();
  }
  for(let i=0;i<64;i++) {
    c.rotate(Math.PI/32); trilha(c,[[0,40],[0,i%4?37:32]],tinta,.94);
  }
  for(let i=0;i<8;i++) {
    const l=i%2?34:54;
    for(const s of [-1,1]) {
      c.beginPath(); c.moveTo(0,-l); c.lineTo(s*7,-7); c.lineTo(0,0); c.closePath();
      c.fillStyle=s<0?luz:i===0?'#ad3920':tinta; c.fill(); c.stroke();
    }
    c.rotate(Math.PI/4);
  }
  c.font='bold 17px Cinzel'; c.textAlign='center';
  c.fillStyle=tinta; c.fillText('N',0,-57);
  c.restore();
}
