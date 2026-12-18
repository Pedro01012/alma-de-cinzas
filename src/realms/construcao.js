// Peças locais com frente em +Z. Cada chunk reúne as peças em até duas malhas,
// uma opaca e outra para vidros iluminados, brasas e chamas.
import * as T from 'three';
import { acabamento, fachadas, cobertura, TABUA, CAL, PISO } from './superficies.js';

import { laje } from './cantaria.js';

const opaco = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91, flatShading: true });
opaco.onBeforeCompile = acabamento;
const aceso = new T.MeshBasicMaterial({ vertexColors: true });
const cubo = new T.BoxGeometry();
const pedra = new T.IcosahedronGeometry(1, 0);
const prisma = new T.BufferGeometry();
prisma.setAttribute('position', new T.Float32BufferAttribute([
  -0.5,0,0.5, 0.5,0,0.5, 0,1,0.5, -0.5,0,-0.5, 0.5,0,-0.5, 0,1,-0.5,
], 3));
prisma.setIndex([0,1,2, 3,5,4, 0,2,5, 0,5,3, 2,1,4, 2,4,5, 0,3,4, 0,4,1]);
const cilindros = new Map();
const vertical = new T.Vector3(0, 1, 0);
const lote = () => ({ pos: [], cor: [], sup: [], idx: [] });
export const luz = (hex, intensidade = 1.4) => new T.Color(hex).multiplyScalar(intensidade);

