// Qələm – Windows pəncərəsi. Proqramın özü www/ qovluğundadır (telefonla eyni kod).
const { app, BrowserWindow, protocol, net, session, desktopCapturer, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { execFile } = require('child_process');

const WWW = path.join(__dirname, '..', 'www');
const ORIGIN = 'app://qelem';
let win = null;

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.setAppUserModelId('az.qelem.app');

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

const ours = e => !!e.senderFrame && e.senderFrame.url.startsWith(ORIGIN + '/');

// Eyni adlı fayl varsa üstünə yazma: ders.mp4 → ders (2).mp4
function freePath(name) {
  const dir = app.getPath('downloads'), ext = path.extname(name), base = path.basename(name, ext);
  let p = path.join(dir, name);
  for (let i = 2; fs.existsSync(p); i++) p = path.join(dir, `${base} (${i})${ext}`);
  return p;
}

ipcMain.handle('save', async (e, name, data) => {
  if (!ours(e)) throw new Error('denied');
  const safe = path.basename(String(name)).replace(/[<>:"/\\|?*]/g, '_');
  const p = freePath(safe);
  await fs.promises.writeFile(p, Buffer.from(data));
  return p;
});

// Faylı mübadilə buferinə qoyur: WhatsApp / Telegram / e-poçtda Ctrl+V ilə yapışdırılır
ipcMain.handle('copy-file', (e, p) => new Promise(res => {
  if (!ours(e) || path.dirname(path.resolve(String(p))) !== path.resolve(app.getPath('downloads')) || !fs.existsSync(p)) return res(false);
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Set-Clipboard -LiteralPath $env:QELEM_FILE'],
    { env: { ...process.env, QELEM_FILE: p }, windowsHide: true, timeout: 15000 }, err => { shell.showItemInFolder(p); res(!err); });
}));

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 480, minHeight: 480, show: false, backgroundColor: '#dfe4ec', title: 'Qələm',
    icon: path.join(WWW, 'icon-512.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN + '/')) e.preventDefault(); });
  win.on('closed', () => { win = null; });
  win.loadURL(ORIGIN + '/index.html');
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('app', req => {
    const p = path.normalize(path.join(WWW, decodeURIComponent(new URL(req.url).pathname)));
    if (!p.startsWith(WWW + path.sep)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(p).toString()).catch(() => new Response('', { status: 404 }));
  });
  const ok = new Set(['media', 'display-capture', 'fullscreen']);
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(ok.has(perm)));
  // 🔴 basanda bütün ekranı (proqramın olduğu monitoru deyil, əsas ekranı) və kompüterin səsini yazır
  session.defaultSession.setDisplayMediaRequestHandler(async (req, cb) => {
    try {
      const { screen } = require('electron');
      const here = String(screen.getDisplayMatching(win.getBounds()).id);
      const src = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
      const s = src.find(x => x.display_id === here) || src[0];
      cb(s ? { video: s, audio: 'loopback' } : {});
    } catch (e) { cb({}); }
  });
  createWindow();
});
app.on('window-all-closed', () => app.quit());
