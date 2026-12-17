// criarModelo(id, opcoes): o visual de um personagem ou criatura (docs/ARQUITETURA.md §9.1).
// Ordem: modelo do GPT registrado em catalogo.js → kit provisório de rig.js → boneco de teste. Nunca lança.
import { MODELOS } from './catalogo.js';
import { KITS } from '../rig.js';
import { kitDe, criarKit } from './kit.js';
import { criarBoneco } from './boneco.js';

const avisados = new Set();
function avisar(chave, texto, erro) {
  if (avisados.has(chave)) return;
  avisados.add(chave); console.warn(texto, erro ?? '');
}
// um corpo válido tem a raiz (Object3D) e os quatro métodos; modelo de fora que não cumpre isso derrubaria o jogo no primeiro quadro
const ehCorpo = (c) => !!c && !!c.root && c.root.isObject3D === true && ['animar', 'piscar', 'ponto', 'descartar'].every((k) => typeof c[k] === 'function');

// → { root, animar(e, dt), piscar(r, g, b, t), ponto(nome, out), descartar() }
export function criarModelo(id, { escala = 1, variante = 0, semente = 0 } = {}) {
  const opcoes = { escala, variante, semente };
  const reg = MODELOS.find((m) => m && m.id === id);
  if (reg) {
    try {
      const c = reg.criar(opcoes);
      if (ehCorpo(c)) return c;
      avisar('gpt:' + id, `[modelos] o modelo "${id}" do catálogo não devolveu um corpo válido; usando o provisório`);
    } catch (err) { avisar('gpt:' + id, `[modelos] o modelo "${id}" do catálogo lançou erro; usando o provisório`, err); }
  }
  const kit = kitDe(id, semente);
  if (kit && KITS[kit]) {
    try { const c = criarKit(kit, opcoes); c.root.name = 'modelo-' + id; return c; }
    catch (err) { avisar('kit:' + id, `[modelos] o kit "${kit}" de "${id}" falhou; usando o boneco de teste`, err); }
  } else if (id !== 'silencio') avisar('sem-modelo:' + id, `[modelos] sem modelo nem kit para "${id}"; usando o boneco de teste`);
  return criarBoneco(id, { ...opcoes, escala: escala * (id === 'silencio' ? 0.3 : 1) });          // o silêncio é um boneco pequeno de propósito
}
