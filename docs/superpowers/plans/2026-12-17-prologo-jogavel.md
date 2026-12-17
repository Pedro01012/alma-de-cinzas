# Prólogo jogável e esqueleto do jogo — Plano de implementação

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou superpowers:executing-plans para executar este plano tarefa por tarefa. Os passos usam caixas de seleção (`- [ ]`).

**Meta:** jogar do título até acender a primeira Vela em Vale-Claro, com os sistemas que o jogo inteiro vai usar: eventos, progresso, salvar, cenas, interação, NPCs, objetivo e Lanterna, Velas, Marca da Morte, Sombra, Cinzas, elixires e troca de reino.

**Arquitetura:** a lógica fica em `src/logica/` (os módulos sem Three.js são testados com `node --test`), as cenas em `src/historia/` e a interface em `src/interface/`. O laço de `src/main.js` continua; o fluxo do jogo (novo, continuar, capítulos) vai para `src/logica/jogo.js`. Tudo o que é visual fica provisório (cinza) até o GPT entregar modelos e lugares pelos contratos de `docs/ARQUITETURA.md` §9.1.

**Tecnologia:** JavaScript (módulos ES), Three.js r187, esbuild, Electron 45, `node:test` (sem dependência nova) e Playwright (já no projeto) para conferir no jogo.

**Desenho:** `docs/superpowers/specs/2026-12-17-prologo-jogavel-design.md`. As referências "§5.x" e "§6" abaixo são as dele.

## Como conferir (vale para todas as tarefas)

- **Lógica pura:** `npm test`. O Node 22.7 ou mais novo reconhece módulo ES sozinho. Se um `import` de `.js` falhar com "Cannot use import statement", ponha `{"type":"module"}` num `package.json` dentro de `src/logica/`, `src/interface/` e `src/historia/`.
- **No jogo:** `npm run build` e, uma vez, o servidor estático (`npm run serve &`, porta 8123; no fim pare só o processo que você iniciou). `node tools/verifica.mjs "<js>"` imprime `OK <json>` ou `FALHOU <json>` (e sai com 1). As expressões usam `__dev` (ARQUITETURA §8) e aceitam `await`.
- **Visual:** `node tools/shot.mjs /tmp/x.png "<js>" 2500` e **olhar a imagem**; folhas de contato com `tools/shots.mjs`.
- **Electron de verdade:** `ALMA_SOFTWARE_GL=1 ALMA_NO_SANDBOX=1 ALMA_SAVE_DIR=<pasta> ALMA_SHOT=<png> ALMA_SHOT_JS="<js>" xvfb-run -a node_modules/.bin/electron . --no-sandbox --janela`.
- **Commits:** um por tarefa, `tipo(escopo): resumo` em pt-BR, com o trailer padrão do projeto (as duas linhas `Co-Authored-By` e `Claude-Session` dos commits anteriores; veja `git log -3`). `git pull --rebase` antes de começar e antes de enviar; sem pull request. Só marque como pronto o que foi visto na tela.

## Restrições globais

- Todo texto do jogo, documento e commit em **pt-BR**. Falas **só** do `docs/ROTEIRO.md` §7 e §8.1–8.4; onde o roteiro não tem fala, a cena fica sem fala (desenho §3, §6.16).
- Tudo offline, sem CDN. Sem `Math.random()` para coisa fixa (use `mulberry32` de `src/util.js`). Sem alocação por quadro em `update`. Manter `window.__dev` e documentar o que entrar em ARQUITETURA §8.
- Three.js r187: `PCFShadowMap`; shader injetado em `#include <opaque_fragment>`.
- Não editar o que é do GPT: `src/modelos/<id>.js` e `src/mundo/<id>.js` (dele), `tools/texturas/`, `src/audio.js`. Eu crio só os dois catálogos vazios (`src/modelos/catalogo.js`, `src/mundo/catalogo.js`); o CSS base `ui-*` entra num bloco próprio de `game/style.css`, que o GPT pode redesenhar.
- Um só jogo salvo, `v: 1`. A variável `ALMA_SAVE_DIR` desvia os saves (os testes nunca tocam o jogo do jogador).
- Ao mexer em arquivo compartilhado (`main.js`, `state.js`, `package.json`, `player.js`, `camera.js`, `hud.js`, contratos de ARQUITETURA §9), deixe recado curto em `docs/CANAL.md` na tarefa final.

## Decisões do plano (minhas; o desenho não fixa)

1. Morrer sem Cinzas mantém a Sombra antiga (castigar sem Cinzas não ensina nada).
2. `Diretor.tocar` com uma cena já ativa é ignorado (um gatilho de área pode disparar duas vezes).
3. O `d.flag` do desenho §5.4 vira atribuição direta a `G.prog.flags` dentro de `fim`.
4. Depois do pacto, salvar também ao renascer (senão fechar o jogo logo após morrer apagaria a runa).
5. Gatilhos: a cena da Praça começa a 30 m do centro (`GATILHO_PRACA`), o pacto a 6 m da mesa, o fim do prólogo a 40 m da Árvore Morta.
6. Gravação segura: copia o principal para `.bak` **só se ele for JSON válido**, depois troca o principal; nunca fica sem arquivo.

## Foco da revisão (o que o desenho implica e nenhum teste óbvio cobre)

1. **Arquivo salvo truncado, vazio ou lixo** → usa o `.bak`; nunca lança; um principal corrompido não destrói o `.bak` bom (Tarefas 3 e 4).
2. **Cena que lança erro ou é pulada no meio de uma espera ou fala** → o modo volta ao normal, `fim` roda uma vez, a interface fica limpa (Tarefas 5 e 7).
3. **A mesma tecla `E` que abre uma fala não a fecha no mesmo instante** (Tarefa 6).
4. **Esc ou perda de foco durante cena ou duelo** → pausa com "Pular cena", sem pular sozinho nem deixar o jogo preso (Tarefas 7 e 17).
5. **Voltar ao título no meio do prólogo e começar de novo** → nenhum NPC, inimigo, Sombra, objetivo ou ponto de interação do jogo anterior (Tarefa 10).

---

### Tarefa 1: Eventos, `npm test` e `tools/verifica.mjs`

**Arquivos:**
- Criar: `src/logica/eventos.js`, `tests/eventos.test.mjs`, `tools/verifica.mjs`
- Modificar: `package.json` (scripts), `src/state.js`, `src/main.js`

**Interfaces:**
- Produz: `class Eventos { on(nome, fn) → fn; off(nome, fn); emit(nome, dados?) }`; `NOMES: string[]` (a lista de eventos do desenho §5.9 mais `jogador:morreu`, `jogador:reviveu`, `jogador:piso`, `duelo:fim`, com o formato dos dados em comentário no topo do arquivo); `G.events`; em `state.js`, campos novos `prog: null, salvar: null, interacao: null, palco: null, objetivo: null, lanterna: null, jogo: null, chefe: null, reino: 'valdoria'`; `npm test`; `node tools/verifica.mjs "<js>" [esperaMs]`.

- [ ] **Passo 1: testes** em `tests/eventos.test.mjs` (`node:test` + `assert/strict`):
  - `emit entrega os dados aos ouvintes na ordem do registro` → `['1x','2x']`.
  - `off remove só o ouvinte indicado`.
  - `emit sem ouvintes não lança`.
  - `um ouvinte que se remove durante o emit não faz o seguinte ser pulado`.
  - `um ouvinte que lança não impede os outros` (troque `console.error` por um espião e confira que foi chamado).
