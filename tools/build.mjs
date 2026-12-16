import { build } from 'esbuild';
const prod = process.argv.includes('--prod');
const base = {
  bundle: true, format: 'iife', platform: 'browser', target: 'chrome110',
  alias: { 'three/addons': './node_modules/three/examples/jsm' },
  minify: prod, sourcemap: !prod, legalComments: 'none', logLevel: 'info',
  define: { 'process.env.NODE_ENV': '"production"' },
};
await build({ ...base, entryPoints: ['src/main.js'], outfile: 'game/game.js' });
// ferramenta de desenvolvimento (folha de contato de personagens/armas); não entra no build de produção
if (!prod) await build({ ...base, entryPoints: ['src/sheet.js'], outfile: 'game/sheet.js' });
