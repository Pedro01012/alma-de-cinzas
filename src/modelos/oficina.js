// As peças de uma mesma articulação saem em um lote com cor por vértice.
// As geometrias auxiliares nunca são enviadas para a GPU.
import * as T from 'three';
import { Builder, M4 } from '../flora.js';

const vertical=new T.Vector3(0,1,0);
export function junta(pai,x=0,y=0,z=0) {
  const no=new T.Group();
  no.position.set(x,y,z);
  pai.add(no);
  return no;
}
export class Oficina {
  constructor() { this.lotes=new Map(); }
  somar(no,geo,m,cor,clara=cor) {
    let lote=this.lotes.get(no);
    if(!lote)this.lotes.set(no,lote=new Builder());
    lote.add(geo,m,cor,clara,.045);
  }
  oval(no,x,y,z,a,b,c,cor,clara=cor,rx=0,ry=0,rz=0,detalhe=1) {
    this.somar(no,new T.IcosahedronGeometry(1,detalhe),M4(x,y,z,rx,ry,rz,a,b,c),cor,clara);
  }
  barra(no,x,y,z,a,b,c,r,fim,cor,clara=cor,lados=7) {
    const v=new T.Vector3(a-x,b-y,c-z);
    const geo=new T.CylinderGeometry(fim,r,v.length(),lados);
    const m=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(vertical,v.normalize()));
    m.setPosition((x+a)*.5,(y+b)*.5,(z+c)*.5);
    this.somar(no,geo,m,cor,clara);
  }
  placa(no,x,y,z,w,h,d,cor,clara=cor,rx=0,ry=0,rz=0) {
    this.somar(no,new T.BoxGeometry(w,h,d),M4(x,y,z,rx,ry,rz),cor,clara);
  }
  // Perfis perpendiculares ao eixo Z em ordem crescente de profundidade.
  perfil(no,aneis,cor,clara=cor,lados=12) {
    const pts=[],ind=[];
    for(const [z,y,a,b] of aneis) {
      const i=pts.length/3;
      for(let j=0;j<lados;j++) {
        const t=j*Math.PI*2/lados, k=i+j, n=i+(j+1)%lados;
        pts.push(a*Math.cos(t),y+b*Math.sin(t),z);
        if(i)ind.push(k-lados,n-lados,k,k,n-lados,n);
      }
    }
    const ult=pts.length/3-lados;
    for(let i=1;i<lados-1;i++)ind.push(0,i+1,i,ult,ult+i,ult+i+1);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    g.setIndex(ind); g.computeVertexNormals();
    this.somar(no,g,new T.Matrix4(),cor,clara);
  }
  montar(material) {
    const pecas=[];
    for(const [no,lote] of this.lotes) {
      const malha=new T.Mesh(lote.build(),material);
      malha.castShadow=malha.receiveShadow=true;
      no.add(malha);
      pecas.push(malha);
    }
    this.lotes.clear();
    return ()=>{
      for(const m of pecas) { m.removeFromParent(); m.geometry.dispose(); }
      pecas.length=0;
    };
  }
}
