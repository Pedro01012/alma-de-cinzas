import { humano } from './humano.js';

function vestir({j,metal:m,tecido:b,rig,sorte,eq}){
  const ferro=0x373947,aco=0x898890,latao=0xb28049;
  // Ombreira de chapas sobrepostas. As tiras de couro se encontram no peitoral.
  for(const s of [-1,1]){
    b.placa(j.spine,0,.328,.211,.089,.658,.031,0x301b18,0x5d3424,0,0,.692*s);
    for(let i=0;i<4;i++)m.oval(j.spine,s*(i-1)*.068,.328+(i-1)*.081,.231,.013,.013,.008,latao);
    for(let i=0;i<2;i++)m.barra(s<0?j.eR:j.eL,0,-.084-i*.128,0,0,-.124-i*.128,0,.099,.096,ferro,aco,10);
    m.placa(j.head,s*.077,.205,.132,.158,.036,.055,ferro,aco,0,.16*s,.24*s);
    for(let k=0;k<3;k++)m.placa(j.head,s*(.035+k*.034),.069,.138,.014,.072,.016,0x110e18);
  }
  m.oval(j.spine,0,.33,.24,.065,.065,.022,ferro,latao);
  m.placa(j.spine,0,.33,.26,.051,.051,.014,0x65181b,0xc93927,0,0,.785);
  for(let i=0;i<3;i++){
    const r=.159-.016*i;
    m.oval(j.sL,.043,.037-.078*i,0,r,.085,r*1.14,ferro,aco,0,0,.16);
    m.barra(j.sL,.043,.009-.078*i,0,.043,-.016-.078*i,0,r,r,0x63432c,latao,10);
  }
  for(let i=-1;i<=1;i++){
    m.barra(j.sL,.10,.066,i*.087,.181,.235-.058*Math.abs(i),i*.135,.045,.003,ferro,0xb1ada3);
    b.barra(j.spine,-.202+i*.027,.476,.158,-.15+i*.027,.405,.171,.006,.003,0x8d3431);
  }
  b.oval(j.sR,0,-.12,0,.115,.179,.126,0x855847,0xc89672);
  b.oval(j.spine,0,.45,0,.329,.16,.193,0x885544,0xc9966d);
  for(const s of [-1,1]){
    m.oval(j.head,s*.05,.151,.16,.023,.009,.01,0xce3e0f,0xffb649);
    m.oval(j.head,s*.132,.083,.005,.028,.102,.125,ferro,aco);
    m.oval(j.head,s*.15,.114,.011,.014,.022,.022,latao);
  }
  // Mantém a empunhadura dupla do rig. O malho escuro substitui o martelo mágico.
  eq.objs[0].visible=false;
  const cabo=rig.wpnR;
  b.barra(cabo,0,0,-.39,0,0,1.11,.031,.038,0x281d1a,0x774524,10);
  m.oval(cabo,0,0,-.39,.051,.051,.07,ferro,aco);
  for(let i=0;i<8;i++)m.barra(cabo,0,0,-.21+.137*i,0,0,-.182+.137*i,.038,.038,ferro,latao);
  m.placa(cabo,0,0,.965,.172,.415,.202,ferro,aco);
  for(const s of [-1,1]){
    m.placa(cabo,0,s*.141,.965,.19,.026,.217,0x674129,latao);
    m.placa(cabo,0,s*.214,.965,.214,.058,.25,ferro,0x646877);
    m.placa(cabo,s*.092,0,.965,.024,.129,.129,ferro,latao,.785);
  }
  for(let i=0;i<5;i++)b.barra(j.sR,0,-.089-.022*i,0,0,-.112-.022*i,0,.119,.119,0x57111c,0xae3024);
  for(let i=0;i<6;i++)b.placa(j.hips,(i-2.5)*.052,-.064,.182,.05,.206+sorte()*.134,.019,0x3a2222,i%2?0x7d3020:0x692019);
  for(const s of [-1,1])for(let i=-1;i<=1;i++)m.barra(rig.wpnR,s*.07,i*.062,.98,s*.112,i*.062,.98,.023,.013,ferro,latao);
}
export default humano('bruto','legiao_bruto','martelo',vestir);
