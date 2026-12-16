# Arquitetura do motor

> Marcações: **[pronto]** = existe no repositório e foi visto funcionando; **[escrito]** = existe e compila, mas ainda não foi
> visto na tela/jogo; **[proposto]** = contrato sugerido para o que ainda não existe (para duas pessoas/IAs trabalharem em paralelo
> sem se atropelar — pode ser ajustado, mas atualize este arquivo ao mudar).

## 1. Visão geral

```
index.html ─ game.js (IIFE gerado por esbuild a partir de src/main.js)
                └─ renderer (WebGL2 + composer) ─ scene ─ Sky/Lighting ─ World (um reino por vez)
                                                           └─ chunks de terreno + flora + água + colisores
                                                 ├─ [escrito] Rig/Animator/Weapons (personagens)
                                                 ├─ [pronto] Player + CameraRig + Hud mínimo (main.js: título → jogo → pausa)
                                                 └─ [proposto] Combat, FX, Enemies, Bosses, Story, UI completa, Audio, Save
```

- **Um reino por vez**: `G.world` é uma instância de `World` criada a partir da *definição do reino* (ver §5). Trocar de reino =
  `world.dispose()` + `new World(def)`.
- **Build**: `tools/build.mjs` empacota `src/main.js` em `game/game.js` (IIFE, alvo chrome110). O alias `three/addons` aponta para
  `node_modules/three/examples/jsm`. Com `--prod` minifica e remove o sourcemap.
- **Estado global**: `G` em `src/state.js` (renderer, composer, scene, camera, world, sky, light, player, enemies, flags, settings…).
  `G.settings.quality` ∈ `baixo | medio | alto | ultra` escolhe um preset de `QUALITY` (resolução, sombra, MSAA, bloom, grama, árvores, alcance de visão).

## 2. Renderização **[pronto]**

`src/renderer.js`
- `createRenderer(container)`: `WebGLRenderer` (sombras `PCFShadowMap`, tone mapping ACES controlado por `toneMappingExposure`).
- `buildComposer(scene, camera)`: `EffectComposer` (HalfFloat, MSAA conforme qualidade) →
  `RenderPass` → `UnrealBloomPass` (`G.bloom`) → `OutputPass` → **passe de grade** próprio (`G.grade`, uniforms:
  `uSat uContrast uVignette uTint uLift uGain uAberr uHurt uFade uFadeColor uDesat uFlash uTime`).
  `uHurt` = flash vermelho de dano, `uFade`/`uFadeColor` = transições entre reinos, `uFlash` = clarão (relâmpago, cura).
- `resize()`, `adaptiveScale(dt)` (reduz a resolução interna se o FPS cair).

## 3. Céu, atmosfera e luz **[pronto]**

`src/sky.js`
- `Sky`: domo com shader (gradiente, sol, lua, estrelas, nuvens FBM, **fenda dourada** `setRift(dir, intensidade)` — a alma presa no céu).
  `bakeEnv()` gera o ambiente PMREM (chamar quando a atmosfera muda bastante); `update(dt, camPos)`.
- `makeAtmo({...})` cria uma *atmosfera* (cores do céu, sol, hemisfério, neblina `fogCol/fogDen`, nuvens, estrelas, exposição, bloom,
  saturação/contraste/vinheta/tint, `below` para ambientes subterrâneos). `blendAtmo(out, a, b, t)` interpola; `cloneAtmo`.
- `Lighting`: `apply(atmo)` empurra tudo para céu/luzes/neblina/exposição/bloom/grade; `follow(alvo)` posiciona a luz direcional com sombras
  seguindo o alvo (com *snap* de texel para não tremer). `G.light.cur` guarda a atmosfera aplicada (a água lê dela).
- **Dia/noite**: `atmoAt(fase)` em `realms/valdoria.js` interpola 8 chaves por ângulo solar (radianos; `2.55` = fim de tarde dourado, padrão).
  *Pendente*: suavizar a intensidade da luz no momento em que a luz principal troca do sol para a lua (`Lighting.follow`).

