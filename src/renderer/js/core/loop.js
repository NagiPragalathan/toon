import { FRAME } from '../pet/tuning.js';

/**
 * The animation loop, with a frame-rate governor.
 *
 * Two separate clocks:
 *
 * * The **simulation** advances in fixed 1/60 s steps, so pets move at the
 *   same speed on a 60 Hz and a 240 Hz monitor and a dropped frame does not
 *   teleport anyone.
 * * The **repaint** happens as rarely as the scene allows. `targetFps` is
 *   asked what is needed right now - 3 for a sleeping pet, 30 for a walking
 *   one, 60 while dragging - and the next tick is scheduled accordingly
 *   instead of running flat out on `requestAnimationFrame`.
 *
 * That second clock is the whole battery story: a window that is not
 * repainting costs the desktop compositor nothing, so pets that are standing
 * around are close to free.
 */
export class Loop {
  /**
   * @param {object} options
   * @param {(dt: number) => void} options.step advance the simulation
   * @param {() => void} options.render draw the current state
   * @param {() => number} options.targetFps frames per second needed right now
   */
  constructor({ step, render, targetFps }) {
    this.step = step;
    this.render = render;
    this.targetFps = targetFps;

    this.running = false;
    this.previous = 0;
    this.accumulator = 0;
    this.timer = null;
    this.frame = null;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.previous = performance.now();
    this.accumulator = 0;
    this.schedule(0);
  }

  stop() {
    this.running = false;
    if (this.timer !== null) clearTimeout(this.timer);
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.timer = null;
    this.frame = null;
  }

  /**
   * Run the next tick immediately.
   *
   * Called when something happens that the scene cannot predict - a pet is
   * added, the cursor moves, a menu command arrives - so the app reacts at
   * once instead of waiting out a slow heartbeat.
   */
  wake() {
    if (!this.running || this.frame !== null) return;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.frame = requestAnimationFrame((now) => this.tick(now));
  }

  tick(now) {
    this.frame = null;
    if (!this.running) return;

    const started = now;
    let elapsed = (now - this.previous) / 1000;
    this.previous = now;

    // Discard a long stall rather than replaying it in slow motion.
    if (elapsed > FRAME.maxCatchUpSeconds) elapsed = FRAME.maxCatchUpSeconds;
    this.accumulator += elapsed;

    while (this.accumulator >= FRAME.stepSeconds) {
      this.step(FRAME.stepSeconds);
      this.accumulator -= FRAME.stepSeconds;
    }

    this.render();
    this.schedule(performance.now() - started);
  }

  /** Wait out the rest of the current frame's budget, then draw again. */
  schedule(spentMs) {
    if (!this.running) return;

    const fps = this.targetFps() || FRAME.idleHeartbeatFps;
    const delay = Math.max(0, 1000 / fps - spentMs);

    // setTimeout rather than a bare requestAnimationFrame: rAF would wake this
    // window up at the monitor's refresh rate even when three frames a second
    // is all the scene needs. The rAF is still used for the paint itself, so
    // drawing stays in step with the compositor.
    this.timer = setTimeout(() => {
      this.timer = null;
      this.frame = requestAnimationFrame((now) => this.tick(now));
    }, delay);
  }
}
