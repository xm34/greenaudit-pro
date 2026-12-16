'use strict';
// Exposes a narrow bridge to the local backend. The renderer never gets
// Node or Electron APIs directly.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('greenaudit', {
  call: (method, ...args) => ipcRenderer.invoke('ga:rpc', method, args),
  on: (channel, callback) => {
    if (!['conversation', 'entity'].includes(channel)) throw new Error(`Unknown channel ${channel}`);
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on(`ga:event:${channel}`, listener);
    return () => ipcRenderer.removeListener(`ga:event:${channel}`, listener);
  },
  platform: process.platform,
});
