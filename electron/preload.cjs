const { contextBridge, ipcRenderer } = require('electron');
if (document.documentElement) document.documentElement.dataset.platform = process.platform;
contextBridge.exposeInMainWorld('razerCut', {
  pickMedia: kind => ipcRenderer.invoke('media:pick', kind),
  relinkMedia: (id, kind) => ipcRenderer.invoke('media:relink', id, kind),
  exportMp4: (clips, audio, overlays, options) => ipcRenderer.invoke('export:mp4', clips, audio, overlays, options),
  cancelExport: () => ipcRenderer.send('export:cancel'),
  saveProject: (project, filePath) => ipcRenderer.invoke('project:save', project, filePath),
  autosaveProject: project => ipcRenderer.invoke('project:autosave', project),
  recoverProject: () => ipcRenderer.invoke('project:recover'),
  importSRT: () => ipcRenderer.invoke('captions:import-srt'),
  exportSRT: content => ipcRenderer.invoke('captions:export-srt', content),
  openProject: () => ipcRenderer.invoke('project:open'),
  openRecentProject: filePath => ipcRenderer.invoke('project:open-recent', filePath),
  onExportProgress: callback => { const listener=(_,progress)=>callback(progress);ipcRenderer.on('export:progress',listener);return ()=>ipcRenderer.removeListener('export:progress',listener); },
  getVersion: () => ipcRenderer.invoke('app:version'),
  openYouTubeStudio: () => ipcRenderer.invoke('app:open-youtube-studio'),
  reportBug: diagnostics => ipcRenderer.invoke('app:report-bug', diagnostics),
  showExportedFile: filePath => ipcRenderer.invoke('app:show-exported-file', filePath),
  checkForUpdates: () => ipcRenderer.invoke('app:check-updates'),
  getUpdateState: () => ipcRenderer.invoke('app:get-update-state'),
  downloadUpdate: () => ipcRenderer.invoke('app:download-update'),
  installUpdate: () => ipcRenderer.invoke('app:quit-and-install'),
  onUpdateStatus: callback => { const listener=(_,status)=>callback(status);ipcRenderer.on('updates:status',listener);return ()=>ipcRenderer.removeListener('updates:status',listener); },
  getAIAccessToken: () => ipcRenderer.invoke('ai:get-access-token'),
  saveAIAccessToken: token => ipcRenderer.invoke('ai:save-access-token', token),
  runAI: (endpoint, accessToken, request) => ipcRenderer.invoke('ai:run', endpoint, accessToken, request),
  downloadAIAsset: asset => ipcRenderer.invoke('ai:download-asset', asset)
});