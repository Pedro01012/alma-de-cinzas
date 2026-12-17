import { humano } from './humano.js';

function vestir({j,metal:m,tecido:b,sorte}){
  const bronze=0xb97a30,ouro=0xf2c575,escuro=0x4b1b1e;
  // Crista que acompanha a curvatura do elmo, terminada em penas soltas.
  for(let i=0;i<17;i++){
    const t=i/16,a=.81-2.16*t,r=.25+.08*Math.sin(t*2.67)+.019*sorte();
    b.barra(j.head,0,.133+.119*Math.cos(a),.125*Math.sin(a),
      0,.133+r*Math.cos(a),r*Math.sin(a)-.114*t,.033,.02,escuro,i%3?0xcb2c36:0x9a1725,6);
  }
  for(const s of [-1,1]){
    m.placa(j.head,s*.088,.086,.091,.053,.107,.031,0x57331e,bronze,0,.64*s,-.21*s);
    b.oval(j.spine,s*.166,.511,.069,.142,.073,.115,escuro,0xad2630,.12,.33*s,.29*s);
    m.oval(j.spine,s*.167,.51,.169,.052,.053,.022,bronze,ouro);
    b.oval(j.spine,s*.167,.51,.19,.029,.031,.012,escuro,0xd42624);
    for(let i=0;i<7;i++){
      const u=i/7;
      m.oval(j.spine,s*.162*u,.387+.109*u*u,.197-.013*u,.016,.011,.009,bronze,ouro);
    }
    const ombro=s<0?j.sR:j.sL;
    for(let i=0;i<3;i++){
      m.oval(ombro,.042*s,-.046-.054*i,0,.117-.011*i,.055,.126-.01*i,0x222735,0x545f78);
      m.oval(ombro,.094*s,-.049-.054*i,.111-.014*i,.01,.01,.01,bronze,ouro);
    }
  }
  m.placa(j.spine,0,.355,.192,.071,.071,.019,bronze,ouro,0,0,.785);
  b.placa(j.spine,0,.355,.205,.038,.038,.012,escuro,0xef4a31,0,0,.785);
  for(const s of [-1,1]){
    m.placa(j.hips,.093*s,-.152,.169,.014,.39,.012,bronze,ouro);
    m.placa(j.hips,s*.033,-.196,.169,.019,.103,.019,bronze,ouro,0,0,-s*.59);
  }
  for(let i=0;i<3;i++)m.placa(j.hips,0,-.04-i*.042,.161,.078,.019,.016,bronze,ouro);
}
export default humano('capitao','legiao_capitao','espada',vestir);
