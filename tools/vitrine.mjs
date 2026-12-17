// Folha de poses offline. Exemplo: node tools/vitrine.mjs lobo
import { build } from 'esbuild';
import { mkdtemp, writeFile, rm, mkdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const nome=process.argv[2]??'lobo';
if(!/^[a-z0-9-]+$/.test(nome))throw new Error('Escolha um identificador de modelo.');
await mkdir('dist',{recursive:true});
const pasta=await mkdtemp(resolve('dist','folha-'));
try {
  await build({entryPoints:[nome==='pacto'?'tools/pacto-cena.js':'tools/vitrine-cena.js'],outfile:pasta+'/cena.js',bundle:true,define:{FOLHA:JSON.stringify(nome)}});
  await writeFile(pasta+'/index.html','<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;overflow:hidden}</style><script defer src="cena.js"></script>');
  const teste=spawnSync(process.execPath,['tools/shot.mjs','dist/'+nome+'.png','window.resumo', '200','1440','810',pathToFileURL(pasta+'/index.html').href],{encoding:'utf8'});
  process.stdout.write(teste.stdout);
  process.stderr.write(teste.stderr);
  if(teste.status!==0||/\[(timeout|pageerror|evalerr|error)\]/.test(teste.stdout)||!teste.stdout.includes('[eval]'))throw new Error('Falha na captura da vitrine.');
} finally { await rm(pasta,{recursive:true,force:true}); }
