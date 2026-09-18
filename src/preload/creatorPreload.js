const { contextBridge, ipcRenderer } = require('electron');

/**
 * Bridge for the "make a pet" window.
 *
 * Its whole job is to hand a finished sprite sheet to the main process, which
 * is the only side allowed to write to the sprite-packs folder.
 *
 * Sandboxed, so the channel names are literals mirroring
 * src/main/ipc/channels.js; a unit test keeps the two in sync.
 */
contextBridge.exposeInMainWorld('toonCreator', {
  /** Pack ids already installed, so the form can warn about a clash. */
  ready: () => ipcRenderer.invoke('creator:ready'),

  /** Save a finished pack. Resolves with { ok } or { ok: false, error }. */
  save: (pack) => ipcRenderer.invoke('creator:save', pack),

  /** Close the window once the pet has been added. */
  close: () => ipcRenderer.send('creator:close'),
});
