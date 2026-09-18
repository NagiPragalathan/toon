const { ipcMain, powerMonitor } = require('electron');
const { CHANNELS } = require('./channels');
const { showPetContextMenu } = require('../menus/petContextMenu');
const { createLogger } = require('../util/logger');

const log = createLogger('ipc');

/**
 * Wires every renderer -> main message.
 *
 * Each handler first maps the sender back to one of our overlay windows; a
 * message from anything else is dropped. With context isolation and a
 * sandboxed preload this is belt and braces, but it keeps the pet:// surface
 * and the window controls unreachable from injected page content.
 */
function registerIpcHandlers({ overlays, pets, config, panel, creator, onQuit }) {
  const displayOf = (event) => overlays.displayIdFor(event.sender);

  ipcMain.handle(CHANNELS.OVERLAY_READY, (event) => {
    const displayId = displayOf(event);
    if (displayId === null) return null;

    overlays.markReady(displayId);
    return {
      displayId,
      settings: config.all(),
      pets: pets.snapshotFor(displayId),
      onBattery: isOnBattery(),
    };
  });

  ipcMain.handle(CHANNELS.PET_HANDOFF, (event, payload) => {
    if (displayOf(event) === null) return { accepted: false };
    try {
      return pets.handoff(payload.instanceId, payload);
    } catch (error) {
      log.error('handoff failed:', error.message);
      return { accepted: false };
    }
  });

  ipcMain.handle(CHANNELS.PET_CONTEXT_MENU, (event, payload) => {
    const displayId = displayOf(event);
    if (displayId === null) return false;
    try {
      showPetContextMenu(
        { pets, config, overlays, onQuit },
        {
          instanceId: payload?.instanceId,
          displayId,
          window: require('electron').BrowserWindow.fromWebContents(event.sender),
        },
      );
      return true;
    } catch (error) {
      log.error('could not open the pet menu:', error.message);
      return false;
    }
  });

  // The control panel has its own window and its own small vocabulary.
  ipcMain.handle(CHANNELS.PANEL_READY, () => panel.state());

  ipcMain.on(CHANNELS.PANEL_ACTION, (_event, action) => panel.handle(action));

  // The creator window writes to the sprite-packs folder, which only the main
  // process is allowed to do.
  ipcMain.handle(CHANNELS.CREATOR_READY, () => ({ packs: creator.existingPackIds() }));

  ipcMain.handle(CHANNELS.CREATOR_SAVE, (_event, pack) => creator.save(pack));

  ipcMain.on(CHANNELS.CREATOR_CLOSE, () => creator.close());

  ipcMain.on(CHANNELS.OVERLAY_SET_INTERACTIVE, (event, interactive) => {
    const displayId = displayOf(event);
    if (displayId === null) return;
    overlays.setInteractive(displayId, Boolean(interactive));
  });
}

/**
 * `onBatteryPower` is unavailable on some Linux setups and throws rather than
 * returning false, so it is always read through this guard.
 */
function isOnBattery() {
  try {
    return Boolean(powerMonitor.onBatteryPower);
  } catch {
    return false;
  }
}

/** Remove every handler (used on quit so reloads in dev do not double-register). */
function unregisterIpcHandlers() {
  const handlers = [
    CHANNELS.OVERLAY_READY,
    CHANNELS.PET_HANDOFF,
    CHANNELS.PET_CONTEXT_MENU,
    CHANNELS.PANEL_READY,
    CHANNELS.CREATOR_READY,
    CHANNELS.CREATOR_SAVE,
  ];
  for (const channel of handlers) ipcMain.removeHandler(channel);
  ipcMain.removeAllListeners(CHANNELS.OVERLAY_SET_INTERACTIVE);
  ipcMain.removeAllListeners(CHANNELS.PANEL_ACTION);
  ipcMain.removeAllListeners(CHANNELS.CREATOR_CLOSE);
}

module.exports = { registerIpcHandlers, unregisterIpcHandlers, isOnBattery };
