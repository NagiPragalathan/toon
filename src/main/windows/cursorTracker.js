const { screen } = require('electron');
const { CHANNELS } = require('../ipc/channels');

/**
 * Tells each overlay where the mouse cursor is.
 *
 * The overlays are click-through, and a click-through window cannot be relied
 * on to receive mouse-move events: Electron can only forward them on Windows
 * and macOS, and even there the forwarded stream is not dependable enough to
 * hit-test against - which is what decides whether a pet can be picked up at
 * all. Asking the OS for the cursor position is the one method that behaves
 * identically on all three platforms, so that is what drives hovering.
 *
 * Once the cursor is over a pet the window stops ignoring the mouse and real
 * DOM events take over for the drag itself, which is why polling can stay
 * slow: it only has to notice the cursor *arriving* on a pet.
 *
 * Cost: one cheap OS call every 50 ms while at least one pet exists, and
 * nothing at all when the screen is empty.
 */
const POLL_INTERVAL_MS = 50;

class CursorTracker {
  /**
   * @param {import('./overlayManager').OverlayManager} overlays
   * @param {import('../pets/petRegistry').PetRegistry} registry
   */
  constructor(overlays, registry) {
    this.overlays = overlays;
    this.registry = registry;
    this.timer = null;
    this.lastDisplayId = null;
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.tick(), POLL_INTERVAL_MS);
    // Never hold the event loop open just to poll a cursor.
    this.timer.unref?.();
  }

  stop() {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
    this.lastDisplayId = null;
  }

  /** Start or stop polling based on whether any pet is on screen. */
  sync() {
    if (this.registry.size > 0) this.start();
    else this.stop();
  }

  tick() {
    try {
      const point = screen.getCursorScreenPoint();
      const display = screen.getDisplayNearestPoint(point);
      const { x, y, width, height } = display.workArea;
      const inside = point.x >= x && point.x < x + width && point.y >= y && point.y < y + height;

      // Tell the overlay the cursor just left, so it can drop its hover and go
      // back to letting clicks through.
      if (this.lastDisplayId !== null && this.lastDisplayId !== display.id) {
        this.overlays.send(this.lastDisplayId, CHANNELS.POINTER_MOVED, null);
      }

      if (inside) {
        this.lastDisplayId = display.id;
        this.overlays.send(display.id, CHANNELS.POINTER_MOVED, {
          x: point.x - x,
          y: point.y - y,
        });
      } else if (this.lastDisplayId !== null) {
        this.overlays.send(this.lastDisplayId, CHANNELS.POINTER_MOVED, null);
        this.lastDisplayId = null;
      }
    } catch {
      // A display can disappear between the two screen calls; the next tick
      // picks up the new layout.
    }
  }
}

module.exports = { CursorTracker };
