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
// O Limbo (§8.3) nasce da tela preta do fim da Praça: a mesa, a Morte e o corvo esperam, e a 6 m da mesa o pacto começa (gatilho de área, como a Praça).
// O `fim` do pacto guarda tudo (pacto, Lanterna, Marca, poder) e leva ao Vale, a tela ainda preta, por qualquer caminho: terminado, pulado ou com erro.
//
// Vale-Claro (§8.4): a cena de Tobias começa sozinha ao entrar; depois Hilda (a espada), a primeira Vela na janela de Aveline (que abre o mundo livre) e o
// Padre Anselmo, que é opcional. Quem já falou com quem fica nas flags `tobiasFalou`, `hildaFalou` e `anselmoFalou`: o Continuar monta tudo a partir delas.
//
// A Praça nasce de um gatilho de área (src/logica/gatilhos.js): a 30 m do centro a cena começa. Pular a cena, perdê-la por um erro ou
// fechar o jogo no meio levam ao mesmo lugar: o `fim` da cena sempre passa ao capítulo seguinte, com tudo posto. O duelo (src/historia/duelo.js)
// sempre termina, e quando termina a cena final da Praça toca e leva ao Limbo.
//
// Convenções de lugar: o centro da praça é o marcador `praca`; os pontos de câmera abaixo são relativos a ele (x leste, z SUL, y para cima;
// o NORTE é −z, de onde Aldren chega pela ponte). O personagem olha para +Z: yaw 0 = para o sul.
import * as THREE from 'three';
import { G } from '../state.js';
import { Npc } from '../logica/npcs.js';
import { spawn } from '../enemies/index.js';
import { marcador } from '../logica/lugares.js';
import { definirRetorno } from '../logica/morte.js';
import { atmosferaDe, trocarReino } from '../logica/reinos.js';
import { CAPITULOS_VALIDOS, novoProgresso, ganharMemoria } from '../logica/progresso.js';
import { registrarVela } from '../logica/velas.js';
import { mulberry32 } from '../util.js';
import { FALAS, CARTOES, MEMORIAS } from './falas.js';
import { Duelo } from './duelo.js';

const PONTE = marcador('ponte'), PRACA = marcador('praca'), ESTACA = marcador('estaca'), CAPELA = marcador('capela'), JANELA = marcador('janelaAveline');
const FORJA = marcador('forja'), BECO = marcador('tobiasEsconderijo'), ARVORE = marcador('arvoreMorta');

export const GATILHO_PRACA = 30;     // m do centro da praça: daqui a cena da Praça começa (decisão 5 do plano)

// A hora do dia de cada trecho: `G.phase` é o ângulo do sol (2,55 tarde, 3,12 pôr do sol, 0,06 nascer do sol, 0,6 manhã). O jogo não tem ciclo
// de dia correndo: cada capítulo escolhe a sua, e quem entra nele (inclusive o Continuar) ajusta a luz.
export const FASE = Object.freeze({ ponte: 2.85, praca: 2.95, vale: 0.3 });

// Poses que os capítulos pedem aos NPCs (`Npc.pose`). O corpo que não souber uma delas fica em pé: o prólogo roda igual, sem o gesto.
export const POSES = Object.freeze({ cabecaBaixa: 'cabecaBaixa', amarrada: 'amarrada', ler: 'ler', falar: 'falar', forjar: 'forjar', entregar: 'entregar' });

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
  hilda: Object.freeze({ id: 'hilda', texto: 'Leve a espada partida a Hilda', alvo: Object.freeze({ reino: 'valdoria', x: FORJA.x, z: FORJA.z }) }),
  vela: Object.freeze({ id: 'vela', texto: 'Acenda a vela na janela de Aveline', alvo: Object.freeze({ reino: 'valdoria', x: JANELA.x, z: JANELA.z }) }),
  eremita: Object.freeze({ id: 'eremita', texto: 'Encontre o Eremita na Árvore Morta', alvo: Object.freeze({ reino: 'valdoria', x: ARVORE.x, z: ARVORE.z }) }),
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
      p.retorno = { reino: 'limbo', ...CHEGADA_LIMBO };                                    // a 40 m da mesa, de frente para ela (a mesa fica em (0, 0))
      break;
    case 'vale':
      depoisDoPacto();
      p.flags.espadaPartida = true;                                                        // Hilda ainda não a refez
      p.retorno = { reino: 'valdoria', ...CHEGADA_VALE };                                  // acordou na praça, de frente para a estaca queimada
      break;
    case 'livre':
      depoisDoPacto();
      p.marca = 0;                                                                         // a primeira Vela e a primeira Memória apagaram a runa
      p.velas = ['janelaAveline']; p.ultimaVela = 'janelaAveline';
      p.elixires = { n: 3, max: 3 };
      p.memorias = ['fita_azul'];
      Object.assign(p.flags, { tobiasFalou: true, hildaFalou: true });                    // Tobias e Hilda já ficaram para trás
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

