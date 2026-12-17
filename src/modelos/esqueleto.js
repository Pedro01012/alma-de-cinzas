// Os ossos se separam apenas na apresentação. A entidade decide se há reconstrução.
import { Vector3, Box3, Matrix4, Quaternion, Euler } from 'three';
import { smooth } from '../util.js';
import { humano } from './humano.js';

function vestir({rig,j,metal:m,tecido:b,eq,sorte}){
  const osso=0xdfceac,marrom=0x8f785c,ferrugem=0x9c5832,ferro=0x454340;
  // A couraça perdida deixa à vista o esterno e a coluna.
  b.barra(j.spine,0,.25,.103,0,.519,.097,.014,.025,marrom,osso);
  for(let i=0;i<8;i++)b.oval(j.spine,0,.15+i*.054,-.049,.046,.032,.049,marrom,osso);
  for(const s of [-1,1]){
    b.oval(j.head,.048*s,.179,.108,.055,.017,.028,marrom,osso,0,.25*s,.35*s);
    b.oval(j.head,.061*s,.1,.095,.033,.026,.024,marrom,osso);
    b.barra(j.spine,0,.51,.078,.265*s,.51,.006,.023,.032,marrom,osso);
    const joelho=s<0?j.kR:j.kL,braco=s<0?j.eR:j.eL;
    b.barra(joelho,.026*s,-.041,.016,.03*s,-.394,.016,.014,.011,marrom,osso);
    b.barra(braco,.021*s,-.018,.012,.024*s,-.261,.023,.011,.013,marrom,osso);
    for(let i=0;i<3;i++){
      b.oval(s<0?j.fR:j.fL,.029*(i-1),-.035,.123,.011,.013,.058,marrom,osso);
      m.barra(braco,0,-.12-.046*i,0,0,-.153-.046*i,0,.049,.046,ferro,ferrugem);
    }
    b.barra(j.spine,.049*s,.52,0,.062*s,.561,-.025,.04,.022,marrom,osso);
  }
  b.oval(j.head,0,.117,.125,.015,.021,.009,0x281816);
  for(let i=-3;i<=3;i++)if(i!==1)b.placa(j.head,i*.014,.075,.111,.011,.036,.023,marrom,osso);
  m.oval(j.head,0,.242,-.025,.136,.072,.147,ferro,ferrugem,0,0,-.23);
  m.oval(j.sL,.031,.034,0,.147,.103,.153,ferro,ferrugem);
  for(let i=0;i<4;i++){
    m.oval(j.sL,.072,-i*.048,0,.091,.059,.137,ferro,ferrugem);
    m.oval(j.sL,.072,-i*.048,.132,.012,.012,.008,0xd09453);
  }
  for(let i=-3;i<=3;i++){
    const h=.094+.142*sorte();
    b.placa(j.hips,i*.041,-.025-h*.5,.136,.039,h,.014,0x2e2827,0x64392a,0,0,.052*i);
  }
  // Borda do elmo quebrada, ilíacos e encaixe dos fêmures.
  m.barra(j.head,0,.237,-.014,0,.213,-.014,.138,.136,ferro,ferrugem,10);
  for(const s of [-1,1]){
    b.oval(j.hips,.118*s,.011,.006,.084,.091,.15,marrom,osso,.35,0,.31*s);
    b.oval(j.hips,.099*s,-.084,.021,.044,.045,.062,marrom,osso);
    m.oval(j.head,s*.099,.207,.087,.011,.011,.011,0xb48b5a);
  }
  eq.objs[1].visible=false;
  eq.objs[1].removeFromParent();
  // A ordem dos nós permite reunir primeiro o quadril e por último o crânio.
  // Cada peça viaja no espaço da raiz, independente da rotação dos seus ancestrais.
  const nomes=['hips','hR','hL','kR','kL','fR','fL','spine','sR','sL','eR','eL','head'];
  const pecas=nomes.map((nome,i)=>{
    const no=j[nome],direcao=(sorte()-.5)*4.2;
    const deitado=nome==='eR'?0:nome==='spine'||nome==='head'?1.57:-1.57;
    return {no,repouso:no.position.clone(),origem:new Vector3(sorte()*1.7-.85,0,sorte()*.91-.47),
      giro:new Quaternion().setFromEuler(new Euler(deitado,direcao,0,'YXZ')),
      inicio:i*.039,limite:new Box3(),destino:new Matrix4(),atual:new Matrix4()};
  });
  const tmp=new Vector3(),q=new Quaternion(),escala=new Vector3(1,1,1);
  const inv=new Matrix4(),rel=new Matrix4(),caixa=new Box3();
  let solto=false;
  return {
    preparar(){
      rig.root.updateMatrixWorld(true);
      for(const p of pecas){
        inv.copy(p.no.matrixWorld).invert();
        p.no.traverseVisible(o=>{
          if(!o.isMesh)return;
          let pai=o.parent;
          while(pai!==p.no){
            if(pecas.some(a=>a.no===pai))return;
            pai=pai.parent;
          }
          if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
          rel.multiplyMatrices(inv,o.matrixWorld);
          p.limite.union(caixa.copy(o.geometry.boundingBox).applyMatrix4(rel));
        });
      }
    },
    repor(){
      if(!solto)return;
      for(let i=0;i<pecas.length;i++)pecas[i].no.position.copy(pecas[i].repouso);
      solto=false;
    },
    posar(e,u){
      if(e.pose.anim!=='reconstruir'||u>=1)return;
      solto=true;
      rig.root.updateWorldMatrix(true,true);
      inv.copy(rig.root.matrixWorld).invert();
      for(let i=0;i<pecas.length;i++){
        const p=pecas[i];
        p.destino.multiplyMatrices(inv,p.no.matrixWorld);
      }
      for(let i=0;i<pecas.length;i++){
        const {no,origem,giro,inicio,limite,destino,atual}=pecas[i];
        const k=smooth(inicio,inicio+.51,u);
        tmp.setFromMatrixPosition(destino).lerp(origem,1-k);
        q.setFromRotationMatrix(destino).slerp(giro,1-k);
        tmp.y+=Math.sin(k*Math.PI)*.23;
        atual.compose(tmp,q,escala);
        // Apoio conservador de cada lote. Inclui a lâmina presa à mão direita.
        caixa.copy(limite).applyMatrix4(atual);
        if(caixa.min.y<0)atual.elements[13]-=caixa.min.y;
        rel.multiplyMatrices(rig.root.matrixWorld,atual);
        inv.copy(no.parent.matrixWorld).invert();
        rel.premultiply(inv);
        no.position.setFromMatrixPosition(rel);
        no.quaternion.setFromRotationMatrix(rel);
        no.updateWorldMatrix(false,false);
      }
    }
  };
}
export default humano('esqueleto','guarda_antigo','espada',vestir);
