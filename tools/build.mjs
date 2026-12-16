import { build } from 'esbuild';
import { createRequire } from 'module';
const prod = process.argv.includes('--prod');
await build({
  entryPoints: ['src/main.js'], bundle: true, format: 'iife', outfile: 'game/game.js', platform: 'browser', target: 'chrome110',
  alias: { 'three/addons': './node_modules/three/examples/jsm' },
  minify: prod, sourcemap: !prod, legalComments: 'none', logLevel: 'info',
  define: { 'process.env.NODE_ENV': '"production"' },
});
