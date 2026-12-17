// Áudio procedural local. Só initAudio cria o contexto de saída, após um gesto.
let ctx, geral, trilha, efeitos, ruido;
let pedido = null, atual = null;
const volumes = { master: 0.8, music: 0.7, sfx: 1 };
const faixas = new Map();
const vozes = new Set();

function limitar(n, anterior) {
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : anterior;
}

function ganho(contexto, destino, valor) {
  const no = contexto.createGain();
  no.gain.value = valor;
  no.connect(destino);
  return no;
}

function rampa(parametro, valor, tempo) {
  const t = ctx.currentTime;
  parametro.cancelAndHoldAtTime(t);
  parametro.linearRampToValueAtTime(valor, t + tempo);
}

// Aceita três valores de 0 a 1 ou um objeto parcial { master, music, sfx }.
export function setVolumes(master, music, sfx) {
  if (master && typeof master === 'object') {
    const opcoes = master;
    master = opcoes.volume ?? opcoes.master;
    music = opcoes.music;
    sfx = opcoes.sfx;
  }
  volumes.master = limitar(master, volumes.master);
  volumes.music = limitar(music, volumes.music);
  volumes.sfx = limitar(sfx, volumes.sfx);
  if (!ctx || ctx.state === 'closed') return;
  rampa(geral.gain, volumes.master, 0.025);
  rampa(trilha.gain, volumes.music, 0.025);
  rampa(efeitos.gain, volumes.sfx, 0.025);
}

function criarRuido(contexto) {
  const buffer = contexto.createBuffer(1, contexto.sampleRate, contexto.sampleRate);
  const dados = buffer.getChannelData(0);
  let semente = 0x414c4d41;
  for (let i = 0; i < dados.length; i++) {
    semente = (Math.imul(semente, 1664525) + 1013904223) >>> 0;
    dados[i] = semente / 2147483648 - 1;
  }
  return buffer;
}

export async function initAudio() {
  try {
    if (!ctx || ctx.state === 'closed') {
      const novo = new AudioContext({ latencyHint: 'interactive' });
      const compressor = novo.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.ratio.value = 8;
      compressor.connect(novo.destination);
      geral = ganho(novo, compressor, volumes.master);
      trilha = ganho(novo, geral, volumes.music);
      efeitos = ganho(novo, geral, volumes.sfx);
      ruido = criarRuido(novo);
      vozes.clear();
      atual = null;
      ctx = novo;
    }
    if (ctx.state !== 'running') await ctx.resume();
    if (pedido && !atual) iniciarFaixa(pedido);
    return ctx.state === 'running';
  } catch {
    // Um dispositivo indisponível não deve impedir a entrada no jogo.
    return false;
  }
}

// Envoltória curta nas pontas para evitar estalos, inclusive nos impactos.
function tocar(fonte, destino, t, duracao, pico, ataque, filtro) {
  const env = ganho(destino.context, destino, 0);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(pico, t + ataque);
  env.gain.exponentialRampToValueAtTime(0.00001, t + duracao - 0.005);
  env.gain.linearRampToValueAtTime(0, t + duracao);
  if (filtro) fonte.connect(filtro).connect(env);
  else fonte.connect(env);
  fonte.start(t);
  fonte.stop(t + duracao);
  return fonte;
}

function nota(destino, t, hz, duracao, pico, onda = 'sine', fim = hz, ataque = 0.008) {
  const osc = destino.context.createOscillator();
  osc.type = onda;
  osc.frequency.setValueAtTime(hz, t);
  if (hz !== fim) osc.frequency.exponentialRampToValueAtTime(fim, t + duracao * 0.6);
  return tocar(osc, destino, t, duracao, pico, ataque);
}

function sopro(destino, t, hz, fim, duracao, pico) {
  const fonte = ctx.createBufferSource();
  fonte.buffer = ruido;
  const filtro = ctx.createBiquadFilter();
  filtro.type = 'bandpass';
  filtro.frequency.setValueAtTime(hz, t);
  filtro.frequency.exponentialRampToValueAtTime(fim, t + duracao);
  return tocar(fonte, destino, t, duracao, pico, 0.012, filtro);
}