## 4. Mundo **[pronto]**

`src/world.js` — `new World(def)`
- Terreno em **quadtree** com chunks de 64–1024 m (32 segmentos + saias); `desiredLeaves` decide a divisão pela distância à câmera;
  construção incremental (`processQueue`, orçamento de ms por quadro); chunks obsoletos só são removidos quando a área nova está pronta.
  `preload(x, z)` carrega tudo ao redor de forma síncrona (tela de carregamento; ~1,5 s em software).
- Amostragem: `height(x,z)`, `normalAt(x,z,out)`, `inWater(x,z,depth)`.
- **Colisores 2D** em hash espacial (célula 8 m): círculo `{x,z,r}` ou caixa orientada `{x,z,hw,hd,rot}`;
  `addCollider(c, chunk?)`, `removeCollider(c)`, `resolve(pos, raio)` (empurra o ponto para fora; devolve se houve contato),
  `blockedAt(x,z,r)` (projéteis; ignora colisores com `low:true`).
- Ganchos: `world.animated` (callbacks `(dt, cam)` por quadro), `world.lights`, `world.statics` (Group para props estáticos).
- `update(dt, camPos)`, `dispose()`.

`src/flora.js` — vegetação/rochas instanciadas por chunk, 3 LODs (0 ≤ 64 m com grama e colisores; 1 = 128 m; 2 = 256 m).
Espécies: `oak birch pine dead bush rock(boulder) reed willow fey shroom crystal bone ash spire marble cypress gold(goldpile) mine(stalagmite)`.
Vento por `onBeforeCompile`; partes brilhantes (`glow`) com material emissivo.

`src/water.js` — plano 5200² que segue a câmera (snap de 50 m); `style` 0 = água (fresnel, ondas, brilho), 1 = lava, 2 = mar de nuvens.

## 5. Contrato de um **reino** (definição passada ao `World`) **[pronto]** + extensões **[proposto]**

```js
export default {
  id: 'valdoria', name: 'Valdoria', size: 1300,           // meia-largura jogável em metros (o mundo vai de -size a +size)
  waterLevel: 0,
  waterStyle: { style: 0, deep: '#0c4a68', shallow: '#3aa3a8', opacity: 0.82, speed: 1 },
  height(x, z) { ... },                                    // altura do terreno (deve ser barata e determinística)
  color(x, z, h, ny, out /* THREE.Color */, chunkSize) { ... },
  flora: { seed, palette: {}, species: [{ sp, cell, scale:[a,b], maxLod, keep:[l0,l1,l2], shadow, big, tint, w(x,z,h,ny) }], grass: { count, lo, hi, w } },
  zones(x, z) { ... },                                     // opcional, usado só pelo próprio reino
  chunkProps(world, chunk, group, lod) { ... },            // opcional: pontos de interesse por chunk (lod <= 1)
  dayCycle: true,

  // [proposto] extensões para o jogo completo:
  atmo(fase) { return atmosfera },                         // ou atmosfera fixa em `atmoFixed`
  setup(game) { /* cria NPCs, inimigos, velas, portais, baús, arenas; usa game.spawn*(...) */ },
  spawns: { chegada: { x, z, yaw }, ... },                 // pontos de entrada por portal/vela
  music: 'valdoria',                                       // chave da trilha
}
```

Dica: pontos de interesse planos (vila, arena) — `addFlat(x, z, raio, borda)` em `realms/valdoria.js` achata o terreno antes de construir.

## 6. Personagens **[escrito; o cavaleiro, as 6 armas e as animações já foram vistas na folha de contato — os outros 21 kits não]**

