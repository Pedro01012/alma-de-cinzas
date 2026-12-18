// Estado global compartilhado entre os módulos do jogo.
export const G = {
  // subsistemas (preenchidos em main.js)
  renderer: null, composer: null, scene: null, camera: null, ui: null, audio: null, input: null,
  world: null,       // reino atual (instância World)
  player: null, camRig: null, hud: null, fx: null, sky: null, director: null, powers: null, arrows: null,
  enemies: [], npcs: [], pickups: [], interactables: [],
  // relógio
  time: 0, dt: 0, timeScale: 1, hitstop: 0, paused: false, frozen: false, mode: 'title', // title | play | cutscene | menu | ending | dev (câmera livre de testes)
  // lógica do jogo (docs/superpowers/plans/2026-12-17-prologo-jogavel.md)
  events: null,      // Eventos: barramento de avisos (src/logica/eventos.js)
  prog: null,        // progresso do jogo salvo (null no campo de treino)
  salvar: null,      // criarSalvar(backend)
  interacao: null,   // pontos de interação [E]
  gatilhos: null,    // gatilhos de área: disparam sozinhos, uma vez, quando o cavaleiro chega perto (src/logica/gatilhos.js)
  palco: null,       // interface das cenas (fala, faixas, fade, cartões)
  menus: null,       // menus: título, pausa, pergunta sim/não e tela de morte (src/interface/menus.js)
  objetivo: null,    // objetivo atual
  sombra: null,      // a Sombra com as Cinzas perdidas na última morte (src/logica/sombra.js); null enquanto não há
  morte: null,       // controle da morte: runa, Sombra, tela e ponto de renascer (src/logica/morte.js)
  lugares: null,     // o carregador de Lugares: monta a estaca, a mesa… perto de quem olha e os tira ao se afastar (src/logica/lugares.js)
  lanterna: null,    // Lanterna (aponta o caminho)
  jogo: null,        // fluxo do jogo: novo, continuar, voltar ao título
  chefe: null,       // chefe em luta (barra de vida)
  duelo: null,       // o duelo impossível com Gorthak, enquanto dura (src/historia/duelo.js); o main.js o atualiza todo quadro de jogo
  ajuda: '',         // dicas de uma linha no HUD (ex.: as do duelo); '' esconde (src/interface/hud2.js)
  reino: 'valdoria', // reino atual (id)
  // progresso
  save: null,
  flags: {},
  settings: { quality: 'alto', sens: 1, volume: 0.8, music: 0.7, fov: 62, shake: 1, invertY: false },
  debug: false,
};
export const QUALITY = {
  baixo:  { pr: 0.75, shadow: 1024, msaa: 0, bloom: false, grass: 0.35, trees: 0.6, view: 0.7 },
  medio:  { pr: 1.0,  shadow: 2048, msaa: 2, bloom: true,  grass: 0.65, trees: 0.8, view: 0.85 },
  alto:   { pr: 1.0,  shadow: 2048, msaa: 4, bloom: true,  grass: 1.0,  trees: 1.0, view: 1.0 },
  ultra:  { pr: 1.0,  shadow: 4096, msaa: 4, bloom: true,  grass: 1.4,  trees: 1.2, view: 1.2 },
};
