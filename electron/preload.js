const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('native', {
  isElectron: true,
  platform: process.platform,
  toggleFullscreen: () => ipcRenderer.invoke('toggle-fullscreen'),
  isFullscreen: () => ipcRenderer.invoke('is-fullscreen'),
  quit: () => ipcRenderer.send('quit'),
  save: {
    ler: () => ipcRenderer.invoke('save:ler'),
    gravar: (texto) => ipcRenderer.invoke('save:gravar', texto),
  },
});
