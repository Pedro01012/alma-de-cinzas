// Ponto de entrada: monta o mundo, o jogador e a câmera; laço principal (simular → desenhar); liga o fluxo do jogo (src/logica/jogo.js) e os menus; harness de depuração `window.__dev`.
import * as THREE from 'three';
import * as audio from './audio.js';
import { G, QUALITY } from './state.js';
import { createRenderer, buildComposer, resize } from './renderer.js';
import { Sky, Lighting } from './sky.js';
import { atmoAt, PLACES } from './realms/valdoria.js';
import { REINOS, reinoConhecido, criarMundo, atmosferaDe, garantirReino, mudarReino, trocarReino, tocarMusicaDoReino } from './logica/reinos.js';
import { Input } from './input.js';
import { Player, T } from './player.js';
import { CameraRig, CAM } from './camera.js';
import { Hud } from './hud.js';
import { Portais } from './portais.js';
import { Mapa } from './mapa.js';
import { Fx } from './fx.js';
import { Combat } from './combat.js';
import { Powers } from './powers.js';
import { Arrows } from './arrows.js';
import { spawn as spawnEnemy } from './enemies/index.js';
import { Eventos } from './logica/eventos.js';
import { criarSalvar } from './logica/salvar.js';
import { escolherBackend } from './logica/backend.js';
import { Palco } from './interface/palco.js';
import { Diretor } from './logica/diretor.js';
import { Interacao, escolher } from './logica/interacao.js';
import { Npc, atualizarNpcs } from './logica/npcs.js';
import { criarModelo } from './modelos/index.js';
import { Menus } from './interface/menus.js';
import { criarJogo, podeSalvar } from './logica/jogo.js';
import { Objetivo } from './logica/objetivo.js';
import { Lanterna } from './logica/lanterna.js';
import { iniciarMorte } from './logica/morte.js';
import { Sombra, sincronizarSombra } from './logica/sombra.js';
import { registrarVela, acender } from './logica/velas.js';
import { Hud2 } from './interface/hud2.js';
import { Lugares, findOpen, marcador, MARCADORES } from './logica/lugares.js';
import { Gatilhos } from './logica/gatilhos.js';
import { CAPITULOS, progDoCapitulo, restaurarFase } from './historia/prologo.js';

// parâmetros de URL (para testes por captura de tela): ?p=<fase solar>  ?start=1 (entra direto no jogo)  ?dev=1 (câmera livre, sem jogador)
const params = new URLSearchParams(location.search);
const _f = new THREE.Vector3();

