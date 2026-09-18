import { STATES } from './states.js';

/**
 * Drives one pet through the states in states.js.
 *
 * Deliberately tiny: it owns the current state, a single shared timer and the
 * transition rules. Anything about *what* a pet does belongs in states.js;
 * anything about *how it is drawn* belongs in pet.js.
 */

/** States a pet will break off from when the cursor arrives over it. */
const INTERRUPTIBLE = new Set(['walk', 'run', 'fly', 'dart', 'perch', 'patrol']);

/** How hard each play-with-me action hits, in pixels per second. */
const IMPACTS = {
  slap: { vx: 760, vy: -430, squash: 0.25 },
  hammer: { vx: 0, vy: 900, squash: 0.55 },
};

export class Behaviour {
  /** @param {import('./pet.js').Pet} pet */
  constructor(pet) {
    this.pet = pet;
    this.name = 'fall';
    this.timer = 0;
    this.enter('fall');
  }

  get current() {
    return STATES[this.name] ?? STATES.idle;
  }

  /**
   * Switch state and play its animation.
   * @param {string} name
   * @param {boolean} [restartAnimation=false]
   */
  enter(name, restartAnimation = false) {
    const state = STATES[name];
    if (!state) return;

    // Let the state it is leaving put anything back that it borrowed - the
    // corner tour uses this to stop steering the pet round the screen.
    if (name !== this.name) STATES[this.name]?.exit?.(this.pet, this);

    this.name = name;
    this.timer = 0;
    this.pet.animator.play(state.animation, restartAnimation);
    state.enter?.(this.pet, this);
  }

  update(dt) {
    if (this.pet.attention) this.noticeCursor();

    const next = this.current.update?.(this.pet, dt, this);
    if (next && next !== this.name) this.enter(next);
  }

  /**
   * The cursor is over this pet: stop walking and look at it.
   *
   * Without this, picking a pet up means chasing a moving target with the
   * mouse, which is the difference between the pets feeling alive and feeling
   * like a nuisance.
   */
  noticeCursor() {
    if (INTERRUPTIBLE.has(this.name)) {
      this.enter(this.pet.movement === 'flyer' ? 'hover' : 'idle');
    }

    const pointer = this.pet.world.pointer;
    // Only turn towards it when upright; a pet on a wall would spin.
    if (pointer && this.pet.surface === 'floor') this.pet.face(pointer.x - this.pet.x);
  }

  /**
   * Apply a command from the control panel, the tray menu or a click.
   * Unknown commands are ignored rather than throwing - menus and renderers
   * update independently.
   */
  command(name, options = {}) {
    switch (name) {
      case 'greet':
      case 'dance':
        this.enter(name, true);
        break;

      case 'sit':
      case 'sleep':
        this.enter(name);
        break;

      case 'wake':
        if (this.name === 'sleep' || this.name === 'sit') {
          this.enter(this.pet.movement === 'flyer' ? 'hover' : 'idle');
        }
        break;

      case 'slap':
      case 'hammer':
        this.hit(name, options.direction);
        break;

      default:
        break;
    }
  }

  /**
   * Knock the pet about: it is flung, squashed, and picks itself up after.
   *
   * @param {string} kind 'slap' or 'hammer'
   * @param {number} [direction] -1 or 1; which way it is sent. Defaults to the
   *   way the pet is facing, so a menu command still looks right.
   */
  hit(kind, direction) {
    const impact = IMPACTS[kind];
    if (!impact) return;

    const away = direction === -1 || direction === 1 ? direction : this.pet.facing;
    // A slap sends the pet sideways; a hammer drives it into the floor.
    this.pet.vx = impact.vx * away;
    this.pet.vy = impact.vy;
    if (impact.vx) this.pet.face(away);
    this.pet.squash(impact.squash);
    this.enter('hurt', true);
  }

  /** Picked up by the pointer. */
  grab() {
    this.enter('grabbed');
  }

  /** Released; `thrown` velocity is already on the pet. */
  release() {
    this.enter('fall');
  }
}
