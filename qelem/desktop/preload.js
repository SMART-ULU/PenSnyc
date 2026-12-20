const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('qelemDesktop', {
  save: (name, data) => ipcRenderer.invoke('save', name, data),
  copyFile: p => ipcRenderer.invoke('copy-file', p)
});
