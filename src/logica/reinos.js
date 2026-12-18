// Troca de reino (desenho §5.10): o mundo de um reino nasce de `REINOS[id]` e some inteiro quando o cavaleiro sai dele.
//   trocarReino(id, chegada, { semFade })  a troca de verdade: escurece a tela, troca, grava (motivo 'reino'), espera as texturas, clareia
//   mudarReino(id, chegada)                o miolo síncrono, sem tela nem gravação (a morte e o começo de um jogo já têm a tela coberta)
//   garantirReino(id, ponto)               o começo de um jogo e o título: só troca se o mundo carregado é outro
// Sequência (§5.10): 1 escurece; 2 limpa NPCs, inimigos, interações e a Sombra do reino que sai; 3 `world.dispose()`, os Lugares do reino que
// sai se reiniciam e nasce o novo `World` (a Valdoria só depois dos achatamentos de lugares.js: o terreno gerado não muda); 4 luz, céu e `preload`
// em volta da chegada; 5 põe Aldren, os Lugares da chegada montam e clareia. Avisa `reino {de, para}` com tudo já no lugar.
// Quem registra pontos de interação (Velas, a mesa do pacto) ou gatilhos de área registra de novo na chegada: a troca limpa todos.
import { G } from '../state.js';
import { World } from '../world.js';
import valdoria, { atmoAt } from '../realms/valdoria.js';
import limbo from '../realms/limbo.js';
import { sincronizarSombra } from './sombra.js';
import { aplicarAchatamentos } from './lugares.js';

// A lista tem de ser a de `REINOS_VALIDOS` (progresso.js): um jogo salvo só pode dizer um destes reinos.
export const REINOS = { valdoria, limbo };
export const DURACAO_DO_FADE = 0.6;        // s de jogo: o palco anda com o laço do jogo, não com o relógio da parede
export const LIMITE_DA_ESPERA_MS = 8000;   // quanto esperar as texturas do reino novo antes de clarear a tela assim mesmo

// O que cria o mundo de verdade e o que prepara o terreno dele. Ficam num objeto para os testes trocarem: o `World` precisa de WebGL.
export const costuras = { novoMundo: (def) => new World(def), achatar: aplicarAchatamentos };

export const reinoConhecido = (id) => typeof id === 'string' && Object.hasOwn(REINOS, id);
const desconhecido = (id) => new Error(`reino desconhecido: "${id}" (os reinos são: ${Object.keys(REINOS).join(', ')})`);
const seguro = (onde, fn) => { try { fn(); } catch (e) { console.error(`[reinos] ${onde} lançou:`, e); } };

export function criarMundo(id) {
  if (!reinoConhecido(id)) throw desconhecido(id);
  if (id === 'valdoria') costuras.achatar();             // o terreno lê os achatamentos ao gerar cada pedaço: têm de entrar antes de o mundo nascer
  return costuras.novoMundo(REINOS[id]);
}

// A atmosfera do reino: a que ele mesmo calcula (`atmo(fase)`), a fixa (`atmoFixed`, como a Feéria) ou o ciclo do dia da Valdoria.
export function atmosferaDe(def, fase = G.phase) {
  return def.atmo ? def.atmo(fase) : (def.atmoFixed ?? atmoAt(fase));
}

// Pede o tema do reino (`def.music`, senão o id). Reino sem tema no áudio fica em silêncio, em vez de manter a música do reino que saiu.
export function tocarMusicaDoReino() {
  const def = G.world && G.world.def;
  if (!def || !G.audio) return;
  try {
    if (G.audio.music(def.music ?? def.id) === false) G.audio.music(null);
  } catch (e) { console.error('[reinos] a música lançou:', e); }
}

function validar(id, chegada) {
  if (!reinoConhecido(id)) throw desconhecido(id);
  if (!chegada || typeof chegada !== 'object' || !Number.isFinite(chegada.x) || !Number.isFinite(chegada.z)) {
    throw new TypeError('troca de reino: a chegada precisa de x e z numéricos');
  }
}

