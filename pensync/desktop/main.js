// PenSync (yeni lövhə): Windows proqramı (Electron)
'use strict';
const { app, BrowserWindow, ipcMain, protocol, net, screen, dialog, shell, globalShortcut, Menu, session, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const WWW = path.join(__dirname, 'www');
const ICON = path.join(__dirname, 'build', 'icon.png');
const START_URL = 'app://local/index.html';

// Proqramın fayllarını app:// ünvanından veririk: belə olanda xəritə faylları,
// PDF oxuyucu və yaddaş (IndexedDB) brauzerdəki kimi işləyir.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null;
let transparent = false;

function createWindow(transparentMode) {
  transparent = !!transparentMode;
  const display = win ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay();
  const common = {
    icon: ICON,
    title: 'PenSync',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  };
  const opts = transparent
    ? Object.assign(common, {
      ...display.bounds,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      maximizable: false,
      alwaysOnTop: true,
      skipTaskbar: false,
    })
    : Object.assign(common, {
      x: display.workArea.x + 40, y: display.workArea.y + 30,
      width: Math.min(1400, display.workArea.width - 80),
      height: Math.min(900, display.workArea.height - 60),
      minWidth: 640, minHeight: 480,
      backgroundColor: '#ffffff',
    });

  const old = win;
  const w = new BrowserWindow(opts);
  win = w;
  if (transparent) w.setAlwaysOnTop(true, 'screen-saver');
  w.webContents.setVisualZoomLevelLimits(1, 1).catch(() => { });

  // Kənar keçidləri (WhatsApp Web, Gmail və s.) adi brauzerdə aç
  w.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  w.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('app://local/')) { e.preventDefault(); if (/^https?:\/\//i.test(url)) shell.openExternal(url); }
  });

  let shown = false;
  const reveal = () => {
    if (shown || w.isDestroyed()) return; shown = true;
    if (!transparent) w.maximize();
    w.show();
    w.focus();
    if (old && !old.isDestroyed()) old.destroy();
  };
  w.once('ready-to-show', reveal);
  setTimeout(reveal, 4000);
  // Bağlamazdan əvvəl dərsi saxla (son yazılar itməsin)
  w.on('close', e => {
    if (w._flushed || w.webContents.isDestroyed()) return;
    e.preventDefault();
    if (w._flushing) return; w._flushing = true;
    w.webContents.send('app:flush');
    setTimeout(() => { if (!w.isDestroyed()) { w._flushed = true; w.close(); } }, 2500);
  });
  w.on('closed', () => { if (win === w) { win = null; globalShortcut.unregisterAll(); } });
  w.loadURL(START_URL);
}

function sender(e) { return BrowserWindow.fromWebContents(e.sender); }

