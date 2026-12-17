// Catálogo de modelos (do GPT). Um arquivo por modelo, `src/modelos/<id>.js`, com `export default { id, criar(opcoes) }`;
// registre aqui com um `import` por modelo e o objeto na lista. Contrato completo: docs/ARQUITETURA.md §9.1.
//
//   import aveline from './aveline.js';
//   export const MODELOS = [aveline];
//
// Enquanto um id não estiver aqui, `criarModelo` usa um kit provisório de `src/rig.js` e, na falta dele, o boneco de teste.
export const MODELOS = [];
