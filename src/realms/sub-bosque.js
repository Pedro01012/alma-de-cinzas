// Cada espécie produz uma malha compartilhada. Os ramos arqueiam do miolo
// à ponta e os dois lados de cada folíolo recebem luz de direções diferentes.
import * as T from 'three';
import { mulberry32, hash2 } from '../util.js';

export function samambaia(){
  const pos=[],cor=[],idx=[],sorte=mulberry32(719);
  const escuro=new T.Color(0x245632), claro=new T.Color(0xb6ce53), tinta=new T.Color();
  function folha(a,b,c,d,brilho){
    const base=pos.length/3;
    for(const [p,t] of [[a,0],[b,.23],[c,.16],[d,.06]]){
      pos.push(...p);
      tinta.copy(escuro).lerp(claro,Math.min(1,brilho+t));
      cor.push(tinta.r,tinta.g,tinta.b);
    }
    // A face de baixo tem seus próprios vértices para manter as normais.
    pos.push(...pos.slice(-12)); cor.push(...cor.slice(-12));
    for(const i of [0,1,2,0,2,3,4,6,5,4,7,6])idx.push(base+i);
  }
  for(let j=0;j<7;j++){
    const ang=j*2.4,u=Math.cos(ang),v=Math.sin(ang),r=.42+.071*j;
    const h=1.03-j*.055+sorte()*.14;
    const ponto=(t,w=0,y=0)=>[u*r*t-v*w,.06+h*t*(2.9-(1.84+j*.085)*t)+y,v*r*t+u*w];
    for(let i=0;i<10;i++){
      const t=i*.1;
      folha(ponto(t,-.013),ponto(t,.013),ponto(t+.1,.011),ponto(t+.1,-.011),.55*t);
      if(i<2)continue;
      for(const lado of [-1,1]){
        const l=lado*(.044+.16*Math.sin((t-.09)*3.38))*(.86+sorte()*.22);
        folha(ponto(t),ponto(t+.012,l*.63,.06),ponto(t+.127,l,.03),ponto(t+.08,l*.32,.032),.11+.44*t+sorte()*.13);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(cor,3));
  geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
  return {geo,r:0,h:1.45};
}

export function cogumelos(b,matriz){
  const sorte=mulberry32(786);
  const pe=new T.CylinderGeometry(.036,.058,.42,7);
  const perfil=[[0,0],[.079,.02],[.19,.06],[.175,.12],[.12,.176],[.077,.2],[0,.21]];
  const chapeu=new T.LatheGeometry(perfil.map(([x,y])=>new T.Vector2(x,y)),8);
  const pintas=new T.OctahedronGeometry(1,0);
  for(let i=0;i<4;i++){
    const a=i*2.4, x=Math.sin(a)*i*.18, z=Math.cos(a)*i*.175, k=1.37-i*.124;
    const y=.08+.29*k;
    b.add(pe,matriz(x,y-.17*k,z,0,0,0,k,k,k),0x866044,0xffeed0);
    b.add(chapeu,matriz(x,y,z,0,a,0,k,k,k),i%2?0xc9451c:0x971e16,i%2?0xffbf51:0xff5134);
    b.add(pintas,matriz(x,y+.038*k,z,0,a,0,.173*k,.044*k,.175*k),0x9d6b48,0xffe3b6);
    for(let j=0;j<6;j++){
      const t=j*2.4+a, r=.032+.103*sorte(), m=.014+.016*sorte();
      b.add(pintas,matriz(x+Math.cos(t)*k*r,y+k*(.212-r*r*2.95),z+Math.sin(t)*k*r,
        0,t,0,m,m*.64,m),0xe4b675,0xffefcc);
    }
  }
  return {geo:b.build(),r:0,h:.99};
}

// A altura analítica diverge um pouco da malha em declive. Para folhas de
// poucos centímetros usamos os mesmos dois triângulos de cada célula do chão.
export function alturaTriangulo(ch,x,z){
  const n=ch.divisoes, p=ch.mesh.geometry.attributes.position;
  const u=(x-ch.x0)*n/ch.size,v=(z-ch.z0)*n/ch.size;
  const i=Math.min(n-1,Math.floor(u)),j=Math.min(n-1,Math.floor(v));
  const a=u-i,b=v-j,k=i+j*(n+1);
  const e=p.getY(k+1),f=p.getY(k+n+1);
  return a+b<=1 ? p.getY(k)*(1-a-b)+a*e+b*f :
    p.getY(k+n+2)*(a+b-1)+(1-a)*f+(1-b)*e;
}

export function serrapilheira(ch,grupos){
  if(!ch.divisoes || !ch.mesh)return;
  const pos=[],cor=[],idx=[];
  const cores=[0xe5a335,0xb7691e,0x9c3d17,0x9e842f,0x84502b,0xd39632].map(c=>new T.Color(c));
  for(const [cx,,cz,i,j] of grupos){
    const sorte=mulberry32(hash2(i,j,525)*4294967296);
    for(let l=0;l<18;l++){
      const r=sorte()*1.28,x=cx+r*Math.cos(l*2.4),z=cz+r*Math.sin(l*2.4);
      if(x<ch.x0+.2 || z<ch.z0+.2 || x>ch.x0+ch.size-.2 || z>ch.z0+ch.size-.2)continue;
      const a=sorte()*6.28,u=Math.cos(a),v=Math.sin(a),k=.058+sorte()*.089;
      const tinta=cores[l%cores.length],base=pos.length/3;
      for(const [t,w,y,luz] of [[-1,0,0,.51],[0,-.48,.13,.8],[1,0,.08,1],[0,.47,.19,.57],[0,0,0,.44]]){
        const px=x+k*(t*u-w*v), pz=z+k*(t*v+w*u);
        pos.push(px,alturaTriangulo(ch,px,pz)+.009+y*k,pz);
        cor.push(tinta.r*luz,tinta.g*luz,tinta.b*luz);
      }
      for(const id of [0,4,1,1,4,2,2,4,3,3,4,0])idx.push(base+id);
    }
  }
  if(!idx.length)return;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(cor,3));
  geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
  const malha=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.96}));
  malha.name='Folhas caídas';
  malha.userData.ownGeo=malha.userData.ownMat=malha.receiveShadow=true;
  return malha;
}
