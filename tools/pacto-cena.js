// Estúdio de referência. Não executa o diretor de cenas nem o diálogo.
import * as T from 'three';
import { LUGARES } from '../src/mundo/catalogo.js';
import silencio from '../src/modelos/silencio.js';

const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
r.setSize(innerWidth,innerHeight);
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
r.toneMapping=T.ACESFilmicToneMapping;
document.body.append(r.domElement);
const cena=new T.Scene();
cena.background=new T.Color(0x39294d);
cena.fog=new T.FogExp2(0x49375e,.098);
const chao=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0x261f37,roughness:.41}));
chao.rotation.x=-Math.PI/2;chao.receiveShadow=true;
const sol=new T.DirectionalLight(0xffd7b2,3.25);
sol.position.set(-2,4,3);sol.castShadow=true;sol.shadow.mapSize.set(1024,1024);
Object.assign(sol.shadow.camera,{near:.01,far:15,left:-3,right:3,bottom:-3,top:3});
sol.shadow.normalBias=.005;
const contra=new T.DirectionalLight(0xc199ff,5);
contra.position.set(2,3,-2);
cena.add(chao,sol,contra,new T.HemisphereLight(0xe7dcff,0xaddaee,1.18));
const corvo=silencio.criar();
corvo.animar({pose:{anim:'observar',t:.35,dur:0,olhar:null}},0);
const mundo={addCollider(){},removeCollider(){}};
const w=innerWidth,h=innerHeight;
r.setScissorTest(true);
window.resumo=[];
for(const [id,x,y,largura,altura,px,py,pz,alvo,angulo] of [
  ['estaca',0,0,w*.266,h,2.8,1.8,5,1.49,37],
  ['mesa',w*.266,0,w*.734,h*.55,.82,2.08,5.74,.84,24],
  ['mesa',w*.266,h*.55,w*.734,h*.45,.82,1.49,1.87,1.339,30],
]){
  const lugar=LUGARES.find(l=>l.id===id);
  const obj=lugar.montar({world:mundo,grupo:cena,marcadores:[{id,x:0,z:0}],altura:()=>0});
  if(obj?.lanterna){
    obj.lanterna.acender(true);obj.lanterna.animar(1);
    obj.lanterna.pouso.add(corvo.root);corvo.root.rotation.y=.99;
  }
  const cam=new T.PerspectiveCamera(angulo,largura/altura,.01,40);
  cam.position.set(px,py,pz);cam.lookAt(0,alvo,0);
  r.setViewport(x,y,largura,altura);r.setScissor(x,y,largura,altura);
  r.render(cena,cam);window.resumo.push({id,tris:r.info.render.triangles});
  corvo.root.removeFromParent();lugar.desmontar();
}
corvo.descartar();
window.__ready=true;