- [ ] **Passo 2:** em `package.json` ponha `"test": "node --test \"tests/**/*.test.mjs\""` e `"verifica": "node tools/verifica.mjs"`. Rode `npm test`. Esperado: FALHA (módulo não existe).
- [ ] **Passo 3: implementar** `Eventos` (o `emit` percorre uma cópia da lista e envolve cada ouvinte em `try/catch` com `console.error`) e `NOMES`.
- [ ] **Passo 4: `tools/verifica.mjs`**: abre `http://localhost:8123/index.html` com os mesmos argumentos do Chromium de `tools/shot.mjs`, espera `window.__ready`, avalia o `js` (com `await`), espera `esperaMs`, imprime `OK <json>` se o resultado for verdadeiro e não tiver `ok: false`, senão `FALHOU <json>`; imprime também os `console.error`/`pageerror`, e **qualquer `pageerror` faz sair com 1**.
- [ ] **Passo 5:** em `state.js` adicione os campos acima; em `boot()` de `main.js`, como primeira linha, `G.events = new Eventos();`.
- [ ] **Passo 6: conferir.** `npm test` → 5 passam. `npm run build`; suba o servidor; `node tools/verifica.mjs "typeof __dev.G.events.emit === 'function'"` → `OK true`.
- [ ] **Passo 7: commit** `feat(logica): eventos (G.events), npm test e tools/verifica.mjs`.

---

### Tarefa 2: Progresso e regras da Marca, Sombra, Cinzas e elixires

**Arquivos:**
- Criar: `src/logica/progresso.js`, `tests/progresso.test.mjs`

**Interfaces:**
- Produz (puro, sem Three.js, sem `G`; quem chama emite os eventos):
```js
export const VERSAO = 1, MARCA_MAX = 7, ELIXIR_MAX = 3, ELIXIR_CURA = 45;
export function novoProgresso(): Prog
// Prog = { v, capitulo, reino, retorno: {reino,x,z,yaw}|null, flags: {}, marca, mortes, cinzas,
//   sombra: {reino,x,z,cinzas}|null, elixires: {n,max}, armas: string[], armaAtual, poderes: string[],
//   velas: string[], ultimaVela: string|null, memorias: string[], objetivo: string|null,
//   hp: number|null, tempoDeJogo, salvoEm }
export function ganharCinzas(p, n): number                       // devolve o total
export function morrer(p, onde: {reino,x,z}): { runa, cobrou, sombra, perdeu }
export function recuperarSombra(p): number                       // devolve as Cinzas recuperadas
export function aliviarRuna(p): boolean
export function acenderVela(p, id): { nova, primeira, aliviou }
export function descansar(p): void                               // enche os elixires
export function ganharMemoria(p, id): { nova, aliviou }
export function beberElixir(p): boolean
```
- `novoProgresso()`: capítulo `'ponte'`, reino `'valdoria'`, `armas ['espada']`, `armaAtual 'espada'`, `poderes []`, `elixires {n:0,max:0}`, o resto zerado ou vazio.

- [ ] **Passo 1: testes** (`const onde = { reino:'valdoria', x:10, z:20 }`):
  - `novo progresso: capítulo ponte, só a espada, sem poderes, sem elixires, sem Marca`.
  - `antes do pacto morrer não grava runa nem cria Sombra` (50 Cinzas continuam 50; `runa 0`).
  - `depois do pacto a morte grava a runa e leva as Cinzas para a Sombra` (`flags.pacto = true`, 80 Cinzas → `marca 1`, `cinzas 0`, `sombra {reino:'valdoria',x:10,z:20,cinzas:80}`, `mortes 1`).
  - `outra morte com Cinzas novas substitui a Sombra e perde as antigas` (`perdeu` = Cinzas da antiga).
  - `morrer sem Cinzas mantém a Sombra antiga` (decisão 1).
  - `recuperar a Sombra devolve as Cinzas e a apaga`.
  - `a 7ª runa cobra` (`marca 6`, 40 Cinzas, Sombra de 90 → `cobrou true`, `runa 7`, `marca 0`, `cinzas 0`, `sombra null`).
  - `vela nova apaga uma runa; vela já acesa não`; `alívio não passa de zero`.
  - `a primeira vela libera 3 elixires (n 3, max 3); as outras só enchem`.
  - `beberElixir gasta um frasco e recusa com n 0`.
  - `memória nova apaga uma runa; a repetida não`.
- [ ] **Passo 2:** `npm test` → FALHA.
- [ ] **Passo 3: implementar.** Regras do desenho §5.7; `ALIVIO_RUNA = true` como constante exportada; `morrer` antes do pacto devolve `{runa:0,cobrou:false,sombra:null,perdeu:0}` sem mexer em nada.
- [ ] **Passo 4:** `npm test` → passa.
- [ ] **Passo 5: commit** `feat(logica): progresso — Marca, Sombra, Cinzas, elixires, Velas e Memórias`.

---

### Tarefa 3: Salvar (validação, versão, cópia de segurança)

**Arquivos:**
- Criar: `src/logica/salvar.js`, `tests/salvar.test.mjs`

**Interfaces:**
- Consome: `VERSAO`, `novoProgresso` (Tarefa 2).
- Produz:
```js
export function validar(p): boolean
export function migrar(obj, alvo = VERSAO, migracoes = MIGRACOES): Prog   // lança Error com .codigo 'versao_nova' | 'invalido'
export function criarSalvar(backend, { agora = Date.now } = {}): {
  carregar(): Promise<{ ok:true, prog, origem:'principal'|'bak' } | { ok:false, motivo:'inexistente'|'ilegivel'|'versao_nova' }>,
  gravar(prog): Promise<boolean>,    // false e nada escrito se o salvamento é de versão mais nova
  liberar(): void                    // depois da confirmação do jogador, volta a permitir gravar
}
// backend = { ler(): Promise<{ principal: string|null, bak: string|null }>, gravar(texto): Promise<void> }
```
- `validar` exige: objeto (não array); `v` inteiro ≥ 1; `capitulo` e `reino` strings; `marca` inteiro 0..7; `cinzas` número ≥ 0; `armas` array de strings com ao menos 1; `poderes`, `velas`, `memorias` arrays; `elixires {n,max}` com `0 ≤ n ≤ max`; `flags` objeto.

- [ ] **Passo 1: testes** com um backend em memória que imita a rotação (`gravar` copia o principal válido para `bak` e depois troca o principal):
  - `grava e carrega o mesmo progresso (origem principal)`; `gravar escreve salvoEm com o relógio injetado`.
  - `principal truncado (' {"v":1,"capi') cai no .bak` (origem `bak`) **(Foco 1)**.
  - `principal e .bak ilegíveis → motivo 'ilegivel'`; `nada salvo → 'inexistente'`; `arquivo vazio, null, array e número → 'ilegivel'` **(Foco 1)**.
  - `campo com tipo errado (marca 9, armas 'espada') é ilegível`.
  - `versão mais nova → 'versao_nova'; gravar devolve false e o backend não é tocado; depois de liberar() grava`.
  - `migrar encadeia migrações` (`migrar({v:1,capitulo:'x'}, 3, {1:o=>({...o,v:2,a:1}), 2:o=>({...o,v:3,b:2})})` → `v 3, a 1, b 2`).
- [ ] **Passo 2:** `npm test` → FALHA.
- [ ] **Passo 3: implementar.** `carregar` tenta o principal e, se não for JSON válido, `validar` ou `migrar` falhar, tenta o `.bak`; `versao_nova` em qualquer um dos dois bloqueia `gravar` até `liberar()`.
- [ ] **Passo 4:** `npm test` → passa.
- [ ] **Passo 5: commit** `feat(logica): salvar com validação, versão e cópia de segurança`.

---

### Tarefa 4: Salvar em arquivo (Electron) e reserva em `localStorage`

**Arquivos:**
- Criar: `electron/save.js` (CommonJS), `src/logica/backend.js`, `tests/save-arquivo.test.mjs`, `tests/backend-local.test.mjs`
- Modificar: `electron/main.js`, `electron/preload.js`, `src/main.js` (cria `G.salvar`)

**Interfaces:**
- Produz: `electron/save.js` exporta `criarArquivo(dir, fsx = require('fs')) → { ler(): {principal, bak}, gravar(texto): void }`; `jogo.json`, `jogo.bak.json`, `jogo.tmp` dentro de `dir`. IPC `save:ler` / `save:gravar`; `window.native.save = { ler(), gravar(texto) }`. `src/logica/backend.js` exporta `backendNativo()`, `backendLocal(storage = localStorage)` (chaves `alma-de-cinzas.save` e `alma-de-cinzas.save.bak`) e `escolherBackend()` (nativo se `window.native?.save`, senão local). `G.salvar = criarSalvar(escolherBackend())`.
- A pasta é `process.env.ALMA_SAVE_DIR || path.join(app.getPath('userData'), 'saves')`.