// ---------- o Limbo e o pacto (§8.3) ----------

const MESA = marcador('mesa'), MORTE = marcador('morte');
export const GATILHO_MESA = 6;                                      // m da mesa: daqui o pacto começa (decisão 5 do plano)
const CHEGADA_LIMBO = Object.freeze({ x: 0, z: 40, yaw: Math.PI });  // a 40 m da mesa, de frente para ela (o Limbo é plano: dá para ver tudo)
const CHEGADA_VALE = Object.freeze({ x: PRACA.x, z: PRACA.z - 4.5, yaw: 0 });   // acorda na praça, de frente para a estaca queimada

// Onde cada um fica no pacto (mesmo mapa da cena: x leste, z SUL, a mesa em MESA). Aldren para do lado de cá da mesa, de frente para a Morte (norte), e não
// se senta. A Morte fica no marcador dela durante a conversa; no toque ela dá a volta pela oeste (longe da cadeira) e para ao lado dele, de frente para a mão.
export const PACTO = Object.freeze({
  aldren: Object.freeze({ x: MESA.x, z: MESA.z + 1.7, yaw: Math.PI }),
  morte: Object.freeze({ x: MORTE.x, z: MORTE.z, yaw: MORTE.yaw }),
  toque: Object.freeze({ x: MESA.x - 0.95, z: MESA.z + 1.5, yaw: Math.PI / 2 }),
  rota: Object.freeze([Object.freeze({ x: MESA.x - 2.0, z: MESA.z - 1.0 }), Object.freeze({ x: MESA.x - 2.1, z: MESA.z + 1.0 })]),
});

// Os planos do pacto, em metros a partir da mesa (x leste, y acima do chão, z sul), no formato de PLANOS (`pos` da câmera, `alvo` = o foco). `fases`: onde
// a Morte está quando o plano vale ('mesa' = no marcador dela; 'toque' = ao lado de Aldren): é com isso que os testes confirmam que ninguém tapa o foco.
export const PLANOS_PACTO = Object.freeze({
  aberto: { fases: ['mesa'], pos: [2.2, 1.6, 3.2], alvo: [0, 1.6, -3.5] },                  // a Morte e o corvo ao fundo, a mesa no meio, Aldren no canto do quadro
  morte: { fases: ['mesa'], pos: [0.9, 1.6, -0.9], alvo: [0, 1.7, -3.5] },                  // a Morte, do lado de Aldren da mesa
  morteFechado: { fases: ['mesa'], pos: [0.6, 1.75, -1.7], alvo: [0, 1.75, -3.5] },         // o rosto dela, com o corvo no ombro
  aldren: { fases: ['mesa'], pos: [-0.9, 1.7, -0.2], alvo: [0, 1.65, 1.7] },                // Aldren, visto do lado da Morte
  aldrenFechado: { fases: ['mesa'], pos: [-0.8, 1.7, 0.3], alvo: [0, 1.65, 1.7] },          // o rosto dele
  caminhada: { fases: ['mesa', 'toque'], pos: [3.4, 2.0, 3.8], alvo: [-1.0, 1.2, -0.4] },   // de longe: a Morte dá a volta pela mesa
  mao: { fases: ['toque'], pos: [0.9, 1.5, 0.15], alvo: [-0.3, 1.1, 1.3] },                 // a mão esquerda de Aldren, onde as runas surgem
  chama: { fases: ['toque'], pos: [1.5, 1.55, -0.4], alvo: [-0.3, 1.2, 1.3] },              // a chama pequena e quente na mão, com o rosto dele (e a Morte) no quadro
  runas: { fases: ['toque'], pos: [1.7, 2.5, -0.8], alvo: [-0.3, 1.35, 1.3] },              // de cima e de longe o bastante: as sete runas na mão, a chama e o rosto dele
  corvo: { fases: ['toque'], pos: [-0.4, 1.7, -0.95], alvo: [-0.85, 1.6, 1.3] },            // o corvo deixa o ombro dela e voa para a chama
  final: { fases: ['toque'], pos: [1.2, 1.6, -1.0], alvo: [-0.1, 1.5, 1.7] },               // Aldren com o corvo e a chama (e a Morte ao lado): "Ele vai com você"
});

