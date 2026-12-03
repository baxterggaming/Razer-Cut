const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('razerCut', {
  pickMedia: kind => ipcRenderer.invoke('media:pick', kind),
  getVersion: () => ipcRenderer.invoke('app:version'),
  checkForUpdates: () => ipcRenderer.invoke('app:check-updates'),
  onUpdateStatus: callback => {
    const listener = (_, status) => callback(status);
    ipcRenderer.on('updates:status', listener);
    return () => ipcRenderer.removeListener('updates:status', listener);
  }
});