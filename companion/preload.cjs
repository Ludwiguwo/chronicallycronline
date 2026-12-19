const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('loot', {
  sources: () => ipcRenderer.invoke('sources'),
  select: id => ipcRenderer.invoke('select', id),
  read: crop => ipcRenderer.invoke('read', crop),
  save: draft => ipcRenderer.invoke('save', draft),
  external: url => ipcRenderer.invoke('external', url),
  onSuspend: callback => ipcRenderer.on('suspend', () => callback()),
});