// Que plano vai com cada uma das 18 falas de FALAS.pacto: a Morte e Aldren se alternam, e o toque (entre as falas 14 e 15) tem os planos dele.
export const PLANO_DA_FALA = Object.freeze([
  'aberto', 'aldren', 'morte', 'morteFechado', 'aldren', 'morte', 'aldrenFechado', 'morte', 'morteFechado', 'aldren', 'morte', 'aldrenFechado', 'morte', 'aldrenFechado', 'morteFechado',
  'chama', 'runas', 'final',
]);

const cameraDaMesa = ({ pos, alvo, dur = 0 }) => {
  const ao = ([dx, dy, dz]) => { const x = MESA.x + dx, z = MESA.z + dz; return { x, y: alturaEm(x, z) + dy, z }; };
  const p = ao(pos);
  return { pos: p, alvo: enquadrar(p, ao(alvo)), dur };
};

const _v = new THREE.Vector3();

// A mão esquerda de Aldren, um pouco à frente do corpo (a frente é (sin, cos) e a esquerda dele, (cos, −sin): a direita é −X com yaw 0).
function maoEsquerda(saida) {
  const p = G.player;
  if (!p) return false;
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
  saida.x = p.pos.x + s * 0.4 + c * 0.3; saida.z = p.pos.z + c * 0.4 - s * 0.3; saida.y = p.pos.y + 1.1;
  return true;
}
// O ombro esquerdo dele: onde Silêncio pousa.
function ombroEsquerdo(saida) {
  const p = G.player;
  if (!p) return false;
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
  saida.x = p.pos.x + c * 0.28 - s * 0.05; saida.z = p.pos.z - s * 0.28 - c * 0.05; saida.y = p.pos.y + 1.65;
  return true;
}
// O ombro da Morte, no corpo dela (ponto `pouso`).
function ombroDaMorte(saida) {
  const morte = npcPorId('morte');
  const q = morte && morte.corpo && typeof morte.corpo.ponto === 'function' ? morte.corpo.ponto('pouso', _v) : null;
  if (!q) return false;
  saida.x = q.x; saida.y = q.y; saida.z = q.z;
  return true;
}
// A chama da Lanterna, onde ela está; sem chama à vista, a mão de Aldren, que a segura.
function chamaDaLanterna(saida) {
  const s = G.lanterna && G.lanterna.sprite;
  if (!s || !s.visible) return maoEsquerda(saida);
  saida.x = s.position.x; saida.y = s.position.y; saida.z = s.position.z;
  return true;
}

// Silêncio, o corvo da Morte, vai com Aldren depois do pacto: no ombro esquerdo dele, de onde olha. Só existe com a Lanterna; uma vez só por reino
// (a troca de reino descarta os NPCs: quem entra num capítulo depois do pacto o chama de novo). Devolve o NPC, ou null sem Lanterna ou sem Aldren.
export function garantirSilencio() {
  const p = G.player;
  if (!G.prog?.flags?.lanterna || !p) return null;
  let corvo = npcPorId('silencio');
  if (!corvo) {
    corvo = new Npc({ id: 'silencio', modelo: 'silencio', x: p.pos.x, z: p.pos.z, yaw: p.yaw });
    corvo.olharAuto = false;
  }
  corvo.pose('observar');
  corvo.acompanhar(ombroEsquerdo, { suave: 4 });
  return corvo;
}

