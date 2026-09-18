/** Values shared by both processes. Keep this file free of Electron imports. */

/** Custom scheme serving the overlay page itself (see appProtocol). */
const APP_PROTOCOL = 'app';

/** Custom scheme serving sprite sheets to the renderer (see petProtocol). */
const PET_PROTOCOL = 'pet';

/** Origin the overlay page is loaded from. */
const OVERLAY_URL = `${APP_PROTOCOL}://toon/index.html`;

/** Simulation runs on a fixed step so behaviour is frame-rate independent. */
const SIMULATION = Object.freeze({
  stepMs: 1000 / 60,
  /** Guard against huge catch-up loops after the machine wakes from sleep. */
  maxStepsPerFrame: 5,
});

/** Physics constants, in CSS pixels / seconds. */
const PHYSICS = Object.freeze({
  gravity: 2000,
  walkSpeed: 46,
  runSpeed: 130,
  /** Horizontal drag applied while airborne. */
  airFriction: 0.6,
  /** How much of the impact speed is kept when the pet hits the floor. */
  bounciness: 0.28,
  /** Below this landing speed the pet stops bouncing. */
  restingSpeed: 60,
  /** Throw velocity is the pointer velocity times this factor. */
  throwFactor: 0.85,
  maxThrowSpeed: 2200,
  /** Energy kept when a pet is thrown into the side of the screen. */
  wallBounce: 0.45,
});

/**
 * Cursor tools. Picking one changes the mouse pointer while it is over a pet
 * and changes what a click does to it.
 *
 * `hand` is the normal mode: pick a pet up, throw it, click to say hello.
 * The others turn a click into a hit, which is what the `hurt` animation and
 * the squash effect are for.
 */
const TOOLS = Object.freeze([
  { id: 'hand', label: 'Hand', hint: 'Drag, throw and pet them' },
  { id: 'slap', label: 'Slap', hint: 'Smack a pet sideways' },
  { id: 'hammer', label: 'Hammer', hint: 'Flatten a pet into the floor' },
]);

const TOOL_IDS = Object.freeze(TOOLS.map((tool) => tool.id));

/** Size presets exposed in the tray menu. */
const SIZE_PRESETS = Object.freeze([
  { label: 'Small', value: 0.5 },
  { label: 'Medium', value: 0.75 },
  { label: 'Large', value: 1 },
  { label: 'Huge', value: 1.5 },
]);

/** Speed presets exposed in the tray menu. */
const SPEED_PRESETS = Object.freeze([
  { label: 'Sleepy', value: 0.5 },
  { label: 'Normal', value: 1 },
  { label: 'Hyper', value: 1.8 },
]);

module.exports = { APP_PROTOCOL, PET_PROTOCOL, OVERLAY_URL, TOOLS, TOOL_IDS, SIMULATION, PHYSICS, SIZE_PRESETS, SPEED_PRESETS };
