// Fluxo do jogo (desenho §5.1 e §5.3): Novo jogo, Continuar, Campo de treino, Voltar ao título e Salvar.
// Sem THREE e sem DOM: tudo que toca o mundo entra por `deps`, e é assim que o Node roda este arquivo nos testes.
//
//   deps = {
//     G,                        estado global (src/state.js)
//     menus,                    { mostrarTitulo({ temSave, aviso }), confirmar(texto): Promise<boolean> }
//     capitulos,                { [id]: { entrar(continuando) } }: os capítulos (src/historia/prologo.js, Tarefa 16)
//     iniciar(travar),          põe o cavaleiro em jogo: modo play, HUD, câmera e, se `travar`, o mouse
//     aoTitulo(),               modo título: HUD e pausa fora, mouse solto, câmera do título
//     reporJogador(onde|null),  cavaleiro vivo e sem alvo, em `onde` ({ x, z, yaw }) ou no ponto de partida
//     montarCampoDeTreino(),    os soldados de teste perto de Vale-Claro
//   }
//
// Duas regras que o resto do jogo pode contar:
//  - Cena ativa: todo fluxo que muda o mundo pula a cena e ESPERA ela acabar antes de mexer em qualquer coisa
//    (o gancho `sair` do Diretor devolve o modo; mexer antes dele o faria desfazer o nosso).
//  - `entrar()` de um capítulo devolve quando o capítulo está montado (mundo, NPCs, objetivo). As cenas que ele
//    começa seguem sozinhas: o fluxo não espera por elas, senão "Voltar ao título" numa cena não teria vez.
import { novoProgresso, CAPITULOS_VALIDOS, REINOS_VALIDOS } from './progresso.js';

export const CAPITULOS_QUE_SALVAM = ['ponte', 'vale', 'livre'];   // onde a pausa deixa salvar (§5.3)

export const AVISOS = {
  ilegivel: 'O jogo salvo não pôde ser lido',
  versao_nova: 'O jogo salvo é de uma versão mais nova do jogo e não pode ser aberto',
  inexistente: 'Não há jogo salvo para continuar',
  bak: 'O jogo salvo estava danificado: usei a cópia de segurança',
};

const PERGUNTAS = {
  ok: 'Começar de novo apaga o jogo salvo.',
  versao_nova: 'O jogo salvo é de uma versão mais nova do jogo. Começar de novo apaga esse jogo salvo.',
  ilegivel: 'O jogo salvo não pôde ser lido. Começar de novo apaga esse arquivo.',
};

// A pausa só deixa salvar com jogo (não no campo de treino), num capítulo que salva, fora de cena e sem chefe.
export function podeSalvar(G) {
  return !!G.prog && CAPITULOS_QUE_SALVAM.includes(G.prog.capitulo) && G.mode === 'play' && !G.chefe && !G.director?.ativo;
}