### 6.1 Rig (`src/rig.js`)
- `new Rig(kit, { scale, ghost, opacity })`. Kits: `knight legion captain gorthak brute archer skeleton goblin imp demon fae aelindra valerian grimbolt death aveline hermit smith priest boy fisher spectre`.
- Articulações (`rig.j.*`): `hips spine head sR eR sL eL hR kR hL kL fR fL`; `rig.handR/handL` (encaixe de armas), `rig.wpnR/wpnL` (grupo da arma, com rolagem), `rig.back` (costas).
- A geometria é gerada por kit (`humanoid()` + `HEADS`) com **cor por vértice** e cacheada; cada instância cria materiais próprios (metal/pano/brilho)
  para poder piscar no dano (`rig.flash(r,g,b,t)` via emissivo). `RIM` (uniform global) controla a luz de contorno — atualize `RIM.uRimCol` com a cor do céu.
- **Capa = tecido simulado em espaço de mundo** (`Cape` em `rig.js`): grade 9×5 com verlet de passo variável, restrições de distância (comprimento, largura, dobra), arrasto do ar na normal do tecido
  (a capa abre ao correr e voa ao esquivar), colisão com 9 esferas presas às articulações (tronco, bacia, coxas, canelas) e com o chão (`rig.cape.ground = (x,z) => altura`, definido pelo `Player`).
  A fileira de cima é presa aos ombros; teleporte (> 2 m num quadro) reinicia a capa pendurada. Chame `rig.updateCape(dt, vx, vz, vy)` **depois** de posicionar a raiz; a física usa o movimento real do mundo,
  os argumentos de velocidade só valem com `rig.cape.useArgs = true` (a folha de contato, onde o personagem não sai do lugar, os usa como vento). Custo ≈ 30 µs por capa e quadro, sem alocações.
  O kit precisa de `cape: { c:[a,b], trim }`. O material usa `rimify` (contorno de luz): ele lê a variável `normal` do fragment shader (existe até em material *flat-shaded*, onde `vNormal` não existe) e limita o brilho especular (joelho em 1,2) para o sol baixo não estourar os frisos dourados.
- Frisos dourados (`t`) são **metal**; só brilham (material `glow`) em kits mágicos (`glowRunes`, `glow` ou `glowTrim`). Olhos, runas e emblemas continuam brilhando.
- `rig.reachGrip(peso)`: IK em forma fechada do braço esquerdo para a 2ª empunhadura da arma de duas mãos (`rig.equipped.grip2 = { obj, z0, z1 }`;
  a mão desliza pelo trecho `[z0,z1]` do cabo, no ponto mais próximo do ombro). O `Animator` chama sozinho (`animator.grip`, desliga ao morrer). Sem alocação por quadro.

### 6.2 Convenção de sinais (a parte que mais confunde)
Personagem olha para **+Z**; o lado **direito** do personagem é **−X** (o esquerdo é +X). Ordem de Euler: ombros/quadris `XZY`, tronco/quadril-raiz/cabeça `YXZ`.

| Helper (`anim.js`) | Significado (valores positivos) | Valor bruto aplicado |
|---|---|---|
| `R(fwd,out,twist)` | braço **direito** levantado à frente / afastado do corpo / torção | `[-fwd, twist, -out]` |
| `Lf(fwd,out,twist)` | braço **esquerdo** | `[-fwd, -twist, out]` |
| `E(bend,twist)` | cotovelo dobrado (antebraço sobe à frente) | `[-bend, twist, 0]` |
| `Hp(fwd)` | coxa à frente | `[-fwd, 0, 0]` |
| `Kn(bend)` | joelho dobrado (canela para trás) | `[bend, 0, 0]` |
| `Sp(lean,yaw,roll)` | `lean>0` inclina para frente; `yaw>0` gira para a esquerda do personagem | cru |

Com o braço levantado na horizontal (`fwd≈1.5`), `out` vira **varredura horizontal** (é assim que os cortes laterais são escritos).
Escalares da pose: `hy` (altura do quadril), `hz` (avanço do quadril), `wr`/`wl` (rolagem da arma direita/esquerda em torno do próprio eixo).