- [ ] **Passo 1: testes** (`createRequire` para o CommonJS; pasta temporária por teste):
  - `gravar cria jogo.json; a segunda gravação guarda a anterior em jogo.bak.json`.
  - `principal corrompido não sobrescreve o .bak bom` **(Foco 1)**: escreva lixo em `jogo.json` e um JSON bom em `jogo.bak.json`; depois de `gravar`, o `.bak` continua o bom e o principal é o novo.
  - `ler devolve null para o que não existe`.
  - `rename com EPERM é tentado de novo e funciona na 3ª vez` (um `fsx` que lança `EPERM` duas vezes).
  - `não sobra jogo.tmp`.
  - Local: `gravar guarda a anterior na chave .bak` e `ler devolve as duas` (armazenamento falso com `Map`).
- [ ] **Passo 2:** `npm test` → FALHA.
- [ ] **Passo 3: implementar** `electron/save.js` (grava `jogo.tmp`, copia o principal para `.bak` só se `JSON.parse` aceitar, faz `rename` do `tmp` sobre o principal com até 5 tentativas e espera curta em `EPERM`/`EBUSY`) e `backend.js`.
- [ ] **Passo 4:** registre os `ipcMain.handle` em `main.js` e exponha `native.save` em `preload.js`; crie `G.salvar` em `boot()`.
- [ ] **Passo 5:** `npm test` → passa. Confira que `tools/pack.mjs` inclui `electron/save.js` (`grep -n "electron" tools/pack.mjs`); se listar arquivos um a um, acrescente.
- [ ] **Passo 6: conferir no Electron:** `ALMA_SAVE_DIR=/tmp/alma-save-t4 ... ALMA_SHOT_JS="native.save.gravar('{\"v\":1}').then(()=>native.save.ler())"`. Esperado: `[eval]` com `"principal":"{\"v\":1}"` e o arquivo `/tmp/alma-save-t4/jogo.json` existe.
- [ ] **Passo 7: commit** `feat(electron): salvar em arquivo com gravação segura e localStorage como reserva`.

---

### Tarefa 5: Diretor de cenas

**Arquivos:**
- Criar: `src/logica/diretor.js`, `tests/diretor.test.mjs`

**Interfaces:**
- Produz:
```js
export const PULADO = Symbol('pulado');
export class Diretor {
  constructor(palco, eventos, ganchos = {})    // ganchos: { entrar(), sair() }
  get ativo(): boolean
  tocar(cena): Promise<{ pulada: boolean, erro?: Error, ignorada?: boolean }>
  pular(): void
  update(dt): void
}
// cena = { id, rodar(d): Promise<void>, fim(d): void }
// d = { fala(quem, texto), espera(s), esperaAte(fn), escurecer(dur), clarear(dur), faixas(on), cam(spec),
//       camJogador(dur), cartao(tipo, dados), mover(npc, x, z, opcoes), olhar(npc, alvo), pose(npc, anim) }
// palco = { fala, escurecer, clarear, faixas, cam, camJogador, cartao, limpar() }   (as que esperam devolvem Promise)
```
- Regras: `tocar` emite `cena:inicio {id}` e `cena:fim {id, pulada}`; chama `ganchos.entrar` antes e `ganchos.sair` depois, **sempre**; `fim(d)` roda **sempre e uma vez** (cena terminada, pulada ou com erro) e deve deixar o fade final explícito com `d.escurecer(0)` ou `d.clarear(0)`; `palco.limpar()` roda depois. Toda espera da API rejeita com `PULADO` quando `pular()` é chamado. `mover` chama `npc.irPara(x, z, opcoes)` e espera `npc.chegou`.

- [ ] **Passo 1: testes** (palco falso com promessas imediatas, relógio por `update`):
  - `roda rodar e depois fim, uma vez cada, e devolve pulada false`.
  - `os ganchos entrar e sair rodam em volta da cena`.
  - `espera só termina quando update soma a duração`; `esperaAte termina quando a condição fica verdadeira`.
  - `pular durante espera: o resto de rodar não executa, fim roda uma vez, pulada true`.
  - `pular durante fala pendente: mesmo resultado e palco.limpar foi chamado`.
  - `erro em rodar: fim, sair e limpar rodam, devolve o erro, ativo volta a false` **(Foco 2)**.
  - `erro em fim não deixa o diretor preso` **(Foco 2)**.
  - `tocar com cena ativa devolve { ignorada: true }` (decisão 2).
  - `mover espera o npc.chegou` (dublê com `irPara` e `chegou`).
- [ ] **Passo 2:** `npm test` → FALHA.
- [ ] **Passo 3: implementar** com uma lista de esperas pendentes (promessa + condição + tempo restante) varrida em `update`; `pular()` rejeita todas com `PULADO`; `tocar` captura `PULADO` e qualquer outro erro.
- [ ] **Passo 4:** `npm test` → passa.
- [ ] **Passo 5: commit** `feat(logica): diretor de cenas assíncronas com pular`.

---

### Tarefa 6: Interface das cenas (caixa de fala, faixas, escurecimento, cartões)

**Arquivos:**
- Criar: `src/interface/fala.js`, `src/interface/palco.js`, `tests/fala.test.mjs`
- Modificar: `game/style.css` (bloco `ui-*`), `src/main.js` (cria `G.palco`)

**Interfaces:**
- Produz (`fala.js`, sem DOM): `export const CPS = 45, ATRASO_AVANCAR = 0.25; class CaixaDeFala { mostrar(quem, texto): Promise<void>; avancar(): void; update(dt): void; cancelar(): void; get quem; get visivel: string; get completo: boolean; get ativa: boolean }`.
- Produz (`palco.js`): `class Palco { constructor(root, camRig); fala; faixas; escurecer; clarear; cam; camJogador; cartao; limpar; update(dt) }` no formato de `palco` da Tarefa 5. `avancar` vem de `E`, `Espaço` ou clique, lido em `update` (sem ouvintes de teclado soltos). Cartões `tipo`: `'capitulo' | 'memoria' | 'habilidade' | 'fim'`, com `dados {titulo, texto}`; o cartão `'fim'` devolve `'explorar' | 'titulo'`. Classes `ui-fala`, `ui-faixas`, `ui-fade`, `ui-cartao`; faixas e fade ligados = classe `on` no elemento.

- [ ] **Passo 1: testes** em `tests/fala.test.mjs`:
  - `o texto aparece a 45 caracteres por segundo` (texto de 90 letras, `update(1)` → `visivel.length === 45`).
  - `avancar antes de 0,25 s é ignorado` **(Foco 3)**.
  - `avancar com o texto incompleto completa o texto; o seguinte fecha e resolve a promessa`.
  - `cancelar esvazia a caixa e libera uma nova fala`.
- [ ] **Passo 2:** `npm test` → FALHA. **Passo 3:** implementar `CaixaDeFala`; `npm test` → passa.
- [ ] **Passo 4: `Palco`** e o CSS base (caixa embaixo com nome e texto, faixas pretas em cima e embaixo, camada de fade, cartão central). `escurecer(0)`/`clarear(0)` são instantâneos. `limpar()` esconde caixa e faixas e cancela a fala, **sem** mexer no fade.
- [ ] **Passo 5: conferir.** `npm run build`; `node tools/shot.mjs /tmp/fala.png "__dev.G.palco.faixas(true); __dev.G.palco.fala('MORTE','Sir Aldren de Valdoria. Sente-se. Ninguém precisa — mas é costume.')" 1500`. Olhe a imagem: nome, texto legível, faixas.
- [ ] **Passo 6: commit** `feat(interface): caixa de fala, faixas, escurecimento e cartões`.

