# Alma de Cinzas — O Pacto da Morte

RPG de ação medieval em mundo aberto, para **PC (jogo de download, não de navegador)**.

Você é **Sir Aldren**, um cavaleiro cuja amada, **Aveline**, foi morta injustamente pela **Legião de Cinzas**.
A alma dela não conseguiu atravessar para o reino dos mortos e ficou presa em **Elísia, o Paraíso**.
Para chegar até ela, Aldren faz um pacto com **A Morte** e atravessa todos os reinos — Valdoria, Feéria, Subterra,
Terras Cinzentas, o Abismo e Elísia — enfrentando uma deusa-fada, um rei duende, o Primeiro Cavaleiro, o guardião do
Inferno e o próprio Diabo.

- Visual: estilizado ("cartunesco"), mas com iluminação realista, neblina, bloom e céu dinâmico. Referência de escala/atmosfera: *Crimson Desert*.
- Jogabilidade: combate de ação em terceira pessoa, **6 armas** e **5 poderes**, chefes com fases, mundo aberto, mapa, velas (checkpoints), Lanterna que mostra o caminho.
- Texto, falas e interface do jogo: **português do Brasil**.

> **Estado atual: em construção (protótipo técnico).** Veja [`docs/PLANO.md`](docs/PLANO.md) para o que já funciona e o que falta.

## Como rodar

Requisitos: Node.js 20+ (testado com a versão do ambiente de desenvolvimento) e uma GPU com WebGL2.

```bash
npm install
npm run build        # gera game/game.js (esbuild)
npm run serve        # abre http://localhost:8123 no navegador (modo de desenvolvimento)
npm start            # roda dentro do Electron (tela cheia; F11 alterna; --janela força janela)
npm run dev          # build + Electron em janela com DevTools (F12)
```

Capturas de tela automatizadas (usam o Chromium do Playwright com GL por software):

```bash
npm run serve &                                   # servidor em segundo plano
node tools/shot.mjs dist/teste.png "__dev.ground(-60,760,1.7,-40,640,2.2); __dev.prep()" 3500
```

Estas capturas são a principal forma de **ver** o resultado sem uma GPU real. Elas são lentas (software), então não
servem para medir desempenho.

## Estrutura

```
src/            código do jogo (ES modules; empacotado em game/game.js)
  main.js         ponto de entrada (hoje: harness de desenvolvimento, window.__dev)
  state.js        estado global G + presets de qualidade
  util.js         matemática, ruído, RNG, cores
  renderer.js     WebGL2, composer, bloom, ACES, passe de grade de cor
  sky.js          céu procedural, atmosferas, iluminação e sombras
  world.js        terreno em quadtree (LOD), colisores, streaming de chunks
  water.js        água / lava / mar de nuvens
  flora.js        vegetação e rochas instanciadas (3 LODs, vento)
  input.js        teclado, mouse (pointer lock), gamepad, entrada simulada
  rig.js          personagens humanoides procedurais (kits, capa)
  anim.js         locomoção, poses-chave, camadas de animação
  weapons.js      6 armas: modelos 3D + golpes
  realms/         um arquivo por reino (hoje só valdoria.js)
electron/       processo principal e preload do Electron
game/           index.html, style.css, icon.png (+ game.js gerado, ignorado pelo git)
tools/          build.mjs, serve.mjs, shot.mjs
docs/           ARQUITETURA, DESIGN, ROTEIRO, PLANO
```

## Documentação

| Arquivo | Conteúdo |
|---|---|
| [`docs/PLANO.md`](docs/PLANO.md) | Estado do projeto, quadro de tarefas, divisão de trabalho e regras de colaboração |
| [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) | Como o motor funciona, APIs, convenções (eixos, sinais de pose), armadilhas |
| [`docs/DESIGN.md`](docs/DESIGN.md) | Controles, armas, poderes, inimigos, chefes, progressão, interface |
| [`docs/ROTEIRO.md`](docs/ROTEIRO.md) | História completa, personagens, reinos, cenas e diálogos, finais |
| [`docs/CANAL.md`](docs/CANAL.md) | Recados assíncronos entre os agentes (Claude ↔ GPT) e o dono do projeto |
| [`AGENTS.md`](AGENTS.md) | Instruções curtas para qualquer agente/IA que trabalhe no repositório |

## Tecnologia (e honestidade sobre ela)

O jogo é feito com **Three.js (WebGL2)** empacotado por **esbuild** e executado dentro do **Electron**, que gera o
executável para Windows/Linux. Não é Unreal nem Unity: o resultado é o de um jogo 3D estilizado de alta qualidade
para a web/desktop, não o de um título AAA. O empacotamento para Windows (zip portátil com `.exe`) está planejado em
[`docs/PLANO.md`](docs/PLANO.md) e ainda não foi testado em um Windows de verdade.
