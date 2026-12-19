import { app, BrowserWindow, desktopCapturer, dialog, ipcMain, powerMonitor, shell } from 'electron';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFile } from 'node:fs/promises';
import { createReader } from './recognition/index.js';
import { validCrop } from './crop.js';
import { exportLoot } from './session.js';

const links = new Set([
  'https://store.steampowered.com/eula/582660_eula_0',
  'https://www.sa.playblackdesert.com/pt-br/News/Detail?countryType=pt-br&groupContentNo=6094',
  'https://account.pearlabyss.com/en-US/Policy/Policy?_policyNo=42',
]);
const portal = process.platform === 'linux' && (process.env.XDG_SESSION_TYPE === 'wayland'
  || (!process.env.XDG_SESSION_TYPE && process.env.WAYLAND_DISPLAY));
const page = pathToFileURL(join(import.meta.dirname, 'ui/index.html')).href;
const sourceOptions = { types: ['window', 'screen'], thumbnailSize: { width: 0, height: 0 } };

function setup(win) {
  const contents = win.webContents;
  const session = contents.session;
  const trusted = frame => frame && frame === contents.mainFrame && frame.url === page;
  const handle = (channel, action) => ipcMain.handle(channel, (event, ...args) => {
    if (!trusted(event.senderFrame)) throw new Error('Unrecognized page.');
    return action(...args);
  });
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', event => event.preventDefault());
  session.setPermissionCheckHandler((_contents, permission) => permission === 'display-capture');
  session.setPermissionRequestHandler((_contents, permission, callback) => callback(permission === 'display-capture'));
  session.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (_details, callback) => callback({ cancel: true }));
  handle('external', url => { if (links.has(url)) return shell.openExternal(url); });

  // One choice authorizes exactly one silent video stream. Wayland presents its own
  // picker on getSources, so never enumerate there before the player asks.
  let choices = [];
  let selection;
  handle('sources', async () => {
    selection = undefined;
    choices = portal ? [{ id: 'portal', name: 'Choose a window or display in Linux' }]
      : (await desktopCapturer.getSources(sourceOptions)).filter(source => source.id !== win.getMediaSourceId());
    return choices.map(({ id, name }) => ({ id, name }));
  });
  handle('select', id => {
    selection = choices.find(source => source.id === id);
    if (!selection) throw new Error('Select an available source.');
    choices = [];
  });
  session.setDisplayMediaRequestHandler(async (request, callback) => {
    const source = selection;
    selection = undefined;
    if (!source || !trusted(request.frame) || !request.userGesture || !request.videoRequested || request.audioRequested) {
      return callback(null);
    }
    if (!portal) return callback({ video: source });
    try {
      const sources = await desktopCapturer.getSources(sourceOptions);
      callback(sources.length === 1 ? { video: sources[0] } : null);
    } catch {
      callback(null);
    }
  });
  for (const event of ['suspend', 'lock-screen']) {
    powerMonitor.on(event, () => { if (!contents.isDestroyed()) contents.send('suspend'); });
  }

  let reader;
  let busy = false;
  handle('read', async crop => {
    if (!validCrop(crop) || !(crop.rgba instanceof Uint8Array)
      || crop.rgba.length !== crop.width * crop.height * 4) throw new Error('Invalid item crop.');
    if (busy) throw new Error('Still reading the previous crop. Try again shortly.');
    busy = true;
    try {
      reader ??= await createReader();
      return await reader.read(crop);
    } catch {
      await reader?.close();
      reader = undefined;
      throw new Error('The offline reader failed. Check the installation and retry.');
    } finally {
      busy = false;
    }
  });
  app.on('before-quit', () => reader?.close());

  handle('save', async draft => {
    const payload = exportLoot(draft);
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: 'Save reviewed loot',
      defaultPath: 'cronline-' + payload.spotId + '-' + new Date().toISOString().slice(0, 10) + '.json',
      filters: [{ name: 'Chronically Cronline loot', extensions: ['json'] }],
    });
    if (canceled || !filePath) return false;
    await writeFile(filePath, JSON.stringify(payload, null, 2) + '\n', { mode: 0o600 });
    return true;
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1080, height: 800, minWidth: 380, minHeight: 540,
    backgroundColor: '#101824', icon: join(import.meta.dirname, 'data/icon.png'),
    webPreferences: {
      preload: join(import.meta.dirname, 'preload.cjs'),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      // Continue the bounded recognition loop while playing in another window.
      backgroundThrottling: false,
    },
  });
  win.removeMenu();
  setup(win);
  app.on('second-instance', () => {
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.on('window-all-closed', () => app.quit());
  await win.loadURL(page);
});