---

### Tarefa 7: Modo cena no laço do jogo

**Arquivos:**
- Modificar: `src/camera.js`, `src/main.js`, `src/hud.js`

**Interfaces:**
- Consome: `Diretor` (T5), `Palco` (T6).
- Produz: `CameraRig.cenaPara(pos, alvo, dur, aoFim)` e `CameraRig.cenaVoltar(dur, aoFim)` (mistura da pose de cena para a de seguimento; sem alocar); `G.director = new Diretor(G.palco, G.events, { entrar, sair })` em que `entrar` põe `G.mode = 'cutscene'` (guardando o modo anterior) e esconde o HUD, e `sair` restaura o modo anterior e mostra o HUD; `__dev.tocar(cena)`, `__dev.pular()`.
- Em `cutscene`, `simulate` atualiza jogador (com `inp = null`), inimigos, fx, `G.director.update(dt)`, `G.palco.update(dt)` e a câmera; `pause()` passa a valer também em `cutscene`; com `G.paused` nada avança.

- [ ] **Passo 1:** implementar as mudanças acima. O `Esc` (perda do bloqueio do ponteiro → `G.onLockLost`) em cena abre a pausa; a pausa em cena tem "Pular cena" (o menu final vem na Tarefa 10; aqui basta `__dev.pular()`).
- [ ] **Passo 2: conferir** (`npm run build`):
  - Cena pulada: `node tools/verifica.mjs "(async()=>{ const g=__dev.G; __dev.start(); const p=__dev.tocar({id:'t',rodar:async d=>{d.faixas(true); await d.espera(5);},fim:d=>{d.clarear(0);}}); const m1=g.mode; __dev.pular(); const r=await p; return {m1,m2:g.mode,pulada:r.pulada}; })()"` → `OK {"m1":"cutscene","m2":"play","pulada":true}`.
  - Cena com erro **(Foco 2)**: mesma forma com `rodar: async()=>{ throw new Error('x'); }` → `m2` `'play'`, `erro` presente, e `document.querySelector('.ui-faixas').classList.contains('on') === false`.
  - Pausa em cena **(Foco 4)**: dentro de uma cena longa, `__dev.G.onLockLost()` → `G.paused === true` e `G.mode === 'cutscene'`; depois de retomar, a cena continua.
- [ ] **Passo 3: commit** `feat(cenas): modo cutscene, câmera de cena e diretor no laço do jogo`.

---

### Tarefa 8: Modelos (`criarModelo`, kits provisórios, boneco de teste)

**Arquivos:**
- Criar: `src/modelos/catalogo.js` (`export const MODELOS = [];`, para o GPT preencher), `src/modelos/index.js`, `src/modelos/kit.js`, `src/modelos/boneco.js`
- Modificar: `src/main.js` (`__dev.criarModelo`)

**Interfaces:**
- Produz: `criarModelo(id, { escala = 1, variante = 0, semente = 0 } = {}): Corpo`, `Corpo = { root, animar(e, dt), piscar(r,g,b,t), ponto(nome, out): Vector3|null, descartar() }` (contrato de ARQUITETURA §9.1). Ordem: catálogo do GPT → kit provisório → boneco. Kits: `aveline→aveline`, `gorthak→gorthak`, `corvino→priest`, `tobias→boy`, `hilda→smith`, `anselmo→priest`, `morte→death`, `eremita→hermit`, `soldado→legion`, `aldeao`/`aldea→['fisher','smith','boy'][semente % 3]`. `silencio` e qualquer id desconhecido → boneco (o desconhecido avisa uma vez com `console.warn`, nunca lança).

- [ ] **Passo 1: `kit.js`**: `Rig(kit, { scale })` + `Animator`. `animar` reaproveita um objeto `{speed, vF, vS, air, stride}` a partir de `e.vel` e `e.yaw`; `pose.anim` `andar`/`correr`/`parado` vira locomoção; `morrer`/`morto` chama `playOvr(deathAnim('fall'), 1, true)` uma vez ao entrar; `cambalear`/`atordoado` usa `staggerAnim()`; qualquer outra animação fica parado. `ponto`: `cabeca→head`, `peito→spine`, `mao_d→hR`, `mao_e→hL` (posição de mundo do nó de junta do rig); outro nome → `null`.
- [ ] **Passo 2: `boneco.js`**: cápsula cinza de 0,35 m × 1,7 m com cone na frente (+Z) e etiqueta com o id (sprite de canvas até 128×32); os mesmos cinco métodos; `silencio` com escala 0,3. **Passo 3: `index.js`**.
- [ ] **Passo 4: conferir.** `node tools/verifica.mjs "(()=>['aveline','gorthak','corvino','tobias','hilda','anselmo','morte','eremita','soldado','aldeao','silencio','nada'].every(id=>{const m=__dev.criarModelo(id,{semente:1}); const e={pos:new __dev.THREE.Vector3(),vel:new __dev.THREE.Vector3(1,0,0),yaw:0,hp:1,maxHp:1,alive:true,st:{},pose:{anim:'andar',t:0,dur:0,golpe:'',fase:0,olhar:null}}; m.animar(e,1/60); m.piscar(1,0,0,.1); const ok=['root','animar','piscar','ponto','descartar'].every(k=>k in m); m.descartar(); return ok;}))()"` → `OK true`. Depois ponha os 10 modelos em fila, 3 m de intervalo, na frente do jogador e capture: todos de pé no chão, frente para a câmera.
- [ ] **Passo 5: commit** `feat(modelos): criarModelo com catálogo do GPT, kits provisórios e boneco de teste`.

---

### Tarefa 9: Interação `[E]` e NPCs

**Arquivos:**
- Criar: `src/logica/interacao.js`, `src/logica/npcs.js`, `tests/interacao.test.mjs`
- Modificar: `src/main.js` (cria `G.interacao`; chama `update` só em `play` sem pausa)

**Interfaces:**
- Consome: `criarModelo` (T8).
- Produz:
```js
// Ponto = { id, x, z, raio, texto: string | (() => string), pode?: () => boolean, usar: () => void | Promise }
export function escolher(pontos, px, pz, yaw): Ponto | null       // puro
export class Interacao { registrar(p); remover(id); limpar(); update(jogador, inp); get atual(): Ponto|null }
export class Npc {
  constructor({ id, modelo, x, z, yaw = 0, escala = 1, semente = 0 })
  update(dt, jogador); irPara(x, z, { correr = false } = {}); get chegou(): boolean
  olhar(alvo: {x,z}|null); pose(anim: string); dispose()
  // pos, vel, yaw, hp/maxHp (1), alive (true), st ({}), pose { anim, t, dur, golpe, fase, olhar }  — estado público do contrato Modelo
}
```
- Regras: `escolher` considera só pontos a `d ≤ raio`, com `pode()` não falso e à frente do jogador (`(sin yaw, cos yaw) · direção > 0,3`); vence o mais próximo. `E` chama `usar()`; enquanto a promessa de `usar` está pendente, outro `E` é ignorado. NPC: anda a 1,6 m/s (`correr`: 4 m/s) em linha reta, segue a altura do chão, olha para o jogador a menos de 6 m quando parado (e `olharAuto` ligado), `chegou` a 0,4 m do destino; não colide e não entra em `G.enemies`; fica em `G.npcs`. Sem alocação por quadro.

- [ ] **Passo 1: testes de `escolher`:** `escolhe o ponto mais próximo dentro do raio e à frente`; `ignora pontos atrás do jogador`; `ignora ponto com pode() falso`; `sem pontos devolve null`.
- [ ] **Passo 2:** `npm test` → FALHA. **Passo 3:** implementar; `npm test` → passa.
- [ ] **Passo 4: conferir o NPC.** `node tools/verifica.mjs "(()=>{ __dev.start(); const g=__dev.G, p=g.player, {Npc}=__dev.logica; const n=new Npc({id:'t',modelo:'tobias',x:p.pos.x+6,z:p.pos.z}); n.irPara(p.pos.x+6,p.pos.z+8); for(let i=0;i<600;i++) n.update(1/60,p); return {chegou:n.chegou, d:Math.hypot(n.pos.x-(p.pos.x+6),n.pos.z-(p.pos.z+8))}; })()"` (exponha `__dev.logica = { Npc, … }`) → `chegou true` e `d < 0.6`.
- [ ] **Passo 5: commit** `feat(logica): interação [E] e NPCs`.

