// Jogo salvo em arquivo (processo principal do Electron; CommonJS).
// Gravação segura (decisão 6 do plano): grava `jogo.tmp` e o força para o disco; copia o principal
// para `jogo.bak.json` SÓ se ele for JSON válido (um principal truncado nunca estraga o .bak bom);
// troca o principal pelo tmp com `rename` (tenta de novo se o antivírus do Windows segurar o arquivo).
// Nunca fica sem arquivo: se algo falha no meio, o principal antigo continua lá.
const path = require('path');

const TENTATIVAS = 5;
const ESPERA_MS = 20; // dobra a cada nova tentativa: 20, 40, 80, 160

function esperar(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function jsonValido(texto) {
  try { JSON.parse(texto); return true; } catch { return false; }
}

function criarArquivo(dir, fsx = require('fs')) {
  const principal = path.join(dir, 'jogo.json');
  const bak = path.join(dir, 'jogo.bak.json');
  const tmp = path.join(dir, 'jogo.tmp');

  // null só para "não existe"; qualquer outro erro de leitura sobe (não é o mesmo que não ter jogo salvo)
  function lerArquivo(caminho) {
    try {
      return fsx.readFileSync(caminho, 'utf8');
    } catch (e) {
      if (e && e.code === 'ENOENT') return null;
      throw e;
    }
  }

  function ler() {
    return { principal: lerArquivo(principal), bak: lerArquivo(bak) };
  }

  function gravarNoDisco(caminho, texto) {
    const fd = fsx.openSync(caminho, 'w');
    try {
      fsx.writeSync(fd, texto, 0, 'utf8');
      fsx.fsyncSync(fd);
    } finally {
      fsx.closeSync(fd);
    }
  }

  function trocar() {
    let espera = ESPERA_MS;
    for (let tentativa = 1; ; tentativa++) {
      try {
        fsx.renameSync(tmp, principal);
        return;
      } catch (e) {
        const passageiro = e && (e.code === 'EPERM' || e.code === 'EBUSY' || e.code === 'EACCES');
        if (!passageiro || tentativa >= TENTATIVAS) throw e;
        esperar(espera);
        espera *= 2;
      }
    }
  }

  function gravar(texto) {
    fsx.mkdirSync(dir, { recursive: true });
    gravarNoDisco(tmp, texto);
    try {
      let atual = null;
      try { atual = lerArquivo(principal); } catch { /* ilegível: não vira cópia */ }
      if (atual !== null && jsonValido(atual)) gravarNoDisco(bak, atual);
      trocar();
    } catch (e) {
      try { fsx.unlinkSync(tmp); } catch { /* já não existe */ }
      throw e;
    }
  }

  return { ler, gravar };
}

module.exports = { criarArquivo };
