const { contextBridge } = require('electron');

// Minimal read-only desktop platform bridge — no fs or shell exposed to renderer
contextBridge.exposeInMainWorld('patchbayDesktop', {
  isDesktop: true,
  platform: process.platform,
});
