// Os capítulos do prólogo (desenho §5.1–5.6; ROTEIRO §8.1–8.2): a Ponte, a Praça, o duelo com Gorthak e o fim da Praça. É aqui que a história
// decide quando começar, onde pôr cada um e o que o Diretor mostra; o desenho de tudo (modelos, casas, chuva, sons) é do GPT e chega pelos
// avisos (`clima`, `som`, `capitulo`, `arma:partida`) e pelas poses dos NPCs.
//
//   CAPITULOS[id].entrar(continuando)   o que o jogo chama ao começar ou continuar um capítulo (src/logica/jogo.js)
//   irParaCapitulo(id)                  a troca de verdade: muda o capítulo do progresso, entra nele e grava (motivo 'capitulo')
//   progDoCapitulo(id)                  um progresso coerente de cada capítulo, para o `__dev.cena(id)` pular até ele
//
// Os capítulos NÃO gravam ao entrar: quem começa um jogo (`novoJogo`) e quem troca de capítulo (`irParaCapitulo`) gravam. Assim o
// `__dev.cena` e o Continuar nunca escrevem por cima do jogo salvo de verdade sem querer. `continuando` (true ao Continuar) hoje só
// importa para o capítulo da Ponte: Aldren já está no ponto de retorno que o arquivo guardou, e não é tirado de lá.
//
// A Praça nasce de um gatilho de área (src/logica/gatilhos.js): a 30 m do centro a cena começa. Pular a cena, perdê-la por um erro ou
// fechar o jogo no meio levam ao mesmo lugar: o `fim` da cena sempre passa ao capítulo seguinte, com tudo posto. O duelo (src/historia/duelo.js)
// sempre termina, e quando termina a cena final da Praça toca e leva ao Limbo.
//
// Convenções de lugar: o centro da praça é o marcador `praca`; os pontos de câmera abaixo são relativos a ele (x leste, z SUL, y para cima;
// o NORTE é −z, de onde Aldren chega pela ponte). O personagem olha para +Z: yaw 0 = para o sul.
import { G } from '../state.js';
import { Npc } from '../logica/npcs.js';
import { spawn } from '../enemies/index.js';
import { marcador } from '../logica/lugares.js';
import { definirRetorno } from '../logica/morte.js';
import { atmosferaDe } from '../logica/reinos.js';
import { CAPITULOS_VALIDOS, novoProgresso } from '../logica/progresso.js';
import { mulberry32 } from '../util.js';
import { FALAS } from './falas.js';
import { Duelo } from './duelo.js';

const PONTE = marcador('ponte'), PRACA = marcador('praca'), ESTACA = marcador('estaca'), CAPELA = marcador('capela'), JANELA = marcador('janelaAveline');

export const GATILHO_PRACA = 30;     // m do centro da praça: daqui a cena da Praça começa (decisão 5 do plano)

// A hora do dia de cada trecho: `G.phase` é o ângulo do sol (2,55 tarde, 3,12 pôr do sol, 0,06 nascer do sol, 0,6 manhã). O jogo não tem ciclo
// de dia correndo: cada capítulo escolhe a sua, e quem entra nele (inclusive o Continuar) ajusta a luz.
export const FASE = Object.freeze({ ponte: 2.85, praca: 2.95, vale: 0.3 });

// Poses que os capítulos pedem aos NPCs (`Npc.pose`). O corpo que não souber uma delas fica em pé: o prólogo roda igual, sem o gesto.
export const POSES = Object.freeze({ cabecaBaixa: 'cabecaBaixa', amarrada: 'amarrada', ler: 'ler' });

const YAW_PONTE = Math.atan2(PRACA.x - PONTE.x, PRACA.z - PONTE.z);   // da ponta da ponte, de frente para a praça (para o sul, um pouco a oeste)
const CHEGADA_PONTE = Object.freeze({ x: PONTE.x, z: PONTE.z, yaw: YAW_PONTE });