### 6.3 Animator (`src/anim.js`)
Camadas, nesta ordem: **locomoção** (ciclo de passada, respiração) → **pose "pronto"** da arma (braços seguram, tronco soma) →
**hold** (bloqueio/mira/carga, peso suave) → **golpe** (poses-chave com máscara de articulações) → **sobreposição de corpo inteiro**
(`rollAnim`, `deathAnim`, `staggerAnim`) → **reação a dano** (aditiva) → `extra(P, anim)` (gancho livre).
`animator.update(dt, { speed, vF, vS, crouch, air, stride })` — `vF`/`vS` = velocidade para frente/lateral em m/s no referencial do personagem.
`play(moveCompilado, vel)`, `setHold(h, peso)`, `playOvr(c, vel, manter)`, `hit(yawDoGolpe, força)`; `animator.finished` fica `true` quando o golpe termina.
`compileKF(kf, dur, pronto, keepEnd)`: por padrão a última pose volta ao "pronto"; com `keepEnd=true` (morte/queda) ela **fica** na última pose.
Uma animação de corpo inteiro pode ter `c.spin(u)` (giro do quadril, rad) e `c.lift(u)` (elevação do quadril, m) — a rolagem usa os dois para não atravessar o chão.

### 6.4 Armas (`src/weapons.js`)
`WEAPONS[id]` são dados; `getWeapon(id)` devolve a versão compilada (`ready`, `lightC[]`, `heavyC`, `sprintC`, `bashC`, `blockH`, `drawH`).
`equip(rig, id)` / `unequip(rig)` montam/removem os modelos nas mãos. Campos de um golpe:

| Campo | Significado |
|---|---|
| `dur` | duração total (s) |
| `hit:[t0,t1]` | janela de acerto (s); `multi` = intervalo para acertar de novo (golpes giratórios) |
| `dmg` | multiplicador sobre `arma.dano`; `reach` m; `arc` rad (arco total à frente; 6.3 = 360°) |
| `stam`, `stagger`, `lunge` | custo de estamina, poise quebrado, avanço do personagem (m) durante o golpe |
| `charge` | segundo da animação em que ela **segura** enquanto o botão continua apertado (golpe pesado carregável) |
| `shock`, `thunder`, `pierce` | onda de choque (raio em m), trovão, atravessa inimigos |
| `trail:[t0,t1]` | quando desenhar a trilha da lâmina; `side`: `R`, `L` ou `LR` (qual mão/lâmina) |
| `kf` | `[[t, poseParcial, ease], ...]`; `ease` ∈ `io in out in2 out2 lin back snap`. O último quadro volta ao "pronto". |

Modelo de arma: lâmina ao longo de **+Z**, largura em Y (gume em −Y), espessura em X, empunhadura na origem; `userData.tip/base` guardam os pontos da trilha.

## 7. Entrada **[escrito]**

`src/input.js` — `Input(el)`: `down/hit/rel` (teclas por `KeyboardEvent.code`), `mdown/mhit/mrel` (mouse), `move(out)` (eixos −1..1, teclado + analógico),
`look(out)` (delta do mouse/analógico direito), `poll()` no início do quadro e `endFrame()` no fim, `lock()/unlock()` (pointer lock).
Para testes: `press/release/tap/click` + `flushTaps/flushClicks`.

## 7.1 Jogador, câmera e HUD mínimo **[pronto — visto em captura de tela; o combate (dano) é do M2]**