// O pacto (§8.3), do primeiro corte ao último cartão. Aldren não se senta. No toque a Morte dá a volta pela mesa, as sete runas surgem e a Lanterna acende
// na mão esquerda dele; o corvo salta do ombro dela para a chama. Os dois cartões (a Marca e o Passo da Morte) vêm depois da última fala, e a tela escurece.
// O `fim` serve ao fim normal, ao Pular cena e ao erro: guarda tudo e leva ao Vale, com a tela ainda preta.
export const cenaPacto = {
  id: 'pacto',
  async rodar(d) {
    const morte = npcPorId('morte'), corvo = npcPorId('silencio');
    G.objetivo?.limpar();
    d.faixas(true);
    if (morte) await d.olhar(morte, G.player.pos);                  // o alvo é guardado por referência: ela acompanha Aldren com os olhos
    let anterior = null;
    const dizer = async (i) => {
      const [quem, texto] = FALAS.pacto[i];
      if (morte) await d.pose(morte, quem === 'Morte' ? POSES.falar : 'parado');
      if (PLANO_DA_FALA[i] !== anterior) await d.cam(cameraDaMesa(PLANOS_PACTO[PLANO_DA_FALA[i]]));
      anterior = PLANO_DA_FALA[i];
      if (i === 0) colocarAldren(PACTO.aldren);                     // o primeiro corte esconde o salto até a mesa
      await d.fala(quem, texto);
    };
    for (let i = 0; i <= 14; i++) await dizer(i);

    // o toque: a Morte vem até Aldren, pela oeste
    if (morte) {
      await d.pose(morte, 'parado');
      await d.cam(cameraDaMesa(PLANOS_PACTO.caminhada));
      anterior = 'caminhada';
      for (const q of PACTO.rota) await d.mover(morte, q.x, q.z);
      await d.mover(morte, PACTO.toque.x, PACTO.toque.z);
      const mao = { x: 0, y: 0, z: 0 };
      maoEsquerda(mao);
      await d.olhar(morte, { x: mao.x, z: mao.z });
    }
    await d.cam(cameraDaMesa(PLANOS_PACTO.mao));
    anterior = 'mao';
    await d.espera(0.8);
    som('runas', PACTO.aldren);                                     // as sete runas negras surgem na mão
    G.lanterna?.fixar(maoEsquerda);                                 // a chama pequena e quente nasce nela
    G.lanterna?.acender(true);
    await d.espera(1.6);
    await dizer(15);
    await dizer(16);

    // Silêncio salta do ombro dela para a chama e olha o cavaleiro
    if (corvo) {
      await d.cam(cameraDaMesa(PLANOS_PACTO.corvo));
      anterior = 'corvo';
      corvo.olhar(G.player.pos);
      corvo.acompanhar(chamaDaLanterna, { suave: 4 });
      await Promise.race([d.esperaAte(() => corvo.chegou), d.espera(6)]);
      await d.espera(0.4);
    }
    await dizer(17);
    await d.espera(1);
    await d.cartao('habilidade', CARTOES.marca);
    await d.cartao('habilidade', CARTOES.passo);
    await d.escurecer(1.5);
  },
  fim(d) {
    d.faixas(false);
    d.escurecer(0);                                                 // a tela fica preta: quem entra no Vale clareia dela
    const prog = G.prog;
    if (prog) {
      const poderNovo = !prog.poderes.includes('sombra');
      Object.assign(prog.flags, { pacto: true, lanterna: true });
      prog.marca = 1; prog.mortes = 1;
      if (poderNovo) prog.poderes = [...prog.poderes, 'sombra'];
      G.player?.aplicarProgresso?.(prog);                           // o Passo da Morte (tecla C) já vale para o cavaleiro
      if (poderNovo) G.events?.emit('poder:novo', { id: 'sombra' });
    }
    G.lanterna?.fixar(null);
    G.lanterna?.acender(true);
    G.objetivo?.limpar();
    definirRetorno({ reino: 'valdoria', ...CHEGADA_VALE });
    irParaCapitulo('vale');
  },
};

// ---------- Vale-Claro, depois (§8.4) ----------

// Onde Tobias para ao chegar correndo: a 1,4 m de Aldren (caído), ao norte e um pouco a leste, de onde ele vem (o beco fica a nordeste da praça).
export const ENCONTRO_TOBIAS = Object.freeze({ x: PRACA.x + 0.65, z: PRACA.z - 5.75 });

// Os planos da cena de Tobias, no formato de PLANOS (`pos` da câmera e `alvo` = o foco, em metros a partir do centro da praça). `fases`: em que estado
// está Aldren quando o plano vale ('caido' = no chão, de costas; 'de-pe' = já levantado); é com isso que os testes confirmam que ninguém tapa o foco.
export const PLANOS_TOBIAS = Object.freeze({
  corre: { fases: ['caido'], pos: [-4.5, 1.3, 2.0], alvo: [2.5, 1.0, -9.0] },               // o beco lá longe, a estaca queimada ao lado e Aldren caído no chão: Tobias vem correndo
  tobias: { fases: ['caido', 'de-pe'], pos: [2.4, 1.2, -3.6], alvo: [0.65, 1.1, -5.75] },   // Tobias, de frente (ele olha para o sul); Aldren fica atrás da câmera
  aldren: { fases: ['de-pe'], pos: [2.6, 1.7, -4.2], alvo: [0, 1.65, -4.5] },               // Aldren, do lado de Tobias
  fita: { fases: ['de-pe'], pos: [1.9, 1.5, -3.6], alvo: [0.35, 1.15, -5.1] },              // a mão de Tobias com a fita, entre os dois
});

// Que plano vai com cada uma das 4 falas de FALAS.vale_tobias.
export const PLANO_DE_TOBIAS = Object.freeze(['tobias', 'aldren', 'tobias', 'fita']);