// Onde Aldren e Gorthak ficam quando o duelo começa: de frente, a 4,6 m um do outro, a menos de 7 m do centro (o miolo livre da praça mede 8,3 m).
export const INICIO_DUELO = Object.freeze({
  aldren: Object.freeze({ x: PRACA.x, z: PRACA.z - 6.5, yaw: 0 }),
  gorthak: Object.freeze({ x: PRACA.x, z: PRACA.z - 1.9, yaw: Math.PI }),
});

const SEMENTE_GORTHAK = 0x601a;

// A cena final: Aldren caído de costas ao norte da estaca, de pés para ela (Aveline o vê de frente), e Gorthak em pé a oeste dele, de frente
// para ele. A 4 m do centro, bem dentro do povo (que fica a 6 m ou mais), e fora da linha entre Aveline e Aldren.
const ALDREN_FIM = Object.freeze({ x: ESTACA.x, z: ESTACA.z - 3.6 });
const GORTHAK_FIM = Object.freeze({ x: ESTACA.x - 1.9, z: ESTACA.z - 3.3 });
export const FIM_DO_DUELO = Object.freeze({
  aldren: Object.freeze({ ...ALDREN_FIM, yaw: 0 }),
  gorthak: Object.freeze({ ...GORTHAK_FIM, yaw: Math.atan2(ALDREN_FIM.x - GORTHAK_FIM.x, ALDREN_FIM.z - GORTHAK_FIM.z) }),
});

// A vela que ainda arde na janela de Aveline, "a última chama": 1,5 m à frente do marcador da primeira Vela, na direção para onde ele olha,
// à altura do peitoril (`y` é a altura sobre o chão). A câmera da cena final termina nela. O desenho da casa e da vela é do GPT.
export const VELA_DA_JANELA = Object.freeze({
  x: JANELA.x + Math.sin(JANELA.yaw) * 1.5,
  y: 1.45,
  z: JANELA.z + Math.cos(JANELA.yaw) * 1.5,
});

export const OBJETIVOS = Object.freeze({
  praca: Object.freeze({ id: 'praca', texto: 'Chegue à praça de Vale-Claro', alvo: Object.freeze({ reino: 'valdoria', x: PRACA.x, z: PRACA.z }) }),
});

// ---------- utilidades ----------

const alturaEm = (x, z) => (G.world && typeof G.world.height === 'function' ? G.world.height(x, z) : 0);
const npcPorId = (id) => G.npcs.find((n) => n.id === id);

let faseOriginal = null;     // a hora do dia de antes de a história mexer nela; o título e o campo de treino voltam a ela (restaurarFase)

function definirFase(fase) {
  G.phase = fase;
  if (!G.world || !G.light) return;
  try {
    G.light.apply(atmosferaDe(G.world.def, fase));
    if (G.sky) G.sky.bakeEnv();
  } catch (e) { console.error('[prologo] não consegui mudar a hora do dia:', e); }
}

// Muda a hora do dia: a luz do reino em que o jogo está e o céu assado de novo. Sem luz ou céu em G (título, testes) só guarda a hora.
export function aplicarFase(fase) {
  if (faseOriginal === null) faseOriginal = G.phase;
  definirFase(fase);
}

// Devolve a hora que o jogo tinha antes de a história mexer nela (o título e o campo de treino não ficam em fim de tarde chuvoso).
// Sem nada a desfazer não faz nada: o `?p=` e o `__dev.time` continuam valendo fora da história.
export function restaurarFase() {
  if (faseOriginal === null) return;
  const fase = faseOriginal;
  faseOriginal = null;
  definirFase(fase);
}

// Põe Aldren num ponto (o chão em volta carrega antes) e a câmera atrás dele, sem suavizar: é um teleporte, não uma caminhada.
function colocarAldren({ x, z, yaw }) {
  const p = G.player;
  if (!p) return;
  if (G.world && typeof G.world.preload === 'function') G.world.preload(x, z);
  p.teleport(x, z, yaw);
  if (G.camRig && typeof G.camRig.snap === 'function') G.camRig.snap(p, yaw);
}

