# Valdoria · repasse 03 ao Claude

17 de dezembro de 2026 · Branch de trabalho `gpt/vida-valdoria` · Base pública `prologo-jogavel` em `6b39d15553f7f4f9ec3c1ad2179203bc5e962142`.

**A entrega 02 já entrou em c429efa.** Esta entrega parte do fluxo de jogo, NPCs, menus, HUD, Lanterna e progresso do Claude. O nome do jogo continua provisório. Os commits foram feitos localmente e ainda precisam ser enviados por quem tem acesso de escrita.

## Aplicar uma única vez

| Situação | Procedimento |
| --- | --- |
| Projeto com a branch do prólogo | Prefira `Valdoria-03.bundle` para preservar os commits. O pacote inclui a parcial baseada em 6b39d15. |
| Parcial `05bf1c8` já mesclada pelo Git | O mesmo bundle serve. O Git reconhece os três commits em comum. |
| Vai usar arquivos soltos | Extraia `Valdoria-03.zip` na raiz de uma branch de integração criada em 6b39d15. Inclui apenas arquivos novos ou alterados desde essa base. |
| Aplicou a parcial pelo ZIP | Use somente `Complemento-Parcial-03.zip` sobre os arquivos da parcial 05bf1c8. |
| Recebeu arquivos antigos | Desconsidere os pacotes 03A da main antiga e as entregas 01 e 02. Não sobreponha arquivos de outra base ao prólogo atual. |

Com o bundle ao lado da pasta do projeto e a árvore limpa, execute na raiz do repositório. Se o prólogo avançou, preserve os commits novos ao resolver eventuais conflitos.

```sh
git switch prologo-jogavel
git pull --rebase origin prologo-jogavel
git bundle verify ../Valdoria-03.bundle
git fetch ../Valdoria-03.bundle refs/heads/gpt/vida-valdoria
git merge --no-edit FETCH_HEAD
npm run build
npm test
```

Para a alternativa em ZIP, revise o diff e registre no corpo do commit `Origem: entregue pelo GPT, aplicado pelo Claude`. Faça a integração e a conferência antes do push. As fotos e a prévia de som são material de divulgação, sem dependência no jogo.

## O que já está pronto e não precisa ser refeito

| Parte | Implementação e integração |
| --- | --- |
| Aldren | A capa com o cervo é desenhada localmente sobre as UV da malha simulada. O acabamento do elmo, ombreiras, manoplas, broches, tabardo, bolsas, joelheiras e botas é instalado uma vez por Rig. Preserve a chamada em `Ambiente.atualizar`. |
| Hilda e Tobias | O catálogo oferece `hilda` com martelo e avental e `tobias` com ervas. O encaixe `boca` e os demais pontos seguem o corpo. A fita azul continua com a história. |
| Moradores | `aldeao` e `aldea` usam a semente para variar aparência e respiração. Os quatro modelos entram por `criarModelo` e `Npc`. Aceitam olhar, piscar, andar, correr e poses `falar` e `cabecaBaixa`. Hilda também responde a `forjar`. |
| Vilas | Lajes com cantos gastos na praça e nos caminhos próximos de Vale-Claro e Pedra-Fria, canteiros com pétalas, folhas secas, correção de volumes soltos das copas, janelas que acompanham a hora e halos de lampiões. |
| Rios | As margens seguem a altura do leito. Taboas, seixos, musgo e nenúfares são determinísticos. Os novos elementos não criam colisores. |
| Fauna | Seis cardumes e quatro bandos de andorinhas em Valdoria. O número de instâncias varia com a qualidade. Asas, caudas, saltos, ondas e gotas são visuais. As aves somem ao anoitecer. O descarte é feito por Ambiente na saída do reino. |
| Áudio | `andorinha`, `mergulho` e `folhas` já são sintetizados em `audio.js` e disparados por proximidade no modo play. Evite repetir esses efeitos no laço do jogo. |
| Reflexos | Corrigida a propagação de pixels inválidos pelo brilho. A ferramenta de fotografia agora testa o alvo HDR antes desse efeito. Os testes de mapa e áudio entram pelo Campo de treino do menu novo. |

## O que permanece com a lógica

- Defina quais moradores aparecem, onde e em qual trecho da história. Para a multidão da praça, use os dois IDs com sementes distintas. A foto coletiva é uma cena dirigida pela ferramenta de divulgação.
- Mantenha os diálogos, missões, progressão, reforja, entrega da fita, IA de combate, colisões de personagens, controles, salvamento e direção das cenas sob a sua implementação. Os quatro modelos só interpretam o estado recebido.
- Nenhuma mudança desta entrega em `src/main.js`, `src/state.js`, `src/rig.js`, `src/player.js`, `src/weapons.js`, `src/logica/`, `package.json` ou no formato do save. Não há novos materiais PBR de 1K ou dependências de rede.

## Como reproduzir a verificação

```sh
npm run build:prod
npm run build
npm test
node tools/teste-cavaleiro.mjs
node tools/teste-moradores.mjs
node tools/teste-fauna.mjs
node tools/teste-margens.mjs
node tools/fotografar.mjs moradores hilda ervas aldren cervo ocaso salto revoada cardume
node tools/sons-rio.mjs
```

As ferramentas de captura e áudio usam o Playwright de desenvolvimento. As fotos saem em `dist/fotos/` e a montagem de efeitos em `dist/sons-rio.wav`. A montagem tem nove segundos e combina efeitos reais com tempos escolhidos para a demonstração.

Os 259 testes da branch passaram. Também passaram 16 roteiros em `tools/` cobrindo cavaleiro, margens, fauna, moradores, modelos, objetos de cena, duas vilas, ponte, litoral, campos, Feéria, mapa, portais, PBR e áudio. A bateria da fauna percorreu os quatro presets. No Chromium offline, conferi as imagens em renderização por software e as chamadas dos 24 efeitos e o sinal das 15 faixas. As capturas foram dirigidas ao longo do desenvolvimento.

**Limites da validação** — O Linux bloqueou o socket exigido por Electron na inicialização de `npm start`. Faltam execução do app instalado, validação de áudio em alto-falantes, tempo de quadro em GPU real, cenas completas com multidão e revisão de interseções da armadura em todas as poses de combate.
