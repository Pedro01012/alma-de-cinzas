// Jogo salvo: validação, versão e cópia de segurança (desenho §5.3).
// Um único jogo, `v: 1`. O backend (arquivo no Electron, localStorage de reserva) só lê e grava texto:
//   backend = { ler(): Promise<{ principal: string|null, bak: string|null }>, gravar(texto): Promise<void> }
// O backend é quem gira principal → .bak na hora de gravar (src/logica/backend.js e electron/save.js).
// Nunca lança: um arquivo truncado, vazio ou lixo cai no .bak; sem .bak legível, é "ilegível".
import { VERSAO, MARCA_MAX } from './progresso.js';

// { [versão de origem]: (obj) => obj na versão seguinte }. Vazio enquanto só existe a v1.
export const MIGRACOES = {};

const objeto = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const numero = (n) => typeof n === 'number' && Number.isFinite(n);
const naoNegativo = (n) => numero(n) && n >= 0;
const inteiro = (n, min, max = Infinity) => Number.isInteger(n) && n >= min && n <= max;
const listaDeTexto = (a) => Array.isArray(a) && a.every((x) => typeof x === 'string');
const textoOuNulo = (s) => s === null || typeof s === 'string';

// O que o resto do jogo usa sem conferir de novo: tudo o que `novoProgresso()` cria tem de passar aqui.
export function validar(p) {
  if (!objeto(p)) return false;
  if (!inteiro(p.v, 1)) return false;
  if (typeof p.capitulo !== 'string' || typeof p.reino !== 'string') return false;
  if (!inteiro(p.marca, 0, MARCA_MAX) || !inteiro(p.mortes, 0)) return false;
  if (!naoNegativo(p.cinzas)) return false;
  if (!listaDeTexto(p.armas) || p.armas.length < 1) return false;
  if (typeof p.armaAtual !== 'string' || !p.armas.includes(p.armaAtual)) return false;
  if (!listaDeTexto(p.poderes) || !listaDeTexto(p.velas) || !listaDeTexto(p.memorias)) return false;
  const e = p.elixires;
  if (!objeto(e) || !numero(e.n) || !numero(e.max) || e.n < 0 || e.n > e.max) return false;
  if (!objeto(p.flags)) return false;
  if (!textoOuNulo(p.ultimaVela) || !textoOuNulo(p.objetivo)) return false;
  if (p.hp !== null && !naoNegativo(p.hp)) return false;
  if (!naoNegativo(p.tempoDeJogo) || !naoNegativo(p.salvoEm)) return false;
  const s = p.sombra;
  if (s !== null && !(objeto(s) && typeof s.reino === 'string' && numero(s.x) && numero(s.z) && naoNegativo(s.cinzas))) return false;
  const r = p.retorno;
  if (r !== null && !(objeto(r) && typeof r.reino === 'string' && numero(r.x) && numero(r.z) && (r.yaw === undefined || numero(r.yaw)))) return false;
  return true;
}

function erro(codigo, mensagem) {
  const e = new Error(mensagem);
  e.codigo = codigo;
  return e;
}

// Leva o objeto lido até a versão `alvo`, passo a passo. Lança Error com `.codigo`:
// 'versao_nova' (o jogo salvo é de uma versão que este jogo não conhece) ou 'invalido'.
export function migrar(obj, alvo = VERSAO, migracoes = MIGRACOES) {
  if (!objeto(obj) || !inteiro(obj.v, 1)) throw erro('invalido', 'salvamento sem versão válida');
  if (obj.v > alvo) throw erro('versao_nova', `salvamento da versão ${obj.v}; este jogo conhece até a ${alvo}`);
  let o = obj;
  while (o.v < alvo) {
    const passo = migracoes[o.v];
    if (typeof passo !== 'function') throw erro('invalido', `sem migração da versão ${o.v}`);
    const antes = o.v;
    o = passo(o);
    if (!objeto(o) || !(o.v > antes)) throw erro('invalido', `a migração da versão ${antes} não avançou`);
  }
  return o;
}

export function criarSalvar(backend, { agora = Date.now } = {}) {
  let bloqueado = false;   // há um jogo salvo de versão mais nova: não gravar por cima
  let verificado = false;  // já olhamos o que existe no disco?

  // { prog } se o texto serve; senão { motivo: 'versao_nova' | 'ilegivel' }.
  function interpretar(texto) {
    try {
      const prog = migrar(JSON.parse(texto));
      return validar(prog) ? { prog } : { motivo: 'ilegivel' };
    } catch (e) {
      return { motivo: e && e.codigo === 'versao_nova' ? 'versao_nova' : 'ilegivel' };
    }
  }

  async function carregar() {
    bloqueado = false;
    let lido;
    try {
      lido = await backend.ler();
    } catch (e) {
      console.error('[salvar] não consegui ler o jogo salvo:', e);
      return { ok: false, motivo: 'ilegivel' };
    }
    verificado = true;
    const { principal = null, bak = null } = lido || {};
    let existia = false;
    for (const [origem, texto] of [['principal', principal], ['bak', bak]]) {
      if (texto === null || texto === undefined) continue;
      existia = true;
      const r = interpretar(texto);
      if (r.prog) return { ok: true, prog: r.prog, origem };
      if (r.motivo === 'versao_nova') {
        bloqueado = true; // a versão mais nova é o jogo de verdade: não vale cair num .bak antigo
        return { ok: false, motivo: 'versao_nova' };
      }
    }
    return { ok: false, motivo: existia ? 'ilegivel' : 'inexistente' };
  }

  // false e nada escrito se há jogo salvo de versão mais nova, se o progresso é inválido ou se o disco falha.
  async function gravar(prog) {
    if (!verificado) await carregar(); // nunca gravar por cima de uma versão mais nova sem ter olhado
    if (bloqueado) return false;
    prog.salvoEm = agora();
    if (!validar(prog)) {
      console.error('[salvar] recusei gravar um progresso inválido');
      return false;
    }
    try {
      await backend.gravar(JSON.stringify(prog));
      return true;
    } catch (e) {
      console.error('[salvar] falha ao gravar:', e);
      return false;
    }
  }

  // Depois que o jogador confirma começar de novo por cima do jogo de versão mais nova.
  function liberar() {
    bloqueado = false;
    verificado = true;
  }

  return { carregar, gravar, liberar };
}