function avisarSons() {
  const e = G.events;
  if (!e) return;
  e.emit('som', { id: 'sinos', x: CAPELA.x, z: CAPELA.z });      // os sinos da capela, ao fundo
  e.emit('som', { id: 'fogo', x: ESTACA.x, z: ESTACA.z });       // o fogo da estaca, a fumaça da praça
}

// A vila sob a chuva do fim da tarde, com o elenco da praça de pé: a ponte, a praça e o duelo começam todos assim.
function prepararVila(fase, opcoes) {
  aplicarFase(fase);
  G.events?.emit('clima', { tipo: 'chuva' });
  montarPraca(opcoes);
  avisarSons();
}

function gravar(motivo) {
  try {
    const r = G.jogo && typeof G.jogo.salvarAgora === 'function' ? G.jogo.salvarAgora(motivo) : null;
    if (r && typeof r.catch === 'function') r.catch((e) => console.error('[prologo] não consegui gravar o jogo:', e));
  } catch (e) { console.error('[prologo] não consegui gravar o jogo:', e); }
}

// ---------- o progresso de cada capítulo (o `__dev.cena`) ----------

// Um progresso novo e coerente com a história até o começo de `id`: quem pula para a Praça ainda não fez o pacto, quem pula para o
// Vale já fez, e assim por diante. Devolve um objeto novo a cada chamada (quem recebe o muda à vontade).
export function progDoCapitulo(id) {
  if (!CAPITULOS_VALIDOS.includes(id)) throw new Error(`capítulo desconhecido: "${id}" (os capítulos são: ${CAPITULOS_VALIDOS.join(', ')})`);
  const p = novoProgresso();
  p.capitulo = id;
  p.flags.aberturaVista = true;          // quem pula para um capítulo não quer o monólogo da abertura de novo
  const depoisDoPacto = () => {
    Object.assign(p.flags, { pacto: true, lanterna: true });
    p.marca = 1; p.mortes = 1; p.poderes = ['sombra'];
  };
  switch (id) {
    case 'ponte': break;                                                                   // a ponte define o retorno ao entrar
    case 'praca': p.retorno = { reino: 'valdoria', ...CHEGADA_PONTE }; break;
    case 'duelo': p.retorno = { reino: 'valdoria', ...INICIO_DUELO.aldren }; break;
    case 'limbo':
      p.reino = 'limbo';
      p.flags.espadaPartida = true;                                                        // a lâmina já quebrou no duelo
      p.retorno = { reino: 'limbo', x: 0, z: 40, yaw: Math.PI };                           // diante da mesa, que fica em (0, 0)
      break;
    case 'vale':
      depoisDoPacto();
      p.flags.espadaPartida = true;                                                        // Hilda ainda não a refez
      p.retorno = { reino: 'valdoria', x: PRACA.x, z: PRACA.z - 4.5, yaw: 0 };             // acordou na praça, de frente para a estaca queimada
      break;
    case 'livre':
      depoisDoPacto();
      p.marca = 0;                                                                         // a primeira Vela e a primeira Memória apagaram a runa
      p.velas = ['janelaAveline']; p.ultimaVela = 'janelaAveline';
      p.elixires = { n: 3, max: 3 };
      p.memorias = ['fita_azul'];
      p.retorno = { reino: 'valdoria', x: JANELA.x, z: JANELA.z, yaw: JANELA.yaw };
      break;
  }
  return p;
}

// ---------- o elenco da praça ----------

const ALDEOES = 16, SOLDADOS = 8;
const NORTE = -Math.PI / 2;               // o ângulo (atan2(dz, dx)) do norte, −Z: de onde Aldren chega
const ABERTURA = 0.49;                    // rad de cada lado do norte onde ninguém fica: a boca da entrada (a ~6,6 m de largura a 7 m do centro)
const SEMENTE_DO_POVO = 0x5a1d;

