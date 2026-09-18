/**
 * Plays one animation at a time from a pack's animation table and reports when
 * a one-shot animation (like "greet") has finished, so the behaviour state
 * machine can move on.
 */
export class Animator {
  /** @param {Record<string, {row: number, frames: number, fps: number, loop: boolean}>} animations */
  constructor(animations) {
    this.animations = animations;
    this.name = 'idle';
    this.elapsed = 0;
    this.finished = false;
    this.speed = 1;
  }

  get current() {
    return this.animations[this.name] ?? this.animations.idle;
  }

  /**
   * @param {string} name animation to play
   * @param {boolean} [restart=false] restart even if it is already playing
   */
  play(name, restart = false) {
    if (!this.animations[name]) name = 'idle';
    if (this.name === name && !restart) return;
    this.name = name;
    this.elapsed = 0;
    this.finished = false;
  }

  /** @param {number} dt seconds since the previous step */
  update(dt) {
    const animation = this.current;
    this.elapsed += dt * this.speed;

    if (!animation.loop) {
      const duration = animation.frames / animation.fps;
      if (this.elapsed >= duration) {
        this.elapsed = duration;
        this.finished = true;
      }
    }
  }

  /** Current cell of the sheet. */
  get frame() {
    const animation = this.current;
    const index = Math.floor(this.elapsed * animation.fps);
    const col = animation.loop
      ? index % animation.frames
      : Math.min(index, animation.frames - 1);
    return { row: animation.row, col };
  }
}
