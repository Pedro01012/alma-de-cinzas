// O mapa guarda separadamente as descobertas de cada reino. Só desenha ao abrir ou quando a vista muda.
import { Bussola } from './bussola.js';
import { G } from './state.js';
import { clamp } from './util.js';
import { PLACES } from './realms/valdoria.js';
import { ARCO, TRONO } from './realms/feeria.js';
import { povoacoes, pintarCarta, cartaFeeria, rosa } from './cartografia.js';

const valdoria=[
  ['Vale-Claro',PLACES.valeClaro,80,'vila'],
  ['Moinho Parado',{x:-67,z:643},39,'moinho'],
  ['Ponte',{x:-60+48*30/140,z:472},76,'ponte'],
  ['Farol',PLACES.farol,85,'farol'],
  ['Pedra-Fria',PLACES.pedraFria,102,'vila'],
  ['Círculo de Pedras',PLACES.circulo,70,'circulo'],
  ['Fortaleza de Cinzas',PLACES.fortaleza,117,'forte'],
  ['Árvore Morta',PLACES.arvore,40,'arvore'],
  ['Ruínas do Pântano',PLACES.pantano,57,'ruinas'],
];
const atlas={
  valdoria:{lugares:valdoria,pintar:pintarCarta,legenda:'Reino dos vivos'},
  feeria:{lugares:[['Portal de Valdoria',ARCO,26,'arco'],['Trono de Prata',TRONO,41,'trono']],
    pintar:cartaFeeria,legenda:'O crepúsculo que não termina'},
};
const desenhos={
  arvore:'M-6 9 Q0 8 -1 1 L1 -4 -1 -10 M-4 9 H6 M1 9 L0 2 7 -2 9 -6 M5 -1 L4 -7 M-1 2 L-7 -2 -9 -6 M-5 -1 L-5 -6 -8 -9 M1 -4 L4 -9',
  ruinas:'M-10 9 H-3 M3 9 H10 M-8 9 V-2 L-5 -7 -1 -10 M1 -10 L6 -6 8 -2 V9 M-5 8 V0 L0 -4 5 0 V8 M-10 0 H-4 M4 0 H10',
  arco:'M-8 9 V-1 A8 8 0 0 1 8 -1 V9 M-4 9 V-1 A4 4 0 0 1 4 -1 V9 M-10 9 H-2 M2 9 H10',
  trono:'M-9 -6 L-4 -1 0 -10 4 -1 9 -6 7 5 -7 5 Z M-7 8 H7',
  vila:'M-10 1 L0 -9 10 1 M-7 -1 V8 H7 V-1 M-2 8 V2 H2 V8',
  forte:'M-9 8 V-6 H-6 V-3 H-3 V-8 H3 V-3 H6 V-6 H9 V8 Z M-2 8 V2 Q0 -1 2 2 V8',
  moinho:'M-5 9 L-3 -1 L3 -1 5 9 Z M-7 -9 L7 5 M-7 5 L7 -9 M-4 -8 L-6 -6 M4 -8 L6 -6',
  ponte:'M-10 -4 H10 M-9 -7 V5 M9 -7 V5 M-6 5 Q0 -9 6 5 M-9 8 H9',
  farol:'M-5 9 L-3 -3 H3 L5 9 Z M-4 -4 V-7 L0 -10 4 -7 V-4 Z M-7 -5 H-11 M7 -5 H11',
  circulo:'M-9 7 L-7 -6 H-3 V7 Z M9 7 L7 -6 H3 V7 Z M-9 -7 H9 M0 0 V2',
};
const simbolos={};
for(const tipo in desenhos) simbolos[tipo]=new Path2D(desenhos[tipo]);
const distancia=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const metros=n=>Math.round(n)+' m';