// Cria o NPC só se ainda não existe (montarPraca pode rodar de novo: a ponte e a praça a chamam, e o Continuar também).
function garantirNpc(id, dados, pose) {
  if (npcPorId(id)) return;
  const n = new Npc({ id, ...dados });
  n.olharAuto = false;                    // o elenco é cenário: só olha para onde a cena manda
  n.pose(pose);
}

// Aveline na estaca, Gorthak a pé, Corvino com o pergaminho, 16 aldeões de cabeça baixa e 8 soldados da Legião em volta, de frente para a estaca.
// Sempre os mesmos lugares (semente fixa, sorteados na mesma ordem mesmo quando parte do elenco já existe) e a pelo menos 0,9 m um do outro.
// `gorthak: false` deixa o Gorthak de fora: no duelo ele é um inimigo (src/enemies/gorthak.js), não o NPC da cena.
export function montarPraca({ gorthak = true } = {}) {
  const rnd = mulberry32(SEMENTE_DO_POVO);
  const passo = (2 * Math.PI - 2 * ABERTURA) / (ALDEOES - 1);
  const em = (passos, r, semente) => {                                      // um ponto do arco (em passos desde a borda da entrada), com um tremor de ±0,02 rad para não parecer régua
    const t = NORTE + ABERTURA + passos * passo + (rnd() - 0.5) * 0.04;
    const dx = r * Math.cos(t), dz = r * Math.sin(t);
    return { x: PRACA.x + dx, z: PRACA.z + dz, yaw: Math.atan2(-dx, -dz), semente };
  };
  const aldeoes = [], soldados = [];
  for (let i = 0; i < ALDEOES; i++) aldeoes.push(em(i, 6.3 + 0.8 * rnd(), 40 + i));
  for (let j = 0; j < SOLDADOS; j++) soldados.push(em(2 * j + 0.5, 7.6 + 0.3 * rnd(), 140 + j));   // entre dois aldeões, um passo atrás deles

  garantirNpc('aveline', { modelo: 'aveline', x: ESTACA.x, z: ESTACA.z, yaw: ESTACA.yaw }, POSES.amarrada);
  if (gorthak) garantirNpc('gorthak', { modelo: 'gorthak', ...INICIO_DUELO.gorthak }, 'parado');
  garantirNpc('corvino', { modelo: 'corvino', x: PRACA.x - 3.2, z: PRACA.z - 1.6, yaw: Math.PI }, POSES.ler);
  aldeoes.forEach((a, i) => garantirNpc(`aldeao-${i}`, { modelo: 'aldeao', ...a }, POSES.cabecaBaixa));
  soldados.forEach((s, j) => garantirNpc(`soldado-${j}`, { modelo: 'soldado', ...s }, 'parado'));
}

// ---------- as cenas ----------

// A abertura (§8.1): tela preta, as duas falas de Aldren só em texto, e a tela clareia devagar sobre a ponte. Só toca uma vez por jogo.
export const cenaAbertura = {
  id: 'abertura',
  async rodar(d) {
    await d.escurecer(0);
    for (const [quem, texto] of FALAS.ponte) await d.fala(quem, texto);
    await d.clarear(2.5);
  },
  fim(d) {
    if (G.prog) G.prog.flags.aberturaVista = true;                  // pulada ou vista, não volta ao Continuar
    d.clarear(0);
  },
};

