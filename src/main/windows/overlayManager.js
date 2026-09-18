const { EventEmitter } = require('node:events');
const { screen } = require('electron');
const { createOverlayWindow, setInteractive } = require('./overlayWindow');
const { OVERLAY_URL } = require('../../shared/constants');
const { createLogger } = require('../util/logger');

const log = createLogger('overlays');

/**
 * Keeps exactly one overlay window per connected monitor and routes messages
 * to them. Also owns the geometry maths for walking a pet from one monitor to
 * the next.
 *
 * Emits: "display-lost" (displayId, fallbackDisplayId) when a monitor goes away
 *        "overlay-ready" (displayId) once its renderer has booted
 */
class OverlayManager extends EventEmitter {
  constructor() {
    super();
    /** @type {Map<number, Electron.BrowserWindow>} */
    this.windows = new Map();
    /** Displays whose renderer has signalled it is ready to receive pets. */
    this.ready = new Set();
  }

  /** Create overlays for the current monitors and watch for changes. */
  start() {
    this.sync();
    screen.on('display-added', () => this.sync());
    screen.on('display-removed', (_event, display) => this.#handleDisplayRemoved(display));
    // Resolution / scale / taskbar changes move the work area under our feet.
    screen.on('display-metrics-changed', (_event, display) => this.#resize(display));
  }

  /** Add windows for new displays and drop windows for vanished ones. */
  sync() {
    const displays = screen.getAllDisplays();
    const liveIds = new Set(displays.map((d) => d.id));

    for (const display of displays) {
      if (this.windows.has(display.id)) {
        this.#resize(display);
        continue;
      }
      this.#createFor(display);
    }

    for (const id of [...this.windows.keys()]) {
      if (!liveIds.has(id)) this.#destroy(id);
    }
  }

  #createFor(display) {
    try {
      const window = createOverlayWindow(display);
      this.windows.set(display.id, window);

      window.once('ready-to-show', () => window.showInactive());
      window.on('closed', () => {
        this.windows.delete(display.id);
        this.ready.delete(display.id);
      });
      // Renderer console output is invaluable when a sprite pack misbehaves,
      // so forward it to our own logger at debug level.
      window.webContents.on('console-message', (...args) => {
        const details = args[0];
        const message = typeof details === 'object' && details !== null && 'message' in details
          ? details.message
          : args[2];
        log.debug(`[renderer ${display.id}]`, message);
      });

      window.webContents.on('render-process-gone', (_event, details) => {
        log.error(`overlay ${display.id} renderer gone (${details.reason}); reloading`);
        this.ready.delete(display.id);
        if (!window.isDestroyed()) window.reload();
      });

      window.loadURL(OVERLAY_URL).catch((error) => {
        log.error(`failed to load the overlay for display ${display.id}:`, error.message);
      });
      log.info('overlay created for display', display.id);
    } catch (error) {
      log.error(`could not create an overlay for display ${display.id}:`, error.message);
    }
  }

  #resize(display) {
    const window = this.windows.get(display.id);
    if (!window || window.isDestroyed()) return;
    const { x, y, width, height } = display.workArea;
    window.setBounds({ x, y, width, height });
    this.send(display.id, 'overlay:resized', { width, height });
  }

  #destroy(displayId) {
    const window = this.windows.get(displayId);
    this.windows.delete(displayId);
    this.ready.delete(displayId);
    if (window && !window.isDestroyed()) window.destroy();
  }

  #handleDisplayRemoved(display) {
    const fallback = screen.getPrimaryDisplay();
    this.#destroy(display.id);
    this.sync();
    this.emit('display-lost', display.id, fallback.id);
  }

  /** Called by the IPC layer once an overlay's renderer has booted. */
  markReady(displayId) {
    this.ready.add(displayId);
    this.emit('overlay-ready', displayId);
  }

  isReady(displayId) {
    return this.ready.has(displayId);
  }

  /** @returns {Electron.BrowserWindow|null} */
  windowFor(displayId) {
    const window = this.windows.get(displayId);
    return window && !window.isDestroyed() ? window : null;
  }

  displayIdFor(webContents) {
    for (const [id, window] of this.windows) {
      if (!window.isDestroyed() && window.webContents.id === webContents.id) return id;
    }
    return null;
  }

  send(displayId, channel, payload) {
    const window = this.windowFor(displayId);
    if (!window) return false;
    window.webContents.send(channel, payload);
    return true;
  }

  broadcast(channel, payload) {
    for (const id of this.windows.keys()) this.send(id, channel, payload);
  }

  setInteractive(displayId, interactive) {
    setInteractive(this.windowFor(displayId), interactive);
  }

  /** The display under the mouse cursor - where newly added pets appear. */
  displayUnderCursor() {
    try {
      return screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id;
    } catch {
      return screen.getPrimaryDisplay().id;
    }
  }

  /**
   * Work out whether a pet leaving its overlay lands on a neighbouring monitor.
   *
   * @param {number} fromDisplayId display the pet is leaving
   * @param {number} localX pet position in the source overlay's CSS pixels
   * @param {number} localY
   * @returns {{displayId: number, x: number, y: number}|null} position in the
   *          target overlay's own coordinates, or null when there is no monitor
   *          in that direction (the caller should turn the pet around).
   */
  resolveHandoff(fromDisplayId, localX, localY) {
    const source = screen.getAllDisplays().find((d) => d.id === fromDisplayId);
    if (!source) return null;

    const globalX = source.workArea.x + localX;
    const globalY = source.workArea.y + localY;

    const target = screen.getAllDisplays().find((display) => {
      if (display.id === fromDisplayId) return false;
      const { x, y, width, height } = display.workArea;
      // Allow a small vertical slack so a pet walking along the floor of a
      // shorter monitor still finds a taller neighbour.
      return globalX >= x && globalX <= x + width && globalY >= y - 64 && globalY <= y + height + 64;
    });
    if (!target) return null;

    return {
      displayId: target.id,
      x: clamp(globalX - target.workArea.x, 0, target.workArea.width),
      y: clamp(globalY - target.workArea.y, 0, target.workArea.height),
    };
  }

  destroyAll() {
    for (const id of [...this.windows.keys()]) this.#destroy(id);
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

module.exports = { OverlayManager };
