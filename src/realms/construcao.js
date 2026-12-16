// Peças locais com frente em +Z. Cada chunk reúne as peças em até duas malhas,
// uma opaca e outra para vidros iluminados, brasas e chamas.
import * as T from 'three';

const opaco = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91, flatShading: true });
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
const lote = () => ({ pos: [], cor: [], idx: [] });
export const luz = (hex, intensidade = 1.4) => new T.Color(hex).multiplyScalar(intensidade);

export class Construcao {
  constructor(mundo, chunk, grupo, lod) {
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
  ponto(x, y, z, cor, potencia, raio) {
    if (!this.perto) return;
    const lampada = new T.PointLight(cor, potencia, raio);
    lampada.position.set(x,y,z).applyMatrix4(this.origem);
    this.grupo.add(lampada);
  }
  peca(geo, x,y,z, w,h,d, cor) {
    const lote = cor.isColor ? this.brilho : this.opaco;
    const tinta = this.cor.set(cor);
    const m = this.matriz.compose(this.p.set(x,y,z), this.giro, this.escala.set(w,h,d)).premultiply(this.origem);
    const pos = geo.attributes.position, base = lote.pos.length / 3;
    for (let i=0; i<pos.count; i++) {
      const v = this.p.fromBufferAttribute(pos,i).applyMatrix4(m);
      lote.pos.push(v.x,v.y,v.z);
      lote.cor.push(tinta.r,tinta.g,tinta.b);
    }
    if (geo.index) {
      const ind = geo.index.array;
      for (let i=0; i<ind.length; i++) lote.idx.push(base + ind[i]);
    } else {
      for (let i=0; i<pos.count; i++) lote.idx.push(base+i);
    }
  }
  caixa(x,y,z, w,h,d, cor, rz=0, rx=0, ry=0) {
    this.giro.setFromEuler(this.euler.set(rx, ry, rz, 'YXZ'));
    this.peca(cubo, x,y,z, w,h,d, cor);
  }
  oitao(x,y,z, w,h,d, cor) {
    this.giro.identity();
    this.peca(prisma, x,y,z, w,h,d, cor);
  }
  rocha(x,y,z, rx,ry,rz, cor, giro=0) {
    this.giro.setFromEuler(this.euler.set(0,giro,0));
    this.peca(pedra, x,y,z, rx,ry,rz, cor);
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
      const malha = new T.Mesh(geo, solido ? opaco : aceso);
      malha.name = solido ? 'Construções' : 'Luzes da vila';
      malha.castShadow = solido && this.perto;
      malha.receiveShadow = solido;
      malha.userData.ownGeo = true; // Flora.dispose libera a geometria junto do chunk.
      this.grupo.add(malha);
    }
  }
}
