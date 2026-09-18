/**
 * Renderer-side copy of the physics tuning.
 *
 * The main process cannot hand these to the overlay before the first frame is
 * drawn, and they never change at runtime, so they live here as constants.
 * Keep in step with src/shared/constants.js (a unit test checks they match).
 */
export const PHYSICS = Object.freeze({
  gravity: 2000,
  walkSpeed: 46,
  runSpeed: 130,
  airFriction: 0.6,
  bounciness: 0.28,
  restingSpeed: 60,
  throwFactor: 0.85,
  maxThrowSpeed: 2200,
  /** Energy kept when a pet is thrown into the side of the screen. */
  wallBounce: 0.45,
});

/**
 * How often the overlay is allowed to redraw.
 *
 * Toon is meant to sit on a laptop all day, so the frame rate is chosen per
 * frame from what is actually happening: a sleeping pet needs three repaints a
 * second, a walking one thirty, and only a fast-moving or dragged pet needs
 * the full sixty. An empty or paused screen stops repainting altogether and
 * falls back to a one-second heartbeat.
 */
export const FRAME = Object.freeze({
  /** Simulation step. Fixed, so pets move at one speed on any monitor. */
  stepSeconds: 1 / 60,
  /** Never replay more than this much time after a stall (a laptop waking up). */
  maxCatchUpSeconds: 0.35,
  /** Dragging has to feel immediate. */
  interactiveFps: 60,
  /** Ordinary walking and falling. */
  motionFps: 30,
  /** Same, while the machine is running on battery. */
  motionFpsOnBattery: 24,
  /** Anything moving faster than this (px/s) is worth the full frame rate. */
  fastMotionSpeed: 400,
  /** Slowest and fastest rate a standing pet's animation may ask for. */
  minAnimationFps: 2,
  maxAnimationFps: 20,
  /** Tick rate when there is nothing at all to draw. */
  idleHeartbeatFps: 1,
});
