// A lógica controla a luz e o vínculo com a mão do cavaleiro.
// A origem está na base para pousar a Lanterna na mesa do pacto.
import * as T from 'three';
import { junta, Oficina } from '../modelos/oficina.js';
import { M4 } from '../flora.js';
import { TAU } from '../util.js';

export function criarLanterna(){
  const root=new T.Group(), armacao=new Oficina(), fogo=new Oficina();
  root.name='Lanterna da Morte';
  const bronze=0x9d6532,ouro=0xf0c478,ferro=0x232031;
  const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.63,roughness:.37});
  const luz=new T.MeshBasicMaterial({vertexColors:true});
  const chama=junta(root,0,.109,0),pouso=junta(root,0,.526,0);
  for(const [y,a,b,h] of [[0,.108,.126,.021],[.021,.126,.092,.045],[.063,.114,.111,.023],
    [.291,.113,.118,.022],[.312,.134,.056,.075],[.389,.061,.041,.019]]){
    armacao.barra(root,0,y,0,0,y+h,0,a,b,ferro,bronze,8);
    armacao.barra(root,0,y+h,0,0,y+h+.006,0,b+.003,b+.003,bronze,ouro,8);
  }
  for(let i=0;i<8;i++){
    const t=i*TAU/8+Math.PI/8,x=.105*Math.cos(t),z=.105*Math.sin(t);
    armacao.barra(root,x,.081,z,x,.303,z,.009,.007,ferro,ouro);
    for(const y of [.103,.275])armacao.oval(root,x,y,z,.013,.022,.013,bronze,ouro);
    armacao.barra(root,x*1.26,.319,z*1.26,x*.52,.388,z*.52,.006,.004,bronze,ouro);
  }
  armacao.somar(root,new T.TorusGeometry(.061,.008,6,20),M4(0,.456,0),bronze,ouro);
  armacao.barra(root,-.045,.517,0,.045,.517,0,.009,.009,ferro,ouro);
  armacao.barra(root,0,.083,0,0,.111,0,.051,.072,bronze,ouro,12);
  armacao.barra(root,0,.111,0,0,.149,0,.007,.004,0x291d1d);
  const vidro=new T.Mesh(new T.CylinderGeometry(.095,.095,.203,8),
    new T.MeshStandardMaterial({color:0xffddad,transparent:true,opacity:.13,roughness:.16,depthWrite:false}));
  vidro.position.y=.19;root.add(vidro);
  fogo.oval(chama,0,.052,0,.034,.046,.032,0xff6d10,0xffd062);
  fogo.barra(chama,0,.059,0,.013,.151,.004,.032,.001,0xffa62e,0xff4a08,9);
  fogo.oval(chama,0,.04,.019,.022,.043,.021,0xffbb3d,0xfff0a9);
  const soltar=armacao.montar(metal), apagar=fogo.montar(luz);
  chama.visible=false;
  function animar(t){
    if(!chama.visible)return;
    const onda=Math.sin(9*t)+.5*Math.sin(21*t);
    chama.scale.y=.98+.063*onda;chama.rotation.z=.08*onda;
    luz.color.setRGB(4.4+.32*onda,2.93+.21*onda,1.79);
  }
  return {root,pouso,chama,animar,
    acender(acesa){chama.visible=!!acesa;animar(0);},
    descartar(){
      root.removeFromParent();soltar();apagar();vidro.geometry.dispose();
      vidro.material.dispose();metal.dispose();luz.dispose();
    }
  };
}
