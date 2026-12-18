// Adaptador de montagem do §9.1. Mantém no lugar só os colisores e lotes que ele criou.
import * as T from 'three';
import { Oficina } from '../modelos/oficina.js';

export function lugar(id,reino,x,z,raio,construir){
  let ativo=null;
  function desmontar(){
    if(!ativo)return;
    ativo.grupo.removeFromParent();
    for(const c of ativo.corpos)ativo.world.removeCollider(c);
    for(const f of ativo.liberar)f();
    ativo=null;
  }
  function montar(ctx){
    desmontar();
    const lista=ctx.marcadores;
    const ponto=(Array.isArray(lista)?lista.find(p=>p.id===id):lista?.get?.(id)??lista?.[id])??{x,z};
    const grupo=new T.Group(),yaw=ponto.yaw??0, c=Math.cos(yaw),s=Math.sin(yaw);
    grupo.name=id;
    grupo.position.set(ponto.x,ctx.altura(ponto.x,ponto.z),ponto.z);
    grupo.rotation.y=yaw;
    const corpos=[],liberar=[],ferro=new Oficina(),madeira=new Oficina();
    const m=new T.MeshStandardMaterial({vertexColors:true,metalness:.57,roughness:.48});
    const b=new T.MeshStandardMaterial({vertexColors:true,roughness:.84});
    ativo={grupo,corpos,liberar,world:ctx.world};
    liberar.push(()=>m.dispose(),()=>b.dispose());
    function colisor(dx,dz,r){
      const corpo={x:ponto.x+dx*c+dz*s,z:ponto.z+dz*c-dx*s,r};
      ctx.world.addCollider(corpo);corpos.push(corpo);
    }
    try{
      ativo.objetos=construir({grupo,ferro,madeira,liberar,colisor,world:ctx.world});
      liberar.push(ferro.montar(m),madeira.montar(b));
      ctx.grupo.add(grupo);
      return ativo.objetos;
    }catch(erro){desmontar();throw erro;}
  }
  return {id,reino,x,z,raio,montar,desmontar,get objetos(){return ativo?.objetos??null;}};
}