`src/player.js` — `new Player({x,z,yaw})` cria o `Rig('knight')` + `Animator`; `player.update(dt, input|null, camYaw)` (null = sem controle, usado no título).
Máquina de estados `free | roll | attack | dead`; campos úteis: `pos, vel, yaw, hp/maxHp, stam/maxStam, ess/maxEss, weaponId, w` (arma compilada), `grounded, guard, aiming, sprinting, invuln, combo`.
`T` (exportado) reúne os parâmetros de movimento/recursos (andar 3,3 m/s, correr 6,4, pulo 7,6, rolagem 0,62 s com i-frames em 0,06–0,42 s, estamina 100…); dá para mexer em jogo por `__dev.T`.
Controles (ver `docs/DESIGN.md` §3): `WASD` mover (relativo à câmera), `Shift` correr, `Espaço` rolar, `Shift+Espaço` pular, botão esquerdo = golpe leve **ao soltar** (encadeia em combo;
segurar > 0,18 s = golpe pesado, que **segura a pose** no segundo `charge` enquanto o botão estiver apertado), botão direito = guarda (arco: mira), `1`–`6`/roda = trocar de arma,
`Tab`/botão do meio = trava de mira (lido em `C.lock`, **ainda sem alvos**). Gamepad: `A` pular, `B` rolar, `RB` leve, `RT` pesado, `LT` guarda, `LS` correr, direcional ←/→ arma.
Golpes: `weapons.js` fornece `lightC[]/heavyC/sprintC/bashC`; o jogador escolhe (guarda+golpe = pancada de escudo; correndo = golpe de corrida), aplica `lunge` (avanço) antes da janela de acerto,
aceita *buffer* de 0,4 s e cancela a recuperação com rolagem. **Dano causado ainda não existe** (`combat.js`, M2); `player.damage(n, yaw)` e `player.die()/respawn()` existem para testes e para o M2.
Física: gravidade, **limite de inclinação** (não sobe > ~51°, desliza pela curva de nível), `world.resolve` (troncos/rochas), água rasa deixa lento e **água > 1,2 m é parede**, limites do mundo.

`src/camera.js` — `CameraRig`: órbita (`yaw` = para onde a câmera olha, 0 = +Z; `pitch` > 0 = câmera acima), distância 4,4 m (roda do mouse 2,2–7,5), deslocamento de ombro, **colisão da haste** com terreno/água/troncos
(encolhe na hora, volta devagar), FOV +6° correndo e −14° mirando, `shake(a)`, `title(dt, p)` (órbita lenta do menu) e `snap(p, yaw)`. Sensibilidade `CAM.sens × G.settings.sens`.

`src/hud.js` — **provisório** (a interface completa é da Trilha C, `ui.js`): barras de vida/estamina/essência, arma e slots 1–6, tela de título, pausa e “Você morreu”. Estilo injetado pelo próprio módulo.

`src/main.js` — laço `frame → simulate(dt) → render`; `G.mode`: `title` (câmera orbitando o cavaleiro) → `play` (clique no título trava o mouse) → pausa ao perder o pointer lock ou a janela (`blur`); `dev` = câmera livre de testes.
Ponto de partida: `findOpen()` procura, em espiral e de forma determinística, uma clareira (sem colisores num raio de 10 m) perto de Vale-Claro.

## 8. Harness de desenvolvimento **[pronto]** (`src/main.js`)

`window.__dev`: `G`, `THREE`, `T`, `CAM`, `cam(x,y,z,tx,ty,tz)` e `ground(x,z,offset,alvoX,alvoZ,altAlvo)` (câmera livre; entram em modo `dev`: sem título/HUD/jogador), `time(fase)`, `prep()` (pré-carrega chunks;
devolve ms), `info()`. **Jogo:** `start()` (entra no jogo sem travar o mouse), `freeze(bool)` (congela a simulação, o desenho continua — captura determinística), `run(segundos, {keys, mouse, look, keep})`
(roda em passos de 1/60 s com teclas/botões simulados; `keep:true` mantém apertado; devolve `snap()`), `release()` (solta tudo), `snap()` (estado do jogador/câmera), `player`, `camRig`, `input`.
Parâmetros de URL: `?p=<fase solar>`, `?start=1` (entra direto no jogo) e `?dev=1` (câmera livre). `window.__ready = true` quando pronto (as capturas esperam por isso).
**Várias capturas numa sessão:** `node tools/shots.mjs saida.png <colunas> <larg> <alt> "<js1>" "<js2>" …` executa cada passo e monta uma folha de contato do jogo em execução, por exemplo
`node tools/shots.mjs out.png 3 640 360 "(__dev.start(),__dev.freeze(true))" "__dev.run(0.7,{keys:['KeyW'],keep:true})" "(__dev.release(),__dev.run(0.3,{keys:['KeyW','Space']}))"`.

