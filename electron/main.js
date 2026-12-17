// Alma de Cinzas — processo principal (Electron)
const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { criarArquivo } = require('./save');

// GPU / desempenho
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
if (process.env.ALMA_SOFTWARE_GL) {
  app.commandLine.appendSwitch('use-gl', 'angle');
  app.commandLine.appendSwitch('use-angle', 'swiftshader');
  app.commandLine.appendSwitch('enable-unsafe-swiftshader');
}
if (process.platform === 'linux' && process.env.ALMA_NO_SANDBOX) app.commandLine.appendSwitch('no-sandbox');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

let win = null;
const windowed = process.argv.includes('--windowed') || process.argv.includes('--janela');

function createWindow() {
  win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 960, minHeight: 540,
    fullscreen: !windowed && !process.env.ALMA_SHOT,
    backgroundColor: '#05060a',
    title: 'Alma de Cinzas',
    icon: path.join(__dirname, '..', 'game', 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false,
      backgroundThrottling: false, spellcheck: false,
    },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, '..', 'game', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (input.key === 'F12' && process.argv.includes('--dev')) win.webContents.toggleDevTools();
  });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.on('closed', () => { win = null; });

  // modo de captura (usado só para testes automáticos)
  if (process.env.ALMA_SHOT) {
    const wait = +(process.env.ALMA_SHOT_WAIT || 6000);
    win.webContents.on('console-message', (_e, level, msg) => console.log('[renderer]', msg));
    setTimeout(async () => {
      try {
        if (process.env.ALMA_SHOT_JS) { const r = await win.webContents.executeJavaScript(process.env.ALMA_SHOT_JS); console.log('[eval]', JSON.stringify(r)); await new Promise(r => setTimeout(r, wait / 2)); }
        const img = await win.webContents.capturePage();
        fs.writeFileSync(process.env.ALMA_SHOT, img.toPNG());
        console.log('[shot] salvo em', process.env.ALMA_SHOT);
      } catch (err) { console.error('[shot] erro', err); }
      app.quit();
    }, wait);
  }
}

app.whenReady().then(createWindow);
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
ipcMain.handle('toggle-fullscreen', () => { if (win) win.setFullScreen(!win.isFullScreen()); return win ? win.isFullScreen() : false; });
ipcMain.handle('is-fullscreen', () => (win ? win.isFullScreen() : false));
ipcMain.on('quit', () => app.quit());

// Jogo salvo (o jogo usa window.native.save; a lógica fica em src/logica/salvar.js)
// ALMA_SAVE_DIR desvia a pasta (os testes nunca tocam o jogo do jogador).
let arquivoDeSave = null;
function saves() {
  if (!arquivoDeSave) arquivoDeSave = criarArquivo(process.env.ALMA_SAVE_DIR || path.join(app.getPath('userData'), 'saves'));
  return arquivoDeSave;
}
ipcMain.handle('save:ler', () => saves().ler());
ipcMain.handle('save:gravar', (_e, texto) => {
  if (typeof texto !== 'string') throw new Error('save:gravar espera um texto');
  saves().gravar(texto);
});