---

### Tarefa 10: Fluxo do jogo e menus (título, pausa, morte)

**Arquivos:**
- Criar: `src/logica/jogo.js`, `src/interface/menus.js`
- Modificar: `src/main.js` (o boot deixa de iniciar os 3 soldados e o clique inicial), `src/hud.js` (perde título, pausa e tela de morte; continua com barras, armas, poderes, mira e `foes`), `game/style.css`

**Interfaces:**
- Consome: `G.salvar` (T4), `novoProgresso` (T2), `Palco`/`Diretor` (T6, T7), `Interacao` (T9).
- Produz:
```js
// jogo.js
export function criarJogo(deps): { novoJogo(semConfirmar = false), continuar(), campoDeTreino(), voltarAoTitulo(), salvarAgora(motivo), limparMundo() }  // todos async; `G.jogo` é este objeto
// menus.js
export class Menus {
  constructor(root, acoes)   // acoes: { novoJogo, continuar, campoDeTreino, sair, retomar, salvar, pularCena, voltarAoTitulo }
  mostrarTitulo({ temSave, aviso }); mostrarPausa({ podeSalvar, emCena }); ocultar();
  confirmar(texto): Promise<boolean>; mostrarMorte({ runa, cobrou }); ocultarMorte()
}
```
- Regras (§5.1, §5.3): título com **Novo jogo · Continuar** (apagado sem jogo salvo; com `aviso` "O jogo salvo não pôde ser lido" quando `ilegivel`) **· Campo de treino · Sair** (só no app, `window.native`); teclado (↑ ↓ Enter) e mouse. Novo jogo com salvamento existente pede confirmação "Começar de novo apaga o jogo salvo."; se o salvamento é de versão mais nova, a confirmação diz isso e só então chama `salvar.liberar()`. Pausa: Continuar · Salvar (só nos capítulos `ponte`, `vale`, `livre`; nunca em cena nem luta de chefe) · Pular cena (só em cena) · Voltar ao título · Sair. `campoDeTreino` é o jogo de hoje (3 soldados perto de Vale-Claro, todas as armas e poderes, `G.prog = null`, não salva). `limparMundo` descarta NPCs, inimigos, interações, objetivo, Sombra e Lanterna, limpa poderes e flechas, pula cena ativa e zera `G.prog`. `__dev` ganha `prog()`, `salvar()` e `carregar()`.

- [ ] **Passo 1:** mover para `jogo.js` o que o `boot` faz hoje (soldados de teste, `start`), apontar `G.hud.onStart`/`onResume` para os menus novos e remover de `hud.js` o que saiu.
- [ ] **Passo 2: conferir.** Título: captura mostra as quatro opções, com Continuar apagado (`ALMA_SAVE_DIR` vazio).
  - Campo de treino: `OK` se `await __dev.G.jogo.campoDeTreino()` deixa `G.mode==='play'`, 3 inimigos e `G.prog===null`.
  - **Foco 5:** `(async()=>{ const j=__dev.G.jogo, g=__dev.G; await j.novoJogo(true); g.prog.objetivo='x'; new __dev.logica.Npc({id:'n',modelo:'tobias',x:0,z:0}); await j.voltarAoTitulo(); await j.novoJogo(true); return {npcs:g.npcs.length, inim:g.enemies.length, ob:g.prog.objetivo, pts:g.interacao.pontos.length, mode:g.mode}; })()` (o `true` pula a confirmação nos testes) → `npcs 0, inim 0, ob null, pts 0`.
  - Continuar sem arquivo: `continuar` não lança e o título volta com aviso.
- [ ] **Passo 3: commit** `feat(jogo): título (Novo jogo, Continuar, Campo de treino), pausa, morte e fluxo do jogo`.

---

### Tarefa 11: Objetivo, Lanterna e HUD da Marca, Cinzas e elixires

**Arquivos:**
- Criar: `src/logica/objetivo.js`, `src/logica/lanterna.js`, `src/interface/hud2.js`, `tests/lanterna.test.mjs`
- Modificar: `src/main.js`, `game/style.css`

**Interfaces:**
- Produz: `class Objetivo { definir({ id, texto, alvo? }); limpar(); get atual }` (emite `objetivo`; grava `G.prog.objetivo = id`). `lanterna.js`: `pontoDaLanterna(px, pz, ax, az, saida): boolean` (puro; põe em `saida {x,z}` o ponto a **5 m** do jogador na direção do alvo; `false` se o alvo está a **menos de 8 m** ou no mesmo lugar) e `class Lanterna { constructor(scene); acender(on); update(dt, jogador, alvo) }` (brilho simples, sem luz própria; tecla `G`, só se `flags.lanterna`). `Hud2`: objetivo (canto), aviso `[E] <texto>` (de `Interacao.atual`), Marca (7 runas, n gravadas; só com `flags.pacto`), Cinzas (só com `flags.pacto` ou Cinzas > 0), frascos (só com `elixires.max > 0`), barra de chefe (`G.chefe`: nome + barra). Escreve no DOM só quando o valor muda.

- [ ] **Passo 1: testes de `pontoDaLanterna`:** `a 20 m do alvo o ponto fica a 5 m do jogador na direção dele`; `a 7,9 m do alvo devolve false`; `a 8,1 m devolve true`; `alvo no mesmo ponto devolve false, sem NaN`.
- [ ] **Passo 2:** `npm test` → FALHA; implementar; passa.
- [ ] **Passo 3:** `Objetivo`, `Lanterna`, `Hud2` e CSS base; ligar no laço (em `play`).
- [ ] **Passo 4: conferir.** Captura com `__dev.G.prog={...novoProgresso(), flags:{pacto:true}, marca:3, cinzas:120, elixires:{n:2,max:3}}`, um objetivo definido e um ponto de interação ativo: veja as 3 runas, 120 Cinzas, 2 frascos, o objetivo e `[E] …`.
- [ ] **Passo 5: commit** `feat(logica): objetivo, Lanterna e HUD da Marca, Cinzas e elixires`.

---

### Tarefa 12: Jogador — progresso aplicado, elixir, piso de vida e dano da espada partida

**Arquivos:**
- Modificar: `src/player.js`

**Interfaces:**
- Consome: `beberElixir`, `ELIXIR_CURA` (T2).
- Produz em `Player`: `aplicarProgresso(prog)` (`weapons = prog.armas`, cada `powers[id] = prog.poderes.includes(id)`, `setWeapon(prog.armaAtual)`, `hp = prog.hp ?? maxHp`); `liberarTudo()` (volta a todas as armas e poderes, como hoje); `danoMul = 1` (multiplica o dano de `G.combat.melee` em `_attack`); `hpPiso = 0` (fração: em `damage()` e no ramo de bloqueio de `takeHit`, a vida nunca fica abaixo de `hpPiso * maxHp`; ao encostar nele emite `jogador:piso`); estado `'drink'` com `T.drinkDur = 0.8` (tecla `X`: só em `free`, no chão, com `G.prog?.elixires.n > 0` e `hp < maxHp`; `beberElixir`, `heal(ELIXIR_CURA, 1)`, emite `elixir {restam}`; anda a metade da velocidade; sem golpe, rolagem nem poder); `die()` emite `jogador:morreu {x, z}`; `respawn()` emite `jogador:reviveu`.