// Os dois planos de uma conversa em pé, calculados com a posição de verdade dos dois (a cena de Hilda e a de Anselmo acontecem onde Aldren estiver):
// `npc` = o rosto do outro, por cima do ombro de Aldren; `aldren` = o rosto de Aldren, do lado do outro. A câmera fica do lado da praça (o lado aberto: as
// casas e a capela ficam do outro), a 1,5 m ou mais do rosto que filma, e ninguém tapa o foco. Cortes secos (dur 0). `npc` e `aldren` são { x, z } (o NPC
// também tem `yaw`, que só vale se os dois estiverem no mesmo ponto).
export function planosDoDialogo(npc, aldren) {
  let ux = aldren.x - npc.x, uz = aldren.z - npc.z;                   // u: do NPC para Aldren
  const d = Math.hypot(ux, uz);
  if (d < 0.3) { ux = Math.sin(npc.yaw ?? 0); uz = Math.cos(npc.yaw ?? 0); } else { ux /= d; uz /= d; }
  let px = -uz, pz = ux;                                              // p: de lado
  if (px * (PRACA.x - npc.x) + pz * (PRACA.z - npc.z) < 0) { px = -px; pz = -pz; }
  const em = (x, z, dy) => ({ x, y: alturaEm(x, z) + dy, z });
  const camNpc = em(npc.x + ux * 2.0 + px * 1.7, npc.z + uz * 2.0 + pz * 1.7, 1.55);
  const camAldren = em(aldren.x - ux * 0.9 + px * 1.8, aldren.z - uz * 0.9 + pz * 1.8, 1.65);
  return {
    npc: { pos: camNpc, alvo: enquadrar(camNpc, em(npc.x, npc.z, 1.5)), dur: 0 },
    aldren: { pos: camAldren, alvo: enquadrar(camAldren, em(aldren.x, aldren.z, 1.6)), dur: 0 },
  };
}

// O cartão de uma Memória (palco.cartao 'memoria'): "Memória N — título", o trecho da cena e o primeiro verso da canção. N é a posição dela na lista de Memórias
// (a próxima, se ainda não entrou).
export function cartaoDaMemoria(id) {
  const m = MEMORIAS[id];
  const lista = G.prog?.memorias ?? [];
  const i = lista.indexOf(id);
  const n = i >= 0 ? i + 1 : lista.length + 1;
  return { titulo: `Memória ${n} — ${m.titulo}`, texto: `${m.texto}\n\n${m.verso[0]}` };
}

// Aldren de pé, sem passar por nenhuma animação (a pose de caído sai); com `yaw`, já virado para lá.
function acordarAldren(yaw) {
  const p = G.player;
  if (!p) return;
  p.state = 'free'; p.stT = 0; p.m = null;
  p.an?.clearOvr?.();
  if (Number.isFinite(yaw)) p.teleport(p.pos.x, p.pos.z, yaw);
}
const virarAldrenPara = (alvo) => { const p = G.player; if (p && alvo) p.teleport(p.pos.x, p.pos.z, Math.atan2(alvo.x - p.pos.x, alvo.z - p.pos.z)); };
const ondeEsta = (n, m) => (n ? { x: n.pos.x, z: n.pos.z, yaw: n.yaw } : { x: m.x, z: m.z, yaw: m.yaw ?? 0 });
// Quem terminou de conversar volta ao que fazia: olha para a frente do posto dele (um ponto a 5 m de onde o marcador aponta) e o corpo se vira devagar.
const postoDe = (m) => ({ x: m.x + Math.sin(m.yaw ?? 0) * 5, z: m.z + Math.cos(m.yaw ?? 0) * 5 });

