// Um quadro por pose. O corpo recebe só o estado público de uma entidade de teste.
import * as T from 'three';
import { MODELOS } from '../src/modelos/catalogo.js';
const quadros={
  silencio:[
    ['silencio','parado',0,1.26,0,'Silêncio'],
    ['silencio','observar',.5,-.27,0,'Vigília'],
    ['silencio','grasnar',.5,-1.55,0,'Grasnido'],
    ['silencio','voar',.053,.13,0,'Voo'],
    ['silencio','voar',.132,-.51,0,'Asas abertas'],
    ['silencio','pousar',.605,.34,0,'Pouso'],
  ],
  cinzas:[
    ['gorthak','parado',.5,-.31,0,'Gorthak'],
    ['gorthak','preparar',.74,-.57,0,'Rei-Lobo'],
    ['gorthak','golpe',.26,1.06,0,'Talho diagonal'],
    ['esqueleto','parado',.5,.36,0,'Esqueleto'],
    ['esqueleto','reconstruir',.71,-.24,0,'Reconstrução'],
    ['esqueleto','golpe',.38,-1.23,0,'Corte'],
  ],
  legiao:[
    ['arqueiro','parado',.4,.59,0,'Arqueiro'],
    ['bruto','parado',.35,.68,0,'Bruto'],
    ['capitao','parado',.6,.4,0,'Capitão'],
    ['arqueiro','preparar',.95,-1.04,0,'Flecha encaixada'],
    ['bruto','preparar',.79,-.82,0,'Varredura'],
    ['capitao','golpe',.19,-.6,0,'Corte horizontal'],
  ],
  lobo:[
    ['lobo','parado',.5,.61,0,'Em alerta'],
    ['lobo','correr',.095,1.37,1,'Corrida'],
    ['lobo','uivar',.5,-1.19,2,'Uivo'],
    ['lobo','preparar',.93,-.32,2,'Preparo'],
    ['lobo','golpe',.5,.94,0,'Mordida'],
    ['lobo','morto',1,-1.27,1,'Queda'],
  ],
};
const modelos=quadros[FOLHA]??[[FOLHA,'parado',.6,.35,0,FOLHA]];
const cols=modelos.length===1?1:3,rows=Math.ceil(modelos.length/cols);
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
r.setSize(innerWidth,innerHeight);
r.shadowMap.enabled=true;
r.shadowMap.type=T.PCFShadowMap;
r.toneMapping=T.ACESFilmicToneMapping;
r.toneMappingExposure=1.1;
document.body.append(r.domElement);
const cena=new T.Scene();
cena.background=new T.Color(0x202834);
cena.fog=new T.FogExp2(0x212c3e,.062);
const chao=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0x344252,roughness:.9}));
chao.rotation.x=-Math.PI/2; chao.receiveShadow=true;
cena.add(chao,new T.HemisphereLight(0xd8e9ff,0xffc5ad,1.18));
const sol=new T.DirectionalLight(0xffe5c0,2.73);
sol.position.set(-3,5,3); sol.castShadow=true;
Object.assign(sol.shadow.camera,{near:.05,far:17,left:-2.1,right:2.1,top:2.1,bottom:-2.1});
sol.shadow.mapSize.set(1024,1024);sol.shadow.normalBias=.007; sol.shadow.bias=-.0002;
const contra=new T.DirectionalLight(0x93caff,3.32);contra.position.set(3,2,-3);
const rebatedor=new T.DirectionalLight(0xffeedc,1.28);
rebatedor.position.set(3,2,4);cena.add(sol,contra,rebatedor);
const w=innerWidth/cols,h=innerHeight/rows,cam=new T.PerspectiveCamera(29,w/h,.01,70);
r.setScissorTest(true);
const e={pos:new T.Vector3(),vel:new T.Vector3(),yaw:0,hp:100,maxHp:100,alive:true,st:{},pose:{anim:'parado',t:0,dur:1,golpe:'',fase:1,olhar:null}};
const titulo=document.createElement('div');
titulo.style.cssText='position:fixed;inset:0;pointer-events:none';
document.body.append(titulo);
window.resumo=[];
for(let i=0;i<modelos.length;i++) {
  const [id,anim,t,angulo,variante,nome]=modelos[i], item=MODELOS.find(m=>m.id===id);
  if(!item)throw new Error('Modelo ausente no catálogo: '+id);
  const m=item.criar({semente:123+i,variante});
  cena.add(m.root);
  e.pose.anim=anim;e.pose.t=t;e.alive=anim!=='morto';
  e.vel.z=anim==='correr'?6:anim==='andar'?1.5:0;
  for(let k=0;k<24;k++)m.animar(e,1/60);
  m.root.updateMatrixWorld(true);
  const caixa=new T.Box3().setFromObject(m.root,true);
  const alvo=caixa.getCenter(new T.Vector3());
  const x=i%cols*w, y=Math.floor(i/cols)*h;
  const d=id==='silencio'?Math.max(1.3,(caixa.max.x-caixa.min.x)*2.02,caixa.max.y*2.63):id==='lobo'?(Math.abs(angulo)<.7?3.34:4.13):Math.max(caixa.max.y*2.39,(caixa.max.x-caixa.min.x)*1.93);
  const centro=id==='lobo'?new T.Vector3(0,anim==='morto'?.39:.573,.026):alvo;
  cam.position.set(d*Math.sin(angulo),centro.y+d*.157,d*Math.cos(angulo));
  cam.lookAt(centro); cam.updateProjectionMatrix();
  r.setViewport(x,innerHeight-y-h,w,h);r.setScissor(x,innerHeight-y-h,w,h);
  r.render(cena,cam);
  const legenda=document.createElement('div');
  legenda.style.cssText='position:absolute;box-sizing:border-box;border:1px solid #b79a6038;color:#f6e3bd;text-shadow:0 2px 4px black;font:500 14px Georgia;letter-spacing:2px;text-transform:uppercase;display:flex;align-items:end;padding:18px 21px;background:linear-gradient(0deg,#0d1428ab,transparent 16%);left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';
  legenda.textContent=nome;
  titulo.append(legenda);
  window.resumo.push({id,anim,piso:+caixa.min.y.toFixed(3),tris:r.info.render.triangles});
  cena.remove(m.root);m.descartar();
}
window.__ready=true;
