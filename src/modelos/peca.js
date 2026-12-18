// A peça de reserva permanece visível até o GLB inteiro ficar pronto.
// Todas as peças são locais e autocontidas. Não há busca por texturas externas.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LoadingManager } from 'three';

const gestor = new LoadingManager();
gestor.setURLModifier(url => {
  if (/^(blob:|data:)/.test(url)) return url;
  throw new Error('O arquivo GLB precisa conter todos os seus recursos.');
});

function lerLocal(nome) {
  return new Promise((resolve,reject)=>{
    const pedido=new XMLHttpRequest();
    pedido.open('GET',new URL('./modelos/'+nome+'.glb',document.baseURI));
    pedido.responseType='arraybuffer';
    pedido.onload=()=>{
      if((pedido.status===0 || pedido.status===200) && pedido.response?.byteLength)
        resolve(pedido.response);
      else reject(new Error('Falha ao ler o modelo '+nome));
    };
    pedido.onerror=()=>reject(new Error('Modelo local indisponível.'));
    pedido.send();
  });
}

function liberar(objeto) {
  objeto.removeFromParent();
  const materiais=new Set(), geometrias=new Set(), mapas=new Set();
  objeto.traverse(no=>{
    if(!no.isMesh)return;
    geometrias.add(no.geometry);
    for(const m of Array.isArray(no.material)?no.material:[no.material])materiais.add(m);
  });
  for(const g of geometrias)g.dispose();
  for(const m of materiais){
    for(const campo of Object.values(m))if(campo?.isTexture)mapas.add(campo);
    m.dispose();
  }
  for(const mapa of mapas){mapa.dispose();mapa.image?.close?.();}
}

export function montarPeca(pai,nome,reserva,preparar) {
  if(typeof document==='undefined')return ()=>{};
  let removida=false, peca=null;
  const pronta=lerLocal(nome)
    .then(dados=>new GLTFLoader(gestor).parseAsync(dados,''))
    .then(({scene})=>{
      if(removida){liberar(scene);return false;}
      peca=scene;
      peca.name=nome+'.glb';
      scene.traverse(no=>{
        if(!no.isMesh)return;
        no.castShadow=!no.material.transparent;
        no.receiveShadow=true;
      });
      preparar?.(scene);
      pai.add(scene);
      for(const item of reserva)item.visible=false;
      return true;
    }).catch(erro=>{
      if(peca){liberar(peca);peca=null;}
      if(!removida)console.warn('Mantendo o modelo de reserva de '+nome,erro);
      return false;
    });
  pai.userData.pecaPronta=pronta;
  return ()=>{
    if(removida)return;
    removida=true;
    if(peca)liberar(peca);
    for(const item of reserva)item.visible=true;
    delete pai.userData.pecaPronta;
  };
}
