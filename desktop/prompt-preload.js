'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ask', {
  get: () => ipcRenderer.sendSync('si-prompt-ask'),
  answer: (value) => ipcRenderer.send('si-prompt-answer', value),
});
