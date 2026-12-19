const { contextBridge } = require('electron');

// Minimal, read-only desktop metadata bridge. No Node.js APIs or secrets exposed.
contextBridge.exposeInMainWorld('krishiDesktop', {
  isDesktop: true,
  platform: process.platform,
});
