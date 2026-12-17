// Onde o jogo salvo mora (para src/logica/salvar.js): arquivo no app (Electron, via window.native.save)
// ou localStorage como reserva (testes no navegador). Os dois seguem o mesmo contrato:
//   { ler(): Promise<{ principal: string|null, bak: string|null }>, gravar(texto): Promise<void> }
// e a mesma regra de gravação segura: o principal só vira .bak se for JSON válido.

const CHAVE = 'alma-de-cinzas.save';
const CHAVE_BAK = 'alma-de-cinzas.save.bak';

function jsonValido(texto) {
  try { JSON.parse(texto); return true; } catch { return false; }
}

export function backendNativo() {
  const salvar = window.native.save;
  return {
    ler: () => salvar.ler(),
    gravar: (texto) => salvar.gravar(texto),
  };
}

export function backendLocal(storage = localStorage) {
  return {
    async ler() {
      return { principal: storage.getItem(CHAVE), bak: storage.getItem(CHAVE_BAK) };
    },
    async gravar(texto) {
      const atual = storage.getItem(CHAVE);
      if (atual !== null && jsonValido(atual)) storage.setItem(CHAVE_BAK, atual);
      storage.setItem(CHAVE, texto);
    },
  };
}

export function escolherBackend() {
  return window.native?.save ? backendNativo() : backendLocal();
}