// Os efeitos anteriores ao primeiro gesto são descartados, sem fila de reprodução.
export function sfx(id, opts) {
  const nivel = limitar(typeof opts === 'number' ? opts : opts?.volume, 1);
  if (ctx?.state !== 'running' || !nivel || !volumes.sfx || !volumes.master) return false;
  if (vozes.size >= 24) return false;
  const t = ctx.currentTime;
  const tom = (hz, duracao, pico, fim = hz, atraso = 0) =>
    nota(efeitos, t + atraso, hz, duracao, pico * nivel, 'sine', fim);
  const ar = (hz, fim, duracao, pico) => sopro(efeitos, t, hz, fim, duracao, pico * nivel);
  let ultima;
  switch (id) {
    case 'passo':
      if (opts?.terreno === 'agua') {
        ultima = ar(1900, 450, 0.28, 0.35);
        break;
      }
      if (opts?.terreno === 'pedra') {
        tom(214, 0.11, 0.12, 106);
        ultima = ar(1850, 480, 0.17, 0.28);
        break;
      }
      if (opts?.terreno === 'grama') {
        ultima = ar(1700, 680, 0.21, 0.18);
        break;
      }
      tom(118, 0.10, 0.13, 52);
      ultima = ar(860, 260, 0.15, 0.19);
      break;
    case 'esquiva':
      ultima = ar(1100, 180, 0.36, 0.38);
      break;
    case 'ataque':
      ultima = ar(410, 3300, 0.23, 0.45);
      break;
    case 'impacto':
      if (opts?.material === 'metal') {
        tom(1740, 0.25, 0.095);
        ultima = tom(745, 0.63, 0.17);
        break;
      }
      if (opts?.material === 'madeira') {
        ar(630, 320, 0.13, 0.42);
        ultima = tom(307, 0.18, 0.29, 207);
        break;
      }
      ar(2400, 270, 0.15, 0.62);
      ultima = tom(164, 0.32, 0.43, 45);
      break;
    case 'bloqueio':
      ar(4400, 820, 0.09, 0.4);
      tom(1721, 0.34, 0.09);
      ultima = tom(921, 0.52, 0.15);
      break;
    case 'dano':
      ar(630, 140, 0.25, 0.36);
      ultima = tom(196, 0.47, 0.35, 49);
      break;
    case 'cura':
      tom(293.66, 0.7, 0.18);
      tom(440, 0.7, 0.13, 440, 0.12);
      ultima = tom(587.33, 1.1, 0.12, 587.33, 0.24);
      break;
    case 'selecao':
      ultima = tom(660, 0.11, 0.09, 588);
      break;
    case 'confirmar':
      tom(440, 0.19, 0.12);
      ultima = tom(659.26, 0.38, 0.11, 659.26, 0.07);
      break;
    case 'voltar':
      ultima = tom(440, 0.26, 0.12, 294);
      break;
    case 'vento':
      ultima = ar(320, 730, 0.98, 0.20);
      break;
    case 'agua':
      ar(2500, 1250, 0.84, 0.23);
      ultima = tom(560, 0.28, 0.047, 990, 0.61);
      break;
    case 'insetos':
      tom(3780, 0.13, 0.028, 4050);
      ultima = tom(3780, 0.15, 0.023, 4060, 0.18);
      break;
    case 'andorinha': {
      // Pios em portamento, com resposta curta mais aguda.
      const f=opts?.agudo?1.13:1;
      tom(2430*f,.12,.034,3570*f);
      tom(3660*f,.09,.026,2780*f,.091);
      tom(2610*f,.088,.029,3440*f,.231);
      ultima=tom(3340*f,.135,.021,2160*f,.308);
      break;
    }
    case 'mergulho':
      ar(980,3700,.147,.46);
      sopro(efeitos,t+.073,3350,610,.43,.32*nivel);
      tom(164,.18,.14,88,.02);
      tom(460,.09,.051,715,.161);
      tom(650,.09,.035,990,.262);
      ultima=tom(525,.133,.024,811,.386);
      break;
    case 'folhas':
      ar(1940,4770,.47,.084);
      sopro(efeitos,t+.146,3800,1540,.65,.083*nivel);
      ultima=sopro(efeitos,t+.53,1690,2570,.43,.063*nivel);
      break;
    case 'coruja':
      tom(485, 0.44, 0.064, 367);
      ultima = tom(410, 0.65, 0.054, 326, 0.48);
      break;
    case 'fogo':
      ar(390, 1450, 0.65, 0.54);
      ultima = tom(91, 0.74, 0.24, 42);
      break;
    case 'gelo':
      ar(4700, 1600, 0.32, 0.25);
      tom(1320, 0.51, 0.08);
      ultima = tom(1979, 0.71, 0.055, 1979, 0.09);
      break;
    case 'raio':
      ar(6200, 340, 0.19, 0.82);
      ultima = tom(177, 0.69, 0.38, 38, 0.05);
      break;
    case 'sombra':
      ar(1610, 156, 0.58, 0.32);
      ultima = tom(289, 0.66, 0.12, 58);
      break;
    case 'luz':
      tom(440, 0.86, 0.1);
      tom(659, 1.04, 0.082, 659, 0.05);
      ultima = tom(880, 1.26, 0.068, 880, 0.1);
      break;
    case 'memoria': {
      const verso = Number.isInteger(opts?.verso) ? opts.verso : 1;
      if (verso < 1 || verso > cantiga.length) return false;
      const notas = cantiga[verso-1];
      for (let i=0; i<notas.length; i++) {
        const f = frequencia(notas[i]);
        ultima = tom(f, 1.1, 0.115, f, i*0.33);
      }
      break;
    }
    case 'chefe': {
      const acorde = chefes.get(opts?.id);
      if (!acorde) return false;
      for (let i=0; i<acorde.length; i++) {
        const f = frequencia(acorde[i]);
        ultima = tom(f, 0.96, 0.21, f*0.98, i*0.17);
      }
      break;
    }
    default:
      return false;
  }
  vozes.add(ultima);
  ultima.onended = () => vozes.delete(ultima);
  return true;
}

