import { PHYSICS } from '../pet/tuning.js';
import { clampThrow } from '../pet/physics.js';

/**
 * Turns pointer activity into pet interaction, and - just as importantly -
 * decides when this window should swallow mouse input at all.
 *
 * The overlay covers a whole monitor, so it stays click-through by default and
 * only becomes interactive while the cursor is actually over a pet. Getting
 * that wrong would make the user's desktop unclickable, so the hover test is
 * re-run every frame rather than only on pointer updates: a pet can walk out
 * from under a cursor that never moves.
 *
 * Where the cursor is comes from the main process (see cursorTracker.js),
 * because a click-through window cannot be relied on to receive mouse-move
 * events. Once the window *is* interactive, real DOM events take over and
 * drive the drag at the full frame rate.
 */
const CLICK_MOVEMENT_PX = 4;
/**
 * Once the cursor is over a pet it keeps hold of it within this margin, so a
 * small wobble - or the pet's own breathing - does not drop the hover just as
 * the user is about to click.
 */
const HOVER_GRACE_PX = 14;
/** Pointer samples newer than this drive the throw velocity. */
const THROW_WINDOW_MS = 90;

export class Input {
  /**
   * @param {import('./world.js').World} world
   * @param {object} api the `window.toon` bridge
   * @param {() => void} [onActivity] ask the loop to run a frame right now
   */
  constructor(world, api, onActivity = () => {}) {
    this.world = world;
    this.api = api;
    this.onActivity = onActivity;

    this.pointer = { x: 0, y: 0, inside: false };
    this.hovered = null;
    this.dragging = null;
    this.dragOffset = { x: 0, y: 0 };
    this.dragDistance = 0;
    this.samples = [];
    this.interactive = false;
  }

  attach() {
    // The polled cursor position is the source of truth for hovering. A null
    // payload means the cursor left this monitor, and the window must hand the
    // mouse straight back to the OS.
    this.api.onPointerMoved((point) => {
      if (!point) {
        this.pointer.inside = false;
        this.refreshHover();
        this.onActivity();
        return;
      }
      this.handleMove(point.x, point.y);
    });

    // Real DOM events, which only arrive while the window is interactive.
    window.addEventListener('mousemove', (event) => this.handleMove(event.clientX, event.clientY));
    window.addEventListener('mousedown', (event) => this.handleDown(event));
    window.addEventListener('mouseup', () => this.handleUp());
    // Double-clicking says hello - but only with the hand; a double tap with
    // the hammer should just be two hits.
    window.addEventListener('dblclick', () => {
      if (this.world.tool === 'hand') this.hovered?.behaviour.command('greet');
    });
    window.addEventListener('contextmenu', (event) => this.handleContextMenu(event));
    window.addEventListener('blur', () => {
      if (this.dragging) this.handleUp();
    });
  }

  handleMove(x, y) {
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.inside = true;

    if (this.dragging) {
      this.dragTo(x, y);
    } else {
      this.refreshHover();
    }
    this.onActivity();
  }

  /**
   * Re-evaluate what is under the cursor and whether this window should be
   * taking mouse input. Called from the render loop as well as on movement.
   */
  refreshHover() {
    if (this.dragging) return;

    this.world.pointer = this.pointer.inside ? { x: this.pointer.x, y: this.pointer.y } : null;

    let pet = null;
    if (this.pointer.inside) {
      // Give the pet already under the cursor first refusal, with some slack.
      const sticky =
        this.hovered &&
        this.world.pets.has(this.hovered.instanceId) &&
        this.hovered.containsPoint(this.pointer.x, this.pointer.y, HOVER_GRACE_PX);

      pet = sticky ? this.hovered : this.world.petAt(this.pointer.x, this.pointer.y);
    }

    if (pet !== this.hovered) this.world.setAttention(pet);
    this.hovered = pet;
    document.body.classList.toggle('is-hovering', Boolean(pet));
    this.setInteractive(Boolean(pet));
  }

  setInteractive(value) {
    if (value === this.interactive) return;
    this.interactive = value;
    this.api.setInteractive(value);
  }

  handleDown(event) {
    if (event.button !== 0 || !this.hovered) return;
    const pet = this.hovered;

    // With a tool in hand, a click hits the pet instead of picking it up.
    if (this.world.tool !== 'hand') {
      this.world.bringToFront(pet);
      // Send it away from where it was struck.
      pet.behaviour.command(this.world.tool, {
        direction: event.clientX < pet.x ? 1 : -1,
      });
      this.onActivity();
      return;
    }

    this.dragging = pet;
    this.world.dragging = true;
    this.dragDistance = 0;
    this.dragOffset = { x: pet.x - event.clientX, y: pet.y - event.clientY };
    this.samples = [{ t: performance.now(), x: event.clientX, y: event.clientY }];

    this.world.bringToFront(pet);
    pet.behaviour.grab();
    document.body.classList.add('is-dragging');
    this.onActivity();
  }

  dragTo(x, y) {
    const pet = this.dragging;
    const previousX = pet.x;
    const previousY = pet.y;

    // Keep the pet reachable: it may hang off the edge but never disappear.
    pet.x = clamp(x + this.dragOffset.x, 0, this.world.width);
    pet.y = clamp(y + this.dragOffset.y, 0, this.world.height);
    pet.face(pet.x - previousX);

    this.dragDistance += Math.hypot(pet.x - previousX, pet.y - previousY);
    this.recordSample(x, y);
  }

  recordSample(x, y) {
    const now = performance.now();
    this.samples.push({ t: now, x, y });
    while (this.samples.length > 2 && now - this.samples[0].t > THROW_WINDOW_MS) {
      this.samples.shift();
    }
  }

  handleUp() {
    const pet = this.dragging;
    document.body.classList.remove('is-dragging');
    this.world.dragging = false;
    if (!pet) return;

    this.dragging = null;

    if (this.dragDistance < CLICK_MOVEMENT_PX) {
      // A click, not a drag: react instead of flinging the pet across the room.
      const sleepy = pet.state === 'sleep' || pet.state === 'sit';
      pet.behaviour.command(sleepy ? 'wake' : 'greet');
      this.refreshHover();
      this.onActivity();
      return;
    }

    const thrown = this.world.settings.throwEnabled ? this.throwVelocity() : { vx: 0, vy: 0 };
    pet.vx = thrown.vx;
    pet.vy = thrown.vy;
    pet.behaviour.release();
    this.refreshHover();
    this.onActivity();
  }

  /** Average pointer velocity over the last few samples, in pixels per second. */
  throwVelocity() {
    if (this.samples.length < 2) return { vx: 0, vy: 0 };
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    const seconds = (last.t - first.t) / 1000;
    if (seconds <= 0) return { vx: 0, vy: 0 };

    return clampThrow(
      ((last.x - first.x) / seconds) * PHYSICS.throwFactor,
      ((last.y - first.y) / seconds) * PHYSICS.throwFactor,
    );
  }

  handleContextMenu(event) {
    event.preventDefault();
    if (!this.hovered) return;
    this.api.openPetMenu(this.hovered.instanceId).catch((error) => {
      console.error('[toon] could not open the pet menu:', error);
    });
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