export class Construcao {
  constructor(mundo, chunk, grupo, lod, materiais) {
    this.materiais = materiais;
    this.mundo = mundo;
    this.chunk = chunk;
    this.grupo = grupo;
    this.perto = lod === 0;
    this.opaco = lote();
    this.brilho = lote();
    this.origem = new T.Matrix4();
    this.matriz = new T.Matrix4();
    this.giro = new T.Quaternion();
    this.euler = new T.Euler();
    this.p = new T.Vector3();
    this.escala = new T.Vector3();
    this.cor = new T.Color();
  }
  // O centro pertence a um só chunk, mesmo quando o telhado atravessa a borda.
  colocar(x, z, angulo, montar) {
    const c = this.chunk;
    if (x < c.x0 || x >= c.x0 + c.size || z < c.z0 || z >= c.z0 + c.size) return;
    this.origem.makeRotationY(angulo).setPosition(x, this.mundo.height(x, z), z);
    this.angulo = angulo;
    montar(this);
  }
  local(x, y, z, angulo, montar) {
    const anterior = this.origem;
    this.origem = new T.Matrix4().makeRotationY(angulo).setPosition(x,y,z).premultiply(anterior);
    this.angulo += angulo;
    montar(this);
    this.angulo -= angulo;
    this.origem = anterior;
  }
  colisor(x, z, largura, fundo, baixo = false) {
    const p = this.p.set(x, 0, z).applyMatrix4(this.origem);
    // O hash 2D gira no plano XZ no sentido inverso a rotation.y do Three.
    this.mundo.addCollider({ x:p.x, z:p.z, hw:largura/2, hd:fundo/2, rot:-this.angulo, low:baixo }, this.chunk);
  }
  folhas(x,y,z,r,h,tinta) {
    if (!this.chunk.copas) return;
    const v=this.p.set(x,y,z).applyMatrix4(this.origem);
    this.chunk.copas.push([v.x,v.y,v.z,r,h,tinta]);
  }
  ponto(x,y,z,cor,forca,raio,noturno=false) {
    if (!this.perto || !this.mundo.ambiente) return;
    const pos=new T.Vector3(x,y,z).applyMatrix4(this.origem);
    if(noturno)(this.chunk.fontes??=[]).push([pos.x,pos.y,pos.z,2,Math.min(1.25,.35+raio*.09)]);
    this.mundo.ambiente.focos.push({pos,cor:new T.Color(cor),forca,raio,noturno,ch:this.chunk});
  }
  fumaca(x,y,z,escala=1,fagulhas=false) {
    const v=this.p.set(x,y,z).applyMatrix4(this.origem);
    (this.chunk.fontes??=[]).push([v.x,v.y,v.z,fagulhas?1:0,escala]);
  }
  peca(geo, x,y,z, w,h,d, cor, tipo = this.materiais?.get(cor) ?? (cor===0xf2d6a3 || cor===0xffe0af || cor===0xe7c99c ? CAL : 0)) {
    const lote = cor.isColor ? this.brilho : this.opaco;
    const tinta = this.cor.set(cor);
    const m = this.matriz.compose(this.p.set(x,y,z), this.giro, this.escala.set(w,h,d)).premultiply(this.origem);
    const pos = geo.attributes.position, base = lote.pos.length / 3;
    const normal = geo.attributes.normal;
    const dx = m.elements[12] % 13, dy = m.elements[14] % 17;
    for (let i=0; i<pos.count; i++) {
      if (lote === this.opaco) {
        const px = pos.getX(i)*w, py = pos.getY(i)*h, pz = pos.getZ(i)*d;
        const topo = tipo===PISO || normal && Math.abs(normal.getY(i)) > .8;
        const lado = normal && Math.abs(normal.getX(i)) > .8;
        let u = lado ? pz : px, v = topo ? pz : py;
        if (geo !== cubo && geo.attributes.uv && !topo) {
          u = geo.attributes.uv.getX(i)*Math.PI*2*w;
          v = py;
        } else if (geo === cubo && cobertura(tipo) && topo) {
          u = pz;
          v = px*(this.giro.z<0?1:-1);
        } else if (tipo === TABUA && (topo ? d : h) > (lado ? d : w)) {
          [u,v] = [v,u];
        }
        lote.sup.push(u+dx,v+(cobertura(tipo)?0:dy),tipo);
      }
      const v = this.p.fromBufferAttribute(pos,i).applyMatrix4(m);
      lote.pos.push(v.x,v.y,v.z);
      const f=tipo===PISO ? (i<8?.39:i<16?.74:i<24?1.06:1) : 1;
      lote.cor.push(tinta.r*f,tinta.g*f,tinta.b*f);
    }
    if (geo.index) {
      const ind = geo.index.array;
      for (let i=0; i<ind.length; i++) lote.idx.push(base + ind[i]);
    } else {
      for (let i=0; i<pos.count; i++) lote.idx.push(base+i);
    }
  }
  // Quadrilátero de duas faces para panos, casco e outros perfis sob medida.
  painel(a,b,c,d,cor,tipo=CAL) {
    const lote=this.opaco, base=lote.pos.length/3, tinta=this.cor.set(cor);
    for(const [x,y,z] of [a,b,c,d]) {
      const v=this.p.set(x,y,z).applyMatrix4(this.origem);
      lote.pos.push(v.x,v.y,v.z);
      lote.cor.push(tinta.r,tinta.g,tinta.b);
      lote.sup.push(x+z,y,tipo);
    }
    for(const i of [0,1,2,0,2,3,0,2,1,0,3,2]) lote.idx.push(base+i);
  }
  caixa(x,y,z, w,h,d, cor, rz=0, rx=0, ry=0, tipo) {
    this.giro.setFromEuler(this.euler.set(rx, ry, rz, 'YXZ'));
    const piso=tipo===PISO&&this.perto;
    this.peca(piso?laje(x,z):cubo, x,y,z, w,h,d, cor, tipo);
  }
  oitao(x,y,z, w,h,d, cor) {
    this.giro.identity();
    this.peca(prisma, x,y,z, w,h,d, cor);
  }
  rocha(x,y,z, rx,ry,rz, cor, giro=0) {
    this.giro.setFromEuler(this.euler.set(0,giro,0));
    this.peca(pedra, x,y,z, rx,ry,rz, cor, 0);
  }
  cilindro(x,y,z, r,h, cor, topo=r, rx=0, lados=12) {
    const razao = topo / r, chave = lados + ':' + razao;
    if (!cilindros.has(chave)) cilindros.set(chave, new T.CylinderGeometry(razao,1,1,lados));
    this.giro.setFromEuler(this.euler.set(rx,0,0));
    this.peca(cilindros.get(chave), x,y,z, r,h,r, cor);
  }
  viga(x,y,z, a,b,c, esp, cor, fundo=esp) {
    const eixo = this.p.set(a-x,b-y,c-z), comprimento = eixo.length();
    this.giro.setFromUnitVectors(vertical,eixo.normalize());
    this.peca(cubo, (x+a)/2,(y+b)/2,(z+c)/2, esp,comprimento,fundo, cor);
  }
  concluir() {
    for (const dados of [this.opaco,this.brilho]) {
      if (!dados.idx.length) continue;
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(dados.pos,3));
      geo.setAttribute('color', new T.Float32BufferAttribute(dados.cor,3));
      geo.setIndex(dados.idx);
      const solido = dados === this.opaco;
      if (solido) geo.setAttribute('superficie', new T.Float32BufferAttribute(dados.sup,3));
      const malha = new T.Mesh(geo, solido ? fachadas(this.mundo.pbr,opaco) : (this.mundo.ambiente?.vidros??aceso));
      malha.name = solido ? 'Construções' : 'Luzes da vila';
      malha.castShadow = solido && this.perto;
      malha.receiveShadow = solido;
      malha.userData.ownGeo = true; // Flora.dispose libera a geometria junto do chunk.
      this.grupo.add(malha);
    }
  }
}