// Semitons em relação a ré. Cada linha musical corresponde a uma Memória (§7).
const frequencia = n => 146.8324 * 2 ** (n / 12);
const cantiga = [
  [12, 19, 17, 15, 14, 12], [14, 15, 17, 14, 12, 10],
  [10, 12, 14, 17, 15, 14], [15, 14, 12, 10, 9, 7],
  [12, 15, 19, 22, 19, 17], [15, 17, 19, 15, 14, 12],
  [17, 19, 20, 19, 17, 15], [14, 15, 17, 14, 12, 10],
  [19, 22, 24, 22, 19, 17], [17, 20, 19, 17, 15, 14],
  [12, 19, 17, 15, 14, 12], [14, 15, 17, 14, 12, 12],
];
const chefes = new Map([
  ['gorthak', [-12,-5,-13]], ['aelindra', [15,22,19]], ['grimbolt', [0,6,12]],
  ['valerian', [7,3,0]], ['cerbero', [-10,-11,-12]], ['belzamor', [0,-6,-12]],
]);

// Duração de uma pulsação, baixos e voz principal. A canção inteira tem 12 compassos.
const temas = {
  menu:      [0.8,   [0,-4,-2,-5], [12,19,17,15,14,12,10,7]],
  valdoria:  [0.625, [0, 3,-2,-4], [7,12,14,15,19,17,15,12]],
  feeria:    [0.75,  [3, 8, 5, 0], [19,22,24,26,27,19,17,15]],
  subterra:  [0.5,   [0,-2, 3,-5], [0,7,3,10,7,0,12,7]],
  cinzentas: [1,     [0,-5,-4,-2], [12,7,5,3,0,7,10,5]],
  abismo:    [0.75,  [-5,-4,0,-1], [7,6,0,-1,0,3,6,-1]],
  elisia:    [0.875, [3, 5, 0, 7], [15,17,19,24,22,19,17,19]],
  combate:   [0.5,   [0,-1,-4,-2], [0,7,12,15,14,12,10,7]],
  aveline:   [0.75,  [0,-2,3,-5], cantiga],
};