export function criarJogo(deps) {
  const { G, menus, capitulos = {} } = deps;

  const seguro = (onde, fn) => {
    try { return fn(); } catch (e) { console.error(`[jogo] ${onde} lançou:`, e); return undefined; }
  };

  // Roda `corpo` já ou, havendo cena, depois de pular a cena e ela terminar. Sem cena é síncrono: o `__dev.start()`
  // e o `?start=1` contam com o estado pronto na volta da chamada.
  function depoisDaCena(corpo) {
    const dir = G.director;
    if (!dir || !dir.ativo) {
      try { return Promise.resolve(corpo()); } catch (e) { return Promise.reject(e); }
    }
    const fim = new Promise((resolver) => {
      const ouvir = () => { G.events.off('cena:fim', ouvir); resolver(); };
      G.events.on('cena:fim', ouvir);
    });
    dir.pular();   // uma cena que não espera por `d` nunca acaba e prenderia o fluxo: as cenas só esperam por `d`
    return fim.then(corpo);
  }

  // O mundo some e `G.prog` zera, sem esperar nada. Cada parte é isolada: uma que falha não deixa o resto de pé.
  function descartarMundo() {
    const duelo = G.duelo; G.duelo = null;                   // primeiro: ele desfaz o piso de vida e a barra de chefe, e o Gorthak ainda existe para largar a luta
    if (duelo) seguro('o duelo', () => duelo.cancelar());
    G.ajuda = '';
    for (let i = G.npcs.length - 1; i >= 0; i--) { const n = G.npcs[i]; seguro('o dispose de um NPC', () => n.dispose()); }
    G.npcs.length = 0;
    for (let i = G.enemies.length - 1; i >= 0; i--) { const e = G.enemies[i]; seguro('o dispose de um inimigo', () => e.dispose()); }
    G.enemies.length = 0;                                    // G.enemies é o mesmo array de combat.ents
    if (G.combat) G.combat.attackers = 0;                    // o inimigo descartado não devolve a ficha de ataque (são só 2): sem isto os próximos nunca atacariam
    const sombra = G.sombra; G.sombra = null;
    if (sombra) seguro('o dispose da Sombra', () => sombra.dispose?.());
    seguro('a interação', () => G.interacao?.limpar());
    seguro('os Lugares', () => G.lugares?.reiniciar());      // a estaca, a mesa e os colisores deles não ficam para o título nem para o jogo novo
    seguro('os gatilhos', () => G.gatilhos?.limpar());       // o da Praça, o do pacto… os capítulos registram de novo ao entrar
    seguro('o objetivo', () => G.objetivo?.limpar?.());
    seguro('a Lanterna', () => G.lanterna?.acender?.(false));
    G.chefe = null;
    seguro('os poderes', () => G.powers?.clear());
    seguro('as flechas', () => G.arrows?.clear());
    seguro('o palco', () => { G.palco?.limpar?.(); G.palco?.clarear?.(0); });   // sem cartão, faixas nem tela preta de uma cena anterior
    seguro('o clima', () => G.events?.emit('clima', { tipo: 'limpo' }));         // a chuva do prólogo não cai sobre o título; o capítulo que entra pede o clima dele depois
    G.prog = null;
  }

  // O que o salvar devolve, mais a regra do jogo: capítulo ou reino que ele não conhece é um arquivo ilegível.
  async function lerSalvo() {
    const r = await G.salvar.carregar();
    if (r.ok && !(CAPITULOS_VALIDOS.includes(r.prog.capitulo) && REINOS_VALIDOS.includes(r.prog.reino))) return { ok: false, motivo: 'ilegivel' };
    return r;
  }

  async function mostrarTitulo(avisoFixo) {
    const r = await lerSalvo();
    if (G.mode !== 'title') return;                       // um jogo começou enquanto o disco era lido: o título não vai por cima dele
    let aviso = null;
    if (r.ok) { if (r.origem === 'bak') aviso = AVISOS.bak; } else if (r.motivo !== 'inexistente') aviso = AVISOS[r.motivo] ?? AVISOS.ilegivel;
    menus.mostrarTitulo({ temSave: !!r.ok, aviso: avisoFixo ?? aviso });
  }

  async function entrarNoCapitulo(prog, continuando) {
    const capitulo = capitulos[prog.capitulo];
    if (!capitulo || typeof capitulo.entrar !== 'function') return;
    try { await capitulo.entrar(continuando); } catch (e) { console.error(`[jogo] o capítulo "${prog.capitulo}" falhou ao entrar:`, e); }
  }

  function comecar(prog, travar, continuando) {
    descartarMundo();
    G.prog = prog;
    deps.reporJogador(prog.retorno ?? null);
    deps.iniciar(travar);
    return entrarNoCapitulo(prog, continuando);
  }

  // Abre o capítulo de um progresso que já está pronto, sem ler nem gravar o disco (o `__dev.cena(id)`: pular para um capítulo com um
  // progresso coerente, nas capturas de teste). Faz o que um começo de jogo faz: descarta o mundo, põe o cavaleiro no retorno e chama o capítulo.
  function abrirCapitulo(prog, { travar = false, continuando = true } = {}) {
    return depoisDaCena(() => comecar(prog, travar, continuando));
  }

  // ---- o que o jogador chama ----

  async function salvarAgora(motivo = 'manual') {
    const prog = G.prog;
    if (!prog) return false;                                  // campo de treino: não salva
    const ok = await G.salvar.gravar(prog);
    if (ok) G.events?.emit('salvo', { motivo });
    return ok;
  }

  function limparMundo() { return depoisDaCena(descartarMundo); }

  async function voltarAoTitulo({ aviso } = {}) {
    await depoisDaCena(() => {
      descartarMundo();
      deps.reporJogador(null);
      deps.aoTitulo();
    });
    await mostrarTitulo(aviso);
  }

  // `semConfirmar` pula a pergunta (os testes); devolve false se o jogador desistiu.
  async function novoJogo(semConfirmar = false, { travar = true } = {}) {
    const r = await lerSalvo();
    const existe = r.ok || r.motivo !== 'inexistente';
    if (existe && !semConfirmar) {
      if (!(await menus.confirmar(r.ok ? PERGUNTAS.ok : PERGUNTAS[r.motivo] ?? PERGUNTAS.ilegivel))) return false;
    }
    if (!r.ok && r.motivo === 'versao_nova') G.salvar.liberar();   // só depois do sim: sem isso o jogo salvo fica protegido
    await depoisDaCena(() => comecar(novoProgresso(), travar, false));
    await salvarAgora('novo');                                 // o antigo foi dado por apagado: o novo já existe no disco
    return true;
  }

  async function continuar({ travar = true } = {}) {
    const r = await lerSalvo();
    if (!r.ok) {
      await voltarAoTitulo({ aviso: AVISOS[r.motivo] ?? AVISOS.ilegivel });
      return false;
    }
    await depoisDaCena(() => comecar(r.prog, travar, true));
    return true;
  }

  // O jogo de antes do prólogo: sem progresso (`G.prog = null`), não salva, não mexe no jogo salvo.
  function campoDeTreino({ travar = true } = {}) {
    return depoisDaCena(() => {
      descartarMundo();
      deps.reporJogador(null);
      deps.montarCampoDeTreino();
      deps.iniciar(travar);
    });
  }

  return { novoJogo, continuar, campoDeTreino, voltarAoTitulo, salvarAgora, limparMundo, abrirCapitulo };
}
