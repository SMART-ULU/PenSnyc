// Səhifəyə yalnız bu bir neçə əməliyyat açılır (js/native.js bunları istifadə edir)
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dlNative', {
  getOptions: () => ipcRenderer.invoke('desk:getOptions'),
  setOptions: o => ipcRenderer.invoke('desk:setOptions', { transparent: !!(o && o.transparent) }),
  setIgnoreMouseEvents: (on, o) => ipcRenderer.invoke('desk:setIgnoreMouseEvents', !!on, o && o.forward ? { forward: true } : undefined),
  getBounds: () => ipcRenderer.invoke('desk:getBounds'),
  setBounds: b => ipcRenderer.invoke('desk:setBounds', b && { x: b.x, y: b.y, width: b.width, height: b.height }),
  getAllDisplays: () => ipcRenderer.invoke('desk:getAllDisplays'),
  snip: () => ipcRenderer.invoke('desk:snip'),
  captureRect: r => ipcRenderer.invoke('desk:capture', r && { x: +r.x, y: +r.y, width: +r.width, height: +r.height }),
  registerShortcut: acc => ipcRenderer.invoke('desk:registerShortcut', String(acc)),
  onShortcut: fn => { ipcRenderer.on('desk:shortcut', (_e, acc) => fn(acc)); },
  onFlush: fn => { ipcRenderer.on('app:flush', async () => { try { await fn(); } catch (e) { } ipcRenderer.send('app:flushed'); }); },
  saveFile: (name, bytes) => ipcRenderer.invoke('dl:save', String(name), bytes),
  recBegin: ext => ipcRenderer.invoke('rec:begin', String(ext)),
  recAppend: (id, bytes) => ipcRenderer.invoke('rec:append', String(id), bytes),
  recFinish: (id, name) => ipcRenderer.invoke('rec:finish', String(id), String(name)),
});