// Os planos de câmera da Praça, um por fala de FALAS.praca (na mesma ordem). Pontos [dx, dy, dz] a partir do centro da praça
// (+X leste, −Z norte; `dy` é a altura sobre o chão). `alvo` é o foco: o que a câmera filma. `de` é o corte; `ate` (opcional) é um movimento
// lento durante a fala; `antes`/`depois` são pausas, em segundos. Ficam longe das casas (a praça livre vai a uns 11 m do centro; a rua do norte
// passa entre o campanário e a casa do leste); as câmeras baixas ficam dentro do círculo de joelhos ou na boca da entrada.
export const PLANOS = Object.freeze([
  { de: { pos: [1.5, 26, -40], alvo: [0, 1.0, -4] }, ate: { pos: [1.0, 6.5, -15.5], alvo: [0, 1.2, -2], dur: 9 }, antes: 1.4 },   // Corvino lê a acusação: a vila de cima, de trás da capela, descendo devagar pela rua do norte
  { de: { pos: [-2.6, 1.7, -4.6], alvo: [-3.2, 1.65, -1.6] } },                                                                   // Corvino, de frente (ele olha para o norte): a sentença; Aveline atrás dele, à esquerda
  { de: { pos: [-1.3, 1.9, -8.8], alvo: [0, 1.9, -1.9] } },                                                                       // Aldren: "Soltem-na." (de trás dele: Gorthak no meio, Corvino à direita)
  { de: { pos: [-0.9, 1.0, -6.0], alvo: [0, 2.2, -1.9] } },                                                                       // Gorthak: de baixo para cima, o machado contra o céu
  { de: { pos: [1.8, 1.7, -4.0], alvo: [0, 1.7, -6.5] } },                                                                        // Aldren: o rosto, a capela atrás
  { de: { pos: [2.4, 1.3, -4.4], alvo: [0, 2.3, -1.9] } },                                                                        // Gorthak: de novo, do outro lado (a cabeça inteira abaixo das faixas)
  { de: { pos: [3.2, 1.55, -3.2], alvo: [0, 1.6, 0] } },                                                                          // Aveline: pelo leste, Gorthak se debruça sobre ela
  { de: { pos: [1.3, 1.7, -4.7], alvo: [0, 1.75, -6.5] }, depois: 0.8 },                                                          // Aldren: "Já fiz."
]);

// A caixa de fala cobre a parte de baixo da tela: a câmera aponta um pouco abaixo do foco, e ele aparece a ALTURA_DO_FOCO da tela
// (0 = no centro, 1 = no topo), no meio da largura. `fov` é o campo de visão vertical em graus. Devolve o ponto para onde a câmera olha.
export const ALTURA_DO_FOCO = 0.35;
export function enquadrar(pos, foco, fov = G.settings?.fov ?? 62) {
  const dx = foco.x - pos.x, dy = foco.y - pos.y, dz = foco.z - pos.z;
  const h = Math.hypot(dx, dz), dist = Math.hypot(h, dy);
  if (h < 1e-6) return { x: foco.x, y: foco.y, z: foco.z };           // reto para cima ou para baixo: não há um "mais abaixo na tela" a escolher
  const inclinacao = Math.atan2(dy, h) - Math.atan(ALTURA_DO_FOCO * Math.tan((fov * Math.PI) / 360));
  const k = (Math.cos(inclinacao) * dist) / h;
  return { x: pos.x + dx * k, y: pos.y + Math.sin(inclinacao) * dist, z: pos.z + dz * k };
}

const ponto = ([dx, dy, dz]) => { const x = PRACA.x + dx, z = PRACA.z + dz; return { x, y: alturaEm(x, z) + dy, z }; };
const camera = ({ pos, alvo, dur = 0 }) => { const p = ponto(pos); return { pos: p, alvo: enquadrar(p, ponto(alvo)), dur }; };

// A Praça (§8.2 até "Já fiz."): faixas de cinema, uma câmera por fala, Gorthak de olho em Aldren. O primeiro corte esconde o salto de
// 30 m: Aldren aparece de frente para Gorthak, já na posição do duelo. O `fim` serve ao fim normal, ao Pular cena e ao erro: o duelo vem a seguir.
export const cenaPraca = {
  id: 'praca',
  async rodar(d) {
    const gorthak = npcPorId('gorthak'), corvino = npcPorId('corvino');
    d.faixas(true);
    if (gorthak) await d.olhar(gorthak, G.player.pos);              // o alvo é guardado por referência: Gorthak acompanha Aldren
    for (let i = 0; i < FALAS.praca.length; i++) {
      const plano = PLANOS[i];
      await d.cam(camera(plano.de));
      if (i === 0) colocarAldren(INICIO_DUELO.aldren);
      if (plano.ate) d.cam(camera(plano.ate)).catch(() => {});      // o movimento lento corre durante a fala; o próximo corte o solta
      if (plano.antes) await d.espera(plano.antes);
      await d.fala(...FALAS.praca[i]);
      if (i === 1 && corvino) await d.pose(corvino, 'parado');      // Corvino enrola o pergaminho
      if (plano.depois) await d.espera(plano.depois);
    }
  },
  fim(d) {
    d.faixas(false);
    d.clarear(0);
    const corvino = npcPorId('corvino');
    if (corvino) d.pose(corvino, 'parado');
    irParaCapitulo('duelo');                                        // o duelo (src/historia/duelo.js) assume daqui
  },
};

