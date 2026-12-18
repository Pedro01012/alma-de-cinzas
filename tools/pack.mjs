// Empacota o jogo em pastas portáteis + .zip (Windows x64 e Linux x64): node tools/pack.mjs [win] [linux]
// Baixa o Electron (cache do @electron/get), copia o jogo para resources/app, renomeia o executável, troca ícone/versão no .exe (resedit) e zipa em release/.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const ver = JSON.parse(fs.readFileSync(path.join(root, 'node_modules/electron/package.json'), 'utf8')).version;
const NOME = 'AlmaDeCinzas', TITULO = 'Alma de Cinzas — O Pacto da Morte';
const want = process.argv.slice(2).length ? process.argv.slice(2) : ['win', 'linux'];
const rel = path.join(root, 'release');

execFileSync('node', [path.join(root, 'tools/build.mjs'), '--prod'], { stdio: 'inherit' });
const { downloadArtifact } = await import('@electron/get');
const ResEdit = await import('resedit');

function ico(png) { // .ico com um único PNG de 256×256 (aceito desde o Windows Vista)
  const h = Buffer.alloc(22); h.writeUInt16LE(1, 2); h.writeUInt16LE(1, 4); h[6] = 0; h[7] = 0; h.writeUInt16LE(1, 10); h.writeUInt16LE(32, 12); h.writeUInt32LE(png.length, 14); h.writeUInt32LE(22, 18);
  return Buffer.concat([h, png]);
}
function copiarJogo(dest) {
  const app = path.join(dest, 'resources', 'app'); fs.rmSync(app, { recursive: true, force: true });
  fs.mkdirSync(path.join(app, 'game'), { recursive: true }); fs.cpSync(path.join(root, 'electron'), path.join(app, 'electron'), { recursive: true });
  for (const f of ['index.html', 'style.css', 'game.js', 'icon.png']) fs.copyFileSync(path.join(root, 'game', f), path.join(app, 'game', f));
  for (const d of ['fonts', 'texturas', 'modelos']) {
    if (fs.existsSync(path.join(root, 'game', d))) fs.cpSync(path.join(root, 'game', d), path.join(app, 'game', d), { recursive: true });
  }
  fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: 'alma-de-cinzas', version: pkg.version, main: 'electron/main.js' }, null, 2));
  fs.rmSync(path.join(dest, 'resources', 'default_app.asar'), { force: true });
}
for (const alvo of want) {
  const plat = alvo === 'win' ? 'win32' : 'linux', nome = `${NOME}-${alvo === 'win' ? 'win64' : 'linux64'}`, dest = path.join(rel, nome);
  console.log(`== ${nome} (Electron ${ver})`);
  const zip = await downloadArtifact({ version: ver, artifactName: 'electron', platform: plat, arch: 'x64' });
  fs.rmSync(dest, { recursive: true, force: true }); fs.mkdirSync(dest, { recursive: true });
  execFileSync('unzip', ['-q', zip, '-d', dest]); copiarJogo(dest);
  if (plat === 'win32') {
    const exe = path.join(dest, `${NOME}.exe`); fs.renameSync(path.join(dest, 'electron.exe'), exe);
    const ne = ResEdit.NtExecutable.from(fs.readFileSync(exe)), res = ResEdit.NtExecutableResource.from(ne);
    const g = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries)[0];
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g ? g.id : 1, g ? g.lang : 1033, ResEdit.Data.IconFile.from(ico(fs.readFileSync(path.join(root, 'game/icon.png')))).icons.map((i) => i.data));
    const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
    vi.setStringValues({ lang: 1033, codepage: 1200 }, { FileDescription: TITULO, ProductName: TITULO, InternalName: NOME, OriginalFilename: `${NOME}.exe`, CompanyName: '', LegalCopyright: '' });
    vi.setFileVersion(...pkg.version.split('.').map(Number), 0); vi.setProductVersion(...pkg.version.split('.').map(Number), 0);
    vi.outputToResourceEntries(res.entries); res.outputResource(ne); fs.writeFileSync(exe, Buffer.from(ne.generate()));
    fs.writeFileSync(path.join(dest, 'LEIA-ME.txt'), `${TITULO}\r\n\r\nDescompacte a pasta inteira e abra ${NOME}.exe.\r\nSe o Windows avisar "O Windows protegeu o computador" (o programa não é assinado): Mais informações > Executar assim mesmo.\r\nF11 alterna tela cheia. Esta versão ainda não foi testada num Windows real.\r\n`);
  } else {
    fs.renameSync(path.join(dest, 'electron'), path.join(dest, NOME)); fs.chmodSync(path.join(dest, NOME), 0o755);
    fs.writeFileSync(path.join(dest, 'jogar.sh'), `#!/bin/sh\ncd "$(dirname "$0")"\nexec ./${NOME} --no-sandbox "$@"\n`); fs.chmodSync(path.join(dest, 'jogar.sh'), 0o755);
    fs.writeFileSync(path.join(dest, 'LEIA-ME.txt'), `${TITULO}\n\nDescompacte e execute ./jogar.sh (F11 alterna tela cheia).\n`);
  }
  const out = path.join(rel, `${nome}.zip`); fs.rmSync(out, { force: true });
  execFileSync('zip', ['-qr', '-9', out, nome], { cwd: rel });
  console.log(`   -> ${out} (${(fs.statSync(out).size / 1048576).toFixed(1)} MB)`);
}
