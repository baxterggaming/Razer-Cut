const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('razerCut', {
  pickMedia: kind => ipcRenderer.invoke('media:pick', kind),
  exportMp4: (clips, audio) => ipcRenderer.invoke('export:mp4', clips, audio),
  onExportProgress: callback => { const listener=(_,progress)=>callback(progress);ipcRenderer.on('export:progress',listener);return ()=>ipcRenderer.removeListener('export:progress',listener); },
  getVersion: () => ipcRenderer.invoke('app:version'),
  checkForUpdates: () => ipcRenderer.invoke('app:check-updates'),
  onUpdateStatus: callback => { const listener=(_,status)=>callback(status);ipcRenderer.on('updates:status',listener);return ()=>ipcRenderer.removeListener('updates:status',listener); }
});