- [ ] **Passo 1: implementar** as mudanças acima (sem alocação por quadro).
- [ ] **Passo 2: conferir** (`npm run build`), três verificações:
  - `(()=>{ const p=__dev.G.player; __dev.start(); p.aplicarProgresso({armas:['espada'],armaAtual:'espada',poderes:[],hp:100}); __dev.run(0.1,{keys:['Digit2']}); return {armas:p.weapons.length, arma:p.weaponId, fogo:p.powers.fogo}; })()` → `1, "espada", false`.
  - Elixir: `G.prog` com `elixires {n:3,max:3}`, `p.hp = 40`, `run(0.1,{keys:['KeyX']})`, `run(1.2)` → `hp` entre 84 e 86, `elixires.n === 2`; com `hp` cheio, `n` não muda.
  - Piso: `p.hpPiso = 0.1; p.damage(500)` → `hp === 10` e `state !== 'dead'`.
- [ ] **Passo 3: commit** `feat(jogador): progresso aplicado, elixir (X), piso de vida e dano da espada partida`.

---

### Tarefa 13: Velas, Cinzas, morte e Sombra

**Arquivos:**
- Criar: `src/logica/velas.js`, `src/logica/morte.js`, `src/logica/sombra.js`
- Modificar: `src/enemies/enemy.js` (ao morrer emite `cinzas` com `cfg.cinzas`), `src/enemies/legion.js` (`cinzas: 35`)

**Interfaces:**
- Consome: `acenderVela`, `descansar`, `morrer`, `recuperarSombra`, `ganharCinzas` (T2); `Interacao` (T9); `jogo.salvarAgora` (T10).
- Produz: `registrarVela(marcador, { pode } = {})` (ponto de interação `Acender a vela` na primeira vez e `Descansar` depois); `acender(marcador)` (marca a Vela, cura vida, estamina e Essência, define `retorno` e `player.spawn`, emite `vela:acesa {id, primeira}` ou `vela:descanso {id}`, salva com motivo `'vela'`, e os inimigos comuns da Vela reaparecem pelo evento); `iniciarMorte()` (escuta `jogador:morreu` e `jogador:reviveu`); `class Sombra { constructor(dados); update(dt, jogador); dispose() }` (cápsula violeta translúcida provisória, só visível em `G.reino === dados.reino`; tocar a menos de 1,5 m chama `recuperarSombra` e emite `sombra:recuperada`).
- Fluxo da morte (§5.7): sem `G.prog` (campo de treino), nada muda. Antes do pacto, renasce em `prog.retorno`, sem runa. Depois do pacto: `morrer`, emite `morte`, `runa` e, se houver, `sombra:criada` e `cobranca`, mostra a tela com "A Morte grava a Nª runa" ou "A Morte cobra: as Cinzas são dela". Ao renascer, volta à última Vela (ou `retorno`), esconde a tela e **salva** (decisão 4). Uma `Sombra` salva em `prog.sombra` é recriada ao continuar ou entrar no reino. `__dev.morrer()` = `player.die()`.

- [ ] **Passo 1: implementar.**
- [ ] **Passo 2: conferir** com `verifica`, usando `__dev.G.prog = {...novoProgresso(), flags:{pacto:true}}`:
  - Morte: `p.die()` com 80 Cinzas, `run(4)` → `marca 1`, `sombra.cinzas 80`, `cinzas 0`, jogador vivo em `player.spawn`; tocar a Sombra devolve as 80.
  - 7 mortes seguidas → `cobranca` emitida, `marca 0`, `cinzas 0`.
  - Matar um soldado (`__dev.spawn`, dano alto) → `cinzas +35`.
  - Vela: `acender` → `ultimaVela`, `elixires {n:3,max:3}`, `hp` cheio, e o backend de teste recebeu um salvamento.
- [ ] **Passo 3: commit** `feat(logica): Velas, Cinzas, morte, Marca e Sombra`.

---

### Tarefa 14: Troca de reino e Limbo provisório

**Arquivos:**
- Criar: `src/logica/reinos.js`, `src/realms/limbo.js`
- Modificar: `src/main.js` (o mundo nasce por `reinos`), `src/realms/valdoria.js` (campo `atmo: atmoAt` no objeto padrão)

**Interfaces:**
- Produz: `REINOS = { valdoria, limbo }`; `criarMundo(id): World`; `trocarReino(id, chegada: {x,z,yaw}, { semFade = false } = {}): Promise<void>` com a sequência do desenho §5.10: escurece; limpa NPCs, inimigos, interações e Sombra do reino que sai; `world.dispose()` e `new World(def)`; aplica a atmosfera (`def.atmo(G.phase)`) e `G.sky.bakeEnv()`; `preload` em volta da chegada; põe o jogador; clareia. Emite `reino {de, para}`, grava `G.reino` e `G.prog.reino`, salva com motivo `'reino'`.
- `limbo.js` (contrato do §5): terreno plano a `y = -0.25`, `waterLevel 0` (água rasa preta), `flora: null`, `dayCycle: false`, `size` suficiente para o jogador andar ~100 m, `atmo()` com céu violeta, **sem sol** (`sunInt 0`), `stars 0`, névoa densa.

- [ ] **Passo 1:** implementar; antes de reconstruir Valdoria chame `aplicarAchatamentos()` (Tarefa 15; até lá, `clearFlats()` não faz nada).
- [ ] **Passo 2: conferir.** `await __dev.G.jogo.novoJogo(true)`, depois `await trocarReino('limbo',{x:0,z:40,yaw:Math.PI})`: `G.reino === 'limbo'`, `G.world.def.id === 'limbo'`; capture e veja água preta e céu violeta. Ida e volta três vezes: `renderer.info.memory.geometries` ao fim não passa de 110% do valor inicial (sem vazamento) e a Valdoria volta com o mesmo `height(-80,700)`.
- [ ] **Passo 3: commit** `feat(reinos): troca de reino e Limbo provisório`.

---

### Tarefa 15: Marcadores, achatamentos e peças provisórias

**Arquivos:**
- Criar: `src/logica/lugares.js`, `src/logica/provisorio.js`, `src/mundo/catalogo.js` (`export const LUGARES = [];`), `tests/lugares.test.mjs`
- Modificar: `src/logica/reinos.js` (chama `aplicarAchatamentos` antes de criar Valdoria e `Lugares.reiniciar()` depois de `world.dispose()`), `src/main.js` (a função `findOpen` sai daqui)

**Interfaces:**
- Produz: `MARCADORES` (contrato do §9.1: `{ id, tipo, x, z, yaw, raio, reino }`) com os ids do prólogo e valores iniciais (ajuste com capturas): `ponte` cena (−190, 560); `praca` arena (−80, 700, raio 16); `estaca` cena (−80, 700); `janelaAveline` vela (−58, 716, raio 2,5); `forja` npc (−104, 722); `capela` npc (−98, 684); `tobiasEsconderijo` npc (−70, 676); `bando1` bando (−120, 450); `bando2` bando (−200, 150); `arvoreMorta` cena (−300, −250, raio 40); no Limbo `mesa` (0, 0) e `morte` (0, −3,5). `marcadoresDoReino(id)`; `achatamentos(): {x,z,r,pad}[]` (a praça: `r 35`, `pad 12`); `aplicarAchatamentos()` (`clearFlats()` e `addFlat` de cada um); `deveMontar(montado, d, raio): boolean` (histerese: monta a `raio + 120`, desmonta além de `raio + 160`); `findOpen(x, z, r, maxR)` (movida de `main.js`, exportada); `class Lugares { update(px, pz); reiniciar() }` (chama `montar(ctx)`/`desmontar()` dos `LUGARES` do catálogo, `ctx = { world, grupo, marcadores, altura }`).
- `provisorio.js`: para cada marcador **sem** Lugar no catálogo, peças cinzas: estaca (cilindro de 0,15 m × 3 m), três casas de caixas (Aveline com janela, forja, capela) com colisores por `world.addCollider({x,z,hw,hd,rot})`, a vela da janela, mesa e cadeiras do Limbo; tudo removido em `desmontar`.