ipcMain.handle('desk:getOptions', () => ({ applied: { transparent, frame: !transparent, alwaysOnTop: transparent } }));
ipcMain.handle('desk:setOptions', (e, o) => {
  const want = !!(o && o.transparent);
  globalShortcut.unregisterAll();
  createWindow(want);
  return { applied: { transparent: want } };
});
ipcMain.handle('desk:setIgnoreMouseEvents', (e, on, o) => {
  const w = sender(e); if (!w) return false;
  if (on) w.setIgnoreMouseEvents(true, o && o.forward ? { forward: true } : undefined);
  else w.setIgnoreMouseEvents(false);
  return true;
});
ipcMain.handle('desk:getBounds', e => { const w = sender(e); return w ? w.getBounds() : null; });
ipcMain.handle('desk:setBounds', (e, b) => {
  const w = sender(e); if (!w || !b) return false;
  w.setBounds({ x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) });
  return true;
});
// Şəffaf ekranda qayçı: pəncərəni bir anlıq gizlədib arxadakı ekranın həmin hissəsinin şəklini götürür
ipcMain.handle('desk:capture', async (e, r) => {
  const w = sender(e); if (!w || !r || !(r.width > 2) || !(r.height > 2)) return null;
  const cb = w.getContentBounds(), d = screen.getDisplayMatching(cb), sf = d.scaleFactor || 1;
  w.setOpacity(0);
  try {
    await new Promise(res => setTimeout(res, 180));
    const srcs = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(d.size.width * sf), height: Math.round(d.size.height * sf) } });
    const src = srcs.find(x => String(x.display_id) === String(d.id)) || srcs[0]; if (!src) return null;
    const img = src.thumbnail, size = img.getSize(), k = size.width / d.size.width;
    const x = Math.max(0, Math.round((cb.x - d.bounds.x + r.x) * k)), y = Math.max(0, Math.round((cb.y - d.bounds.y + r.y) * k));
    const width = Math.min(size.width - x, Math.round(r.width * k)), height = Math.min(size.height - y, Math.round(r.height * k));
    if (width < 2 || height < 2) return null;
    return img.crop({ x, y, width, height }).toPNG();
  } catch (err) { return null; }
  finally { if (!w.isDestroyed()) w.setOpacity(1); }
});
// Qayçı: PenSync bir anlıq gizlənir, kompüterin ekranının şəkli tam ekranda göstərilir, müəllim testi işarələyir
ipcMain.handle('desk:snip', async e => {
  const w = sender(e); if (!w) return null;
  const d = screen.getDisplayMatching(w.getBounds()), sf = d.scaleFactor || 1;
  let img = null;
  w.setOpacity(0);
  try {
    await new Promise(res => setTimeout(res, 200));
    const srcs = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(d.size.width * sf), height: Math.round(d.size.height * sf) } });
    const src = srcs.find(x => String(x.display_id) === String(d.id)) || srcs[0]; img = src ? src.thumbnail : null;
  } catch (err) { img = null; }
  if (!img || img.isEmpty()) { w.setOpacity(1); return null; }
  const r = await new Promise(res => {
    const sw = new BrowserWindow({
      x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height, frame: false, resizable: false, movable: false,
      minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, show: false, backgroundColor: '#000000',
      webPreferences: { preload: path.join(__dirname, 'snip-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    sw.setAlwaysOnTop(true, 'screen-saver'); sw.setMenu(null);
    let done = false;
    const fin = v => { if (done) return; done = true; ipcMain.removeListener('snip:result', onRes); if (!sw.isDestroyed()) sw.destroy(); res(v); };
    const onRes = (ev, v) => { if (ev.sender === sw.webContents) fin(v); };
    ipcMain.on('snip:result', onRes);
    sw.on('closed', () => fin(null));
    sw.webContents.once('did-finish-load', () => { sw.webContents.send('snip:image', img.toDataURL()); sw.show(); sw.focus(); });
    sw.loadFile(path.join(__dirname, 'snip.html'));
  });
  if (!w.isDestroyed()) { w.setOpacity(1); w.focus(); }
  if (!r) return null;
  if (r.board) return { board: true };
  const size = img.getSize(), kx = size.width / (r.vw || d.bounds.width), ky = size.height / (r.vh || d.bounds.height);
  const x = Math.max(0, Math.round(r.x * kx)), y = Math.max(0, Math.round(r.y * ky));
  const width = Math.min(size.width - x, Math.round(r.width * kx)), height = Math.min(size.height - y, Math.round(r.height * ky));
  if (width < 2 || height < 2) return null;
  return { png: img.crop({ x, y, width, height }).toPNG(), cssW: r.width, cssH: r.height };
});
ipcMain.handle('desk:getAllDisplays', () => screen.getAllDisplays().map(d => ({ id: d.id, bounds: d.bounds, workArea: d.workArea, scaleFactor: d.scaleFactor })));
ipcMain.handle('desk:registerShortcut', (e, acc) => {
  const wc = e.sender;
  try {
    if (globalShortcut.isRegistered(acc)) globalShortcut.unregister(acc);
    return globalShortcut.register(acc, () => { if (!wc.isDestroyed()) wc.send('desk:shortcut', acc); });
  } catch (err) { return false; }
});

const TYPES = { pdf: 'PDF', png: 'Şəkil (PNG)', jpg: 'Şəkil (JPG)', json: 'Dərs faylı', txt: 'Mətn' };
ipcMain.handle('dl:save', async (e, filename, bytes) => {
  const w = sender(e);
  const name = String(filename || 'ders').replace(/[\\/:*?"<>|]+/g, '_');
  const ext = (name.split('.').pop() || '').toLowerCase();
  const filters = TYPES[ext] ? [{ name: TYPES[ext], extensions: [ext] }, { name: 'Bütün fayllar', extensions: ['*'] }] : [];
  const r = await dialog.showSaveDialog(w, { title: 'Faylı saxla', defaultPath: path.join(app.getPath('documents'), name), filters });
  if (r.canceled || !r.filePath) return { ok: false };
  await fs.promises.writeFile(r.filePath, Buffer.from(bytes));
  return { ok: true, path: r.filePath };
});

// ---------- video yazma ----------
// Video hissə-hissə müvəqqəti fayla yazılır (yaddaş dolmur), sonda «Videolar\\PenSync» qovluğuna köçürülür.
const recs = new Map();
ipcMain.handle('rec:begin', async (e, ext) => {
  const id = String(Date.now()) + Math.random().toString(36).slice(2, 6);
  const tmp = path.join(app.getPath('temp'), `pensync-video-${id}.${ext === 'mp4' ? 'mp4' : 'webm'}`);
  await fs.promises.writeFile(tmp, Buffer.alloc(0));
  recs.set(id, tmp);
  return id;
});
ipcMain.handle('rec:append', async (e, id, bytes) => {
  const tmp = recs.get(id); if (!tmp) return false;
  await fs.promises.appendFile(tmp, Buffer.from(bytes));
  return true;
});
ipcMain.handle('rec:finish', async (e, id, filename) => {
  const tmp = recs.get(id); if (!tmp) return { ok: false };
  recs.delete(id);
  const dir = path.join(app.getPath('videos'), 'PenSync');
  await fs.promises.mkdir(dir, { recursive: true });
  const name = String(filename || path.basename(tmp)).replace(/[\\/:*?"<>|]+/g, '_');
  const dest = path.join(dir, name);
  await fs.promises.copyFile(tmp, dest);
  fs.promises.unlink(tmp).catch(() => { });
  shell.showItemInFolder(dest);
  return { ok: true, where: dest };
});

ipcMain.on('app:flushed', e => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (w && w._flushing && !w._flushed) { w._flushed = true; w.close(); }
});

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  // Mikrofon və ekran yazma icazəsi (yalnız proqramın öz səhifəsi üçün)
  const own = wc => wc && wc.getURL().startsWith('app://local/');
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(own(wc) && ['media', 'display-capture', 'clipboard-sanitized-write', 'fullscreen'].includes(perm)));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => !!wc && own(wc) && ['media', 'display-capture', 'clipboard-sanitized-write', 'fullscreen'].includes(perm));
  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
    desktopCapturer.getSources({ types: ['screen'] }).then(srcs => {
      const d = win ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay();
      const src = srcs.find(x => String(x.display_id) === String(d.id)) || srcs[0];
      cb(src ? { video: src } : {});
    }).catch(() => cb({}));
  });
  protocol.handle('app', req => {
    const u = new URL(req.url);
    let rel = decodeURIComponent(u.pathname);
    if (!rel || rel === '/') rel = '/index.html';
    const file = path.normalize(path.join(WWW, rel));
    if (!file.startsWith(WWW)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow(false);
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
