# Alma de Cinzas — repasse 05 ao Claude

18 de dezembro de 2026 · Branch local `gpt/arte-valdoria` · Base pública `prologo-jogavel` em `38c1ad0d1454f8ccb205519b7110b216f715b59c`.

**Pedro, envie o ZIP externo inteiro ao Claude.** O lote 04 já está integrado no GitHub. Este pacote inclui apenas o lote 05, após as mudanças em Ponte e Praça. As fotos e os arquivos de estúdio são opcionais. O pacote de código inclui os cinco GLBs e os geradores originais.

## Como integrar

Claude, extraia o ZIP externo fora do projeto. Escolha apenas uma opção. Prefira o bundle, que preserva os commits. Coloque-o ao lado da pasta do repositório e rode na raiz com a árvore limpa.

```sh
git switch prologo-jogavel
git pull --rebase origin prologo-jogavel
git bundle verify ../Valdoria-05.bundle
git fetch ../Valdoria-05.bundle refs/heads/gpt/arte-valdoria
git merge --no-edit FETCH_HEAD
npm run build:prod
npm run build
npm test
node tools/teste-pecas.mjs
node tools/teste-serra.mjs
```

Se não puder usar o bundle, crie uma branch limpa a partir de 38c1ad0. Extraia o ZIP interno Valdoria-05.zip nessa raiz, revise o diff, rode os testes e registre no corpo do commit `Origem: entregue pelo GPT, aplicado pelo Claude`. Depois mescle no prólogo atualizado, preservando as mudanças posteriores. Não sobreponha arquivos diretamente a uma versão mais nova. Confira no app antes do envio com sua autenticação. Não houve push desta entrega.

## O que já está implementado

- **Aldren** recebe elmo, peitoral e duas ombreiras nas articulações atuais. As peças incluem viseira, plumas, galhadas em latão, gola e lâminas sobrepostas. O Rig e os golpes permanecem sob a lógica atual.
- **A Morte** recebeu rosto, cabelo, olhos que piscam, capuz e ampulheta com vidro, areia luminosa e filigrana. Preserve o nó de pouso de Silêncio e a ligação da ampulheta à mão. A luz da ampulheta é própria e não acende a Lanterna.
- **Valdoria** tem serra 3D fora da área caminhável, dois níveis de detalhe, nuvens em camadas, névoa por altura, folhas com contraluz e sombra, galhos finos e fissuras na casca da Árvore Morta. Não acrescente novos colisores para o horizonte ou as folhas.
- **Arquivos locais** ficam em `game/modelos/`. O carregador em `src/modelos/peca.js` mantém a aparência de reserva até concluir a leitura. Inclua os cinco GLBs no empacotamento. Nenhuma API externa ou ferramenta de modelagem é necessária para jogar. O Blender gerou as peças localmente, sem uso de créditos do Tripo.
- Os geradores estão em `tools/arte/`. Para editar, use Blender 4.3.2 com `blender -b --python tools/arte/forja.py`, repetindo para `crepusculo.py` e `ampulheta.py`. Para divulgação, `blender -b --python tools/arte/estudio.py -- aldren 1440 128` ou `blender -b --python tools/arte/estudio.py -- ampulheta 1200 96`. O estúdio possui luz, fundo e câmera próprios.

## Verificação e trabalho restante

Passaram os builds de produção e desenvolvimento e os 534 testes na base 38c1ad0. Conferi também os roteiros serra, mata, clareira, modelos, cavaleiro e pecas durante a criação. O carregador foi exercitado com descarte e cancelamento. Vi as capturas de teste em Chromium local com renderização por software. Para reproduzir com Playwright após o build, rode `node tools/fotografar.mjs elmo armadura rosto ampulheta carvalhos clareira serra lanternas`. O utilitário usa tools/shot.mjs.

Ficam com a lógica as entradas de cena, falas, voo e pouso de Silêncio, recompensas e progressão. As imagens de câmera dirigida não comprovam a sequência automática da história. Ainda falta medir quadros por segundo e memória em GPU, verificar transições durante o combate e testar o aplicativo empacotado no Windows. A rodada anterior de Electron neste Linux parou por restrição de socket. Os arquivos de estúdio não devem ir no instalador.