// ---------- a cena final da Praça (§8.2: de "Era uma boa lâmina…" até "Enterrem o cavaleiro com ela…") ----------

// Os planos da cena final, no formato de PLANOS: um corte (`de`) por plano e, no último, o movimento lento até a vela (`ate`). Os quatro primeiros
// vão com as quatro primeiras falas de FALAS.praca_fim (a quarta é o verso da canção); o quinto, com a última, a de Gorthak, por cima da subida.
// Depois da tocha nenhum plano mostra Aveline (o fogo não aparece): o corte vai para o céu, da altura dos olhos de Aldren caído, e a câmera sobe
// para o oeste até a janela da casa dela.
export const PLANOS_FIM = Object.freeze([
  { de: { pos: [2.9, 1.2, 1.4], alvo: [-1.3, 1.9, -3.4] } },                                    // Gorthak inteiro (a cabeça cabe abaixo das faixas), em pé ao lado de Aldren que cai; Aveline em primeiro plano: "Era uma boa lâmina."
  { de: { pos: [1.4, 0.8, -4.0], alvo: [0, 1.3, 0] } },                                         // Aveline inteira, na estaca, vista do chão ao lado de Aldren: "Olhe para mim."
  { de: { pos: [1.2, 1.55, -2.5], alvo: [0, 1.6, 0] } },                                        // Aveline: "Eu não tenho medo do escuro."
  { de: { pos: [0.7, 1.55, -1.6], alvo: [0, 1.62, 0] } },                                       // Aveline, perto: o verso
  {
    de: { pos: [1.6, 0.5, -5.0], alvo: [-5.0, 9.0, -5.2] },                                     // o céu e a chuva, para o oeste
    ate: { pos: [-7.6, 3.3, -2.0], alvo: [VELA_DA_JANELA.x - PRACA.x, VELA_DA_JANELA.y, VELA_DA_JANELA.z - PRACA.z], dur: 8 },   // sobe, acima da cabeça dos soldados, até a vela
  },
]);

const som = (id, { x, z }) => G.events?.emit('som', { id, x, z });

// A lâmina se parte, uma vez só (a cena pulada também a parte, no `fim`): metade do dano daqui em diante, até Hilda refazê-la (Vale-Claro).
function partirEspada() {
  const prog = G.prog;
  if (!prog) return;
  const jaPartida = prog.flags.espadaPartida === true;
  prog.flags.espadaPartida = true;
  if (G.player) G.player.danoMul = 0.5;
  if (!jaPartida) G.events?.emit('arma:partida', { id: 'espada' });
}

// Aldren cai e fica caído, sem passar pela morte (nada de tela de morte, nem aviso de morte): a queda do Player por cima, o estado livre.
function derrubarAldren() {
  const p = G.player;
  if (!p) return;
  p.state = 'free'; p.stT = 0; p.m = null;
  p.an?.stopMove?.();
  if (p.an && p.deathC) p.an.playOvr(p.deathC, 1, true);
}

// Gorthak, o inimigo do duelo, vai para o lado de Aldren, de frente para ele, e fica quieto ali (pacificar() faz daquele o novo lugar dele).
function posicionarGorthak() {
  const g = (G.enemies ?? []).find((e) => e.cfg?.id === 'gorthak');
  if (!g) return;
  const { x, z, yaw } = FIM_DO_DUELO.gorthak;
  g.pos.x = x; g.pos.z = z; g.vel.set(0, 0, 0); g.yaw = yaw;
  g.pacificar();
}

