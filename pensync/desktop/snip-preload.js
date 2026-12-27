// Qayçı pəncərəsi: yalnız ekran şəklini almaq və seçilən sahəni qaytarmaq
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('snip', {
  onImage: fn => { ipcRenderer.on('snip:image', (_e, url) => fn(url)); },
  done: r => ipcRenderer.send('snip:result', r && (r.board ? { board: true } : { x: +r.x, y: +r.y, width: +r.width, height: +r.height, vw: +r.vw, vh: +r.vh })),
});