// Tobias chega correndo, com Aldren caído no chão da praça. A fita azul é a primeira Memória: a runa do duelo se apaga e o objetivo é levar a espada a Hilda.
// O `fim` serve ao fim normal, ao Pular cena e ao erro: Aldren de pé, a Memória guardada, Tobias de volta ao beco (ele fica por ali, e quem fala com ele de novo ouve a última fala).
export const cenaTobias = {
  id: 'vale_tobias',
  async rodar(d) {
    const tobias = npcPorId('tobias');
    d.faixas(true);
    await d.cam(camera(PLANOS_TOBIAS.corre));
    if (tobias) {
      tobias.olharAuto = false;
      await d.mover(tobias, ENCONTRO_TOBIAS.x, ENCONTRO_TOBIAS.z, { correr: true });
      await d.olhar(tobias, G.player.pos);                              // o alvo é guardado por referência: ele acompanha Aldren com os olhos
    }
    await d.espera(0.6);
    let anterior = null;
    for (let i = 0; i < FALAS.vale_tobias.length; i++) {
      const plano = PLANO_DE_TOBIAS[i];
      if (plano !== anterior) await d.cam(camera(PLANOS_TOBIAS[plano]));
      anterior = plano;
      if (i === 1) acordarAldren(Math.atan2(ENCONTRO_TOBIAS.x - G.player.pos.x, ENCONTRO_TOBIAS.z - G.player.pos.z));   // o corte para ele esconde o levantar
      if (i === 3 && tobias) await d.pose(tobias, POSES.entregar);
      await d.fala(...FALAS.vale_tobias[i]);
    }
    await d.cartao('memoria', cartaoDaMemoria('fita_azul'));
  },
  fim(d) {
    d.faixas(false);
    acordarAldren();
    const prog = G.prog;
    if (prog) {
      prog.flags.tobiasFalou = true;
      const r = ganharMemoria(prog, 'fita_azul');                       // a Memória apaga uma runa (uma vez só)
      if (r.nova) G.events?.emit('memoria', { id: 'fita_azul', n: prog.memorias.length });
    }
    const tobias = npcPorId('tobias');
    if (tobias) {
      tobias.olharAuto = true;
      d.olhar(tobias, null);
      d.pose(tobias, 'parado');
      d.mover(tobias, BECO.x, BECO.z);
    }
    G.objetivo?.definir(OBJETIVOS.hilda);
    gravar('etapa');
  },
};

// Hilda refaz a lâmina diante dele (§8.4): ela fala, o martelo toca e a espada volta inteira. O `fim` desfaz a espada partida do mesmo jeito se a cena for pulada.
export const cenaHilda = {
  id: 'vale_hilda',
  async rodar(d) {
    const hilda = npcPorId('hilda');
    d.faixas(true);
    if (hilda) { await d.olhar(hilda, G.player.pos); virarAldrenPara(hilda.pos); }
    await d.cam(planosDoDialogo(ondeEsta(hilda, FORJA), G.player.pos).npc);
    if (hilda) await d.pose(hilda, POSES.falar);
    await d.fala(...FALAS.vale_hilda[0]);
    if (hilda) { await d.pose(hilda, POSES.forjar); som('forja', hilda.pos); }
    await d.espera(3.5);                                                // o martelo refaz a lâmina
  },
  fim(d) {
    d.faixas(false);
    const prog = G.prog;
    const estavaPartida = prog?.flags.espadaPartida === true;
    if (prog) { prog.flags.espadaPartida = false; prog.flags.hildaFalou = true; }
    if (G.player) G.player.danoMul = 1;
    if (estavaPartida) G.events?.emit('arma:reforjada', { id: 'espada' });
    const hilda = npcPorId('hilda');
    if (hilda) { d.pose(hilda, POSES.forjar); d.olhar(hilda, postoDe(FORJA)); }
    G.objetivo?.definir(OBJETIVOS.vela);
    gravar('etapa');
  },
};

// O Padre Anselmo (opcional): a troca inteira na primeira vez. Não mexe em objetivo, em runa nem em capítulo.
export const cenaAnselmo = {
  id: 'vale_anselmo',
  async rodar(d) {
    const anselmo = npcPorId('anselmo');
    d.faixas(true);
    if (anselmo) { await d.olhar(anselmo, G.player.pos); virarAldrenPara(anselmo.pos); }
    const planos = planosDoDialogo(ondeEsta(anselmo, CAPELA), G.player.pos);
    for (const [quem, texto] of FALAS.vale_anselmo) {
      await d.cam(quem === 'Aldren' ? planos.aldren : planos.npc);
      if (anselmo) await d.pose(anselmo, quem === 'Aldren' ? 'parado' : POSES.falar);
      await d.fala(quem, texto);
    }
  },
  fim(d) {
    d.faixas(false);
    if (G.prog) G.prog.flags.anselmoFalou = true;
    const anselmo = npcPorId('anselmo');
    if (anselmo) { d.pose(anselmo, POSES.cabecaBaixa); d.olhar(anselmo, postoDe(CAPELA)); }
  },
};

// Falar de novo com quem já falou: só a última fala dele, sem câmera nem faixas (nada novo é inventado).
const repetir = (id, [quem, texto]) => ({ id, async rodar(d) { await d.fala(quem, texto); } });
const REPETE_TOBIAS = repetir('vale_tobias_de_novo', FALAS.vale_tobias.at(-1));
const REPETE_HILDA = repetir('vale_hilda_de_novo', FALAS.vale_hilda.at(-1));
const REPETE_ANSELMO = repetir('vale_anselmo_de_novo', FALAS.vale_anselmo[2]);        // "Para quem?": a última fala dele (a seguinte é de Aldren)

