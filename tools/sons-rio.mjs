// Demonstração dos efeitos reais de audio.js, em uma montagem curta para escuta.
// Uso: node tools/sons-rio.mjs
import { build } from 'esbuild';
import { mkdir,writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium }=createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';

const {outputFiles}=await build({entryPoints:['src/audio.js'],format:'iife',globalName:'som',bundle:true,write:false});
const browser=await chromium.launch();
try{
  const page=await browser.newPage({offline:true});
  await page.addScriptTag({content:outputFiles[0].text});
  const {pico,base64}=await page.evaluate(async()=>{
    const taxa=44100,ctx=new OfflineAudioContext(1,9*taxa,taxa);
    // Agendar os mesmos geradores em instantes conhecidos, sem exigir um alto-falante.
    let instante=0;
    window.AudioContext=class {
      constructor(){
        Object.defineProperties(ctx,{state:{get:()=>'running'},currentTime:{get:()=>instante}});
        return ctx;
      }
    };
    if(!await som.initAudio())throw new Error('Falha no contexto offline');
    for(const [t,id,volume,agudo] of [
      [0,'vento',.23],[.25,'folhas',.88],[1.27,'andorinha',.91],[1.72,'vento',.23],
      [2.07,'andorinha',.6,true],[2.42,'agua',.42],[3.21,'mergulho',.8],[3.8,'agua',.39],
      [4.45,'folhas',.71],[5,'vento',.25],[5.66,'andorinha',.64],[6.07,'agua',.34],
      [6.66,'mergulho',.69],[7.26,'folhas',.54],[7.87,'andorinha',.33,true],[7.94,'vento',.18]
    ]){
      instante=t;
      if(!som.sfx(id,{volume,agudo}))throw new Error(id);
    }
    const sinal=(await ctx.startRendering()).getChannelData(0);
    let pico=0;
    for(const x of sinal)pico=Math.max(pico,Math.abs(x));
    const amostras=new Int16Array(sinal.length);
    for(let i=0;i<amostras.length;i++)amostras[i]=sinal[i]*27500/pico;
    const bytes=new Uint8Array(amostras.buffer);
    let texto='';
    for(let i=0;i<bytes.length;i+=8192)texto+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return {pico,base64:btoa(texto)};
  });
  assert(pico>.001&&pico<1);
  const dados=Buffer.from(base64,'base64'),cab=Buffer.alloc(44);
  cab.write('RIFF');cab.writeUInt32LE(36+dados.length,4);cab.write('WAVEfmt ',8);
  cab.writeUInt32LE(16,16);cab.writeUInt16LE(1,20);cab.writeUInt16LE(1,22);
  cab.writeUInt32LE(44100,24);cab.writeUInt32LE(88200,28);
  cab.writeUInt16LE(2,32);cab.writeUInt16LE(16,34);cab.write('data',36);
  cab.writeUInt32LE(dados.length,40);
  await mkdir('dist',{recursive:true});
  await writeFile('dist/sons-rio.wav',Buffer.concat([cab,dados]));
  console.log('Sons do rio em dist/sons-rio.wav. Pico antes da normalização',pico);
}finally{await browser.close();}
