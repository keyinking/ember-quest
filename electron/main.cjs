'use strict';

const { app, BrowserWindow, Menu, ipcMain, shell, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath } = require('node:url');

const APP_ROOT = app.isPackaged ? app.getAppPath() : path.resolve(__dirname, '..');
const ENTRY_FILE = path.join(APP_ROOT, 'index.html');
const SAVE_DIR = path.join(app.getPath('userData'), 'SaveGames');
const MAX_VALUE_BYTES = 2 * 1024 * 1024;

const STORAGE_FILES = new Map([
  ['emberQuestSave_v2', 'profile.json'],
  ['emberQuestDevOverrides_v1', 'developer-overrides.json'],
  ['emberQuestDevCustom_v1', 'developer-cards.json'],
  ['emberQuestSettings_v1', 'settings.json']
]);

let mainWindow = null;
const hasSingleInstanceLock = app.requestSingleInstanceLock();

function isTrustedFrame(frame) {
  if (!frame?.url || !frame.url.startsWith('file:')) return false;
  try {
    return path.resolve(fileURLToPath(frame.url)) === path.resolve(ENTRY_FILE);
  } catch {
    return false;
  }
}

function resolveStorageFile(key) {
  if (typeof key !== 'string' || !STORAGE_FILES.has(key)) {
    throw new TypeError('Unsupported storage key.');
  }
  return path.join(SAVE_DIR, STORAGE_FILES.get(key));
}

function registerStorageIpc() {
  ipcMain.on('emberquest:storage:get', (event, key) => {
    try {
      if (!isTrustedFrame(event.senderFrame)) throw new Error('Untrusted storage request.');
      const file = resolveStorageFile(key);
      let value = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
      if (key === 'emberQuestSave_v2' && value !== null) {
        try { JSON.parse(value); }
        catch {
          const backup = file + '.bak';
          if (fs.existsSync(backup)) {
            const recovered = fs.readFileSync(backup, 'utf8');
            JSON.parse(recovered);
            value = recovered;
          }
        }
      }
      event.returnValue = { ok: true, value };
    } catch (error) {
      event.returnValue = { ok: false, error: error.message };
    }
  });

  ipcMain.on('emberquest:storage:set', (event, payload) => {
    try {
      if (!isTrustedFrame(event.senderFrame)) throw new Error('Untrusted storage request.');
      if (!payload || typeof payload !== 'object' || typeof payload.value !== 'string') {
        throw new TypeError('Invalid storage payload.');
      }
      if (Buffer.byteLength(payload.value, 'utf8') > MAX_VALUE_BYTES) {
        throw new RangeError('Save data exceeds the 2 MiB limit.');
      }
      const file = resolveStorageFile(payload.key);
      fs.mkdirSync(SAVE_DIR, { recursive: true });
      const temporary = file + '.tmp';
      if (payload.key === 'emberQuestSave_v2' && fs.existsSync(file)) {
        try {
          JSON.parse(fs.readFileSync(file, 'utf8'));
          const backupTemp = file + '.bak.tmp';
          fs.copyFileSync(file, backupTemp);
          fs.renameSync(backupTemp, file + '.bak');
        } catch {
          // Do not overwrite a previously valid backup with invalid save data.
        }
      }
      fs.writeFileSync(temporary, payload.value, { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(temporary, file);
      event.returnValue = { ok: true };
    } catch (error) {
      event.returnValue = { ok: false, error: error.message };
    }
  });

  ipcMain.on('emberquest:storage:remove', (event, key) => {
    try {
      if (!isTrustedFrame(event.senderFrame)) throw new Error('Untrusted storage request.');
      const file = resolveStorageFile(key);
      if (fs.existsSync(file)) fs.unlinkSync(file);
      event.returnValue = { ok: true };
    } catch (error) {
      event.returnValue = { ok: false, error: error.message };
    }
  });
}

function installApplicationMenu() {
  const template = [
    {
      label: 'Ember Quest',
      submenu: [
        { role: 'about', label: '关于 Ember Quest' },
        { type: 'separator' },
        { role: 'quit', label: '退出游戏' }
      ]
    },
    {
      label: '视图',
      submenu: [
        { role: 'togglefullscreen', label: '切换全屏' },
        { role: 'zoomIn', label: '放大界面' },
        { role: 'zoomOut', label: '缩小界面' },
        { role: 'resetZoom', label: '恢复默认缩放' }
      ]
    },
    {
      label: '帮助',
      submenu: [
        {
          label: '项目主页',
          click: () => shell.openExternal('https://github.com/keyinking/ember-quest')
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1050,
    minHeight: 700,
    show: false,
    backgroundColor: '#100d16',
    autoHideMenuBar: false,
    title: 'Ember Quest · 余烬远征',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      devTools: !app.isPackaged
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!targetUrl.startsWith('file:') || path.resolve(fileURLToPath(targetUrl)) !== path.resolve(ENTRY_FILE)) {
      event.preventDefault();
    }
  });
  mainWindow.webContents.on('will-attach-webview', event => event.preventDefault());
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.loadFile(ENTRY_FILE);
}

app.whenReady().then(() => {
  if (!hasSingleInstanceLock) { app.quit(); return; }
  app.setAppUserModelId('com.emberquest.game');
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  registerStorageIpc();
  installApplicationMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('second-instance', () => { if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); } });

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