function boot() {
  if (Object.hasOwn(QUALITY, params.get('q'))) G.settings.quality = params.get('q');   // ?q=baixo|medio|alto|ultra (testes por captura: o Chromium por software leva segundos por quadro no alto)
  G.events = new Eventos();
  G.interacao = new Interacao(G.events);                           // pontos de [E] (fala, vela, porta…); a interface lê G.interacao.atual
  G.gatilhos = new Gatilhos();                                     // gatilhos de área: disparam sozinhos, uma vez, quando o cavaleiro chega perto (a cena da Praça, o pacto…)
  G.salvar = criarSalvar(escolherBackend());
  G.audio = audio;
  audio.setVolumes(G.settings);
  createRenderer(document.getElementById('app'));
  G.scene = new THREE.Scene();
  G.camera = new THREE.PerspectiveCamera(G.settings.fov, innerWidth / innerHeight, 0.15, 6000);
  buildComposer(G.scene, G.camera);
  G.sky = new Sky(G.scene); G.light = new Lighting(G.scene, G.sky);
  G.world = criarMundo('valdoria');
  G.lugares = new Lugares({ cena: G.scene, mundo: () => G.world });   // monta a estaca, a mesa… quando se chega perto e os tira quando se vai embora (src/logica/lugares.js)
  G.phase = +(params.get('p') ?? 2.55);
  G.light.apply(atmoAt(G.phase)); G.sky.bakeEnv();
  addEventListener('resize', resize);
  G.input = new Input(G.renderer.domElement);
  G.fx = new Fx(G.scene); G.combat = new Combat(); G.powers = new Powers(); G.arrows = new Arrows();

  // ponto de partida: clareira perto de Vale-Claro (busca determinística em espiral), olhando para o norte (−Z)
  const vc = PLACES.valeClaro;
  G.world.preload(vc.x, vc.z - 30);
  const open = findOpen(vc.x, vc.z - 30, 10, 140), spawn = { x: open.x, z: open.z, yaw: Math.PI };
  G.world.preload(spawn.x, spawn.z);
  G.player = new Player(spawn);
  G.camRig = new CameraRig(G.camera);
  G.camRig.snap(G.player, 0);
  G.hud = new Hud(document.getElementById('ui'));
  G.palco = new Palco(document.getElementById('ui'), G.camRig);   // depois do HUD (que reescreve #ui); o Palco se põe como primeiro filho, atrás dele
  G.objetivo = new Objetivo(G.events, () => G.prog);               // o objetivo da vez (desenho §5.5): a interface o escreve; grava `G.prog.objetivo`
  G.lanterna = new Lanterna(G.scene, G.events, (x, z) => G.world.height(x, z));   // chama-guia (tecla G, só depois do pacto)
  G.hud2 = new Hud2(G.hud.hud);                                    // objetivo, aviso do [E], Marca, Cinzas, frascos e barra de chefe: DENTRO de `.hud`, some junto com ele
  const temLanterna = () => !!G.prog?.flags?.lanterna;
  // cenas (desenho §5.4): o Diretor liga e desliga o modo 'cutscene'; ao sair, o modo e o HUD voltam ao que eram
  let modoAntesDaCena = 'play';
  G.director = new Diretor(G.palco, G.events, {
    entrar() {
      modoAntesDaCena = G.mode; G.mode = 'cutscene';
      G.hud.showHud(false);
      G.player.target = null; G.camRig.lock = null;                    // a mira travada não atravessa a cena
    },
    sair() {
      G.camRig.cenaFim();                                              // uma cena pulada no meio de um cam devolve a câmera ao jogador
      G.mode = modoAntesDaCena;
      if (G.mode === 'play') G.hud.showHud(true);
    },
  });
  G.mapa = new Mapa();
  G.portais = new Portais();
  G.mode = 'title';
  // menus (título, pausa, pergunta, morte): anexados ao #ui depois do HUD e do Palco, por cima de tudo. O fluxo mora em src/logica/jogo.js.
  G.menus = new Menus(document.getElementById('ui'), {
    novoJogo: () => G.jogo.novoJogo(),
    continuar: () => G.jogo.continuar(),
    campoDeTreino: () => G.jogo.campoDeTreino(),
    sair: window.native?.quit ? () => window.native.quit() : null,   // só no app
    retomar: () => resume(),
    salvar: () => G.jogo.salvarAgora('manual'),
    pularCena: () => { G.director.pular(); resume(); },              // "Pular cena" do menu de pausa
    voltarAoTitulo: async () => {
      if (G.prog && !(await G.menus.confirmar('Voltar ao título? O progresso desde o último salvamento será perdido.'))) return;
      await G.jogo.voltarAoTitulo();
    },
  });
  G.jogo = criarJogo({ G, menus: G.menus, capitulos: CAPITULOS, iniciar, aoTitulo, reporJogador, montarCampoDeTreino });
  G.morte = iniciarMorte();                                           // ouve jogador:morreu/reviveu: runa, Sombra, salvamento, tela de morte e ponto de renascer
  G.onLockLost = () => pause();
  addEventListener('blur', () => pause());

  const cam = G.camera;
  cam.position.set(PLACES.valeClaro.x, 40, PLACES.valeClaro.z + 120);
  cam.lookAt(PLACES.valeClaro.x, 12, PLACES.valeClaro.z - 200);

  // ---- estados do jogo (o fluxo — novo jogo, continuar, treino, título — é de src/logica/jogo.js; aqui só o que toca o motor) ----
  // põe o cavaleiro em jogo. `travar` é o começo de verdade (menu): trava o mouse e liga o áudio; o `__dev.start()` e o `?start=1` não
  function iniciar(travar) {
    if (G.mapa.aberto) G.mapa.fechar(false);
    G.mode = 'play'; G.paused = false; G.frozen = false;
    G.menus.ocultar(); G.menus.ocultarMorte(); G.hud.showHud(true);
    G.player.rig.root.visible = true;
    G.lanterna.acender(temLanterna());                                   // quem já fez o pacto continua com a Lanterna acesa (G apaga); no começo e no treino, apagada
    sincronizarSombra();                                                 // a Sombra do progresso reaparece onde caiu; sem progresso (treino), some
    G.camRig.want = CAM.dist; G.camRig.snap(G.player, G.player.yaw);     // câmera atrás do cavaleiro, olhando para onde ele olha
    if (travar) { G.input.lock(); tocarMusicaDoReino(); void audio.initAudio(); }               // a música é a do reino em que ele está (continuar no Limbo toca a do Limbo)
  }
  // volta ao título: nada de HUD, pausa nem morte na tela; o mouse fica solto para os menus (o modo vem antes: perder o mouse em `title` não pausa)
  function aoTitulo() {
    if (G.mapa.aberto) G.mapa.fechar(false);
    G.mode = 'title'; G.paused = false; G.frozen = false;
    G.menus.ocultar(); G.menus.ocultarMorte(); G.hud.showHud(false);
    G.camRig.lock = null;
    G.input.unlock();
  }
  // o cavaleiro vivo, sem alvo e sem gesto no ar, no ponto de partida ou em `onde` ({ x, z, yaw })
  function reporJogador(onde) {
    const p = G.player;
    p.target = null; p.guard = false; p.aiming = false; p.charging = false; p.sprinting = false;
    if (!G.prog) restaurarFase();                                         // o título e o campo de treino voltam à hora do dia de antes da história (antes do mundo, que nasce com a hora de G.phase)
    // o mundo certo antes de pôr o cavaleiro nele: continuar um jogo cujo retorno é no Limbo, ou um jogo novo / o título vindos do Limbo.
    // Sem ponto (jogo novo, título, treino) o reino é a Valdoria, no ponto de partida.
    const ponto = onde && Number.isFinite(onde.x) && Number.isFinite(onde.z) ? onde : null;
    garantirReino(ponto && reinoConhecido(ponto.reino) ? ponto.reino : 'valdoria', ponto ?? p.spawn);
    p.respawn();                                                          // vida, estamina e Essência cheias, parado, câmera atrás
    if (G.prog) p.aplicarProgresso(G.prog); else p.liberarTudo();         // jogo de verdade: só as armas, poderes e vida do progresso; campo de treino e título: tudo liberado
    if (ponto) { G.world.preload(ponto.x, ponto.z); p.teleport(ponto.x, ponto.z, ponto.yaw ?? p.yaw); }
  }
  // grupo da Legião perto do ponto de partida, virado para o sul (PROVISÓRIO, para testar o combate: a colocação real de acampamentos e patrulhas é do mundo — Trilha B)
  function montarCampoDeTreino() {
    const sp = G.player.spawn;
    [[0, 0], [3.4, 2.2], [-3.0, 3.1]].forEach(([dx, dz], i) => {
      const cx = sp.x + 6 + dx, cz = sp.z - 34 + dz; G.world.preload(cx, cz);
      const o = findOpen(cx, cz, 0.9, 20); spawnEnemy('soldado', o.x, o.z, 0.15 * i, 100 + i);
    });
  }
  // a pausa vale no jogo e em cena (em cena o menu oferece "Pular cena"); nada avança enquanto G.paused
  function pause() { if ((G.mode !== 'play' && G.mode !== 'cutscene') || G.paused) return; G.paused = true; G.menus.mostrarPausa({ podeSalvar: podeSalvar(G), emCena: G.mode === 'cutscene' }); }
  function resume() { if (G.mode !== 'play' && G.mode !== 'cutscene') return; G.paused = false; G.menus.ocultar(); G.input.lock(); }
  // câmera livre para testes de cenário: esconde menus/HUD/jogador e para de seguir
  function devMode() {
    if (G.mapa.aberto) G.mapa.fechar(false);
    G.mode = 'dev'; G.menus.ocultar(); G.menus.ocultarMorte(); G.hud.showHud(false); G.player.rig.root.visible = false;
  }

  // ---- um passo da lógica do jogo (sem desenhar) ----
  function simulate(dt) {
    if (!(dt > 0)) return;
    const inp = G.input, cr = G.camRig, pl = G.player, cb = G.combat, fx = G.fx;
    G.time += dt;
    inp.poll();
    if (!G.paused) G.palco.update(dt);                              // fala, cartão e fade das cenas (sai do trabalho quando não há nada na tela)
    if (G.portais.atualizar(inp, dt)) { inp.endFrame(); return; }  // travessia entre reinos (só no modo play); consome o quadro enquanto dura
    G.mapa.atualizar(inp, dt);                                      // carta do reino (M); só abre no modo play e pausa a ação
    if (G.mode === 'play' && !G.paused) {
      const sdt = dt * cb.tick(dt); G.dt = sdt;                  // hit-stop: o jogo quase congela por alguns milissegundos num impacto (câmera e tremor seguem em tempo real)
      pl.update(sdt, inp, cr.yaw);
      if (G.sombra) G.sombra.update(sdt, pl);                     // a Sombra flutua e devolve as Cinzas a quem a toca (só no jogo: em cena e na pausa ela espera)
      G.interacao.update(pl, inp);                              // depois do jogador (usa a posição e o giro deste quadro) e depois do Palco (o E que abre uma fala não a fecha)
      if (!pl.dead) G.gatilhos.update(pl.pos.x, pl.pos.z);      // um gatilho de área pode começar uma cena agora (o modo vira 'cutscene' e o resto do quadro ainda é do jogo); caído, não dispara
      if (inp.hit('KeyG') && temLanterna()) G.lanterna.acender(!G.lanterna.acesa);   // G liga e desliga a chama-guia (só depois do pacto)
      atualizarNpcs(G.npcs, sdt, pl);
      const L = cb.ents; for (let i = L.length - 1; i >= 0; i--) L[i].update(sdt);      // de trás para frente: um corpo que some sai da lista
      G.powers.update(sdt); G.arrows.update(sdt); cb.separate();
      if (G.duelo) G.duelo.update(sdt);                           // o duelo com Gorthak: arena, piso de vida, golpe final aos 100 s (depois dos inimigos e da separação, antes da câmera); em cena e na pausa ele espera
      cr.update(dt, pl, inp); fx.update(sdt);
      G.hud.foes(G.camera, cb.ents, pl.target);
    } else if (G.mode === 'cutscene' && !G.paused) {
      // cena: a entrada do jogador é ignorada (inp nulo), mas a física, a animação, os inimigos e os efeitos seguem (desenho §5.4)
      G.dt = dt;
      pl.update(dt, null, cr.yaw);
      const L = cb.ents; for (let i = L.length - 1; i >= 0; i--) L[i].update(dt);
      G.powers.update(dt); G.arrows.update(dt); cb.separate();
      atualizarNpcs(G.npcs, dt, pl);                              // os NPCs andam e posam durante a cena (antes do Diretor: ele espera `chegou`)
      G.director.update(dt);
      cr.update(dt, pl, null); fx.update(dt);
    } else if (G.mode === 'title') { G.dt = dt; pl.update(dt, null, cr.yaw); cr.title(dt, pl); fx.update(dt); }
    // os Lugares (estaca, mesa…) montam em volta de quem olha: o cavaleiro, ou a câmera livre dos testes; no título não há povoado nem mesa
    if (G.mode !== 'title') G.lugares.update(G.mode === 'dev' ? cam.position.x : pl.pos.x, G.mode === 'dev' ? cam.position.z : pl.pos.z);
    // a chama-guia só guia no jogo, com o pacto feito e o cavaleiro vivo; em cena, no título, na câmera livre e na morte ela se apaga sozinha (e parada na pausa)
    if (!G.paused) G.lanterna.update(dt, pl, G.mode === 'play' && !pl.dead && temLanterna() ? G.objetivo.alvoEm(G.reino) : null);
    G.hud.update(pl);
    G.hud2.update(G);
    G.morte.atualizar(pl);                                           // a tela de morte aparece 0,8 s depois da queda, com o texto da runa decidido em jogador:morreu
    inp.endFrame();
  }
  // ---- desenhar ----
  function render(dt, now) {
    G.world.update(dt, cam.position);
    G.sky.update(dt, cam.position);
    if (G.mode === 'dev') _f.set(cam.position.x, G.world.height(cam.position.x, cam.position.z), cam.position.z); else _f.copy(G.player.pos);
    G.light.follow(_f);
    if (G.grade) G.grade.uTime.value = now / 1000;
    G.composer.render(dt);
  }

  // ---- harness de depuração (usado pelos testes por captura de tela; ver docs/ARQUITETURA.md §8) ----
  const snap = () => { const p = G.player, r = (v) => Math.round(v * 100) / 100; return { x: r(p.pos.x), y: r(p.pos.y), z: r(p.pos.z), yaw: r(p.yaw), speed: r(p.speed), state: p.state, kind: p.kind, combo: p.combo, hp: Math.round(p.hp), stam: Math.round(p.stam), weapon: p.weaponId, grounded: p.grounded, guard: p.guard, sprinting: p.sprinting, cam: { yaw: r(G.camRig.yaw), pitch: r(G.camRig.pitch), dist: r(G.camRig.dist) } }; };
  window.__dev = {
    G, THREE, T, CAM,
    cam(x, y, z, tx, ty, tz) { devMode(); cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); },
    ground(x, z, off, tx, tz, toff = 1.5) { devMode(); const y = G.world.height(x, z) + off; cam.position.set(x, y, z); cam.lookAt(tx, G.world.height(tx, tz) + toff, tz); return y; },
    time(phase) { G.phase = phase; G.light.apply(atmosferaDe(G.world.def, phase)); G.sky.bakeEnv(); },
    prep() { const t0 = performance.now(); G.world.preload(cam.position.x, cam.position.z); return Math.round(performance.now() - t0); },
    info() { return { chunks: G.world.chunks.size, calls: G.renderer.info.render.calls, tris: G.renderer.info.render.triangles }; },
    // --- jogo ---
    start() { G.jogo.campoDeTreino({ travar: false }); return snap(); },   // entra no campo de treino (o jogo de antes do prólogo) sem travar o mouse; síncrono
    prog() { return G.prog; },                                   // o progresso do jogo em curso (null no campo de treino)
    morrer() { G.player.die(); return snap(); },                 // mata o cavaleiro agora (a morte de verdade: runa, Sombra, salvamento e tela); renasce sozinho depois de T.respawnAfter
    salvar(motivo = 'dev') { return G.jogo.salvarAgora(motivo); },   // grava G.prog → Promise<boolean>
    carregar() { return G.salvar.carregar(); },                  // o que há no disco: { ok, prog, origem } | { ok: false, motivo }; só consulta, não aplica
    cena(id) { return G.jogo.abrirCapitulo(progDoCapitulo(id)); },   // pula para o começo de um capítulo (ponte, praca, duelo, limbo, vale, livre) com um progresso coerente; não lê nem grava o jogo salvo → Promise (da entrada, não da cena)
    tocar(cena) { return G.director.tocar(cena); },              // toca uma cena { id, rodar(d), fim(d) } → Promise<{ pulada, erro? }>
    pular() { G.director.pular(); },                             // pula a cena que está tocando
    criarModelo(id, opcoes) { return criarModelo(id, opcoes); },  // corpo { root, animar, piscar, ponto, descartar } do catálogo, de um kit ou o boneco; quem chama põe a raiz na cena
    logica: { Npc, Interacao, escolher, atualizarNpcs, registrarVela, acender, Sombra, trocarReino, mudarReino, REINOS, marcador, MARCADORES, findOpen },   // a lógica do jogo, para os testes por captura (ex.: new __dev.logica.Npc({ id, modelo, x, z }); registrarVela(marcador); await acender(marcador); marcador('praca'))
    freeze(b = true) { G.frozen = b; },                          // congela a simulação (o desenho continua) — captura de tela determinística
    snap,
    // roda `seconds` de jogo em passos fixos com teclas/botões simulados: run(2, { keys: ['KeyW','ShiftLeft'], mouse: [0], look: [dx, dy], keep: true })
    run(seconds = 1, spec = {}) {
      const inp = G.input, dt = spec.dt || 1 / 60, n = Math.max(1, Math.round(seconds / dt));
      for (const k of spec.keys || []) inp.press(k);
      for (const b of spec.mouse || []) { inp.mb.add(b); inp.mhits.add(b); }
      for (let i = 0; i < n; i++) {
        if (spec.look) { inp.sim.lx = spec.look[0]; inp.sim.ly = spec.look[1]; }
        simulate(dt);
      }
      inp.sim.lx = inp.sim.ly = 0;
      if (!spec.keep) { for (const k of spec.keys || []) inp.release(k); for (const b of spec.mouse || []) { inp.mb.delete(b); inp.mrels.add(b); } simulate(dt); }
      return snap();
    },
    release() { const inp = G.input; for (const k of [...inp.keys]) inp.release(k); for (const b of [...inp.mb]) { inp.mb.delete(b); inp.mrels.add(b); } simulate(1 / 60); },
    get player() { return G.player; }, get camRig() { return G.camRig; }, get input() { return G.input; },
    // --- combate ---
    // spawn('soldado') cria um inimigo 6 m à frente do jogador, virado para ele; spawn('soldado', x, z, yaw) põe onde quiser
    spawn(tipo = 'soldado', x, z, yaw = 0) {
      const p = G.player; if (x === undefined) { x = p.pos.x + Math.sin(p.yaw) * 6; z = p.pos.z + Math.cos(p.yaw) * 6; yaw = p.yaw + Math.PI; }
      G.world.preload(x, z); return spawnEnemy(tipo, x, z, yaw);
    },
    clear() { for (let i = G.enemies.length - 1; i >= 0; i--) G.enemies[i].dispose(); G.powers.clear(); G.arrows.clear(); },
    foes() { return G.enemies.map((e) => ({ id: e.id, x: Math.round(e.pos.x * 10) / 10, z: Math.round(e.pos.z * 10) / 10, hp: Math.round(e.hp), poise: Math.round(e.poise), state: e.state, guard: e.guarding, aggro: e.aggro, stun: e.stunned, alive: e.alive })); },
    get enemies() { return G.enemies; }, get combat() { return G.combat; }, get powers() { return G.powers; }, get arrows() { return G.arrows; },
  };
  if (params.has('dev')) devMode(); else if (params.has('start')) G.jogo.campoDeTreino({ travar: false }); else void G.jogo.voltarAoTitulo();   // sem parâmetro: o título

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05); last = now;   // o timestamp do rAF pode vir antes de performance.now(): nunca negativo
    if (!G.frozen && dt > 0) simulate(dt);
    if (!G.mapa.aberto) render(dt, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__ready = true;
}
boot();