- [ ] **Passo 1: testes:** `os ids dos marcadores são únicos`; `todo marcador tem x, z numéricos, raio > 0 e tipo válido`; `a praça está nos achatamentos com r 35`; `deveMontar tem histerese (monta a 119 m, continua montado a 150 m, desmonta a 161 m)`.
- [ ] **Passo 2:** `npm test` → FALHA; implementar; passa.
- [ ] **Passo 3: conferir.** Captura da praça com `__dev.ground`: chão plano, estaca, três casas, vela na janela; nenhum colisor deixado depois de se afastar 300 m e voltar.
- [ ] **Passo 4: commit** `feat(mundo): marcadores, achatamentos e peças provisórias de Vale-Claro`.

---

### Tarefa 16: Falas do roteiro e capítulos Ponte e Praça

**Arquivos:**
- Criar: `src/historia/falas.js`, `src/historia/prologo.js`, `tests/falas.test.mjs`
- Modificar: `src/logica/jogo.js` (registra os capítulos), `src/main.js` (`__dev.cena(id)`)

**Interfaces:**
- Produz: `FALAS = { ponte: [[quem, texto]…], praca: […], praca_fim: […], pacto: […], vale_tobias: […], vale_hilda: […], vale_anselmo: […] }` copiadas **palavra por palavra** do ROTEIRO §8.1–8.4 (e a Memória 1 do §7); `CAPITULOS = { ponte, praca, duelo, limbo, vale, livre }` com `entrar(continuando = false)` cada um; `GATILHO_PRACA = 30`; constantes de hora do dia `FASE = { ponte, praca, vale }` (escolha olhando `atmoAt`: fim de tarde com chuva na ponte e na praça, manhã cinzenta no vale; emita `clima {tipo}` na entrada).
- `ponte.entrar`: tela preta com as duas falas de Aldren em texto, Aldren na margem do vau `ponte` virado para a praça, só com a espada, sem Lanterna nem elixir; emite `som {id:'sinos', x, z}` perto da praça; objetivo "Chegue à praça de Vale-Claro"; salva (`'capitulo'`). A 30 m do centro da praça, `tocar(cenaPraca)`.
- `cenaPraca` (§8.2 até "Já fiz."): faixas; ~16 aldeões (`aldeao`, semente, cabeça baixa se a animação existir) em volta, soldados da Legião (NPCs `soldado`), Corvino lendo, Gorthak a pé, Aveline na estaca; câmeras em cortes; `fim`: capítulo `duelo`, Gorthak e Aldren nas posições de início do duelo, faixas desligadas, `clarear(0)`.

- [ ] **Passo 1: testes de `falas`:** `toda fala tem até 140 caracteres e quem não vazio`; `toda fala aparece palavra por palavra em docs/ROTEIRO.md` (lê o arquivo com `fs`) — garante "sem falas inventadas".
- [ ] **Passo 2:** `npm test` → FALHA; escrever `falas.js`; passa.
- [ ] **Passo 3:** `prologo.js` (Ponte e Praça) e `__dev.cena(id)` (carrega um capítulo com um `Prog` sintético coerente).
- [ ] **Passo 4: conferir.** `await __dev.cena('ponte')`: jogador no vau, objetivo definido. Ande até 30 m da praça (`run` com `KeyW`) e confirme `G.mode === 'cutscene'`; `__dev.pular()` e confirme capítulo `duelo` e `G.mode === 'play'`. Folha de contato (`tools/shots.mjs`) da ponte, da praça e dos closes: olhe as imagens.
- [ ] **Passo 5: commit** `feat(historia): falas do roteiro e capítulos Ponte e Praça`.

---

### Tarefa 17: O duelo impossível com Gorthak

**Arquivos:**
- Criar: `src/enemies/gorthak.js`, `src/historia/duelo.js`
- Modificar: `src/enemies/index.js` (`TIPOS.gorthak`), `src/enemies/enemy.js` (campos `semCambalear` e `aparado`), `src/historia/prologo.js`

**Interfaces:**
- Produz: `GORTHAK` (ficha, números do desenho §5.6): `kit 'gorthak'`, `weapon 'montante'`, `hp 3000`, `res` ×0,05 em todos os tipos de dano, `semCambalear: true` (ignora `stagger()` e golpe pesado), `aparado: 1.0` (aparar o faz recuar 1 s em `recover`, sem abrir janela de dano), `dmg 22` (20–25 % dos 100 de vida de Aldren), `windSpeed` de modo que **cada** golpe leve do montante tenha `hit[0] / windSpeed` entre 0,6 e 0,9 s (se um só valor não cobrir os três, use `windSpeeds: [a,b,c]` indexado por golpe em `Enemy._startAttack`), sem escudo, e o campo novo `passivo` em `Enemy` (verdadeiro = não percebe nem acorda sozinho; a cena chama `wake()`). O golpe que quebra a guarda é o do montante com `stagger ≥ 3` (veja `combat.js` linha de `guardBreak` e `weapons.js`); se nenhum dos três leves o for, use o golpe pesado só nesse ataque. `class Duelo { iniciar(gorthak); update(dt); get terminou: Promise<void> }`.
- `Duelo`: arena circular de 16 m em volta do marcador `praca` (jogador e Gorthak ficam dentro); `G.chefe = gorthak` (barra "Gorthak, o Rei-Lobo"); a vida dele nunca fica abaixo de **85 %**; `player.hpPiso = 0.1` (Tarefa 12); dicas "Botão direito: guarda · Espaço: rolar · Guarda no instante do golpe: aparar" até o jogador bloquear ou rolar uma vez; Gorthak fica passivo até `wake()`. **Termina sempre:** (a) quando o piso é atingido (`jogador:piso`) ou (b) aos **100 s**, quando ele faz um golpe de preparação normal e, na janela de acerto, o `Duelo` leva a vida de Aldren direto ao piso (ignora guarda e rolagem), com tremor e clarão. Aldren nunca morre aqui e não há tela de morte. No fim: `player.hpPiso = 0`, `G.chefe = null`, `duelo:fim`.
- Depois do duelo, a cena final da praça (§8.2 de "Era uma boa lâmina…" até "Enterrem o cavaleiro com ela…"): a espada se parte (`arma:partida`, `flags.espadaPartida = true`, `player.danoMul = 0.5`), as falas de Aveline e o primeiro verso, a tocha desce e **a câmera já sobe para a vela da janela** (Aveline queimando não aparece), escurece. `fim`: capítulo `limbo`.

- [ ] **Passo 1: implementar** a ficha, as mudanças de `Enemy`, `Duelo` e a cena final.
- [ ] **Passo 2: conferir** (`await __dev.cena('duelo')`):
  - Ficha: para `i` em 0..2, `hit[0] / windSpeed` está em [0,6; 0,9] e `dmg` em [20; 25].
  - Piso: parado (`run(60)`), o duelo termina, `hp === 10` (±0,01), `state !== 'dead'` e `G.chefe === null`.
  - Tempo: com a guarda segurada (`mouse:[2]`) `run(110)` termina com `hp === 10` antes de 110 s.
  - Vida do Gorthak: 50 `takeHit` fortes seguidos e `hp / maxHp ≥ 0,85`.
  - **Foco 4:** `G.onLockLost()` no meio do duelo → `G.paused` e o duelo não avança; ao retomar, continua; nenhum caminho mostra a tela de morte.
  - Capturas: o duelo com a barra de chefe e as dicas; a cena final até a vela da janela (olhe as imagens).
- [ ] **Passo 3: commit** `feat(historia): duelo impossível com Gorthak e fim da praça`.

---

### Tarefa 18: Limbo — o pacto com a Morte

**Arquivos:**
- Modificar: `src/historia/prologo.js`, `src/historia/falas.js`

**Interfaces:**
- Consome: `trocarReino` (T14), marcadores `mesa` e `morte` (T15), `Lanterna` (T11), `Npc` (T9).
- Produz: `CAPITULOS.limbo.entrar`: troca para o Limbo, Aldren em (0, 40) olhando a mesa, com controle livre; NPCs `morte` (de pé ao lado da mesa) e `silencio` (no ombro dela); objetivo "Aproxime-se da mesa". A 6 m da mesa, `cenaPacto` (§8.3 inteira; Aldren não se senta). `fim` guarda tudo: `flags.pacto = true`, `flags.lanterna = true`, `marca = 1`, `mortes = 1`, `poderes = ['sombra']`, Lanterna acesa, Silêncio acompanha a Lanterna, cartões `habilidade` ("Passo da Morte" na tecla `C`) e Marca; depois troca para Valdoria na praça (`FASE.vale`), capítulo `vale`, e salva.

