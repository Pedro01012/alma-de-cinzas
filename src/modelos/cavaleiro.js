// Acabamentos presos às articulações existentes. A simulação da capa continua no Rig.
import * as T from 'three';
import { M4 } from '../flora.js';
import { Oficina } from './oficina.js';
import { montarPeca } from './peca.js';
import { bordarCapa } from './capa-cervo.js';

const vestidos=new WeakSet();
const ouro='#ad6822', luz='#ffe596', aco='#455771', prata='#e5eef2';
const azul='#102044', safira='#335b91';

export function vestirCavaleiro(rig,qualidade){
  if(rig?.kitName!=='knight'||vestidos.has(rig))return;
  vestidos.add(rig);
  bordarCapa(rig.cape,qualidade);
  const {j}=rig,m=new Oficina(),p=new Oficina(),h=j.head;
  const anel=(no,x,y,z,r,d,cor,clara,f=1)=>{
    m.somar(no,new T.TorusGeometry(r,d,5,16),M4(x,y,z,Math.PI/2,0,0,1,f,1),cor,clara);
  };
  // Viseira, rebites nas têmporas, crista e plumas de comprimentos diferentes.
  anel(h,0,.17,0,.127,.009,ouro,luz,1.1);
  anel(h,0,.016,0,.121,.006,ouro,luz,1.08);
  m.placa(h,0,.103,.145,.015,.127,.011,ouro,luz,-.06);
  m.placa(h,0,.171,.148,.035,.035,.012,ouro,luz,0,0,.785);
  m.barra(h,0,.249,-.036,0,.325,-.067,.025,.033,ouro,luz,10);
  for(let i=-2;i<=2;i++){
    const x=i*.021,y=.409-.018*Math.abs(i);
    p.barra(h,0,.305,-.055,x,y,-.208,.022,.039,'#842037','#f24f4e');
    p.barra(h,x,y,-.208,1.65*x,y-.097-.024*i,-.48+.034*Math.abs(i),.04,.002,'#67142b','#d63742');
  }
  p.oval(j.spine,0,.547,-.037,.275,.077,.158,azul,safira);
  for(const s of [-1,1]){
    const lado=s===1?'L':'R',ombro=j['s'+lado],ante=j['e'+lado],canela=j['k'+lado];
    m.placa(h,.078*s,.065,.103,.069,.102,.029,aco,prata,0,s*.56,s*.075);
    for(let i=0;i<3;i++)p.placa(h,s*(.054+.015*i),.063,.139-.009*i,.006,.048,.01,'#151b29',azul,0,s*.56,-s*.12);
    m.oval(h,s*.122,.151,.038,.014,.024,.023,ouro,luz);
    // Ombreiras articuladas, com filetes de latão nas bordas.
    for(let i=0;i<3;i++){
      const x=s*(.022+.011*i),y=.047-i*.052,r=.146-i*.011;
      m.oval(ombro,x,y,0,r,.091-i*.013,r*.97,aco,prata,0,0,0,2);
      anel(ombro,x,y-.012,0,r,.007,ouro,luz,.97);
      for(const f of [-1,1])m.oval(ombro,x+s*.051,y+.015,f*r*.91,.011,.011,.011,ouro,luz);
    }
    p.barra(j.spine,s*.195,.521,-.114,s*.135,.474,.119,.065,.05,azul,safira);
    m.barra(j.spine,s*.135,.472,.126,s*.135,.472,.176,.054,.043,ouro,luz,10);
    m.oval(j.spine,s*.135,.472,.178,.03,.03,.011,azul,'#36a6e9');
    m.barra(j.spine,s*.139,.466,.16,0,.387,.173,.007,.006,ouro,luz);
    m.barra(j.spine,s*.137,.439,.14,0,.348,.17,.006,.006,ouro,luz);
    m.barra(j.spine,s*.15,.34,.112,0,.221,.154,.011,.009,aco,prata);
    for(let i=0;i<3;i++){
      const y=-.063-.073*i;
      m.barra(ante,0,y,0,0,y-.084,0,.076-i*.005,.065-i*.005,prata,aco,10);
      anel(ante,0,y,0,.075-.005*i,.005,ouro,luz);
    }
    // A manopla acompanha o punho, inclusive na troca para o arco.
    const mao=rig['hand'+lado],pe=j['f'+lado];
    m.oval(mao,s*.042,0,0,.037,.071,.063,aco,prata);
    for(let k=0;k<4;k++){
      const y=.051-.029*k;
      m.oval(mao,-s*.009,y,.045,.055,.021,.034,aco,prata,0,0,0,1);
      m.oval(mao,s*.067,y,.019,.012,.012,.012,ouro,luz);
    }
    m.oval(mao,-s*.048,.019,.034,.026,.052,.028,aco,prata,-.53,0,-s*.25);
    m.oval(ante,s*.029,-.012,-.029,.071,.072,.07,aco,prata);
    m.oval(ante,s*.082,-.008,-.063,.018,.028,.026,ouro,luz);
    // Couraça das coxas em lâminas, sem passar por cima do tabardo.
    for(let k=0;k<3;k++){
      const y=-.047-k*.078;
      m.oval(j['h'+lado],s*.043,y,0,.101,.076,.109,aco,prata);
      m.barra(j['h'+lado],s*.114,y-.047,-.059,s*.114,y-.047,.059,.009,.009,ouro,luz);
    }
    m.placa(j.hips,.113*s,-.29,.147,.012,.51,.011,ouro,luz,.04);
    p.placa(j.hips,s*.193,.024,.038,.103,.134,.152,'#381e15','#8d5533');
    p.oval(j.hips,s*.191,.035,.096,.069,.065,.042,'#5c321a','#a86e3e');
    p.placa(j.hips,s*.191,.053,.123,.123,.012,.019,'#35201a','#d8964e');
    m.barra(j.hips,0,-.174,.155,s*.062,-.29,.153,.005,.005,ouro,luz);
    m.barra(j.hips,s*.062,-.29,.153,0,-.406,.148,.005,.005,ouro,luz);
    for(let k=0;k<3;k++)m.placa(j.hips,s*.079,-.447-.023*k,.132,.014,.014,.01,ouro,luz,0,0,.785);
    m.barra(j.hips,s*.18,.033,.13,s*.18,.033,.141,.015,.012,ouro,luz);
    m.oval(canela,0,-.03,.054,.087,.1,.069,aco,prata);
    m.placa(canela,0,-.032,.122,.054,.054,.012,ouro,luz,0,0,.785);
    m.barra(canela,0,-.09,0,0,-.39,0,.086,.061,prata,aco,12);
    m.barra(canela,0,-.09,.081,0,-.39,.063,.013,.007,ouro,luz);
    anel(canela,0,-.38,0,.067,.007,ouro,luz);
    m.oval(pe,0,-.033,.067,.082,.023,.168,'#201c22','#523d2d',0,0,0,2);
    for(let k=0;k<4;k++){
      const z=.023+.05*k, y=.012-.009*k;
      m.oval(pe,0,y,z,.078,.063-.008*k,.067,aco,prata,-.1,0,0,2);
      for(const d of [-1,1])m.oval(pe,d*.073,y,z,.008,.008,.008,ouro,luz);
    }
  }
  m.placa(j.hips,0,.084,.156,.094,.065,.024,ouro,luz);
  m.placa(j.hips,0,.084,.17,.062,.043,.014,azul,safira);
  m.placa(j.hips,0,.084,.181,.026,.026,.014,ouro,luz,0,0,.785);
  m.placa(j.spine,0,.382,.183,.056,.056,.017,ouro,luz,0,0,.785);
  m.oval(j.spine,0,.382,.193,.017,.024,.008,'#371121','#f5433e');
  for(let i=0;i<3;i++)anel(j.spine,0,.054+i*.044,0,.164+i*.01,.022,aco,prata,.78);
  const metal=m.montar(rig.matMetal),pano=p.montar(rig.matCloth);
  function revestir(no,nome){
    return montarPeca(no,nome,no.children.filter(o=>o.isMesh),modelo=>{
      modelo.traverse(o=>{
        if(!o.isMesh)return;
        const mat=o.material;
        if(mat.emissive.getHex()===0)mat.emissive=rig.matMetal.emissive;
        mat.envMapIntensity=1.23;
      });
    });
  }
  const placas=[revestir(h,'elmo'),revestir(j.spine,'peitoral'),
    revestir(j.sR,'ombreira'),revestir(j.sL,'ombreira')];
  rig.matMetal.addEventListener('dispose',function soltar(){
    rig.matMetal.removeEventListener('dispose',soltar);
    for(const soltar of placas)soltar();
    metal();pano();
  });
}