// O fim da Praça: o duelo acabou (Aldren no piso de vida). A lâmina se parte, Gorthak a comenta, Aveline chama Aldren e canta, a tocha desce, e a
// câmera já sobe para a vela da janela dela (Aveline queimando não aparece). A tela escurece, e o `fim` (também o da cena pulada ou com erro)
// passa ao Limbo com a tela preta e a lâmina partida.
export const cenaPracaFim = {
  id: 'praca_fim',
  async rodar(d) {
    const aveline = npcPorId('aveline');
    d.faixas(true);
    await d.cam(camera(PLANOS_FIM[0].de));                          // o corte esconde a troca de lugar: Aldren cai ao norte da estaca e Gorthak vem para o lado dele
    colocarAldren(FIM_DO_DUELO.aldren);
    posicionarGorthak();
    if (aveline) await d.olhar(aveline, G.player.pos);              // "Aveline o encontra com os olhos"
    som('espadaPartida', FIM_DO_DUELO.aldren);
    partirEspada();
    derrubarAldren();
    await d.espera(1.2);
    await d.fala(...FALAS.praca_fim[0]);
    for (let i = 1; i <= 3; i++) {
      await d.cam(camera(PLANOS_FIM[i].de));
      if (i === 3) som('cancao', ESTACA);                           // Aveline canta, baixo: o verso começa com a câmera já no rosto dela
      await d.fala(...FALAS.praca_fim[i]);
    }
    await d.espera(0.6);
    som('tocha', ESTACA);                                           // a tocha desce e o fogo pega; a câmera já saiu de lá
    const ultimo = PLANOS_FIM[4];
    await d.cam(camera(ultimo.de));
    d.cam(camera(ultimo.ate)).catch(() => {});                      // a subida até a vela corre por baixo da última fala
    await d.fala(...FALAS.praca_fim[4]);
    await d.espera(1);
    await d.escurecer(2.5);
  },
  fim(d) {
    partirEspada();                                                 // pulada antes do corte, a lâmina se parte do mesmo jeito (uma vez só)
    d.faixas(false);
    d.escurecer(0);                                                 // a tela fica preta: quem entra no Limbo clareia dela
    irParaCapitulo('limbo');
  },
};

// ---------- os capítulos ----------

function aoChegarNaPraca() {
  if (G.director?.ativo) return false;                              // a abertura ainda toca: o gatilho espera e dispara quando ela acabar
  irParaCapitulo('praca');
  return undefined;
}

// §8.1: Aldren sai da ponta da ponte, de frente para a praça, só com a espada. A chuva, os sinos ao longe e a fumaça já estão lá.
function entrarNaPonte() {
  const prog = G.prog;
  prepararVila(FASE.ponte);
  if (!prog.retorno) {                                              // jogo novo; ao Continuar, o retorno do arquivo manda
    colocarAldren(CHEGADA_PONTE);
    definirRetorno({ reino: 'valdoria', ...CHEGADA_PONTE });
  }
  G.objetivo?.definir(OBJETIVOS.praca);
  G.gatilhos?.registrar({ id: 'praca', x: PRACA.x, z: PRACA.z, raio: GATILHO_PRACA, usar: aoChegarNaPraca });
  if (!prog.flags.aberturaVista) void G.director?.tocar(cenaAbertura);
}

function entrarNaPraca() {
  prepararVila(FASE.praca);
  G.objetivo?.limpar();
  G.gatilhos?.remover('praca');
  void G.director?.tocar(cenaPraca);
}

// Larga o duelo que estiver em andamento (cancelado, sem aviso de fim) e o Gorthak dele: entrar no capítulo de novo recomeça a luta limpa.
function desfazerDuelo() {
  const antigo = G.duelo;
  G.duelo = null;
  if (antigo) {
    try { antigo.cancelar(); } catch (e) { console.error('[prologo] não consegui cancelar o duelo:', e); }
  }
  for (const e of [...(G.enemies ?? [])]) if (e.cfg?.id === 'gorthak') e.dispose();
}

