const path = require('node:path');
const { BrowserWindow } = require('electron');

/**
 * One transparent, click-through overlay window covering a single monitor's
 * work area. Every pet on that monitor is drawn inside this one window.
 *
 * Drawing many pets in one full-screen canvas (instead of giving each pet its
 * own tiny window) keeps motion smooth: pets move by redrawing a canvas rather
 * than by asking the OS to move a window many times a second. A window that is
 * not being repainted costs the desktop compositor nothing, so an idle pet is
 * effectively free - see the frame governor in the renderer's loop.
 *
 * Click-through is the trade-off that buys us that, and is handled by
 * `setInteractive`: the window ignores the mouse by default and only becomes
 * interactive while the cursor is actually over a pet.
 */
function createOverlayWindow(display) {
  const { x, y, width, height } = display.workArea;
  const isMac = process.platform === 'darwin';
  const isWindows = process.platform === 'win32';

  const window = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    acceptFirstMouse: true,
    // Focusable so that clicking a pet reliably delivers mouse events on every
    // platform. The window is only clickable while the cursor is over a pet,
    // so it can never steal focus by accident, and it is kept out of the
    // taskbar and Alt-Tab by skipTaskbar plus the window type below.
    focusable: true,
    // macOS: a non-activating panel floats above everything without joining
    // Mission Control, and takes clicks without activating the app.
    // Windows: a toolbar window stays out of Alt-Tab.
    // Linux: leave the type alone - window managers treat 'toolbar' very
    // differently from each other, and skipTaskbar already does the job.
    ...(isMac ? { type: 'panel' } : {}),
    ...(isWindows ? { type: 'toolbar' } : {}),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Pets must keep moving while the window sits in the background.
      backgroundThrottling: false,
    },
  });

  // "screen-saver" keeps the pets above full-screen apps and other always-on-top
  // windows; without a level they would fall behind maximised media players.
  window.setAlwaysOnTop(true, 'screen-saver');
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  setInteractive(window, false);

  return window;
}

/**
 * Toggle mouse capture for an overlay.
 *
 * Hovering is decided from the cursor position polled in the main process
 * (see cursorTracker.js), not from forwarded mouse-move events, so this only
 * has to switch the window between "invisible to the mouse" and "takes the
 * mouse".
 *
 * @param {Electron.BrowserWindow} window
 * @param {boolean} interactive true while the cursor is over a pet
 */
function setInteractive(window, interactive) {
  if (!window || window.isDestroyed()) return;
  if (interactive) {
    window.setIgnoreMouseEvents(false);
  } else {
    window.setIgnoreMouseEvents(true, { forward: true });
  }
}

module.exports = { createOverlayWindow, setInteractive };