- [ ] **Passo 1: implementar** `cenaPacto` e a transição.
- [ ] **Passo 2: conferir.** `await __dev.cena('limbo')`; sem pular, ande até a mesa e confirme `G.mode === 'cutscene'`. Com `__dev.pular()` confira `G.prog`: `flags.pacto`, `marca 1`, `poderes ['sombra']`, `capitulo 'vale'`, `G.reino === 'valdoria'`, e que `C` (Passo da Morte) funciona e `Digit2` não troca de arma. Captura do Limbo: mesa, duas cadeiras, a Morte, o corvo.
- [ ] **Passo 3: commit** `feat(historia): Limbo — o pacto com a Morte`.

---

### Tarefa 19: Vale-Claro — Tobias, Hilda, Anselmo e a primeira Vela

**Arquivos:**
- Modificar: `src/historia/prologo.js`, `src/historia/falas.js`, `src/logica/velas.js` (só se faltar gancho)

**Interfaces:**
- Produz: `CAPITULOS.vale.entrar`: manhã cinzenta, praça vazia com a estaca queimada, Aldren caído (pose de morto do rig até a cena), NPCs `tobiasEsconderijo`, `forja` (Hilda), `capela` (Anselmo); sem bandos. Em ordem obrigatória:
  1. **Tobias** (§8.4): vem correndo; as falas dele e de Aldren; entrega a fita. `fim`: `ganharMemoria(prog, 'fita_azul')` (apaga a runa), cartão `memoria` ("Memória 1 — A Fita Azul", o texto do §7 e o 1º verso "Acende a vela, meu bem,"), objetivo "Leve a espada partida a Hilda" com a Lanterna apontando a forja.
  2. **Hilda**: ponto `Falar com Hilda`; a fala dela; `fim`: `flags.espadaPartida = false`, `player.danoMul = 1`, evento `arma:reforjada`, `flags.hildaFalou = true`, objetivo "Acenda a vela na janela de Aveline".
  3. **Vela** da janela: `registrarVela(janelaAveline, { pode: () => flags.hildaFalou })`; ao acender pela primeira vez: cartão `habilidade` dos 3 Elixires de Vela, objetivo "Encontre o Eremita na Árvore Morta" (alvo `arvoreMorta`), capítulo `livre`, salva.
  - **Anselmo** (opcional, sempre disponível em `vale` e `livre`): a troca inteira na primeira vez; depois só a última fala dele ("Para quem?").
  - Falar de novo com Tobias ou Hilda repete a última fala da cena deles; nada novo é inventado.

- [ ] **Passo 1: implementar** as três cenas, os pontos de interação e as mudanças de objetivo; ao continuar no capítulo `vale`, as flags decidem quem já falou.
- [ ] **Passo 2: conferir** (`await __dev.cena('vale')`, pulando cada cena com `__dev.pular()`):
  - Depois de Tobias: `memorias` tem `fita_azul`, `marca 0` (era 1), objetivo `hilda`.
  - A Vela antes de Hilda não acende (`pode` falso); depois de Hilda, `espadaPartida false`, `danoMul 1`.
  - Depois da Vela: `elixires {n:3,max:3}`, `capitulo 'livre'`, `ultimaVela 'janelaAveline'`, objetivo `eremita`, e o backend recebeu o salvamento.
  - Continuar: salve em cada etapa, recarregue por `G.jogo.continuar()` e confira que Tobias só existe antes de falar e que a praça não tem a multidão.
  - Capturas das três cenas e da Vela acesa.
- [ ] **Passo 3: commit** `feat(historia): Vale-Claro — Tobias, Hilda, Anselmo e a primeira Vela`.

---

### Tarefa 20: Mundo livre — bandos da Legião e fim do prólogo

**Arquivos:**
- Modificar: `src/historia/prologo.js`

**Interfaces:**
- Produz: `CAPITULOS.livre.entrar`: hora do dia `FASE.livre` (dia; o ciclo contínuo fica para depois se `G.phase` ainda não avança no laço, e isso vai para o PLANO); dois bandos de 3 soldados (`bando1`, `bando2`, sementes fixas 200+) criados com `spawn('soldado', …)` num ponto livre (`findOpen`, da Tarefa 15), recriados quando uma Vela é acesa ou usada (evento `vela:acesa`/`vela:descanso`). A 40 m da `arvoreMorta`, uma vez (`flags.fimPrologo`): cartão `fim` "Fim do prólogo" com **Continuar explorando** e **Voltar ao título**.

- [ ] **Passo 1: implementar.**
- [ ] **Passo 2: conferir.** Com `await __dev.cena('livre')`: 6 inimigos; matar um dá +35 Cinzas; morrer perto deles deixa a Sombra e a Marca sobe; acender a Vela os recria. `__dev.G.player.teleport(−300, −250)` mostra o cartão uma só vez; "Voltar ao título" cai no título sem sobra do jogo (como na Tarefa 10).
- [ ] **Passo 3: commit** `feat(historia): mundo livre — bandos da Legião e fim do prólogo`.

---

### Tarefa 21: Passada completa, documentos e recado ao GPT

**Arquivos:**
- Criar: `tests/eventos-lista.test.mjs`
- Modificar: `docs/ARQUITETURA.md`, `docs/PLANO.md`, `docs/CANAL.md`, `README.md`, `package.json` (se faltar algo)

- [ ] **Passo 1: teste da lista de eventos:** varre `src/**/*.js` atrás de `emit('nome'` e confere que cada nome está em `NOMES` (`eventos.js`). `npm test` → passa (corrija a lista ou o código se não).
- [ ] **Passo 2: passada completa no Electron** (`ALMA_SAVE_DIR` temporário, `ALMA_SHOT_JS` com um roteiro por `__dev`): Novo jogo → pular todas as cenas → Vela → Árvore Morta → "Voltar ao título" → Continuar → capítulo e lugar certos. Repita Continuar em cada capítulo (`ponte`, `praca`, `duelo`, `limbo`, `vale`, `livre`). Zero `pageerror`. Registre `__dev.info()` (chamadas e triângulos) na praça cheia e no vale vazio; se a praça passar de ~2× o vale, reduza os aldeões ou a animação deles.
- [ ] **Passo 3: folhas de contato** por capítulo com `tools/shots.mjs`; olhe todas.
- [ ] **Passo 4: documentos.**
  - `ARQUITETURA.md`: §8 (`__dev.tocar`, `pular`, `cena`, `logica`, `criarModelo`, `jogo`); §9 com Diretor, Salvar e Eventos como **reais** (cenas em `src/historia/`, salvar em arquivo, lista de eventos em `src/logica/eventos.js`), Marcador novo `bando`, classes `ui-*`.
  - `PLANO.md`: caixas marcadas só do que foi visto; nota do que é provisório.
  - `README.md`/`AGENTS.md`: `npm test` e `tools/verifica.mjs`.
  - `CANAL.md`: entrada "De: Claude → Para: GPT" com os marcadores e posições, os ids de modelo (e o que cada um substitui), as animações extras pedidas (`amarrada`, `ler`, `cabeca_baixa`, `caido`, `levantar`, `entregar`, `martelar`), a lista de eventos, as classes `ui-*`, o que é provisório e como trocar (`src/modelos/catalogo.js`, `src/mundo/catalogo.js`).
- [ ] **Passo 5:** escreva ao dono, pronto para colar no chat, em um bloco ```text em pt-BR, o recado curto para o GPT (terminando com "Nunca peça nem envie senha ou token.").
- [ ] **Passo 6: commit** `docs: prólogo jogável — arquitetura, plano, canal e testes da lista de eventos`; `git pull --rebase`; push.
