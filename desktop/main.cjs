const { app, BrowserWindow, session, shell } = require('electron');
const fs = require('fs');
const path = require('path');

function resolveRendererEntry() {
  const packagedPath = path.join(__dirname, 'renderer', 'index.html');
  if (fs.existsSync(packagedPath)) {
    return packagedPath;
  }
  return path.join(__dirname, '..', 'frontend', 'dist', 'index.html');
}

function createMainWindow() {
  const iconPath = path.join(__dirname, 'build', 'icon.ico');
  const win = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 380,
    minHeight: 620,
    title: 'KrishiSathi AI — কৃষিসাথী AI',
    backgroundColor: '#FAF7F0',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  // Prevent arbitrary navigation or popup windows inside renderer
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, targetUrl) => {
    const allowedFilePrefix = 'file://';
    const devUrl = process.env.KRISHISATHI_DEV_URL;
    if (targetUrl.startsWith(allowedFilePrefix)) return;
    if (devUrl && targetUrl.startsWith(devUrl)) return;
    event.preventDefault();
  });

  const devUrl = process.env.KRISHISATHI_DEV_URL;
  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(resolveRendererEntry());
  }
}

app.whenReady().then(() => {
  // Only allow safe media permissions (for browser speech recognition if supported)
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (permission === 'media') {
      callback(true);
      return;
    }
    callback(false);
  });

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
