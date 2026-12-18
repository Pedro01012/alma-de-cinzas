// Desenho em coordenadas de tecido. As UV seguem a malha Verlet do cavaleiro.
// A textura é feita uma vez por capa e não ocupa um material PBR do cenário.
import * as T from 'three';
import { mulberry32 } from '../util.js';

export function bordarCapa(capa,qualidade){
  if(!capa||typeof OffscreenCanvas==='undefined')return;
  const {cols,rows,mat,mesh}=capa,geo=mesh.geometry;
  const uv=new Float32Array(cols*rows*2);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const k=(i+j*cols)*2;
    uv[k]=i/(cols-1);uv[k+1]=1-j/(rows-1);
  }
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  const w=qualidade==='baixo'?256:512,h=w*2;
  const tela=new OffscreenCanvas(w,h),ctx=tela.getContext('2d');
  ctx.scale(w/512,h/1024);
  const azul=ctx.createLinearGradient(0,0,0,1024);
  azul.addColorStop(0,'#10264b');azul.addColorStop(.21,'#264c83');
  azul.addColorStop(.58,'#1b3c71');azul.addColorStop(1,'#0d2040');
  ctx.fillStyle=azul;ctx.fillRect(0,0,512,1024);
  const ouro=ctx.createLinearGradient(0,0,0,1024);
  for(const [k,cor] of [[0,'#88511f'],[.29,'#ffeeaf'],[.56,'#dc9b43'],[.86,'#b0742c'],[1,'#ffde85']])ouro.addColorStop(k,cor);
  const marfim='#fff1cb';
  function linha(d,cor,largura){
    ctx.strokeStyle=cor;ctx.lineWidth=largura;ctx.stroke(new Path2D(d));
  }
  function losango(x,y,r,cor){
    ctx.fillStyle=cor;ctx.beginPath();ctx.moveTo(x,y-r*1.4);ctx.lineTo(x+r,y);
    ctx.lineTo(x,y+r*1.4);ctx.lineTo(x-r,y);ctx.closePath();ctx.fill();
  }
  // A barra repete os losangos das bandeiras de Vale-Claro.
  for(let lado=0;lado<2;lado++){
    ctx.save();
    if(lado){ctx.translate(512,0);ctx.scale(-1,1);}
    linha('M16 0V950L56 992H258',ouro,11);
    linha('M34 0V923L80 969H258',ouro,4);
    linha('M45 0V886L118 958H258','#53719d',4);
    for(let i=0;i<18;i++)losango(25,45+i*51,5,ouro);
    for(let i=0;i<5;i++)losango(95+i*34,980,6,ouro);
    linha('M57 773V890L105 939H178L111 911L79 880Z',ouro,5);
    linha('M256 292L162 386L256 562', '#426299',4);
    desenharCervo();
    ctx.restore();
  }
  function desenharCervo(){
    // Galhada de perfil afilado e rosto em duas metades simétricas.
    const galho=new Path2D('M233 416 C219 377 130 362 124 251 L149 287 Q136 226 159 161 Q145 309 200 340 Q167 272 202 214 Q182 307 233 364 L248 402Z');
    ctx.fillStyle=ouro;ctx.fill(galho);
    ctx.fill(new Path2D('M162 341 Q85 313 75 221 Q113 302 170 306Z M178 289 Q211 280 222 251 Q215 303 182 311Z'));
    ctx.fillStyle=marfim;
    ctx.fill(new Path2D('M258 397 L206 414 L145 382 Q150 431 211 448 L218 483 L236 503 L243 550 L257 563Z'));
    ctx.fillStyle='#12305c';
    ctx.fill(new Path2D('M224 453 L245 464 L241 473 L227 467Z M164 399 L202 423 Q181 423 164 399Z'));
    ctx.fillStyle=ouro;
    ctx.fill(new Path2D('M255 412 L236 431 L258 518Z M208 504 L229 542 L249 583 L221 561Z'));
  }
  for(const [y,r] of [[166,10],[204,21],[243,6],[602,10],[649,5],[938,14]])losango(256,y,r,ouro);
  // A trama escurece os vales das pregas. Os mipmaps filtram os fios de longe.
  const rng=mulberry32(2391);
  for(let x=0;x<512;x++){
    const k=Math.sin(x*.075+Math.sin(x*.04))*.068+.052*Math.cos(x*.036)+.037*(rng()-.5);
    ctx.fillStyle=k>0?'rgba(155,199,255,'+k+')':'rgba(4,12,28,'+(-k*2.3)+')';
    ctx.fillRect(x,0,1,1024);
  }
  for(let i=0;i<1024;i+=3){
    ctx.fillStyle=i%2?'#01081218':'#ffffed13';ctx.fillRect(0,i,512,1);
  }
  const trama=new T.CanvasTexture(tela);
  trama.name='Casa do Cervo • bordado';trama.colorSpace=T.SRGBColorSpace;
  trama.anisotropy=4;
  mat.map=trama;mat.vertexColors=false;mat.needsUpdate=true;
  mat.addEventListener('dispose',function soltar(){
    mat.removeEventListener('dispose',soltar);trama.dispose();
  });
}
