// Interação [E] (desenho §5.5): pontos do mundo que o jogador usa com a tecla E (ou o botão X do controle).
// A lógica só escolhe o ponto e chama `usar()`; a dica na tela ("[E] texto") é da interface, que lê `G.interacao.atual`.
//
// Ponto = { id, x, z, raio, texto: string | (() => string), pode?: () => boolean, usar: () => void | Promise }
//   `pode()` é consultado a cada quadro (falso/ausente-de-resposta esconde o ponto); `usar()` pode devolver uma promessa:
//   enquanto ela não termina, o jogador não usa nada (a dica some e outro E é ignorado).

const FRENTE_MIN = 0.3;      // (sin yaw, cos yaw) · direção do ponto: acima disso o ponto está "à frente" (uns 72° para cada lado)
const avisados = new Set();  // ids de ponto cujo pode() já lançou erro: um aviso por ponto, não um por quadro

function podeUsar(p) {
  if (!p.pode) return true;
  try { return !!p.pode(); } catch (err) {
    if (!avisados.has(p.id)) { avisados.add(p.id); console.error(`[interacao] o pode() do ponto "${p.id}" lançou erro; o ponto fica indisponível`, err); }
    return false;
  }
}

// O ponto que o jogador usaria agora: o mais próximo com d ≤ raio, à frente dele e com pode() verdadeiro; null se nenhum.
// Função pura e sem alocação (roda todo quadro). Empate de distância: vence o primeiro da lista.
export function escolher(pontos, px, pz, yaw) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  let melhor = null, melhorD2 = Infinity;
  for (let i = 0; i < pontos.length; i++) {
    const p = pontos[i];
    const dx = p.x - px, dz = p.z - pz, d2 = dx * dx + dz * dz;
    if (!(d2 <= p.raio * p.raio) || !(d2 < melhorD2)) continue;                          // fora do raio, ou não vence o melhor até aqui (coordenada inválida também cai aqui)
    if (d2 > 1e-6 && !(fx * dx + fz * dz > FRENTE_MIN * Math.sqrt(d2))) continue;        // atrás ou ao lado (em cima do ponto, d ≈ 0, conta como à frente)
    if (!podeUsar(p)) continue;
    melhor = p; melhorD2 = d2;
  }
  return melhor;
}

const quebrado = (msg) => { throw new TypeError(`Interacao.registrar: ${msg}`); };

export class Interacao {
  // `eventos`: o barramento G.events (avisa `interacao {id}` antes de cada uso); sem ele, a interação funciona calada.
  constructor(eventos = null) {
    this._eventos = eventos;
    this._pontos = [];
    this._atual = null;
    this._ocupado = false;     // um usar() ainda não terminou
    this._geracao = 0;         // limpar() muda: a resposta tardia de um usar() antigo não solta o novo
  }

  get pontos() { return this._pontos; }   // a lista viva (só leitura): quem conta ou depura usa `.length`
  get atual() { return this._atual; }     // o ponto que o E usaria agora, ou null (também null enquanto um usar() roda)

  registrar(p) {
    if (!p || typeof p !== 'object') quebrado('o ponto precisa ser um objeto');
    if (typeof p.id !== 'string' || !p.id) quebrado('falta o id (texto)');
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) quebrado(`"${p.id}" precisa de x e z numéricos`);
    if (!Number.isFinite(p.raio) || !(p.raio > 0)) quebrado(`"${p.id}" precisa de raio maior que zero`);
    if (typeof p.texto !== 'string' && typeof p.texto !== 'function') quebrado(`"${p.id}" precisa de texto (texto ou função)`);
    if (typeof p.usar !== 'function') quebrado(`"${p.id}" precisa de usar()`);
    if (p.pode !== undefined && typeof p.pode !== 'function') quebrado(`o pode de "${p.id}" precisa ser função`);
    const i = this._pontos.findIndex((q) => q.id === p.id);
    if (i >= 0) this._pontos[i] = p; else this._pontos.push(p);   // mesmo id troca o ponto, mantendo o lugar na fila de empate
    return p;
  }

  remover(id) {
    const i = this._pontos.findIndex((q) => q.id === id);
    if (i < 0) return;
    const [p] = this._pontos.splice(i, 1);
    if (this._atual === p) this._atual = null;
  }

  // Tira todos os pontos e solta um usar() pendente (troca de reino, voltar ao título).
  limpar() {
    this._pontos.length = 0;
    this._atual = null;
    this._ocupado = false;
    this._geracao++;
  }

  // Todo quadro de jogo (modo play, sem pausa). `jogador`: pos, yaw, state, aiming, charging. `inp`: o Input do jogo.
  update(jogador, inp) {
    const livre = (jogador.state ?? 'free') === 'free' && !jogador.aiming && !jogador.charging;
    if (this._ocupado || !livre) { this._atual = null; return; }
    const p = escolher(this._pontos, jogador.pos.x, jogador.pos.z, jogador.yaw);
    this._atual = p;
    if (p && (inp.hit('KeyE') || (inp.ghit('X') && !inp.gdown('LB')))) this._usar(p);
  }

  _usar(p) {
    const geracao = this._geracao;
    const liberar = () => { if (this._geracao === geracao) this._ocupado = false; };
    const falhou = (err) => { console.error(`[interacao] usar() do ponto "${p.id}" falhou`, err); liberar(); };
    this._ocupado = true;
    this._atual = null;
    if (this._eventos) this._eventos.emit('interacao', { id: p.id });
    try {
      const r = p.usar();
      if (r && typeof r.then === 'function') r.then(liberar, falhou); else liberar();
    } catch (err) { falhou(err); }
  }
}
