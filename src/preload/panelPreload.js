const { contextBridge, ipcRenderer } = require('electron');

/**
 * Bridge for the control-panel window.
 *
 * Separate from the overlay's preload: the panel needs none of the pet
 * hit-testing or click-through verbs, and the overlay needs none of the
 * settings ones. Each window gets only what it uses.
 *
 * This script is sandboxed, so the channel names are literals that mirror
 * src/main/ipc/channels.js; a unit test keeps the two lists in sync.
 */
contextBridge.exposeInMainWorld('toonPanel', {
  /** Ask for the current pets, packs and settings. */
  ready: () => ipcRenderer.invoke('panel:ready'),

  /**
   * Do something: spawn a pet, run a command, change a setting, collapse the
   * panel. See PanelManager.handle for the accepted shapes.
   */
  send: (action) => ipcRenderer.send('panel:action', action),

  /** Main pushes a fresh state whenever pets or settings change. */
  onState: (callback) => {
    const listener = (_event, state) => {
      try {
        callback(state);
      } catch (error) {
        console.error('[toon] panel state update failed:', error);
      }
    };
    ipcRenderer.on('panel:state', listener);
    return () => ipcRenderer.removeListener('panel:state', listener);
  },
});