// A primeira Vela libera os três frascos: um cartão de habilidade, como os do pacto.
export const cenaElixires = {
  id: 'elixires',
  async rodar(d) { await d.cartao('habilidade', CARTOES.elixires); },
};

const RAIO_DA_CONVERSA = 2;       // m do NPC: daqui o [E] "Falar com …" aparece

// O ponto [E] de um NPC: acompanha o NPC onde ele estiver (Tobias volta andando ao beco).
function pontoDeConversa(npc, rotulo, { pode, cena }) {
  G.interacao.registrar({
    id: `falar:${npc.id}`,
    get x() { return npc.pos.x; },
    get z() { return npc.pos.z; },
    raio: RAIO_DA_CONVERSA,
    texto: `Falar com ${rotulo}`,
    pode,
    usar: () => G.director?.tocar(cena()),
  });
}

// O que Aldren deve fazer agora em Vale-Claro, pelas flags (o jogo salvo guarda só o id do objetivo; o capítulo monta o resto): nada antes de Tobias falar
// (a cena dele define o próximo), Hilda, a Vela da janela, e depois o Eremita.
function objetivoDoVale() {
  const prog = G.prog;
  if (!prog.flags.tobiasFalou) return null;
  if (!prog.flags.hildaFalou) return OBJETIVOS.hilda;
  if (!prog.velas.includes(JANELA.id)) return OBJETIVOS.vela;
  return OBJETIVOS.eremita;
}

// A gente de Vale-Claro, sem a multidão da praça nem soldados: Tobias no beco, Hilda na forja e o Padre Anselmo na porta da capela, a Vela da janela de
// Aveline e os pontos [E]. Serve ao capítulo do Vale e ao livre (os dois acontecem no mesmo lugar) e pode rodar de novo sem duplicar nada.
function montarValeClaro() {
  const prog = G.prog;
  if (!prog || !G.player) return;
  const criar = (id, modelo, m, pose, olharAuto) => {
    let n = npcPorId(id);
    if (!n) {
      n = new Npc({ id, modelo, x: m.x, z: m.z, yaw: m.yaw ?? 0 });
      n.olharAuto = olharAuto;
      n.pose(pose);
    }
    return n;
  };
  const tobias = criar('tobias', 'tobias', BECO, 'parado', !!prog.flags.tobiasFalou);   // antes da cena ele não olha para ninguém: a cena o põe a correr
  const hilda = criar('hilda', 'hilda', FORJA, POSES.forjar, false);
  const anselmo = criar('anselmo', 'anselmo', CAPELA, POSES.cabecaBaixa, false);
  if (prog.flags.lanterna) G.lanterna?.acender(true);
  if (G.interacao) {
    pontoDeConversa(tobias, 'Tobias', { pode: () => !!G.prog?.flags?.tobiasFalou, cena: () => REPETE_TOBIAS });
    pontoDeConversa(hilda, 'Hilda', { pode: () => !!G.prog?.flags?.tobiasFalou, cena: () => (G.prog?.flags?.hildaFalou ? REPETE_HILDA : cenaHilda) });
    pontoDeConversa(anselmo, 'Padre Anselmo', { pode: () => true, cena: () => (G.prog?.flags?.anselmoFalou ? REPETE_ANSELMO : cenaAnselmo) });
    registrarVela(JANELA, { pode: () => !!G.prog?.flags?.hildaFalou });
  }
  const o = objetivoDoVale();
  if (o) G.objetivo?.definir(o); else G.objetivo?.limpar();
  ouvirVelas();
}

// A primeira Vela de todas (a da janela de Aveline) abre o mundo livre: o capítulo muda ANTES de o jogo salvar (a Vela avisa antes de gravar), e o cartão dos
// três Elixires vem a seguir. Um ouvinte só por barramento de avisos.
const ouvindoVelas = new WeakSet();
function ouvirVelas() {
  const e = G.events;
  if (!e || ouvindoVelas.has(e)) return;
  ouvindoVelas.add(e);
  e.on('vela:acesa', ({ id, primeira }) => {
    if (id !== JANELA.id || !primeira || G.prog?.capitulo !== 'vale') return;
    irParaCapitulo('livre');
    void G.director?.tocar(cenaElixires);
  });
}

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

