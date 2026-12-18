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
  `RenderPass` → oclusão de contato no alto e ultra (12 e 20 amostras de profundidade) → `UnrealBloomPass` (`G.bloom`) → `OutputPass` → **passe de grade** próprio (`G.grade`, uniforms:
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
  A luz direta se apaga no horizonte antes de trocar de direção. A água acompanha a cor e a direção da mesma luz.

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

`src/water.js` — plano 5200² que segue a câmera (snap de 50 m); `style` 0 = água (fresnel, ondas, brilho, espuma recortada na malha do terreno até o LOD 1, reflexos locais via Reflector no alto e ultra), 1 = lava, 2 = mar de nuvens.

### 4.1 Materiais PBR por reino

O catálogo de `src/texturas_catalogo.js` define as escalas. As imagens ficam em `game/texturas/`. Consulte `game/texturas/LEIA-ME.md` para gerar os mapas e escolher materiais de cada reino.

- `src/pbr.js` reúne grama, terra, cascalho e rocha em camadas. O terreno usa a posição no mundo, a inclinação, a distância da trilha e a altura da margem. As UV não recomeçam nos limites dos setores.
- `src/realms/superficies.js` reúne sete acabamentos de fachadas, telhados e pisos quando o primeiro setor construído precisa deles. Cada conjunto usa três amostradores, um de cor em sRGB, um de normal e um de oclusão, rugosidade e metalicidade (ORM).
- `src/texturas.js` mantém `materialPBR(nome, opções)` em cache e `repeticoes(nome, largura, altura)` na escala real. Para personalizar um material, clone-o. `prontoPBR(material)` espera os mapas compartilhados. A partir da qualidade média, `src/folhagem.js` usa quatro cartões locais com recorte por alfa e vento. Valdoria usa até 15 materiais ativos no total, ou 11 na qualidade baixa. Feéria usa musgo, chão de floresta e rocha com musgo. Do médio ao ultra, acrescenta folhas de Feéria, samambaias e flores.
- Depois de `world.preload(x,z)`, use `await world.pbr.pronto` e confira `world.pbr.falha` antes de capturar. O carregamento é assíncrono. Ao mudar de reino, chame `world.dispose()` **antes** de criar o próximo mundo. Isso libera os lotes e chama `descartaPBR()` para limpar o cache dos cartões. Cada reino solicita apenas os materiais que usa.
- Para verificar a carga local, a renderização e o descarte no Chromium, rode `npm run build` e `node tools/teste-pbr.mjs` com o Playwright usado em `tools/shot.mjs`.

## 5. Contrato de um **reino** (definição passada ao `World`) **[pronto]** + extensões **[proposto]**

```js
export default {
  id: 'valdoria', name: 'Valdoria', size: 1300,           // meia-largura jogável em metros (o mundo vai de -size a +size)
  waterLevel: 0,
  waterStyle: { style: 0, deep: '#0c4a68', shallow: '#3aa3a8', opacity: 0.82, speed: 1 },
  height(x, z) { ... },                                    // altura do terreno (deve ser barata e determinística)
  piso(x, z, altura) { ... },                             // opcional, devolve a altura caminhável sobre estruturas
  color(x, z, h, ny, out /* THREE.Color */, chunkSize) { ... }, // pode retornar distância à estrada em metros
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

**Limbo**. Em `src/realms/limbo.js`, `veu` controla as faixas luminosas do céu e `waterStyle.passos` habilita as ondas na água. Ambos ficam inativos nos demais reinos. A mesa retorna a Lanterna apagada. O teste `node tools/teste-limbo-visual.mjs` faz a troca pela lógica e confere o descarte.

**Árvore Morta e Pântano**. O centro de cada encontro fica livre em `PLACES.arvore` e `PLACES.pantano`. A distância em `roadD` considera a trilha estreita da Árvore Morta. O acesso norte ao Pântano usa a altura do terreno e dispensa um piso extra. O campo opcional `waterStyle.brejo` recebe as coordenadas do centro da água turva. A bruma reutiliza o relógio do ambiente a partir da qualidade média. Testes em `tools/teste-clareira.mjs` e `tools/teste-pantano.mjs`.

**Detalhes da mata**. Cada espécie pode filtrar a região por `regiao(x,z)` antes de consultar o relevo. A malha informa `ch.divisoes` para a projeção das folhas sobre os triângulos do chão. O teste `tools/teste-mata.mjs` inclui as duas metades de uma célula em declive.

**Ponte a norte de Vale-Claro**. A estrada de (−60, 520) a (−30, 380) cruza o rio por um tabuleiro de 84 m com seis vãos. O piso tem perfil parabólico e as laterais têm colisores. Teste com `node tools/teste-ponte.mjs`.

**Litoral de Valdoria**. O Farol está em (−400, 1000). O cais se estende de (−362, 1008) a (−344, 1008).
`world.height` aplica `piso` para a física e a câmera. A malha do terreno e a espuma usam `def.height` para preservar o fundo sob as tábuas.
O motor de colisão 2D só suporta uma altura caminhável por coordenada. Teste com `node tools/teste-litoral.mjs`.

**Vale-Claro** usa `chunkProps` em `src/realms/vale-claro.js`. Cada objeto pertence ao chunk que contém seu centro.
`Construcao` reúne as peças em até duas malhas por chunk (opacas e luminosas), com `ownGeo` para descarte por `Flora.dispose`.
As caixas usam o sinal inverso da rotação Y para o hash XZ. A praça tem raio livre de 6 m em (−80, 700).
A casa de Aveline fica em (−95, 703), a forja em (−63, 704,5) e o Moinho Parado em (−67, 643).
O teste `node tools/teste-vale.mjs` verifica os dois níveis de detalhe, as saídas da praça e o descarte dos colisores.

### 5.1 Travessia entre Valdoria e Feéria

`src/portais.js` consulta a entrada antes da simulação. Pressione E a menos de 4,5 m do Círculo de Pedras (−830, 150) ou do arco de retorno (0, 104). O controle usa X sem LB. A transição escurece a tela, retira os habitantes da cena e da lista de alvos, limpa projéteis, descarta o mundo anterior e espera as texturas do novo reino. O jogador mantém os atributos e a arma. Os soldados voltam com o próprio estado na mesma sessão. O ponto de renascimento de Valdoria é restaurado no retorno.

A atmosfera de Feéria é fixa e o tema é `feeria`. M abre a carta do reino atual. Para testar as duas direções a partir do build local, execute `node tools/teste-portais.mjs`.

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
`equip(rig, id, { style, trail })` / `unequip(rig)` montam/removem os modelos nas mãos (`style:'legion'` = espada de ferro escuro e escudo carmesim com espetos; `trail:[r,g,b]` = cor da trilha da lâmina). Campos de um golpe:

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

**Arco** (`weapons.js`): `MESH.arco()` (Arco de Luar: recurvo, meia altura 0,6 m, `userData.H/z0`; ainda **sem variante da Legião**) e `MESH.flecha(estilo)` (`'luz'` do jogador, `'brasa'` da Legião; eixo +Z, ponta em 0,7). `equip(rig, 'arco')` monta o arco em `rig.wpnL` (sem rotação), a corda (2 cilindros HDR) e uma flecha encaixada em `out.bow/string/arrow`.
Poses: `bowPose(P, arma, holdW, k, pit, coice)` (camada `an.extra`, depois das outras: braço da corda do encaixe à puxada `k` 0..1, inclinação da mira `pit` e recuo `coice`), `poseBow(rig, holdW, flechaNaCorda)` (depois de `rig.apply`: contra-gira o arco para ficar em pé, a corda segue a mão direita e a flecha encaixada acompanha), `bowGrip(rig, out)` (de onde a flecha sai) e `arrowMesh(estilo)`. `sheet.js` aplica as mesmas poses (célula `{ anim: 'draw', k, pit, kick, arrow }`).

### 6.5 Inimigos (`src/enemies/`) **[o Soldado da Legião está pronto e foi visto em jogo; os demais seguem o mesmo molde]**
- `legion.js` guarda **fichas** (só dados): `SOLDADO = { kit, weapon, equip, shield, hp, poise, poiseDmg, poiseDelay, poiseRegen, dmg, radius, height, walk, run, circle, back, turn, ring, engage, lunge, reachMul,
  windSpeed, strikeSpeed, cool, recover, chain, guardChance, guardArc, absorb, guardStam, guardCost, guardCool, counter, sight, fov, sense, lose, alertR, dormant, hide, corpse }`.
  Um inimigo novo de espada/lança/martelo é uma ficha nova registrada em `enemies/index.js` (`TIPOS`). Comportamentos diferentes (arqueiro, lobo, chefes) herdam de `Enemy` e sobrescrevem estados.
- `enemy.js` — `new Enemy(ficha, x, z, yaw, semente)`; `spawn(tipo, x, z, yaw)` (`enemies/index.js`) cria, põe na cena e registra em `G.combat`. Estados: `idle → chase → attack → recover → chase…`, mais `stagger`, `return` e `dead`.
  - **Percepção**: vê no cone `fov` até `sight` m e "ouve" em `sense` m; o primeiro que percebe acorda o grupo (`alertR`) e tem um tempo de reação antes de atacar. Perde o jogador além de `lose` m (ou se ele morrer) e **volta para casa**.
  - **Ficha de ataque** (`combat.claim/release`): no máximo **2** inimigos atacam ao mesmo tempo; os demais **cercam** o jogador no anel `ring`, andando de lado.
  - **Golpes telegrafados**: usam os golpes leves da arma (`getWeapon(ficha.weapon).lightC`): preparação lenta (`windSpeed`), golpe rápido (`strikeSpeed`), brilho de aviso e trilha de brasa; combo com chance `chain`; o avanço (`lunge`) acontece logo antes da janela de acerto.
  - **Guarda** (ficha com `shield`): ergue o escudo quando o jogador começa um golpe por perto (`guardChance`), absorve `absorb` do dano e gasta `guardStam`; golpe pesado, pancada de escudo ou desgaste **quebram a guarda** (fica atordoado: crítico x2).
  - **Poise**: cada golpe tira `stagger × poiseDmg` (x1,35 durante a preparação do golpe); zerado, o inimigo cambaleia. `stun(t)` (aparar, guarda quebrada) deixa-o aberto por `t` s.
  - **Morte**: animação de queda, o corpo afunda após `corpse` s e `dispose()` o tira da cena e de `G.enemies`. A IA usa RNG com semente (`mulberry32`), nunca `Math.random()`.
  - **Estados e poderes** (§7.3): `st` (estados alterados), `timeK` (fator de tempo: 1 normal, 0,55 gelado, 0 congelado — multiplica o `dt` do `update`), `stagger(t)` (interrompe o que faz por `t` s **sem** ficar aberto a crítico, ao contrário de `stun`),
    `hurtDot(d, tipo)` (dano contínuo sem empurrão nem hit-stop). Campos opcionais da ficha: `res: { fire: 0.5, phys: 0.2, … }` (multiplica o dano por tipo; ausente = 1) e `tags: ['undead' | 'demon' | 'ghost']` (a Luz fere quem tem
    `undead`/`demon`; `ghost` leva ×1,5). Com **Medo** (`st.fear > 0`) `_chase` larga a guarda e a ficha de ataque, dá as costas e foge em vez de atacar.
  - Longe e sossegado (`dormant` m) o inimigo não gasta CPU; custo medido ≈ 0,2 ms por quadro com 3 soldados (GL por software, só a simulação).

## 7. Entrada **[escrito]**

`src/input.js` — `Input(el)`: `down/hit/rel` (teclas por `KeyboardEvent.code`), `mdown/mhit/mrel` (mouse), `move(out)` (eixos −1..1, teclado + analógico),
`look(out)` (delta do mouse/analógico direito), `poll()` no início do quadro e `endFrame()` no fim, `lock()/unlock()` (pointer lock).
Para testes: `press/release/tap/click` + `flushTaps/flushClicks`.

## 7.1 Jogador, câmera e HUD mínimo **[pronto — visto em captura de tela]**

`src/player.js` — `new Player({x,z,yaw})` cria o `Rig('knight')` + `Animator`; `player.update(dt, input|null, camYaw)` (null = sem controle, usado no título).
Máquina de estados `free | roll | attack | cast | hurt | dead`; campos úteis: `pos, vel, yaw, hp/maxHp, stam/maxStam, ess/maxEss, weaponId, w` (arma compilada), `grounded, guard, aiming, sprinting, invuln, combo`.
`T` (exportado) reúne os parâmetros de movimento/recursos (andar 3,3 m/s, correr 6,4, pulo 7,6, rolagem 0,62 s com i-frames em 0,06–0,42 s, estamina 100…); dá para mexer em jogo por `__dev.T`.
Controles (ver `docs/DESIGN.md` §3): `WASD` mover (relativo à câmera), `Shift` correr, `Espaço` rolar, `Shift+Espaço` pular, botão esquerdo = golpe leve **ao soltar** (encadeia em combo;
segurar > 0,18 s = golpe pesado, que **segura a pose** no segundo `charge` enquanto o botão estiver apertado), botão direito = guarda (arco: mira, e o esquerdo segurado puxa a corda — §7.3), `1`–`6`/roda = trocar de arma,
`Tab`/botão do meio = trava de mira (§7.2), `Q` `R` `F` `C` `V` = poderes (§7.3). Gamepad: `A` pular, `B` rolar, `RB` leve (arco: tiro rápido), `RT` pesado (arco: puxa a corda), `LT` guarda (arco: mira), `LS` correr, direcional ←/→ arma, `LB` + `X`/`B`/`Y`/`A`/direcional ↑ = poderes (**nunca testado com um controle de verdade**).
Golpes: `weapons.js` fornece `lightC[]/heavyC/sprintC/bashC`; o jogador escolhe (guarda+golpe = pancada de escudo; correndo = golpe de corrida), aplica `lunge` (avanço) antes da janela de acerto,
aceita *buffer* de 0,4 s e cancela a recuperação com rolagem. O dano causado e recebido está em §7.2 (`takeHit`); `player.damage(n, yaw)` aplica dano direto (queda, testes) e `player.die()/respawn()` existem para o laço de morte.
Poderes e cura: `powers[id]` (liberado?), `cd[id]` (recarga restante), `_startCast(id)`, `shadowT` (janela do golpe sombrio), `graceT` (invulnerabilidade curta: depois de apanhar ou ao começar um poder com `inv`), `heal(vida, segundos)` (cura ao longo do tempo; sem `segundos` é na hora;
não passa de `maxHp`; morrer cancela). Detalhes em §7.3.
Física (`body.js`, §7.2): gravidade, **limite de inclinação** (não sobe > ~51°, desliza pela curva de nível), `world.resolve` (troncos/rochas), água rasa deixa lento e **água > 1,2 m é parede**, limites do mundo.

`src/camera.js` — `CameraRig`: órbita (`yaw` = para onde a câmera olha, 0 = +Z; `pitch` > 0 = câmera acima), distância 4,4 m (roda do mouse 2,2–7,5), deslocamento de ombro, **colisão da haste** com terreno/água/troncos
(encolhe na hora, volta devagar), FOV +6° correndo e −14° mirando, `shake(a)`, `title(dt, p)` (órbita lenta do menu) e `snap(p, yaw)`. Sensibilidade `CAM.sens × G.settings.sens`.

`src/hud.js` — **provisório** (a interface completa é da Trilha C, `ui.js`): barras de vida/estamina/essência, arma e slots 1–6, tela de título, pausa e “Você morreu”, e `foes(câmera, inimigos, alvo)`: barras de vida flutuantes dos inimigos em combate (até 8, a 30 m; azul quando atordoados) e a marca + nome do alvo travado. Estilo injetado pelo próprio módulo.

`src/main.js` — laço `frame → simulate(dt) → render` (em `simulate`: hit-stop → jogador → inimigos → separação de corpos → câmera → FX → barras dos inimigos); `G.mode`: `title` (câmera orbitando o cavaleiro) → `play` (clique no título trava o mouse) → pausa ao perder o pointer lock ou a janela (`blur`); `dev` = câmera livre de testes.
Ponto de partida: `findOpen()` procura, em espiral e de forma determinística, uma clareira (sem colisores num raio de 10 m) perto de Vale-Claro. Três soldados de teste ficam ~34 m ao norte dele (**PROVISÓRIO**: a colocação real de acampamentos e patrulhas é do mundo, Trilha B).

## 7.2 Combate, efeitos e corpos **[pronto — visto em jogo com o Soldado da Legião]**

`src/combat.js` — `G.combat = new Combat()`; `G.enemies` e `combat.ents` são o mesmo array.
- `melee(atacante, golpe, danoBase, hitSet)` é chamado **a cada quadro** enquanto a janela `hit` do golpe está aberta: acha os alvos hostis no setor (`reach` do atacante até a borda do alvo, `arc` com folga pelo raio do alvo, altura);
  `hitSet` impede acertar o mesmo alvo duas vezes no mesmo golpe (golpes com `multi` esvaziam o conjunto a cada intervalo). Quem ataca o jogador é um inimigo (`team:'enemy'`); quem ataca inimigos é o jogador.
- Regras do **jogador**: alvo de costas (olhando para longe do atacante, cone de ±69°) → x1,5 (adagas x3); alvo `stunned` → x2; o 1º golpe depois do Passo da Morte (`jogador.shadowT > 0`) é sempre pelas costas e crítico, com ×1,5 a mais (§7.3); onda de choque do martelo (`shock`) acerta em área.
- Pacote de dano (um só objeto reaproveitado; `takeHit` é síncrono): `{ dmg, stagger, kind, from, m, crit, back, guardBreak, pierceGuard, proj (veio de uma flecha), nx, nz (direção atacante→alvo), x, y, z (ponto do impacto) }`.
- `power(atacante, alvo, dano, tipo, stagger, x, y, z, nx, nz, ignoraEscudo = true)`: golpe de poder (sem setor de golpe; o escudo não o detém por padrão). Preenche o pacote com `kind = tipo` e devolve o mesmo código de `takeHit`.
- `arrow(atacante, alvo, dano, stagger, x, y, z, nx, nz, cabeça)`: flecha (`arrows.js`, §7.3). Dano físico: cabeça ×1,5; do jogador, alvo de costas (cone de ±69°) ×1,25 e atordoado ≥ ×1,5; **escudo e guarda valem** (não fura a guarda). O pacote leva `proj: true`: metade do hit-stop e do tremor, e aparar a flecha **não** atordoa o atirador. Devolve o código de `takeHit` (0 = a flecha segue).
- `takeHit(pkt)` devolve **0** ignorado (morto, rolagem), **1** sofreu o golpe, **2** bloqueou, **3** aparou (só o jogador), **4** morreu. `combat._feedback` transforma o resultado em faíscas, hit-stop, tremor de câmera e Essência
  (+`T.essPerHit` ao acertar, o dobro ao aparar). É o ponto único para ligar efeitos sonoros de impacto quando `audio.js` existir.
- Hit-stop: `main.js` multiplica o `dt` da simulação por `combat.tick(dt)` (0,04 enquanto `combat.hitstop > 0`); a câmera e o tremor seguem em tempo real.
  Ficha de ataque: `claim(e)/release(e)` (máx. 2). `alert(x,z,r)` acorda inimigos; `nearest(x,z,yaw,maxD,cone)` escolhe alvos; `separate()` afasta corpos sobrepostos (o inimigo cede mais que o jogador).

**Defesa do jogador**: **aparar** = a guarda começou há ≤ 0,2 s (`T.parryWindow`): sem dano, devolve estamina e o atacante fica `stun(1,3 + 0,2 × stagger)`; **bloquear** (dentro do arco `block.arc` da arma) gasta `dano × block.stam` de estamina
e absorve `block.absorb`; sem estamina a guarda quebra (leva o golpe inteiro, fica `exhausted`). Golpe forte (stagger ≥ 2) sem guarda → estado `hurt` (0,5 s; cancela-se com rolagem depois de 55%). `T.grace` = invulnerabilidade curta depois de apanhar.

**Trava de mira**: `Tab` / botão do meio liga e desliga (`player.target`, `camRig.lock`); escolhe o inimigo mais perto no cone da câmera (±69°, até 28 m) ou qualquer um a ≤ 9 m. Com alvo travado o corpo o encara (exceto correndo) e os golpes saem na direção dele;
sem trava há um empurrãozinho de mira (≤ 4,2 m, cone de ±52°). A trava cai se o alvo morre ou passa de ~32 m.

`src/body.js` — física de corpos que andam, **compartilhada** pelo jogador e pelos inimigos: `stepBody(corpo, dt, params)` (inclinação máxima, água funda = parede, limites do mundo, `world.resolve`, chão, queda; devolve a velocidade de impacto).
Um corpo é `{ pos, vel, radius, grounded }`.

`src/fx.js` — `G.fx = new Fx(scene)`: pools de partículas (`sparks` aditivas 640, `dust` normais 320; tamanho em metros) — `spark(x,y,z,dx,dy,dz,n,vel,r,g,b,tam)`, `flash(x,y,z,tam,r,g,b)`, `puff(...)`,
`hit(tipo,x,y,z,dx,dz,força)` (`'carne'`, `'aco'`, `'aparar'`, `'terra'` e, dos poderes, `'fogo'`, `'gelo'`, `'raio'`, `'sombra'`, `'luz'`), `swing(rig, golpe, t)` (trilha da lâmina: fita de 20 amostras, vida 0,2 s, cor por arma ou `equip(..., {trail})`) e `update(dt)`.
Os efeitos dos poderes (cristais, cascas de gelo, raios, fumaça de sombra, pulso de luz) e das flechas estão em §7.3. Valores HDR (> 1) fazem o bloom brilhar. Sem alocação por quadro; o RNG usa semente fixa (capturas reproduzíveis).

## 7.3 Poderes, estados alterados e projéteis **[pronto — os 5 poderes e o arco vistos em jogo contra o Soldado da Legião]**

Cinco poderes gastam **Essência** (`player.ess`; só se recarrega acertando: +4 por golpe, o dobro ao aparar) e têm recarga própria. Cada um sai com um **gesto** da arma em punho.

| Poder (`id`) | Tecla · controle | Custo · recarga | O que faz |
|---|---|---|---|
| Chama da Vela (`fogo`) | `Q` · `LB`+`X` | 25 · 0,9 s | bola de fogo (21 m/s, mira o peito do alvo com antecipação): 24 de dano e explosão de 2,4 m; queima 4 s (6 de dano por segundo) |
| Geada de Aelindra (`gelo`) | `R` · `LB`+`B` | 30 · 2,5 s | onda de cristais em leque (9,5 m, ±31°): 20 de dano; até 6,5 m **congela** 2,2 s, mais longe deixa **lento** 3,5 s |
| Fúria de Grimbolt (`raio`) | `F` · `LB`+`Y` | 35 · 2,0 s | raio do céu no alvo (sem alvo, cai 12 m à frente) e até 2 saltos de 7 m com 73 % do dano: 30 de dano e **choque** 0,9 s; na água ×1,5 e salto de 11 m |
| Passo da Morte (`sombra`) | `C` · `LB`+`A` | 20 · 1,6 s | some e reaparece atrás do alvo (≤ 13 m; sem alvo, 6,5 m à frente), invulnerável 0,5 s; o 1º golpe em até 1,6 s é pelas costas garantido (×1,5 × 1,5; adagas ×3 × 1,5) |
| Luz de Valerian (`luz`) | `V` · `LB`+direcional ↑ | 40 · 3,0 s | pulso de 6,5 m: cura 32 em 1,2 s; os vivos são empurrados, cambaleiam 0,6 s e fogem (**Medo** 2,5 s); mortos-vivos e demônios levam 26 de dano sagrado |

`src/powers.js` — `PODERES[id] = { id, nome, desc, tecla, botao, custo, recarga, cor (HDR), css, dur, rel, kf, inv?, cancel? }`, `ORDEM` (ordem na interface), `castClip(poder, arma)` (compila o gesto `kf` — quadros-chave sobre a pose "pronto" da arma, no formato de `weapons.js` — e guarda por `poder:arma`).
`G.powers = new Powers()`: `charge(id, jogador)` (faíscas na ponta da arma enquanto o gesto se prepara), `release(id, jogador)` (no instante `rel` do gesto), `update(dt)` (uma vez por quadro, depois dos inimigos), `clear()` (descarta projéteis, ondas e raios em curso) e
`revealed(x, z, pad)` (o último pulso de Luz alcança o ponto? 14 m por 5 s — espectros e passagens escondidas devem consultar isto). As constantes de ajuste ficam no topo (`ICE`, `RAIO`, `SOMBRA`, `LUZ`).
- **Jogador**: `_startCast(id)` gasta a Essência e dispara a recarga **ao apertar** (interromper o gesto perde os dois), toca o gesto (estado `cast`) e chama `release` em `rel`. Falta de Essência pisca a barra (`essFlash`).
  O alvo (`castTarget`) é o inimigo travado ou o mais próximo dentro de ±0,5 rad do **yaw da câmera** (≤ 26 m); sem alvo o poder sai na direção da câmera. `inv` = invulnerável desde o início do gesto (via `graceT`); `cancel` = um toque de golpe leve cancela a recuperação do gesto.
- **Dano de poder**: sempre por `G.combat.power(...)` (§7.2), com `tipo` ∈ `fire | ice | lightning | shadow | holy`. O inimigo multiplica por `cfg.res[tipo]` e pisca na cor do tipo (`HIT_FLASH` em `enemy.js`); o impacto visual vem de `fx.hit('fogo' | 'gelo' | 'raio' | 'sombra' | 'luz')`.
- **Sem alocação por quadro**: ondas de gelo (3), cadeias de raio (4), projéteis (24), cristais (96), cascas de gelo (8), raios (16 fitas) e partículas são pools fixos.

`src/proj.js` — `Projectiles(onImpact, onFly, n = 24)`: `spawn(tipo, dono, x, y, z, vx, vy, vz, { r, g, life, pierce, …dados do poder })`, `update(dt)` em passos de 0,3 m (colide com o chão, troncos e corpos hostis; nada atravessa um corpo fino) e `clear()`.
`onImpact(p, alvo|null, x, y, z)` devolve `false` para o projétil seguir (atravessar); qualquer outra coisa o consome. É a base das flechas (`arrows.js`, abaixo); cada vaga do pool tem o índice `p.i`.

`src/arrows.js` — `G.arrows = new Arrows()`: as flechas do Arco de Luar do jogador e, em breve, as do arqueiro da Legião. Pool de 32 flechas em voo (um modelo por vaga, `'luz'` ou `'brasa'`) e 24 **cravadas** (ficam 2,8 s no chão ou tronco e afinam até sumir). `ARCO` reúne os números (gravidade 5,5 m/s², 26–50 m/s, dano 45–100 % de `arma.dano`, `pierce: 2` ×0,75).
- `shoot(dono, x,y,z, dx,dy,dz, { speed, dmg, stagger, pierce, power, style })` dispara uma flecha qualquer (é o que o **arqueiro inimigo** deve chamar, com `style:'brasa'`). `fireFromPlayer(jogador, tensão 0..1, carregada)`: sai do cabo do arco (`bowGrip`) com a **balística exata** até o ponto de mira (`solve`: arco baixo; 45° se não houver solução). `aimPoint(jogador, out)`: para onde a mira do centro da tela aponta — primeiro o inimigo no raio central (a flecha vai ao tronco do corpo), senão o terreno ou tronco, senão 60 m à frente; com alvo travado mira o peito com antecipação do movimento.
- Impacto (`_impact`): corpo → `Combat.arrow` (§7.2; cabeça = acima de 80 % da altura); a flecha **carregada atravessa 2 corpos** (o 3º a detém) perdendo 25 % em cada um, exceto se bloqueada ou aparada; chão ou tronco → fica cravada; água → respingo; fim do alcance no ar → some.
- **Jogador** (`player.js`, `T.draw/nock/quick/quickPower/minPower/arrowStam/aimYaw`): botão direito (`LT`) mira; com a mira levantada, **segurar** o esquerdo (`RT`) puxa a corda (tensão total em 0,75 s; `aimFull` = perfura, e o anel da mira fecha e fica dourado); soltar dispara com potência = tensão (mínimo 25 %); toque no esquerdo (`RB`) sem mirar = **tiro rápido** (40 %); largar a mira no meio da puxada relaxa sem atirar; depois do tiro leva 0,32 s para encaixar outra flecha; 6 de estamina por flecha. Rolar, poder, tropeçar, morrer e trocar de arma cancelam a puxada. Com o arco o corpo fica de lado (`aimYaw`) e os braços seguem a altura da mira (`aimPit`).
- Efeitos (`fx.js`): `arrowShot` (saída), `arrowTrail` (rastro de luz), `arrowBody`, `arrowHit` (chão, tronco, água). Sem alocação por quadro (malhas, dados e vetores reaproveitados). **Não visto**: controle e arqueiro inimigo.

`src/status.js` — estados alterados de qualquer entidade com `st`, `timeK`, `hurtDot(d, tipo)` e `stagger(t)`: `newStatus()`, `afflict(e, tipo, t, potência)`, `thaw(e, estilhaça)`, `clearStatus(e)` (ao morrer ou sumir) e `tickStatus(e, dt)` (com o `dt` real, antes do fator de tempo).
- `burn` (dano a cada 0,5 s por `hurtDot('fire')`), `chill` (lento, `timeK` 0,55), `freeze` (parado, `timeK` 0, casca de gelo; golpe físico leve ×1,5 e **golpe pesado** — `stagger ≥ 3` — **estilhaça** com mais ×1,6), `shock` (trava por `t` s via `stagger`), `fear` (Medo: foge por `t` s).
  Congelado ignora choque e Medo. Interações: **fogo derrete o gelo** e **o frio apaga o fogo**. Congelado não guarda empurrão (a velocidade ficaria guardada até o degelo).
- Para uma entidade nova: `st = newStatus()`, `timeK = 1`; no `update`: `tickStatus(this, dtReal); dt *= this.timeK; if (!(dt > 0)) return;`, e `clearStatus(this)` ao morrer/remover.

**Efeitos dos poderes** (`fx.js`): fogo `flame`, `fireball`, `explode`; gelo `crystals` (fileiras de cristais que brotam do chão: `crystals.add(...)`), `frost`, `iceMist`, `iceShell`/`releaseShell` (casca translúcida no corpo congelado), `shatter`; raio `lightning(a, b, grande)` (fitas serrilhadas
sempre viradas para a câmera, com brilho azul e miolo branco), `zap`; sombra `shadowPuff`, `shadowTrail`, `wisp`; luz `holyPulse`, `heal`, `dazzle`; e `charge` (faíscas no gesto). Todos usam as piscinas de §7.2.

## 7.4 Mapas de Valdoria e Feéria

`G.mapa.atualizar(inp, dt)` é chamado após a leitura da entrada e a consulta dos portais. Durante a exploração, `M` abre a carta, pausa a ação com `G.paused` e solta o mouse. `M`, `Esc` ou o botão de retorno fecham a carta. O jogo só pede a captura de volta se estava ativa. O modo livre e o início de jogo também fecham a carta. O mapa não abre sobre o menu de pausa nem na tela de morte.

A carta usa X para leste e −Z para norte. A escala é em pixels lógicos por metro. `src/cartografia.js` desenha uma vez o relevo e os caminhos de cada reino. Em Valdoria há curvas de nível a cada 10 m até os 70 m e depois a cada 20 m. A ampliação acrescenta a planta das vilas com base nas casas e lavouras da cena. A carta de Feéria interpola as margens dos lagos e segue o eixo das lanternas. A máscara de exploração e `G.mapa.visitas` vivem na memória. Ao implementar o save, use identificadores estáveis em vez dos índices da lista. Os botões de lugar aproximam a vista sem mover o personagem.

- Mouse para arrastar, roda para ampliar e clique duplo para aproximar. Setas, `+`, `-` e `Home` também controlam a carta.
- **Guiar até o portal** marca o destino na carta e na bússola. A distância é em linha reta. Para interromper a orientação, selecione **Remover guia**. Cada reino guarda a própria seleção na sessão.
- `src/bussola.js` segue `G.camRig.yaw` e só redesenha quando muda o ângulo inteiro, o destino ou a distância em metros. O futuro HUD precisa manter o contêiner `#ui .hud` ou ajustar a montagem da bússola.
- Controle previsto com View, analógico esquerdo, LB/RB, X para o guia, Y e B. Falta verificar em hardware.
- Depois do build, `node tools/teste-mapa.mjs` usa Playwright sem rede. Verifica pausa, posição, descoberta, arraste, zoom, retomada do mouse e câmera livre.

## 8. Harness de desenvolvimento **[pronto]** (`src/main.js`)

`window.__dev`: `G`, `THREE`, `T`, `CAM`, `cam(x,y,z,tx,ty,tz)` e `ground(x,z,offset,alvoX,alvoZ,altAlvo)` (câmera livre; entram em modo `dev`: sem título/HUD/jogador), `time(fase)`, `prep()` (pré-carrega chunks;
devolve ms), `info()`. **Jogo:** `start()` (entra no jogo sem travar o mouse), `freeze(bool)` (congela a simulação, o desenho continua — captura determinística), `run(segundos, {keys, mouse, look, keep})`
(roda em passos de 1/60 s com teclas/botões simulados; `keep:true` mantém apertado; devolve `snap()`), `release()` (solta tudo), `snap()` (estado do jogador/câmera), `player`, `camRig`, `input`.
**Combate:** `spawn(tipo?, x?, z?, yaw?)` (sem argumentos cria um soldado 6 m à frente do jogador, virado para ele), `foes()` (resumo de cada inimigo: vida, poise, estado, guarda, atordoado), `enemies`, `combat`, `powers`, `arrows`, `clear()` (remove todos e descarta os poderes e as flechas em curso).
**Poderes:** `__dev.input.press('KeyQ' | 'KeyR' | 'KeyF' | 'KeyC' | 'KeyV')` (e `release`) com `__dev.run(…, { keep: true })`; mire travando o alvo (`player.target = inimigo`) — sem trava o poder só mira inimigos a ±0,5 rad do yaw da **câmera**;
`player.ess`, `player.cd[id]`, `player.hp` podem ser ajustados à mão; `e.cfg = { ...e.cfg, tags: ['undead'] }` simula um morto-vivo. Para uma câmera fixa numa captura, ajuste `__dev.G.camera` **depois** do último `run` do passo (a câmera de jogo é recalculada a cada `simulate`, e as barras de vida dos inimigos só são projetadas lá dentro).
**Arco:** `player.setWeapon('arco')`; mira = botão direito (`2`), puxar/soltar = esquerdo (`0`): `__dev.input.mb.add(2); __dev.input.mhits.add(2)` (soltar: `mb.delete(2); mrels.add(2)`) com `__dev.run(…, { keep: true })`; aponte a câmera com `__dev.camRig.yaw/pitch` (pitch > 0 = olhando para baixo); `G.arrows.proj.live` (flechas em voo), `G.arrows.stuck` (cravadas), `player.drawK`/`aimFull` (tensão).
Truque de teste: `e.cfg = { ...e.cfg, sense: 0, sight: 0 }` mantém um inimigo parado até apanhar (some `walk: 0, run: 0` para ele também não se mexer); `__dev.combat.melee(player, golpe, dano, [])` aplica um golpe sem animação.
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

## 9. Contratos **[entidade, pacote de dano e FX básico já são reais; Diretor, Salvar, Modelo, Lugar e Eventos continuam propostos]**

**Entidade** (jogador, inimigos, chefes, NPCs hostis):
`{ pos:Vector3, vel:Vector3, yaw, hp, maxHp, radius, height, team:'player'|'enemy', alive, takeHit(pkt) → 0|1|2|3|4, update(dt) }` — **implementado** (`Player`, `Enemy`).
Opcionais já usados: `stunned`, `stun(t)`, `stagger(t)`, `aggro`, `wake()`, `poise`, `chest(out)`, `hurtDot(d, tipo)`, e `st`/`timeK` dos estados alterados (§7.3: `burn`, `chill`, `freeze`, `shock`, `fear`). **Ainda proposto**: `bleed` (sangramento das adagas).

**Pacote de dano** `pkt` — **implementado** como em §7.2 (`dmg, stagger, kind, from, m, crit, back, guardBreak, pierceGuard, nx, nz, x, y, z`). `kind` é `'phys'` nos golpes de arma e `'fire'|'ice'|'lightning'|'shadow'|'holy'` nos poderes (§7.3).
Defesa do jogador: bloqueio (arco do `block` da arma; consome estamina; *parry* nos primeiros ~0,2 s), esquiva com i-frames (~0,35 s).

**FX** (`G.fx`) — **implementado**: `spark`, `flash`, `puff`, `hit`, `swing` (§7.2) e os efeitos dos poderes, inclusive raios (`lightning(a, b, grande)`; §7.3); tremor em `G.camRig.shake(a)`, hit-stop em `G.combat.hitstop`.
**Ainda proposto**: `telegraph.circle/cone/line(...)` (marcação no chão dos ataques de chefe) e um pool de 4–6 `PointLight` para clarões.

**Diretor** (`G.director`, cenas assíncronas): `await say(quem, texto, {voz, escolhas})`, `await cam({pos, alvo, dur})`, `await wait(s)`, `await fade(cor, dur)`,
`await moveTo(entidade, x, z)`, `setFlag/getFlag`, `skip()` (pular a cena). Cada cena é uma função `async` em `src/story.js`.

**Salvar** (`localStorage['alma-de-cinzas.save']`, JSON): `{ v, realm, pos, yaw, hp, flags, deaths, marca(0..7), cinzas, armas:[ids], armaAtual, poderes:[ids], selos:[...], memorias:[...], velas:[...], grimorio:[...], tempo }`.

### 9.1 Lógica × visual (divisão de 2026-12-17: a lógica é do Claude; formas, desenhos e modelos 3D são do GPT) **[proposto]**

A lógica nunca depende da aparência: ela decide **o quê e quando** (posição, estado, tempos dos golpes, vida); o modelo decide **como se vê**. Sem modelo registrado, a lógica mostra um **boneco de teste** (cápsula com a frente marcada e o nome), e o jogo funciona igual.

**Modelo** (o visual de um personagem ou criatura):
- Peças de vestuário e objetos em GLB devem ser autocontidos em `game/modelos/`. O módulo `src/modelos/peca.js` monta o GLB no nó local e retorna o descarte. O modelo anterior continua visível em caso de falha. Para captura, aguarde `no.userData.pecaPronta`. Os geradores ficam em `tools/arte/`.
- Um arquivo por modelo, `src/modelos/<id>.js`, com `export default { id, criar(opcoes) }`, registrado em `src/modelos/catalogo.js` (do GPT: um `import` por modelo e o objeto na lista `MODELOS`).
- `criar({ escala, variante, semente })` devolve um **corpo**: `{ root, animar(e, dt), piscar(r, g, b, t), ponto(nome, out), descartar() }`.
  - `root` (`THREE.Object3D`): origem no chão (entre os pés ou patas), frente para **+Z**, Y para cima, 1 unidade = 1 m. **A lógica** põe na cena e move `root.position` e `root.rotation.y` a cada quadro; o modelo só mexe nos filhos.
  - `animar(e, dt)`: chamado a cada quadro, depois da lógica. Posa o modelo a partir do **estado público** da entidade `e` (só leitura): `pos`, `vel`, `yaw`, `hp`/`maxHp`, `alive`, `st` (estados alterados `burn chill freeze shock fear`, §7.3) e
    `pose = { anim, t, dur, golpe, fase, olhar }`. `anim` ∈ `parado | andar | correr | preparar | golpe | recuperar | cambalear | atordoado | morrer | morto`, mais os extras que a ficha da criatura declarar (`uivar`, `voar`, `reconstruir`…);
    `t` = segundos no estado (já com o fator de tempo: congelado não avança); `dur` = duração do estado (0 = laço); `golpe` = id do ataque em curso (definido na ficha, com os tempos); `fase` = fase do chefe; `olhar` = ponto para onde a cabeça olha, ou `null`.
  - **Os tempos são da lógica**: `preparar` dura `dur` s (é o aviso que o jogador aprende a ler) e o acerto acontece no começo de `golpe`. O modelo encaixa o movimento em `t / dur`, sem números próprios.
  - `piscar(r, g, b, t)`: clarão de dano ou de poder (emissivo) por `t` s. `ponto(nome, out)`: posição de mundo de um encaixe (`cabeca`, `peito`, `boca`, `mao_d`, `mao_e`, `cauda`…), ou `null` se não houver; usado por efeitos, flechas e projéteis.
  - O modelo `morte` oferece também `ponto("ampulheta", out)`, `ponto("pouso", out)` e o nó local `pouso` no ombro para anexar `silencio.root`. O diretor controla a entrada, a saída e o descarte dos dois atores separadamente.
  - `descartar()`: libera as geometrias e os materiais próprios.
- Regras: sem alocação por quadro em `animar`; nada de `Math.random()` (use `semente`); material próprio por instância onde houver `piscar`; `castShadow` nas partes grandes.
- **Humanoides**: o caminho mais curto é um **kit** no formato de `KITS` (`src/rig.js`), num arquivo novo (`src/modelos/kits.js` com `Object.assign(KITS, { ... })`). Assim andar, golpes, guarda, rolagem, morte e as armas funcionam sem trabalho extra.

**Lugar** (construções e props de um ponto do mapa):
- `src/mundo/<id>.js`, com `export default { id, reino, x, z, raio, montar(ctx), desmontar() }`, registrado em `src/mundo/catalogo.js` (do GPT).
- A lógica chama `montar(ctx)` quando o jogador se aproxima e `desmontar()` quando ele se afasta. `ctx = { world, grupo, marcadores, altura(x, z) }`: as malhas vão em `grupo` (já na cena); os colisores entram com `world.addCollider({ x, z, r })` ou `{ x, z, hw, hd, rot }` (guarde-os para remover em `desmontar`); luzes, em `world.lights`. Para achatar o chão: `addFlat(x, z, raio, borda)` (`realms/valdoria.js`).
- **Marcadores** são os pontos de jogo, definidos pela lógica em `src/logica/lugares.js`: `{ id, tipo: 'vela'|'npc'|'porta'|'bau'|'memoria'|'portal'|'arena'|'cena', x, z, yaw, raio }`. Construa em volta deles e deixe-os livres e alcançáveis; se o desenho pedir outra posição, mude o número lá e avise no `docs/CANAL.md`.
- **Reinos** novos: `src/realms/<id>.js` no contrato do §5 (terreno, cores, flora e atmosfera são visuais); portais, regras do reino e pontos de entrada ficam na lógica (`src/logica/reinos.js`).

**Eventos** (`G.events`): `on(nome, fn)`, `off(nome, fn)`, `emit(nome, dados)`. A lógica emite (golpe, impacto, passo, poder, fala, vela, morte, runa, fase de chefe, troca de reino…); áudio, efeitos e interface só escutam, sem mexer na lógica. A lista de nomes e dados fica no topo de `src/logica/eventos.js`.

### Áudio procedural e início do jogo

`src/audio.js` está em `G.audio`. O boot aplica `G.settings`. A entrada pelo menu pede o tema de Valdoria e inicia o áudio. Sem arquivos de som ou acesso à rede.

- `await G.audio.initAudio()` no primeiro clique ou tecla. Retorna um booleano e retoma o contexto se estiver suspenso.
- `setVolumes(G.settings)` usa `volume`, `music` e, se existir, `sfx`. Também aceita `setVolumes(geral, musica, efeitos)`. Valores de 0 a 1.
- `music(chave)` agenda o tema e faz a transição. Repetir a chave não reinicia. `music(null)` encerra. Um pedido anterior ao gesto fica pendente.
  Chaves de cena e reino: `menu valdoria feeria subterra cinzentas abismo elisia combate aveline`. Os seis chefes usam
  `gorthak aelindra grimbolt valerian cerbero belzamor`. A canção instrumental completa usa `aveline`.
- `sfx(nome, { volume })` toca um efeito curto. Antes do gesto, em silêncio, no limite de 24 efeitos ou com nome inválido retorna `false`.
  `passo` aceita `terreno` (terra, grama, pedra, agua) e `impacto` aceita `material` (carne, metal, madeira).
  `memoria` recebe `verso` de 1 a 12. `chefe` recebe `id` da lista acima. Outros nomes:
  `ataque esquiva bloqueio dano cura fogo gelo raio sombra luz vento agua insetos coruja andorinha mergulho folhas selecao confirmar voltar`.
- Teste offline após o build: `node tools/teste-audio.mjs` (mesmo Playwright de `tools/shot.mjs`). Mede o sinal e a emenda dos ciclos.
  Em Valdoria a fauna dispara `andorinha`, `mergulho` e `folhas` no modo play. A reprodução respeita pausa e distância.
  Para renderizar uma amostra em WAV sem rede, rode `node tools/sons-rio.mjs`.

## 10. Armadilhas conhecidas

- A câmera de teste dentro de uma copa de árvore mostra só um polígono verde (use `__dev.ground`).
- `renderer.info` com composer conta só o último passe; use `renderer.info.autoReset = false` para estatísticas reais.
- Electron como root: `--no-sandbox` na linha de comando; captura sem GPU: `ALMA_SOFTWARE_GL=1 ALMA_SHOT=arquivo.png xvfb-run -a node_modules/.bin/electron . --no-sandbox`.
- `locomotion()` em `anim.js` tem um trecho de abdução lateral das pernas que ficou confuso — reescrever ao ver o resultado na tela.
- A fenda dourada no céu (`setRift`) e a transição sol→lua ainda não foram integradas ao jogo.