// o reino em que o jogo está: `G.reino` (o que a Sombra e a morte leem) e o que o progresso grava
function marcar(id) {
  G.reino = id;
  if (G.prog) G.prog.reino = id;
}

// o cavaleiro na chegada, com a câmera atrás dele; sem yaw na chegada, ele continua olhando para onde olhava
function posicionar(chegada) {
  const p = G.player;
  if (!p) return;
  p.teleport(chegada.x, chegada.z, Number.isFinite(chegada.yaw) ? chegada.yaw : p.yaw);
  if (G.camRig) G.camRig.snap(p, p.yaw);
}

// Os Lugares montam em volta da chegada já na troca (a mesa do pacto tem de estar montada quando a cena a procura), e não só no próximo quadro.
// No título não: ele não mostra o povoado, e o laço do jogo monta o que for preciso quando o jogo começa.
function montarLugares(chegada) {
  if (G.mode === 'title') return;
  seguro('os Lugares da chegada', () => G.lugares?.update(chegada.x, chegada.z));
}

// Tudo o que é do reino que sai (desenho §5.10, passo 2). Cada parte é isolada: uma que falha não deixa o resto de pé.
function limparReino() {
  const duelo = G.duelo; G.duelo = null;                 // o duelo é do reino que sai (o Gorthak some com ele): primeiro, para desfazer o piso de vida e a barra de chefe com o inimigo ainda de pé
  if (duelo) seguro('o duelo', () => duelo.cancelar());
  G.ajuda = '';
  for (let i = G.npcs.length - 1; i >= 0; i--) { const n = G.npcs[i]; seguro('o dispose de um NPC', () => n.dispose()); }
  G.npcs.length = 0;
  for (let i = G.enemies.length - 1; i >= 0; i--) { const e = G.enemies[i]; seguro('o dispose de um inimigo', () => e.dispose()); }
  G.enemies.length = 0;                                  // G.enemies é o mesmo array de combat.ents
  const sombra = G.sombra; G.sombra = null;
  if (sombra) seguro('o dispose da Sombra', () => sombra.dispose());
  seguro('a interação', () => G.interacao?.limpar());
  seguro('os gatilhos', () => G.gatilhos?.limpar());     // os do reino que sai (a cena da Praça, o pacto): quem precisa de um no reino novo registra na chegada
  seguro('os poderes', () => G.powers?.clear());
  seguro('as flechas', () => G.arrows?.clear());
  G.chefe = null;
  if (G.player) G.player.target = null;
  if (G.camRig) G.camRig.lock = null;
  if (G.combat) G.combat.attackers = 0;                  // o inimigo descartado não devolve a ficha de ataque: sem isto os próximos nunca atacariam
}

// A troca falhou no meio: descarta o mundo meio pronto e refaz o reino de antes, para o jogo não ficar sem chão.
// (Os NPCs e inimigos já se foram: o que se salva é o mundo, a luz e a Sombra.)
function desfazer(meio, idAnterior) {
  if (meio) seguro('o dispose do mundo meio pronto', () => meio.dispose());
  if (!reinoConhecido(idAnterior)) return;
  try {
    G.world = criarMundo(idAnterior);
    G.light.apply(atmosferaDe(REINOS[idAnterior]));
    G.sky.bakeEnv();
    if (G.player) G.world.preload(G.player.pos.x, G.player.pos.z);
    sincronizarSombra();
  } catch (e) {
    console.error('[reinos] não consegui refazer o reino de antes:', e);
  }
}

