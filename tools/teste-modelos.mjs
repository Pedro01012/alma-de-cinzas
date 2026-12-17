// Execução direta em Node, sem navegador ou acesso à rede.
import assert from 'node:assert/strict';
import { Box3, Group, Vector3 } from 'three';
import { MODELOS } from '../src/modelos/catalogo.js';

const animacoes=['parado','andar','correr','preparar','golpe','recuperar','cambalear','atordoado','morrer','morto'];
const v=new Vector3(), caixa=new Box3();
assert.equal(new Set(MODELOS.map(m=>m.id)).size,MODELOS.length);
for(const modelo of MODELOS){
  const {id}=modelo;
  const a=modelo.criar({variante:1,escala:1,semente:19}), b=modelo.criar({variante:1,escala:1,semente:19});
  const grupo=new Group();
  grupo.position.set(1,2,3);
  grupo.add(a.root);
  const pos=new Vector3(-2,0,5), vel=new Vector3();
  const pose={anim:'parado',t:0,dur:1,olhar:null,golpe:'',fase:1};
  const e=Object.freeze({pos,vel,yaw:.6,pose,st:{},hp:100,maxHp:100,alive:true});
  a.root.position.copy(pos);a.root.rotation.y=e.yaw;
  grupo.updateMatrixWorld(true);
  const materiais=new Set();
  b.root.traverse(o=>{if(o.material)materiais.add(o.material);});
  const proprios=new Set();
  a.root.traverse(o=>{if(o.material && !materiais.has(o.material))proprios.add(o.material);});
  assert(proprios.size>0);
  let descartes=0;
  for(const mat of proprios)mat.addEventListener('dispose',()=>descartes++);
  // Os dois só podem compartilhar materiais que não recebam o clarão.
  const corAnterior=[...materiais].map(m=>m.emissive?.getHex());
  a.piscar(.9,.1,.02,.12);
  assert([...proprios].some(m=>m.emissive?.r>.4));
  assert.deepEqual([...materiais].map(m=>m.emissive?.getHex()),corAnterior);
  if(['arqueiro','bruto','capitao','gorthak','esqueleto'].includes(id)){
    for(const ponto of ['mao_d','mao_e','arma'])assert.equal(a.ponto(ponto,v),v);
  }
  const extras={lobo:['uivar'],esqueleto:['reconstruir'],silencio:['voar','pousar','observar','grasnar']};
  for(const anim of animacoes.concat(extras[id]||[])){
    pose.anim=anim;pose.dur=['andar','correr','parado','morto'].includes(anim)?0:1;
    if(anim==='preparar'||anim==='golpe'||anim==='recuperar'){
      for(const golpe of ['descida','pesado','volta','']){
        pose.golpe=golpe;pose.t=.6;a.animar(e,1/60);
        grupo.updateMatrixWorld(true);
        a.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));
      }
    }
    vel.z=anim==='andar'?1.4:anim==='correr'?5:0;
    for(let k=0;k<=60;k++){
      pose.olhar=k<31?new Vector3(0,1.5,12):null;
      pose.t=k/60;
      a.animar(e,1/60);
      assert(pos.equals(a.root.position)&&e.yaw===a.root.rotation.y,id+' alterou a raiz');
      assert.equal(a.ponto('inexistente',v),null);
      for(const ponto of ['cabeca','peito']){
        assert.equal(a.ponto(ponto,v),v);
        assert(Number.isFinite(v.lengthSq()));
      }
      if(id==='lobo' && (anim==='parado'||anim==='preparar'||anim==='uivar')){
        for(const pata of ['pata_d','pata_e'])assert(Math.abs(a.ponto(pata,v).y-2.061)<.006,'Pata fora do chão');
      }
      if(anim==='reconstruir'&&k%3===0){
        grupo.updateMatrixWorld(true);
        assert(caixa.setFromObject(a.root,true).min.y>=1.987,'Ossos atravessaram o piso');
      }
      if(k%10===0){
        grupo.updateMatrixWorld(true);
        a.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite),id+' '+anim));
      }
    }
  }
  const base=caixa.setFromObject(a.root,true).min.y-2;
  if(id==='lobo')assert(Math.abs(base)<.01);
  a.descartar();
  assert.equal(a.root.parent,null);
  assert.equal(descartes,proprios.size,id+' não liberou os materiais próprios');
  b.animar(e,1/60);b.descartar();
  console.log(id+' passou nas poses, encaixes, clarão, raiz e descarte.');
}