**Folha de contato** (`game/sheet.html` + `src/sheet.js`; entrada de build separada, **só em desenvolvimento** — não entra no `build:prod` e deve ficar fora do pacote final):
`__sheet.show(células, { cols, az, el, dist, ty, fov })` desenha uma grade de quadros e devolve as medidas (altura e caixa, em m) de cada um;
`__sheet.seq(kit, arma, anim, [t…], extra)` gera uma sequência do mesmo golpe/pose. Célula: `{ kit, weapon, anim, t, az, el, dist, ty, fov, label }`;
`anim` ∈ `ready walk run light0..3 heavy sprint bash block draw roll death collapse stagger`; `t` ∈ 0..1 dentro da animação;
`az` em graus (0 = de frente, −90 = lado **direito** do personagem, 90 = esquerdo, 180 = costas). No chão: cone cinza = frente (+Z), esfera vermelha = lado direito (−X).
Exemplo (servidor em `npm run serve`):
`node tools/shot.mjs out.png "__sheet.show(__sheet.seq('knight','espada','light0',[.1,.3,.5,.8],{az:-90,dist:5}),{cols:4})" 500 1600 560 http://localhost:8123/sheet.html`

## 9. Contratos **[proposto]** para o que falta

**Entidade** (jogador, inimigos, chefes, NPCs hostis):
`{ pos:Vector3, vel:Vector3, yaw, hp, maxHp, radius, height, team:'player'|'enemy', alive, poise, status:{burn,frozen,shock,bleed}, takeHit(pkt), update(dt) }`

**Pacote de dano** `pkt`: `{ dmg, kind:'phys'|'fire'|'ice'|'lightning'|'shadow'|'holy', stagger, knock:Vector3?, from:Entidade, crit?:boolean, pierceGuard?:boolean }`.
Defesa do jogador: bloqueio (arco do `block` da arma; consome estamina; *parry* nos primeiros ~0,2 s), esquiva com i-frames (~0,35 s).

**FX** (`G.fx`): `burst(tipo, pos, opts)`, `trail(...)`, `bolt(a, b, opts)`, `telegraph.circle/cone/line(...)` (marcação no chão dos ataques de chefe),
pool de 4–6 `PointLight`, `shake(intensidade)`, `hitstop(segundos)`.

**Diretor** (`G.director`, cenas assíncronas): `await say(quem, texto, {voz, escolhas})`, `await cam({pos, alvo, dur})`, `await wait(s)`, `await fade(cor, dur)`,
`await moveTo(entidade, x, z)`, `setFlag/getFlag`, `skip()` (pular a cena). Cada cena é uma função `async` em `src/story.js`.

**Salvar** (`localStorage['alma-de-cinzas.save']`, JSON): `{ v, realm, pos, yaw, hp, flags, deaths, marca(0..7), cinzas, armas:[ids], armaAtual, poderes:[ids], selos:[...], memorias:[...], velas:[...], grimorio:[...], tempo }`.

## 10. Armadilhas conhecidas

- A câmera de teste dentro de uma copa de árvore mostra só um polígono verde (use `__dev.ground`).
- `renderer.info` com composer conta só o último passe; use `renderer.info.autoReset = false` para estatísticas reais.
- Electron como root: `--no-sandbox` na linha de comando; captura sem GPU: `ALMA_SOFTWARE_GL=1 ALMA_SHOT=arquivo.png xvfb-run -a node_modules/.bin/electron . --no-sandbox`.
- `locomotion()` em `anim.js` tem um trecho de abdução lateral das pernas que ficou confuso — reescrever ao ver o resultado na tela.
- A fenda dourada no céu (`setRift`) e a transição sol→lua ainda não foram integradas ao jogo.