function compasso(saida, id, t, pulso, base, melodia) {
  const toque = (passo, n, dur, pico, onda='sine', ataque=0.008) =>
    nota(saida, t+passo*pulso, frequencia(n), dur*pulso, pico, onda, frequencia(n), ataque);
  const sino = (passo,n) => {
    toque(passo,n,4,0.14);
    nota(saida,t+passo*pulso,frequencia(n)*2.73,1.2*pulso,0.041);
    toque(passo+0.75,n,2.6,0.027);
  };
  const coro = (n, nivel) => {
    for (const desvio of [-0.046,0.033]) toque(0,n+desvio,6,nivel,'sine',pulso*1.4);
    toque(0,n+12,5,0.023,'triangle',pulso);
  };
  const tambor = passo => nota(saida,t+passo*pulso,128,0.36,passo===0?0.32:0.21,'sine',48);
  toque(0,base-12,6,0.135,'triangle',pulso*0.9);
  switch (id) {
    case 'aveline':
      toque(0,base,3.6,0.105,'triangle');
      toque(2,base+7,2.6,0.078,'triangle');
      melodia.forEach((n,i)=>toque(i*0.5,n,i===5?2.8:1.75,0.124));
      break;
    case 'valdoria':
      for (const [passo, intervalo] of [[0,0],[0.5,7],[1,12],[2,7],[2.5,12],[3.5,7]]) {
        toque(passo,base+intervalo,1.75,0.098,'triangle');
      }
      toque(0.5,melodia,4.5,0.14,'sine',0.23);
      toque(0.5,melodia+12.05,4.2,0.025,'sine',0.28);
      break;
    case 'feeria':
      coro(base+7,0.044);
      sino(0.5,melodia);
      sino(2.5,melodia+7);
      break;
    case 'subterra':
      for (const passo of [0,1.5,2,3,3.5]) {
        toque(passo,base,0.55,0.16,'triangle');
        nota(saida,t+passo*pulso,frequencia(melodia)*3.38,0.146,0.07);
      }
      tambor(0); tambor(2);
      break;
    case 'cinzentas':
      coro(base,0.095);
      sino(0,melodia);
      break;
    case 'abismo':
      coro(base,0.117);
      coro(melodia,0.052);
      tambor(0); tambor(2.5);
      break;
    case 'elisia':
      coro(melodia,0.074);
      coro(base+7,0.066);
      toque(2,melodia+12,4,0.069,'sine',0.53);
      break;
    case 'combate':
      for (const passo of [0,1.5,2,3.5]) {
        tambor(passo);
        toque(passo,base,0.64,0.135,'triangle');
      }
      toque(1,melodia,3.2,0.16,'triangle',0.14);
      break;
    case 'menu':
      coro(base+7,0.055);
      sino(1,melodia);
      break;
  }
}

// Dois compassos anteriores ao início do loop conservam as caudas da frase.
// A renderização é assíncrona e não depende da taxa de quadros do mundo.
async function sintetizar(id) {
  const chefe = chefes.get(id);
  const [pulso, baixos, melodia] = temas[chefe ? 'combate' : id];
  const taxa = 24000, inicio = 8*pulso, n = melodia.length;
  const render = new OfflineAudioContext(1, (n+2)*4*pulso*taxa, taxa);
  for (let k=-2; k<n; k++) {
    const i = (k+n)%n, t = inicio+k*4*pulso;
    compasso(render.destination, chefe ? 'combate' : id, t, pulso, baixos[i%4], melodia[i]);
    if (chefe) {
      chefe.forEach((tom,j)=>{
        nota(render.destination,t+j*0.29,frequencia(tom+(i%2?7:0)),1.5,0.15,'triangle');
      });
    }
  }
  return { buffer: await render.startRendering(), inicio };
}

function encerrarFaixa() {
  if (!atual) return;
  rampa(atual.saida.gain, 0, 0.55);
  atual.fonte.stop(ctx.currentTime + 0.56);
  atual = null;
}

async function iniciarFaixa(id) {
  const contexto = ctx;
  try {
    if (!faixas.has(id)) {
      // Até três buffers em cache, inclusive depois de visitar todos os reinos.
      if (faixas.size >= 3) faixas.delete(faixas.keys().next().value);
      faixas.set(id, sintetizar(id));
    }
    const { buffer, inicio } = await faixas.get(id);
    // O jogador pode ter trocado de cena durante a síntese.
    if (contexto !== ctx || ctx.state === 'closed' || pedido !== id || atual?.id === id) return;
    const fonte = ctx.createBufferSource();
    const saida = ganho(ctx, trilha, 0);
    fonte.buffer = buffer;
    fonte.loop = true;
    fonte.loopStart = inicio;
    fonte.loopEnd = buffer.duration;
    fonte.connect(saida);
    fonte.onended = () => {
      fonte.disconnect();
      saida.disconnect();
    };
    fonte.start(ctx.currentTime, inicio);
    encerrarFaixa();
    atual = { id, fonte, saida };
    rampa(saida.gain, 1, 0.6);
  } catch {
    faixas.delete(id);
    if (pedido === id && contexto === ctx) pedido = null;
  }
}

// Pedidos repetidos não reiniciam a faixa. Use music(null) para silenciar.
export function music(id = null) {
  if (id !== null && (typeof id !== 'string' || (!Object.hasOwn(temas, id) && !chefes.has(id)))) return false;
  if (pedido === id) return true;
  pedido = id;
  if (!ctx || ctx.state === 'closed') return true;
  if (id === null) encerrarFaixa();
  else if (atual?.id !== id) iniciarFaixa(id);
  return true;
}