// Leva o jogo ao reino `id` agora, de forma síncrona: nada de tela escura nem de gravação (quem chama já tem a tela coberta ou não tem jogo).
//   chegada: { x, z, yaw? }. Devolve { de, para } se trocou de reino, ou null se já estava nele (aí só muda o cavaleiro de lugar).
// Valida tudo antes de tocar em qualquer coisa. Se a troca falha no meio, o reino de antes é refeito e o erro sobe.
export function mudarReino(id, chegada) {
  validar(id, chegada);
  if (G.world && G.world.id === id) {                    // já é este o mundo: só muda de lugar
    G.world.preload(chegada.x, chegada.z);
    marcar(id);
    posicionar(chegada);
    montarLugares(chegada);                              // monta o que ficou perto da chegada e solta o que ficou longe
    return null;
  }
  const de = G.reino;
  const anterior = G.world;
  const def = REINOS[id];
  limparReino();
  if (anterior) seguro('o dispose do mundo', () => anterior.dispose());
  seguro('os Lugares do reino que sai', () => G.lugares?.reiniciar());   // as peças e os colisores deles se foram com o mundo
  let novo = null;
  try {
    novo = criarMundo(id);
    G.world = novo;
    G.light.apply(atmosferaDe(def));
    G.sky.bakeEnv();
    G.world.preload(chegada.x, chegada.z);
  } catch (erro) {
    desfazer(novo, anterior ? anterior.id : null);
    throw erro;
  }
  marcar(id);
  posicionar(chegada);
  montarLugares(chegada);
  sincronizarSombra();                                   // a Sombra do progresso, se for deste reino (escondida se for de outro)
  tocarMusicaDoReino();
  if (G.events) G.events.emit('reino', { de, para: id });
  return { de, para: id };
}

// Garante o reino `id` sem tela escura nem gravação (o começo de um jogo, o título): troca só se o mundo carregado é outro.
// Devolve true se trocou. `ponto` ({ x, z, yaw? }) é onde o cavaleiro vai ficar: o mundo carrega em volta dele.
export function garantirReino(id, ponto) {
  if (!reinoConhecido(id)) throw desconhecido(id);
  if (G.world && G.world.id === id) { marcar(id); return false; }
  mudarReino(id, ponto);
  return true;
}

// ---------- a troca de verdade ----------

let fila = Promise.resolve();

// A troca com tela escura (o desenho §5.10): escurece, troca, grava e clareia. Duas trocas seguidas se enfileiram.
//   semFade: sem escurecer nem clarear (a cena que já cobre a tela, os testes).
// Rejeita (sem escurecer) se o reino ou a chegada são inválidos; rejeita depois de clarear se a troca falhou. Se o jogo mudou enquanto a
// tela escurecia (voltou ao título, jogo novo), abandona a troca sem tocar no palco, que agora é do jogo novo.
export function trocarReino(id, chegada, { semFade = false } = {}) {
  try { validar(id, chegada); } catch (e) { return Promise.reject(e); }
  const vez = fila.then(() => trocar(id, chegada, semFade));
  fila = vez.catch(() => {});                            // uma troca que falha não trava as seguintes
  return vez;
}

async function trocar(id, chegada, semFade) {
  const prog = G.prog;
  const palco = semFade ? null : G.palco;
  if (palco) {
    await palco.escurecer(DURACAO_DO_FADE);
    if (G.prog !== prog) return;
  }
  try {
    const trocou = mudarReino(id, chegada);
    if (trocou) {
      gravar();
      await esperarTexturas();
    }
  } finally {
    if (palco) await palco.clarear(DURACAO_DO_FADE);
  }
}

// grava o jogo com o reino novo (sem esperar o disco: a tela já pode clarear); um erro aqui só é registrado
function gravar() {
  if (!G.prog || !G.jogo) return;
  const falhou = (e) => console.error('[reinos] não consegui gravar a troca de reino:', e);
  try { Promise.resolve(G.jogo.salvarAgora('reino')).catch(falhou); } catch (e) { falhou(e); }
}

// Espera as texturas do mundo novo (só a Valdoria e a Feéria têm PBR), mas nunca para sempre: uma que falha ou demora não prende a tela preta.
function esperarTexturas() {
  const pronto = G.world && G.world.pbr && G.world.pbr.pronto;
  if (!pronto) return Promise.resolve();
  return new Promise((resolver) => {
    const limite = setTimeout(resolver, LIMITE_DA_ESPERA_MS);
    const fim = () => { clearTimeout(limite); resolver(); };
    pronto.then(fim, fim);
  });
}
