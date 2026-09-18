import { Pet } from '../pet/pet.js';
import { Fight } from '../pet/fight.js';
import { Encounter, routineFor, findPair } from '../pet/encounter.js';
import { SpriteSheet } from './spriteSheet.js';
import { randomFloat, chance } from '../util/random.js';
import { FRAME } from '../pet/tuning.js';

/** How long between chances for two pets to notice each other, in seconds. */
/**
 * How long between two pets noticing each other. Long enough that a meeting
 * is a moment rather than the thing they spend the day doing.
 */
const ENCOUNTER_INTERVAL = { min: 16, max: 44 };

/**
 * Everything drawn on one monitor: the canvas, the pets standing on it, and
 * the settings that govern them.
 *
 * The world never talks to Electron directly - it is handed the small bridge
 * exposed by the preload script, which keeps this file testable and keeps the
 * IPC surface in one place.
 */
export class World {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} api the `window.toon` bridge
   */
  constructor(canvas, api) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.api = api;
    /** @type {Map<string, Pet>} insertion order doubles as draw order */
    this.pets = new Map();
    this.settings = { scale: 0.75, speed: 1, paused: false, throwEnabled: true };
    this.width = 0;
    this.height = 0;
    /** Set by the input layer, so the loop knows to run at full speed. */
    this.dragging = false;
    /** True while the machine is on battery; lowers the frame rate a notch. */
    this.onBattery = false;
    /** Where the cursor is, so pets can look at it. */
    this.pointer = null;
    /** The scrap currently in progress, if any. */
    this.fight = null;
    /** Two pets saying hello, dancing, chasing or circling each other. */
    this.encounter = null;
    /** Seconds until the next time two pets might notice each other. */
    this.encounterTimer = ENCOUNTER_INTERVAL.min;
    /** Rectangles left behind by pets that have gone, still to be cleared. */
    this.pendingClears = [];
    this.needsFullRedraw = true;
    this.resize();
  }

  /** Bottom of the monitor's work area: where pets stand. */
  get floorY() {
    return this.height;
  }

  /** Frame rate used for ordinary movement. */
  get motionFps() {
    return this.onBattery ? FRAME.motionFpsOnBattery : FRAME.motionFps;
  }

  /** Match the canvas to the window, accounting for display scaling. */
  resize() {
    const ratio = window.devicePixelRatio || 1;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    // The work area may have shrunk (a taskbar appeared) - keep pets on screen.
    for (const pet of this.pets.values()) {
      pet.x = Math.min(Math.max(pet.x, 0), this.width);
      if (pet.y > this.floorY) pet.y = this.floorY;
    }
    this.needsFullRedraw = true;
  }

  applySettings(settings) {
    this.settings = { ...this.settings, ...settings };
    // Size and pause both change what is on screen straight away.
    this.needsFullRedraw = true;
  }

  setPowerState({ onBattery }) {
    this.onBattery = Boolean(onBattery);
  }

  /**
   * Add a pet sent by the main process.
   * @param {{instanceId: string, pack: object, spawn: object}} payload
   */
  async addPet({ instanceId, pack, spawn = {} }) {
    if (this.pets.has(instanceId)) return null;

    let sheet;
    try {
      sheet = await new SpriteSheet(pack).load();
    } catch (error) {
      // A pack with a missing or corrupt sheet must not take the overlay down.
      console.error(`[toon] ${instanceId}:`, error.message);
      return null;
    }

    // The pet may have been removed again while its sheet was decoding.
    if (this.pets.has(instanceId)) return null;

    const pet = new Pet({ instanceId, pack, sheet, world: this });
    this.placeNewPet(pet, spawn);
    this.pets.set(instanceId, pet);
    return pet;
  }

  placeNewPet(pet, spawn) {
    switch (spawn.entry) {
      case 'handoff':
        // Arrives at the shared edge, still moving as it was.
        pet.x = spawn.x ?? 0;
        pet.y = spawn.y ?? this.floorY;
        pet.vx = spawn.vx ?? 0;
        pet.vy = spawn.vy ?? 0;
        pet.facing = spawn.facing ?? 1;
        pet.behaviour.enter(spawn.state ?? 'walk');
        break;

      case 'restore':
        // The overlay reloaded; put the pet back where it belongs, quietly.
        pet.x = randomFloat(this.width * 0.15, this.width * 0.85);
        pet.facing = chance(0.5) ? 1 : -1;
        if (pet.movement === 'flyer') {
          pet.y = randomFloat(this.floorY * 0.2, this.floorY * 0.7);
          pet.behaviour.enter('hover');
        } else {
          pet.y = this.floorY;
          pet.behaviour.enter('idle');
        }
        break;

      default:
        // Freshly added: drop in from above so the user sees where it landed.
        // Which way it faces is a coin toss - every pet starting out facing
        // right is what made a screenful of them all drift the same way.
        pet.x = randomFloat(this.width * 0.2, this.width * 0.8);
        pet.y = -pet.height;
        pet.facing = chance(0.5) ? 1 : -1;
        pet.behaviour.enter('fall');
        break;
    }
  }

  removePet(instanceId) {
    const pet = this.pets.get(instanceId);
    if (!pet) return false;
    // Remember where it was, so those pixels get cleared on the next frame.
    if (pet.lastBounds) this.pendingClears.push(pet.lastBounds);
    return this.pets.delete(instanceId);
  }

  clear() {
    this.fight?.end();
    this.fight = null;
    this.encounter?.end();
    this.encounter = null;
    this.pets.clear();
    this.pendingClears.length = 0;
    this.needsFullRedraw = true;
  }

  /**
   * Route a command to one pet, or to every pet on this monitor when no id is
   * given (the control panel's "all pets" mode).
   */
  command(instanceId, command, options = {}) {
    if (!instanceId) {
      for (const pet of this.pets.values()) pet.behaviour.command(command, options);
      return;
    }
    this.pets.get(instanceId)?.behaviour.command(command, options);
  }

  /** The cursor tool in force: 'hand', 'slap' or 'hammer'. */
  get tool() {
    return this.settings.tool ?? 'hand';
  }

  /**
   * Point two pets at each other and let them have it.
   * @returns {boolean} whether the fight started
   */
  startFight(firstId, secondId) {
    const a = this.pets.get(firstId);
    const b = this.pets.get(secondId);
    if (!a || !b || a === b) return false;

    // A friendly moment gives way to a fight.
    this.encounter?.end();
    this.encounter = null;
    this.fight?.end();
    this.fight = new Fight(a, b, this);
    // Both of them are about to be busy.
    this.setAttention(null);
    return true;
  }

  /**
   * Mark the pet the cursor is over. It stops what it is doing and looks
   * round, which is what makes one easy to pick up: chasing a walking pet
   * with the mouse is not fun.
   */
  setAttention(pet) {
    for (const other of this.pets.values()) other.attention = false;
    if (pet) pet.attention = true;
  }

  /** Draw the dragged pet on top of the others. */
  bringToFront(pet) {
    this.pets.delete(pet.instanceId);
    this.pets.set(pet.instanceId, pet);
  }

  /**
   * Topmost pet under a point, or null.
   * @param {number} [margin] extra slack around the hitbox, in pixels
   */
  petAt(x, y, margin = 0) {
    const ordered = [...this.pets.values()].reverse();
    return ordered.find((pet) => pet.containsPoint(x, y, margin)) ?? null;
  }

  /**
   * A pet reached the edge of this monitor. Ask the main process whether a
   * neighbouring monitor will take it; if not, turn it around.
   */
  async requestExit(pet) {
    if (pet.exitPending) return;
    pet.exitPending = true;

    try {
      const result = await this.api.handoff({
        instanceId: pet.instanceId,
        // The pet stops half its own width short of the edge, so the position
        // reported here is pushed past it: the main process has to look at the
        // neighbouring monitor, not this one.
        x: pet.x + (pet.facing > 0 ? pet.width * 0.5 + 4 : -(pet.width * 0.5 + 4)),
        y: pet.y,
        vx: pet.vx,
        vy: pet.vy,
        facing: pet.facing,
        state: pet.state,
      });

      if (result?.accepted) {
        // The pet now lives in the neighbouring overlay.
        this.removePet(pet.instanceId);
        return;
      }
    } catch (error) {
      console.error('[toon] handoff failed:', error);
    }

    // Staying on this monitor. Turning round is the `edge` state's job - it
    // waits for this answer, has a look over the side and then walks back.
    pet.x = Math.min(Math.max(pet.x, 1), this.width - 1);
    pet.exitPending = false;
  }

  update(dt) {
    if (this.settings.paused) return;

    // A fight or an encounter moves its two pets itself; those two skip their
    // own behaviour while it runs.
    if (this.fight && !this.fight.update(dt)) this.fight = null;
    if (this.encounter && !this.encounter.update(dt)) this.encounter = null;
    this.maybeMeet(dt);

    for (const pet of this.pets.values()) pet.update(dt);
  }

  /**
   * Every so often, let two pets that are near each other have a moment
   * together. This is what stops a screen full of pets from looking like a
   * screen full of separate screensavers.
   */
  maybeMeet(dt) {
    if (this.fight || this.encounter || this.pets.size < 2) return;

    this.encounterTimer -= dt;
    if (this.encounterTimer > 0) return;
    this.encounterTimer = randomFloat(ENCOUNTER_INTERVAL.min, ENCOUNTER_INTERVAL.max);

    const pair = findPair(this.pets, this.width * 0.35);
    if (!pair) return;

    const [a, b] = pair;
    this.encounter = new Encounter(a, b, routineFor(a, b), this);
    this.setAttention(null);
  }

  /** How many frames per second the scene needs right now. */
  targetFps() {
    if (this.dragging) return FRAME.interactiveFps;
    if (!this.pets.size) return 0;
    // A paused pet still has to be repainted once, which the dirty-rectangle
    // pass below takes care of; after that there is nothing to draw.
    if (this.settings.paused) return this.needsFullRedraw ? FRAME.motionFps : 0;
    if (this.fight || this.encounter) return this.motionFps;

    let fps = 0;
    for (const pet of this.pets.values()) fps = Math.max(fps, pet.neededFps());
    return fps;
  }

  /**
   * Repaint only what actually changed.
   *
   * Clearing and redrawing a full-screen canvas is two million pixels of work
   * per frame for a cat the size of a postage stamp. Instead each pet reports
   * the rectangle it painted into last time and the one it needs now; only
   * those are cleared and redrawn, and when nothing has changed the frame is
   * skipped entirely - which is what lets a sleeping pet cost almost nothing.
   */
  render() {
    const { ctx } = this;

    if (this.needsFullRedraw) {
      ctx.clearRect(0, 0, this.width, this.height);
      for (const pet of this.pets.values()) pet.draw(ctx);
      this.rememberFrames();
      this.pendingClears.length = 0;
      this.needsFullRedraw = false;
      return;
    }

    const dirty = this.pendingClears.splice(0);
    for (const pet of this.pets.values()) {
      const bounds = pet.bounds();
      const key = pet.frameKey();
      if (pet.lastBounds && key === pet.lastKey && sameRect(bounds, pet.lastBounds)) continue;
      if (pet.lastBounds) dirty.push(pet.lastBounds);
      dirty.push(bounds);
    }

    if (!dirty.length) return;

    // Snap outwards to whole pixels: clearing a fractional rectangle can leave
    // a sliver of the old frame behind, which shows up as a smear beside a
    // moving pet.
    const areas = dirty.map(snapOut);

    ctx.save();
    // Clip to the dirty rectangles so a pet that overlaps one is not drawn
    // twice over its own anti-aliased edges.
    ctx.beginPath();
    for (const rect of areas) {
      ctx.rect(rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top);
    }
    ctx.clip();

    for (const rect of areas) {
      ctx.clearRect(rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top);
    }
    for (const pet of this.pets.values()) {
      if (areas.some((rect) => overlaps(rect, pet.bounds()))) pet.draw(ctx);
    }
    ctx.restore();

    this.rememberFrames();
  }

  rememberFrames() {
    for (const pet of this.pets.values()) {
      pet.lastBounds = pet.bounds();
      pet.lastKey = pet.frameKey();
    }
  }
}

/** Grow a rectangle out to whole pixels. */
function snapOut(rect) {
  return {
    left: Math.floor(rect.left),
    top: Math.floor(rect.top),
    right: Math.ceil(rect.right),
    bottom: Math.ceil(rect.bottom),
  };
}

function sameRect(a, b) {
  return (
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.right - b.right) < 0.5 &&
    Math.abs(a.bottom - b.bottom) < 0.5
  );
}

function overlaps(a, b) {
  return !(b.left > a.right || b.right < a.left || b.top > a.bottom || b.bottom < a.top);
}