// O duelo acabou sozinho (o piso de vida foi atingido): a cena final começa, se ainda é a vez dela. Um duelo cancelado (voltar ao título, trocar
// de reino) nunca chega aqui, e um duelo que já não é o de G não faz nada.
function aoTerminarODuelo(duelo) {
  if (G.duelo !== duelo) return;
  G.duelo = null;
  if (G.prog?.capitulo !== 'duelo') return;
  void G.director?.tocar(cenaPracaFim);
}

// §5.6: Aldren e Gorthak nas posições do começo, vida cheia, e o duelo (que sempre termina). O retorno é o começo dele: cair no duelo, ou
// continuar um jogo salvo nele, recomeça a luta. O Gorthak da luta é um inimigo; o NPC da cena da Praça, se veio dela, sai.
function entrarNoDuelo() {
  desfazerDuelo();
  prepararVila(FASE.praca, { gorthak: false });
  G.objetivo?.limpar();
  G.gatilhos?.remover('praca');
  npcPorId('gorthak')?.dispose();
  colocarAldren(INICIO_DUELO.aldren);
  definirRetorno({ reino: 'valdoria', ...INICIO_DUELO.aldren });
  G.player?.recuperar?.();
  const { x, z, yaw } = INICIO_DUELO.gorthak;
  const gorthak = spawn('gorthak', x, z, yaw, SEMENTE_GORTHAK);
  const duelo = new Duelo({ x: PRACA.x, z: PRACA.z });
  G.duelo = duelo;
  duelo.iniciar(gorthak);
  duelo.terminou.then(() => aoTerminarODuelo(duelo));
}

// Até a Tarefa 18 trazer o Limbo de verdade: Aldren se levanta da queda e a tela clareia, para o jogo não ficar preso no preto do fim da Praça.
function entrarNoLimboProvisorio() {
  G.player?.an?.clearOvr?.();
  void G.palco?.clarear?.(1.5);
}

// Todo capítulo avisa `capitulo {id}` ao entrar; sem progresso (campo de treino) não há capítulo nenhum.
function capitulo(id, corpo) {
  return {
    id,
    entrar(continuando = false) {
      if (!G.prog) return undefined;
      G.events?.emit('capitulo', { id });
      return corpo(continuando);
    },
  };
}

export const CAPITULOS = {
  ponte: capitulo('ponte', entrarNaPonte),
  praca: capitulo('praca', entrarNaPraca),
  duelo: capitulo('duelo', entrarNoDuelo),
  limbo: capitulo('limbo', entrarNoLimboProvisorio),        // Tarefa 18
  vale: capitulo('vale', () => {}),          // Tarefa 19
  livre: capitulo('livre', () => {}),        // Tarefa 20
};

// Chama o entrar() do capítulo sem nunca lançar (um erro aqui não pode derrubar a troca nem a cena que a pediu); devolve uma promessa que não rejeita.
function chamarEntrar(id, continuando) {
  const falhou = (e) => console.error(`[prologo] o capítulo "${id}" lançou ao entrar:`, e);
  try { return Promise.resolve(CAPITULOS[id].entrar(continuando)).catch(falhou); } catch (e) { falhou(e); return Promise.resolve(); }
}

// A troca de capítulo da história: muda o capítulo do progresso, entra nele e grava (depois de entrar, para o jogo salvo já levar o que o
// capítulo definiu: retorno, objetivo). Devolve false se não há progresso ou o capítulo não existe; senão a promessa da entrada.
export function irParaCapitulo(id) {
  const prog = G.prog;
  if (!prog || !CAPITULOS_VALIDOS.includes(id)) return false;
  prog.capitulo = id;
  const entrada = chamarEntrar(id, false);
  gravar('capitulo');
  return entrada;
}
