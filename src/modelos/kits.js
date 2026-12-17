// Registros próprios preservam os kits provisórios que a lógica ainda usa.
import { KITS } from '../rig.js';

const ferro=['#252931','#697486'], vinho=['#45121f','#932630'], bronze=['#805031','#d3994c'];
Object.assign(KITS,{
  legiao_arqueiro:{...KITS.archer,m:ferro,c:['#1c2131','#454352'],vest:['#392720','#70422c'],
    t:bronze,bracer:['#311e19','#593027'],eyes:'#ff9b33'},
  legiao_bruto:{...KITS.brute,m:ferro,t:bronze,c:vinho,harness:false,bracer:ferro},
  legiao_capitao:{...KITS.captain,m:ferro,t:bronze,tab:vinho,head:'helm',pauldron:'round',
    emblem:null,cape:{c:vinho,trim:'#cc9246'}}
});

// Reforços presos às juntas correspondentes. As peças do mesmo material formam um lote.
export function protecoes(rig,m,b){
  const {j,kit}=rig, bronze=0xba7841, couro=0x482d25, ferro=0x353948;
  const t=kit.bulkLeg||kit.bulk||1, l=kit.bulk||1;
  const arqueiro=kit===KITS.legiao_arqueiro, bruto=kit===KITS.legiao_bruto;
  for(const s of [-1,1]){
    const perna=s<0?j.hR:j.hL, canela=s<0?j.kR:j.kL, pe=s<0?j.fR:j.fL;
    const ombro=s<0?j.sR:j.sL, braco=s<0?j.eR:j.eL, mao=s<0?rig.handR:rig.handL;
    b.oval(ombro,0,-.036,0,.089*l,.11*l,.094*l,kit.c[0],kit.c[1]);
    b.oval(braco,0,-.01,0,.064*l,.072,.065*l,kit.c[0],kit.c[1]);
    b.oval(mao,0,-.005,0,.059*l,.071,.061*l,couro,0x775145);
    for(let i=0;i<3;i++)m.oval(mao,s*.043*l,.03-.027*i,.014,.021,.017,.036,ferro,0x9d9391);
    m.barra(braco,0,-.203,0,0,-.25,0,.071*l,.054*l,ferro,bronze,10);
    b.oval(perna,0,-.135,.004,.101*t,.186,.113*t,kit.c[0],kit.c[1]);
    for(let i=0;i<2;i++){
      const y=-.18-i*.073;
      m.barra(perna,0,y,0,0,y-.057,0,.109*t,.103*t,ferro,0x655854,10);
      m.oval(perna,.048*s,y-.022,.092*t,.011,.011,.008,bronze);
    }
    m.oval(canela,0,-.028,.009,.085*t,.102,.096*t,ferro,0x7e838d);
    m.placa(canela,0,-.018,.102*t,.064,.065,.012,0x573322,bronze,0,0,.785);
    b.barra(canela,0,-.089,0,0,-.397,0,.084*t,.063*t,0x352225,couro,10);
    for(let i=0;i<2;i++){
      const y=-.129-.198*i, r=(.092-.014*i)*t;
      m.barra(canela,0,y,0,0,y-.032,0,r,r*.96,ferro,bronze,10);
    }
    if(!arqueiro)m.oval(canela,0,-.218,.056*t,.063*t,.154,.04,ferro,0x9b9ca6,.082);
    m.oval(pe,0,.001,.066,.069*t,.061,.137,ferro,arqueiro?0x684032:0x797584,.14);
    b.placa(pe,0,-.046,.067,.126*t,.028,.272,0x19171c,0x352322);
    b.oval(j.hips,.168*l*s,.008,.055,.062,.095,.085,couro,0x79523c);
    m.oval(j.hips,.172*l*s,.014,.133,.016,.016,.008,bronze);
    if(!bruto){
      m.oval(j.head,.043*s,.146,arqueiro?.164:.13,.026,.009,.009,0xfb5b1a,0xffdd58,0,.21*s,.22*s);
    }
  }
}

Object.assign(KITS,{
  guarda_antigo:{...KITS.skeleton,rust:null,bone:['#9d896e','#ecdfbd'],eyes:'#7cffe2'},
  rei_lobo:{...KITS.gorthak,skirt:'segmentada',head:'greathelm',pauldron:'round',m:['#222731','#788191'],
    t:['#58321b','#bf8341'],glowRunes:null,emblem:null,cape:{c:['#2a1916','#613b33'],trim:'#884731',torn:true}}
});
