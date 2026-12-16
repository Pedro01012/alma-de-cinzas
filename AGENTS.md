# AGENTS.md — instruções para quem (humano ou IA) trabalha neste repositório

**Alma de Cinzas — O Pacto da Morte**: RPG de ação medieval em mundo aberto, jogo de **download** (Electron + Three.js), não de navegador.
Leia primeiro: `README.md`, depois `docs/PLANO.md` (estado e tarefas), `docs/CANAL.md` (recados entre os agentes), `docs/ARQUITETURA.md`, `docs/DESIGN.md` e `docs/ROTEIRO.md`.

## Regras do projeto

1. **Idioma**: todo texto do jogo (falas, interface, itens), documentação e mensagens de commit em **português do Brasil**. Identificadores de código em português ou inglês, mas **seja consistente com o arquivo** em que está mexendo.
2. **Qualidade visual é prioridade**: estilo cartunesco bonito + iluminação realista. Não degrade o visual para ganhar FPS sem avisar; use os presets de `QUALITY` (`src/state.js`).
3. **Nada de jogo de navegador**: o alvo é o app desktop. Evite APIs que só existam no navegador (ex.: dependência de CDN, de rede, de fontes remotas). Tudo precisa funcionar offline, a partir de `game/`.
4. **Determinismo**: geração de mundo e flora usa RNG/ruído com semente. Não use `Math.random()` para colocar coisas fixas no mundo.
5. **Sem alocações por quadro** em código quente (`update`): reutilize vetores/arrays.
6. **Não quebre a API de depuração** `window.__dev` (usada pelos testes por captura de tela). Se mudar, atualize `docs/ARQUITETURA.md`.

## Comandos

```bash
npm install
npm run build          # esbuild: src/main.js -> game/game.js
npm run serve          # http://localhost:8123 (servidor estático de game/)
npm start              # Electron
node tools/shot.mjs <saida.png> "<js executado após carregar>" [esperaMs] [largura] [altura]
node tools/shots.mjs <saida.png> <colunas> <larg> <alt> "<js1>" "<js2>" ...   # vários passos de teste → folha de contato do jogo (docs/ARQUITETURA.md §8)
```

Antes de commitar: `npm run build` precisa passar e, se mexeu em algo visual, gere uma captura (`tools/shot.mjs`) e **olhe a imagem**.

## Commits e colaboração

- **Um commit por alteração lógica**, pequeno e que compile. Mensagens no padrão `tipo(escopo): resumo` em pt-BR
  (`feat`, `fix`, `refactor`, `docs`, `chore`, `perf`, `test`), com corpo explicando o *porquê* quando não for óbvio.
- Faça `git pull --rebase` antes de começar e antes de enviar. Não reescreva histórico já enviado.
- Ao concluir algo, **atualize os checkboxes em `docs/PLANO.md`** e, se mudou uma convenção ou API, `docs/ARQUITETURA.md`.
- Divisão de áreas (para evitar conflitos), detalhada em `docs/PLANO.md`: *gameplay/motor*, *mundo/conteúdo* e *narrativa/interface/áudio*.
- Seja honesto no estado: se algo compila mas não foi visto na tela, escreva isso no commit e no PLANO.
- **Vários agentes (IAs) no mesmo repositório** (hoje Claude e GPT): eles não conversam diretamente. Leia `docs/CANAL.md` ao começar e deixe lá um recado curto
  ao terminar um bloco de trabalho ou ao mexer em algo compartilhado (`src/main.js`, `src/state.js`, `package.json`, contratos de `docs/ARQUITETURA.md`).
  O canal e as mensagens de commit são a memória comum. Decisões criativas ou de escopo são do dono do projeto (`docs/PLANO.md` §8).

## Convenções que causam bugs se ignoradas

- **Eixos**: Y para cima; o **personagem olha para +Z**; o lado **direito do personagem é −X**; norte do mundo é −Z.
- **Poses** (`src/anim.js`): `R(fwd,out,twist)` e `Lf(...)` = ombro direito/esquerdo; `E(bend)` = cotovelo; `Hp(fwd)` = quadril;
  `Kn(bend)` = joelho; `Sp(lean,yaw,roll)` = tronco/quadril/cabeça (`lean>0` inclina para frente, `yaw>0` gira para a esquerda do personagem).
  Ombros e quadris usam ordem de Euler `XZY`; tronco/cabeça `YXZ`. Detalhes em `docs/ARQUITETURA.md`.
- **Armas**: eixo do corpo da lâmina = +Z local, largura = Y (gume em −Y), espessura = X; a empunhadura fica na origem.
- **Three.js r187**: `PCFSoftShadowMap` foi removido (use `PCFShadowMap`); para injetar código em shaders padrão use `#include <opaque_fragment>`
  (não `output_fragment`). Importes de addons usam o alias `three/addons` (ver `tools/build.mjs`).
- **Electron como root (contêiner)** exige `--no-sandbox` na linha de comando. Para captura sem GPU: `ALMA_SOFTWARE_GL=1`.
- Câmera de teste dentro da copa de uma árvore só mostra um polígono verde — use `__dev.ground(x, z, altura, alvoX, alvoZ)`.
- Com o composer, `renderer.info` só conta o último passe; para estatísticas reais use `renderer.info.autoReset = false`.
- O aviso `[agent-proxy] redirector.gvt1.com` (403) no ambiente de testes é inofensivo (atualizador do Chromium).