// §8.3: o Limbo, depois do preto do fim da Praça. A queda acabou: Aldren se levanta, cheio de vida, a 40 m da mesa e de frente para ela, com controle livre.
// A Morte espera de pé no marcador dela, com o corvo no ombro; ao chegar a 6 m da mesa o pacto começa. A troca de reino não escurece (a tela já está preta)
// e a tela clareia devagar quando o Limbo está de pé, mesmo que a troca falhe (o erro sobe, mas o jogo não fica preso no preto).
async function entrarNoLimbo(continuando) {
  const prog = G.prog;
  const p = G.player;
  if (p) {
    p.an?.clearOvr?.();                                             // a pose de caído sai
    p.state = 'free'; p.stT = 0; p.m = null;
    p.recuperar?.();
  }
  const volta = continuando && prog.retorno && prog.retorno.reino === 'limbo';   // continuar o jogo: Aldren já está onde o arquivo o deixou
  const chegada = volta ? prog.retorno : CHEGADA_LIMBO;
  if (!volta) definirRetorno({ reino: 'limbo', ...CHEGADA_LIMBO });          // antes de qualquer espera: cair daqui em diante recomeça aqui
  try {
    if (G.world?.id !== 'limbo') await trocarReino('limbo', chegada, { semFade: true });
    else if (!volta) colocarAldren(CHEGADA_LIMBO);
    montarLimbo();
  } finally {
    await G.palco?.clarear?.(1.5);
  }
}

// A Morte de pé no marcador dela, de frente para Aldren, com Silêncio no ombro; o objetivo e o gatilho do pacto. Pode rodar de novo sem duplicar nada.
function montarLimbo() {
  garantirNpc('morte', { modelo: 'morte', ...PACTO.morte }, 'parado');
  const morte = npcPorId('morte');
  morte.olharAuto = false;
  if (G.player) morte.olhar(G.player.pos);
  garantirNpc('silencio', { modelo: 'silencio', x: PACTO.morte.x, z: PACTO.morte.z, yaw: PACTO.morte.yaw }, 'parado');
  npcPorId('silencio').acompanhar(ombroDaMorte);                    // pousado no ombro dela, no ar
  G.objetivo?.definir({ id: 'mesa', texto: 'Aproxime-se da mesa', alvo: { reino: 'limbo', x: MESA.x, z: MESA.z } });
  G.gatilhos?.registrar({ id: 'pacto', x: MESA.x, z: MESA.z, raio: GATILHO_MESA, usar: aoChegarNaMesa });
}

function aoChegarNaMesa() {
  if (G.director?.ativo) return false;                              // outra cena está tocando: o gatilho espera e dispara quando ela acabar
  void G.director?.tocar(cenaPacto);
  return undefined;
}

// Um capítulo que começa uma cena ao entrar pode ser chamado de dentro do `fim` de outra (o pacto leva ao Vale por ali): o Diretor ainda a considera ativa e
// ignoraria a nova. Espera um turno (o `fim` e o resto do `tocar` são síncronos) antes de pedir; sem isso Aldren ficaria caído para sempre.
async function tocarLogo(cena) {
  for (let i = 0; i < 4 && G.director?.ativo; i++) await Promise.resolve();
  return G.director?.tocar(cena);
}

// §8.4: Aldren acorda caído na praça, de manhã cedo e sem chuva, com Silêncio no ombro; a tela clareia e Tobias vem correndo (cenaTobias). Vindo do pacto o
// mundo é o do Limbo e a troca não escurece (a tela já está preta). Continuando um jogo salvo, Aldren já está onde o arquivo o deixou: quem já falou com Tobias
// não o vê de novo (as flags mandam), e quem ainda não recomeça a cena do chão.
async function entrarNoVale(continuando) {
  const prog = G.prog;
  const volta = continuando && prog.retorno && prog.retorno.reino === 'valdoria';
  try {
    if (G.world?.id !== 'valdoria') await trocarReino('valdoria', volta ? prog.retorno : CHEGADA_VALE, { semFade: true });
    else if (!volta) colocarAldren(CHEGADA_VALE);
    aplicarFase(FASE.vale);
    G.events?.emit('clima', { tipo: 'limpo' });
    garantirSilencio();
    montarValeClaro();
    if (!prog.flags.tobiasFalou) {
      derrubarAldren();
      void tocarLogo(cenaTobias);
    }
  } finally {
    await G.palco?.clarear?.(1.5);
  }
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
  limbo: capitulo('limbo', entrarNoLimbo),
  vale: capitulo('vale', entrarNoVale),
  livre: capitulo('livre', () => { montarValeClaro(); garantirSilencio(); }),        // Tarefa 20 continua daqui: os bandos da Legião e o fim do prólogo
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
