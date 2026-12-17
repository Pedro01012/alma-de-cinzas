// A câmera olha para +Z com yaw zero. A fita usa leste à direita do norte.
// O mostrador só é redesenhado quando o rumo ou a distância visível mudam.
import { angDiff, clamp } from './util.js';
const direcoes=['N','NE','L','SE','S','SO','O','NO'];
const distancias=Array.from({length:4097},(_,i)=>i+' m');
export class Bussola {
  constructor() {
    this.el=document.createElement('canvas');
    this.el.width=960; this.el.height=134; this.el.id='bussola';
    this.el.setAttribute('aria-label','Bússola');
    document.querySelector('#ui .hud').append(this.el);
    this.ctx=this.el.getContext('2d');
    this.ctx.scale(2,2);
    this.fundo=this.ctx.createLinearGradient(0,0,480,0);
    this.fundo.addColorStop(0,'#10101800');
    this.fundo.addColorStop(.32,'#101018a6');
    this.fundo.addColorStop(.68,'#101018a6');
    this.fundo.addColorStop(1,'#10101800');
    document.fonts.ready.then(()=>{ this.rumo=NaN; });
  }
  atualizar(yaw,p,alvo) {
    const rumo=Math.round((Math.PI-yaw)*180/Math.PI);
    const metros=alvo?Math.round(Math.hypot(alvo.x-p.x,alvo.z-p.z)):-1;
    const ang=alvo?Math.round(angDiff(Math.atan2(alvo.x-p.x,alvo.z-p.z),yaw)*180/Math.PI):0;
    if(rumo===this.rumo && ang===this.ang && metros===this.metros)return;
    this.rumo=rumo; this.ang=ang; this.metros=metros;
    const c=this.ctx;
    c.clearRect(0,0,480,67); c.fillStyle=this.fundo;
    c.fillRect(0,2,480,32);
    c.save(); c.translate(240,29);
    c.shadowColor='#130b05'; c.shadowBlur=5;
    c.textAlign='center'; c.fillStyle='#f6d69d';
    c.fillRect(-207,0,414,1);
    const meio=Math.round(rumo/5);
    for(let i=meio-11;i<=meio+11;i++) {
      const x=4*(i*5-rumo);
      if(Math.abs(x)>206)continue;
      c.globalAlpha=Math.min(1,(207-Math.abs(x))/40);
      const n=i%9===0;
      c.fillRect(x-.5,-4,1,n?8:4);
      if(n) {
        c.font=i%18?'600 12px Cinzel':'700 17px Cinzel';
        c.fillText(direcoes[((i/9)%8+8)%8],x,-8);
      }
    }
    c.globalAlpha=1;
    c.beginPath(); c.moveTo(0,6); c.lineTo(-5,-1); c.lineTo(5,-1); c.fill();
    if(alvo) {
      const x=clamp(ang*4,-194,194);
      c.fillStyle='#15152ddb'; c.fillRect(x-40,11,80,23);
      c.fillStyle='#a1faff'; c.font='600 15px Cinzel';
      c.fillText(distancias[metros],x,28);
      c.translate(x,6);
      if(Math.abs(ang)>49) {
        c.scale(Math.sign(ang),1); c.beginPath();
        c.moveTo(8,0);c.lineTo(-5,-6);c.lineTo(-5,6);c.fill();
      } else {
        c.rotate(Math.PI/4); c.fillRect(-5,-5,10,10);
      }
    }
    c.restore();
  }
}