export class Mapa {
  constructor() {
    this.aberto=false;
    this.explorados=new Map();
    this.bussola=new Bussola();
    this.el=document.createElement('section');
    this.el.id='mapa'; this.el.hidden=true;

    this.el.innerHTML=`
      <aside>
        <div class="emblema">✦</div>
        <h1></h1><p></p>
        <div class="filete"></div>
        <h2>Locais descobertos <small></small></h2>
        <nav></nav>
        <div class="acoes">
        <button class="guia"></button>
        <button class="centrar">Minha posição</button>
        <button class="sair">Voltar ao jogo</button></div>
      </aside>
      <div class="carta">
        <canvas aria-label="Rios, trilhas e lugares visitados"></canvas>
        <footer></footer>
      </div>`;
    document.body.appendChild(this.el);
    this.selecionar(G.world.def);
    this.tela=this.el.querySelector('canvas');
    this.ctx=this.tela.getContext('2d',{alpha:false});
    this.el.querySelector('.centrar').onclick=()=>this.centrar(G.player.pos);
    this.el.querySelector('.sair').onclick=()=>this.fechar();
    this.guia=this.el.querySelector('.guia');
    this.guia.onclick=()=>this.guiar();
    this.tela.onwheel=e=>{
      e.preventDefault(); e.stopPropagation();
      this.ampliar(1.25**-Math.sign(e.deltaY),e.offsetX,e.offsetY);
    };
    this.tela.onpointerdown=e=>{
      if(e.button!==0)return;
      this.tela.setPointerCapture(e.pointerId);
      this.arrasto={x:e.clientX,y:e.clientY};
    };
    this.tela.onpointermove=e=>{
      if(!this.arrasto) return;
      this.x-=(e.clientX-this.arrasto.x)/this.escala;
      this.z-=(e.clientY-this.arrasto.y)/this.escala;
      this.arrasto.x=e.clientX; this.arrasto.y=e.clientY;
      this.agendar();
    };
    this.tela.onlostpointercapture=()=>{this.arrasto=null;};
    this.tela.ondblclick=e=>this.ampliar(1.6,e.offsetX,e.offsetY);
    addEventListener('resize',()=>{if(this.aberto)this.dimensionar();});
  }
  selecionar(def) {
    this.reino=def.id;
    const dados=atlas[def.id];
    this.locais=dados.lugares;
    this.raio=def.size;
    let folha=this.explorados.get(def.id);
    if(!folha) {
      const nevoa=new OffscreenCanvas(520,520), tinta=nevoa.getContext('2d');
      tinta.fillStyle=def.id==='feeria'?'#d7b4d86b':'#d7be946b';
      tinta.fillRect(0,0,520,520);
      tinta.globalCompositeOperation='destination-out';
      folha={nevoa,tinta,visitas:new Set()};
      this.explorados.set(def.id,folha);
    }
    this.folha=folha;
    this.visitas=folha.visitas;
    this.xAnt=this.zAnt=Infinity;
    this.el.setAttribute('aria-label','Mapa de '+def.name);
    this.el.querySelector('h1').textContent=def.name;
    this.el.querySelector('p').textContent=dados.legenda;
  }
  explorar(pos) {
    const locais=this.locais,raio=this.raio;
    if(Math.abs(pos.x-this.xAnt)+Math.abs(pos.z-this.zAnt)<8) return;
    this.xAnt=pos.x; this.zAnt=pos.z;
    for(let i=0;i<locais.length;i++)
      if(distancia(locais[i][1],pos)<locais[i][2]) this.visitas.add(i);
    const x=260*(1+pos.x/raio), z=260*(1+pos.z/raio), c=this.folha.tinta;
    const g=c.createRadialGradient(x,z,19,x,z,42);
    g.addColorStop(0,'#000'); g.addColorStop(1,'#0000');
    c.fillStyle=g; c.fillRect(x-42,z-42,84,84);
  }
  atualizarGuia() {
    this.guia.textContent=this.folha.alvo?'Remover guia':'Guiar até o portal';
  }
  guiar() {
    const alvo=this.folha.alvo?null:(this.reino==='feeria'?ARCO:PLACES.circulo);
    this.folha.alvo=alvo;
    this.atualizarGuia();
    if(alvo) {
      // Enquadrar tanto o cavaleiro quanto o portal, mesmo em telas estreitas.
      const p=G.player.pos;
      this.x=(p.x+alvo.x)*.5; this.z=(p.z+alvo.z)*.5;
      this.escala=clamp(Math.min((this.w-120)/(1+Math.abs(p.x-alvo.x)),
        (this.h-128)/(1+Math.abs(p.z-alvo.z))),this.min,3.4*this.min);
    }
    G.audio.sfx('selecao');
    this.desenhar();
  }
  atualizar(inp,dt) {
    if(G.mode!=='play' || !atlas[G.world.id]) {
      if(this.aberto)this.fechar(false);
      return;
    }
    if(this.reino!==G.world.id)this.selecionar(G.world.def);
    const alternar=inp.hit('KeyM')||inp.ghit('back');
    if(!this.aberto) {
      if(G.paused || G.player.dead) return;
      this.explorar(G.player.pos);
      this.bussola.atualizar(G.camRig.yaw,G.player.pos,this.folha.alvo);
      if(alternar)this.abrir();
      return;
    }
    if(alternar || inp.hit('Escape') || inp.ghit('B')) return this.fechar();
    if(inp.ghit('X'))this.guiar();
    if(inp.hit('Home') || inp.ghit('Y')) this.centrar(G.player.pos);
    if(inp.hit('Equal') || inp.ghit('RB'))this.ampliar(1.25);
    if(inp.hit('Minus') || inp.ghit('LB'))this.ampliar(.8);
    const dx=+inp.down('ArrowRight')-inp.down('ArrowLeft')+(inp.pad?.lx||0);
    const dz=+inp.down('ArrowDown')-inp.down('ArrowUp')+(inp.pad?.ly||0);
    if(dx||dz) {
      this.x+=dx*dt*495/this.escala; this.z+=dz*dt*495/this.escala;
      this.agendar();
    }
  }
  abrir() {
    this.aberto=G.paused=true;
    this.travado=G.input.locked;
    G.input.unlock();
    G.hud.showHud(false);
    G.audio.sfx('confirmar');
    this.el.hidden=false;
    this.atualizarGuia();
    const locais=this.locais;
    this.folha.carta??=atlas[this.reino].pintar();
    const nav=this.el.querySelector('nav');
    nav.replaceChildren();
    this.el.querySelector('small').textContent=this.visitas.size+' / '+locais.length;
    for(const i of this.visitas) {
      const [nome,pos,,icone]=locais[i];
      const botao=document.createElement('button');
      botao.innerHTML=`<svg viewBox="-13 -13 26 26" aria-hidden="true"><path d="${desenhos[icone]}"/></svg>
        <span>${nome}</span><small>${metros(distancia(pos,G.player.pos))}</small>`;
      botao.onclick=()=>this.centrar(pos,icone==='vila'?8.2:3.9);
      nav.appendChild(botao);
    }
    this.el.querySelector('footer').innerHTML=G.input.lastDevice==='pad'?
      '<span>Analógico esquerdo para mover</span><span>LB e RB para zoom</span><span>X para guiar</span><span>Y para centralizar</span><span>B para voltar</span>':
      '<span>Arraste para mover</span><span>Roda do mouse para ampliar</span><span>M ou Esc para voltar</span>';
    this.x=G.player.pos.x; this.z=G.player.pos.z;
    this.dimensionar();
    document.fonts.ready.then(()=>this.agendar());
  }
  fechar(voltar=true) {
    this.aberto=G.paused=false;
    this.el.hidden=true; this.arrasto=null;
    if(!voltar)return;
    G.audio.sfx('voltar');
    G.hud.showHud(true);
    if(this.travado)G.input.lock();
  }
  dimensionar() {
    const d=Math.min(devicePixelRatio,2);
    this.w=this.tela.clientWidth; this.h=this.tela.clientHeight;
    this.tela.width=Math.round(this.w*d); this.tela.height=Math.round(this.h*d);
    this.ctx.setTransform(d,0,0,d,0,0);
    this.min=Math.min(this.w,this.h)/(2*this.raio);
    this.escala=Math.max(this.w/(this.raio*1.8),this.min*(this.reino==='feeria'?2.25:1.3));
    this.desenhar();
  }
  centrar(pos,zoom=3.9) {
    this.x=pos.x; this.z=pos.z;
    this.escala=Math.max(this.escala,this.min*zoom);
    G.audio.sfx('selecao');
    this.desenhar();
  }
  ampliar(fator,u=this.w/2,v=this.h/2) {
    const nova=clamp(this.escala*fator,this.min,this.min*11);
    this.x+=(u-this.w/2)*(1/this.escala-1/nova);
    this.z+=(v-this.h/2)*(1/this.escala-1/nova);
    this.escala=nova; this.desenhar();
  }
  agendar() {
    if(!this.aberto||this.pendente)return;
    this.pendente=requestAnimationFrame(()=>{this.pendente=0;if(this.aberto)this.desenhar();});
  }
  desenhar() {
    const locais=this.locais,raio=this.raio;
    const c=this.ctx, s=this.escala, w=this.w,h=this.h;
    const a=Math.max(0,raio-w/(2*s)),b=Math.max(0,raio-h/(2*s));
    this.x=clamp(this.x,-a,a); this.z=clamp(this.z,-b,b);
    const u=w/2-this.x*s,v=h/2-this.z*s, r=raio*s;
    c.fillStyle='#242d2a'; c.fillRect(0,0,w,h);
    if(2*r<w || 2*r<h){
      c.beginPath();
      for(let k=-h;k<w;k+=12){c.moveTo(k,0);c.lineTo(k+h,h);}
      c.strokeStyle='#c5ab7340';c.lineWidth=1;c.stroke();
    }
    c.drawImage(this.folha.carta,u-r,v-r,2*r,2*r);
    if(this.reino==='valdoria')povoacoes(c,u,v,s,w,h);
    c.drawImage(this.folha.nevoa,u-r,v-r,2*r,2*r);
    const vinheta=c.createRadialGradient(w/2,h/2,.28*h,w/2,h/2,Math.hypot(w,h)*.5);
    vinheta.addColorStop(0,'#331b0900'); vinheta.addColorStop(1,'#2b160944');
    c.fillStyle=vinheta; c.fillRect(0,0,w,h);
    c.strokeStyle='#43321d'; c.lineWidth=2; c.strokeRect(11,11,w-22,h-22);
    c.strokeStyle='#ffde97'; c.lineWidth=1; c.strokeRect(15,15,w-30,h-30);
    for(const x of [21,w-21]) for(const y of [21,h-21]) {
      c.save(); c.translate(x,y); c.rotate(Math.PI/4);
      c.fillStyle='#48301f'; c.fillRect(-6,-6,12,12); c.strokeRect(-4,-4,8,8); c.restore();
    }
    rosa(c,w-84,97,52);
    const metrosBarra=[500,250,100,50,25,10].find(n=>n*s<=w*.19)||10;
    c.save(); c.translate(36,h-38);
    c.fillStyle='#1a261fcc'; c.fillRect(-10,-28,metrosBarra*s+20,37);
    c.font='600 14px Cinzel'; c.fillStyle='#ffe6b3'; c.textAlign='center';
    c.fillText(metros(metrosBarra),metrosBarra*s/2,-8);
    c.fillRect(0,-2,metrosBarra*s,2);
    for(let i=0;i<=4;i++)c.fillRect(i*.25*metrosBarra*s-1,-4,2,6);
    c.restore();
    const pos=G.player.pos, px=u+pos.x*s,pz=v+pos.z*s;
    for(const i of this.visitas) {
      const [nome,p,,icone]=locais[i],x=u+p.x*s,y=v+p.z*s;
      if(x<20||y<20||x>w-20||y>h-20)continue;
      const junto=distancia(p,pos)*s<36;
      const esquerda=i===0||i===3||i===6;
      c.save(); c.translate(x,y);
      if(!junto) {
        c.save();
        // A vila e o moinho ficam a 58 m um do outro. Evita sobrepor os selos na vista geral.
        if(this.reino==='valdoria'&&i<=1&&this.visitas.has(1-i)) {
          const k=clamp(s*1.57,.43,1);
          c.scale(k,k);
        }
        c.beginPath(); c.arc(0,0,16,0,Math.PI*2);
        c.fillStyle='#302b22'; c.fill(); c.lineWidth=1.7;
        c.strokeStyle='#ffdb89'; c.stroke(); c.stroke(simbolos[icone]); c.restore();
      }
      c.font='700 '+clamp(w*.016,14,20)+'px Cinzel';
      c.lineJoin='round'; c.lineWidth=4;
      c.strokeStyle='#f6e3b8'; c.fillStyle='#37291d'; c.textBaseline='middle';
      const largura=c.measureText(nome).width;
      const inverter=x+largura+48>w || (esquerda&&x>largura+48);
      c.textAlign=inverter?'right':'left';
      // Afasta a legenda da seta quando o cavaleiro entra no local.
      const desvio=junto&&Math.abs(y-pz)<26?(inverter?Math.min(0,px-x):Math.max(0,px-x)):0;
      let tx=(inverter?-1:1)*24+desvio;
      if(icone==='vila' && s>1.5){
        const sentido=inverter?-1:1, recuo=(i===0?42:68)*s;
        if(inverter?x-recuo-largura>32:x+recuo+largura<w-32){
          tx=sentido*recuo;
          c.save();c.strokeStyle='#674629';c.lineWidth=1.4;
          c.beginPath();c.moveTo(tx-sentido*21,0);c.lineTo(tx-sentido*5,0);c.stroke();
          c.restore();
        }
      }
      c.strokeText(nome,tx,0); c.fillText(nome,tx,0); c.restore();
    }
    const alvo=this.folha.alvo;
    if(alvo) {
      const ax=u+alvo.x*s,az=v+alvo.z*s;
      c.save(); c.translate(ax,az); c.rotate(Math.PI/4);
      c.fillStyle='#242d49'; c.strokeStyle='#9bf9fe'; c.lineWidth=2;
      c.fillRect(-8,-8,16,16); c.strokeRect(-8,-8,16,16);
      c.fillStyle='#a6ffff'; c.fillRect(-3,-3,6,6); c.restore();
    }
    c.save(); c.translate(px,pz); c.rotate(Math.PI-G.player.yaw);
    c.shadowBlur=7; c.shadowColor='#381f14';
    c.beginPath(); c.arc(0,0,18,0,Math.PI*2);
    c.fillStyle='#742414'; c.fill(); c.strokeStyle='#ffdc8a'; c.lineWidth=2; c.stroke();
    c.beginPath(); c.moveTo(0,-14); c.lineTo(10,10); c.lineTo(0,5); c.lineTo(-10,10);
    c.fillStyle='#fff1ce'; c.fill(); c.restore();
  }
}
