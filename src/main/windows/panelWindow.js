const path = require('node:path');
const { BrowserWindow } = require('electron');

/**
 * The control panel: a small always-on-top window for playing with the pets
 * and changing settings without hunting through the tray menu.
 *
 * It is a separate window rather than part of the overlay on purpose. The
 * overlay is click-through and only takes the mouse while the cursor is over a
 * pet; a panel drawn inside it would have to punch a permanent hole in that
 * logic. A real window also gets proper focus, keyboard access and rounded
 * native edges for free.
 */

/** Expanded size, in CSS pixels. */
const PANEL_SIZE = { width: 296, height: 556 };
/** Collapsed: just the little arrow handle. */
const HANDLE_SIZE = { width: 52, height: 52 };
/** Gap from the corner of the work area. */
const MARGIN = 16;

function createPanelWindow(display, collapsed) {
  const size = collapsed ? HANDLE_SIZE : PANEL_SIZE;
  const { x, y } = cornerFor(display, size);
  const isMac = process.platform === 'darwin';

  const window = new BrowserWindow({
    x,
    y,
    width: size.width,
    height: size.height,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    // Unlike the overlay, the panel is a normal interactive surface.
    focusable: true,
    ...(isMac ? { type: 'panel' } : {}),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', '..', 'preload', 'panelPreload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.setAlwaysOnTop(true, 'screen-saver');
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  return window;
}

/** Bottom-right of the work area, so the panel never covers the tray. */
function cornerFor(display, size) {
  const area = display.workArea;
  return {
    x: Math.round(area.x + area.width - size.width - MARGIN),
    y: Math.round(area.y + area.height - size.height - MARGIN),
  };
}

module.exports = { createPanelWindow, cornerFor, PANEL_SIZE, HANDLE_SIZE };
