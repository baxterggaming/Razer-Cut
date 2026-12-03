const { app, BrowserWindow, ipcMain, dialog, protocol, shell, net } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

let win;
const mediaFiles = new Map();
protocol.registerSchemesAsPrivileged([{ scheme: 'rcmedia', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

function createWindow() {
  win = new BrowserWindow({
    width: 1500, height: 940, minWidth: 1050, minHeight: 680,
    backgroundColor: '#090b10', frame: process.platform === 'darwin',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    titleBarOverlay: process.platform === 'win32' ? { color: '#10131b', symbolColor: '#dce3f1', height: 38 } : false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  if (process.env.VITE_DEV_SERVER_URL) win.loadURL(process.env.VITE_DEV_SERVER_URL);
  else win.loadFile(path.join(__dirname, '../dist/index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  if (app.isPackaged) autoUpdater.checkForUpdatesAndNotify().catch(() => {});
}

app.whenReady().then(() => {
  protocol.handle('rcmedia', request => {
    const id = new URL(request.url).hostname;
    const file = mediaFiles.get(id);
    if (!file || !fs.existsSync(file)) return new Response('Media unavailable', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  ipcMain.handle('media:pick', async (_, kind) => {
    const filters = kind === 'image'
      ? [{ name: 'Images', extensions: ['png','jpg','jpeg','webp','gif','bmp'] }]
      : [{ name: 'Videos', extensions: ['mp4','mov','mkv','webm','m4v','avi'] }];
    const result = await dialog.showOpenDialog(win, { properties: ['openFile','multiSelections'], filters });
    if (result.canceled) return [];
    return result.filePaths.map(file => {
      const id = require('node:crypto').randomUUID();
      mediaFiles.set(id, file);
      return { id, name: path.basename(file), path: file, url: `rcmedia://${id}/source`, kind, size: fs.statSync(file).size };
    });
  });
  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('app:check-updates', async () => {
    if (!app.isPackaged) return { status: 'dev' };
    return autoUpdater.checkForUpdates();
  });
  autoUpdater.on('update-available', () => win?.webContents.send('updates:status', 'available'));
  autoUpdater.on('update-downloaded', () => win?.webContents.send('updates:status', 'downloaded'));
  autoUpdater.on('error', error => win?.webContents.send('updates:status', error.message));
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
autoUpdater.on('update-downloaded', () => { /* User chooses restart/install from the update UI in a later release. */ });