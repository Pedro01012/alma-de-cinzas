# Continuar o jogo no PC

O trabalho atual está na branch **`prologo-jogavel`**; a `main` está 96 commits atrás dela (22/12/2026).

## O jogo
RPG de ação medieval em terceira pessoa, para PC (Electron + Three.js, sem rede). O cavaleiro Aldren perde Aveline, morta injustamente pela Legião de Cinzas. A alma dela ficou presa em Elísia, e ele faz um pacto com a Morte para atravessar seis reinos até ela. O nome do jogo e outros nomes são provisórios.

Sistemas principais: 6 armas e 5 poderes; a Marca da Morte (7 runas, uma por queda; na sétima a Morte cobra); a Sombra, que guarda as Cinzas perdidas; Velas (salvar e descansar), Memórias de Aveline e a Lanterna que aponta o objetivo.

## Rodar (Node.js 20+ e Git)
```bash
git clone -b prologo-jogavel https://github.com/Pedro01012/alma-de-cinzas.git
cd alma-de-cinzas
npm install
npm test
npm run dev
```
`npm run dev` compila e abre em janela, com DevTools (F12). `npm start` abre em tela cheia, depois de `npm run build`.

No console: `await __dev.cena('vale')` pula para um capítulo (`ponte`, `praca`, `duelo`, `limbo`, `vale`, `livre`) e `__dev.pular()` pula a cena.

## Estado
- Tarefas 1 a 18 do plano do prólogo: prontas (ponte, praça, duelo com Gorthak, Limbo e pacto).
- **Tarefa 19 (Vale-Claro)**: código e testes prontos; **falta ver na tela** as cenas de Tobias, Hilda e Anselmo e a Vela, o Pular cena e o Continuar em cada etapa.
- Tarefa 20: mundo livre, com dois bandos de 3 soldados, e o cartão de fim do prólogo na Árvore Morta.
- Tarefa 21: passada completa, documentos e recado no CANAL.
- Depois do prólogo: os demais inimigos e chefes, os outros reinos, os três finais, a revisão da branch e a ida para a `main`.

Nunca conferido: o app empacotado no Windows, o desempenho numa placa de vídeo de verdade e o som de ouvido.

## Quem faz o quê
Claude: a lógica. GPT: modelos, cenários, texturas, efeitos, visual da interface e som (`src/modelos/<id>.js`, `src/mundo/<id>.js`, `tools/texturas/`, `src/audio.js`).

Pendente do lado visual: ligar o modelo do Gorthak ao inimigo; casa, janela e vela de Aveline; as sete runas na mão de Aldren; a espada partida; a pose `entregar` de Tobias; o som `forja`.

## Onde ler
- `AGENTS.md`: regras do projeto
- `docs/superpowers/plans/2026-12-17-prologo-jogavel.md`: o plano (tarefas 19 a 21)
- `docs/superpowers/plans/2026-12-17-prologo-jogavel-DIARIO.md`: decisões já tomadas
- `docs/ROTEIRO.md`, `docs/ARQUITETURA.md`, `docs/PLANO.md`, `docs/CANAL.md`
