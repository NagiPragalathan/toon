const { contextBridge, ipcRenderer } = require('electron');

/**
 * The only bridge between the overlay page and the main process.
 *
 * This script is sandboxed, so it cannot require project files - the channel
 * names below are literals that mirror src/main/ipc/channels.js, and a unit
 * test keeps the two lists in sync.
 *
 * Nothing here exposes ipcRenderer itself: the renderer gets a fixed set of
 * verbs and can never reach an arbitrary channel.
 */

/** Wrap a listener so the renderer never sees the IpcRendererEvent. */
function subscribe(channel, callback) {
  const listener = (_event, payload) => {
    try {
      callback(payload);
    } catch (error) {
      console.error(`[toon] listener for ${channel} failed:`, error);
    }
  };
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('toon', {
  /** Announce the overlay is alive; resolves with its display, settings and pets. */
  ready: () => ipcRenderer.invoke('overlay:ready'),

  /** Ask the main process to move a pet onto a neighbouring monitor. */
  handoff: (payload) => ipcRenderer.invoke('pet:handoff', payload),

  /** Open the right-click menu for one pet. */
  openPetMenu: (instanceId) => ipcRenderer.invoke('pet:context-menu', { instanceId }),

  /** Toggle whether this overlay window swallows mouse input. */
  setInteractive: (interactive) => ipcRenderer.send('overlay:set-interactive', interactive),

  onPetAdd: (callback) => subscribe('pet:add', callback),
  onPetRemove: (callback) => subscribe('pet:remove', callback),
  onPetClear: (callback) => subscribe('pet:clear', callback),
  onPetCommand: (callback) => subscribe('pet:command', callback),
  onPetFight: (callback) => subscribe('pet:fight', callback),
  onSettingsChanged: (callback) => subscribe('settings:changed', callback),
  onResized: (callback) => subscribe('overlay:resized', callback),

  /** Cursor positions polled by the main process; null means "left this monitor". */
  onPointerMoved: (callback) => subscribe('pointer:moved', callback),

  /** Battery / mains changes, which lower or raise the frame rate. */
  onPowerChanged: (callback) => subscribe('power:changed', callback),
});
