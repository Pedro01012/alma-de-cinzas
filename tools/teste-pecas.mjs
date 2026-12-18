// Exercita o carregador real de glTF com o conteúdo local dos arquivos de distribuição.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Group} from 'three';
import {montarPeca} from '../src/modelos/peca.js';

globalThis.document={baseURI:new URL('../game/index.html',import.meta.url).href};
globalThis.XMLHttpRequest=class {
  open(metodo,url){assert.equal(metodo,'GET');assert.equal(url.protocol,'file:');this.url=url;}
  async send(){
    const arq=await readFile(this.url);
    this.status=0;
    this.response=arq.buffer.slice(arq.byteOffset,arq.byteOffset+arq.byteLength);
    this.onload();
  }
};
for(const nome of ['elmo','peitoral','ombreira','capuz','ampulheta']){
  const pai=new Group(),reserva=new Group();
  pai.add(reserva);
  const sair=montarPeca(pai,nome,[reserva]);
  assert(reserva.visible);
  assert(await pai.userData.pecaPronta);
  assert(!reserva.visible);
  const p=pai.getObjectByName(nome+'.glb');
  assert(p);
  const recursos=new Set();
  let total=0, descartes=0;
  p.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry;
    recursos.add(g);
    recursos.add(o.material);
    total+=g.index.count/3;
    assert(g.index.array.every(i=>i<g.attributes.position.count));
    assert(g.attributes.position.array.every(Number.isFinite));
    assert(g.attributes.normal.array.every(Number.isFinite));
    assert(!o.material.map,'Textura externa inesperada.');
  });
  for(const r of recursos)r.addEventListener('dispose',()=>descartes++);
  assert(total>0 && total<40000);
  sair();sair();
  assert.equal(descartes,recursos.size);
  assert(reserva.visible && !p.parent);
  const cancelar=montarPeca(pai,nome,[reserva]);
  const espera=pai.userData.pecaPronta;
  cancelar();
  assert.equal(await espera,false);
  assert.equal(pai.children.length,1);
  console.log(nome,total,'triângulos, descarte e cancelamento conferidos.');
}
