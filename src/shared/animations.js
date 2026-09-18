/**
 * Canonical animation contract shared by the main process, the renderer and the
 * sprite-sheet tooling.
 *
 * A sprite sheet is a uniform grid. One ROW = one animation, read left to
 * right. The row order below is part of the public sheet format: anyone
 * drawing (or AI-generating) a sheet must follow it, and `pet.json` may only
 * override frame counts / timings, never invent new rows.
 */

/** Row index -> animation name. The index IS the row in the sheet. */
const ANIMATION_ORDER = Object.freeze([
  'idle',
  'walk',
  'run',
  'sit',
  'sleep',
  'grabbed',
  'fall',
  'greet',
  'dance',
  'hurt',
]);

/**
 * Defaults applied when a manifest omits an animation or one of its fields.
 *
 * `frames` is how many cells of the row are actually used, `fps` the playback
 * rate, `loop` whether it repeats or holds the last frame.
 *
 * `fallback` marks a row that older or simpler packs may not have: if the
 * pack's sheet has fewer rows than this animation needs, the named animation
 * is played instead, so an eight-row pack still works everywhere.
 */
const ANIMATION_DEFAULTS = Object.freeze({
  idle: { row: 0, frames: 4, fps: 6, loop: true },
  walk: { row: 1, frames: 8, fps: 10, loop: true },
  run: { row: 2, frames: 6, fps: 14, loop: true },
  sit: { row: 3, frames: 4, fps: 5, loop: true },
  sleep: { row: 4, frames: 4, fps: 3, loop: true },
  grabbed: { row: 5, frames: 2, fps: 6, loop: true },
  fall: { row: 6, frames: 2, fps: 8, loop: true },
  greet: { row: 7, frames: 6, fps: 10, loop: false },
  dance: { row: 8, frames: 8, fps: 12, loop: true, fallback: 'greet' },
  hurt: { row: 9, frames: 4, fps: 12, loop: true, fallback: 'idle' },
});

/** Human-readable description of every row - reused by the docs and the tools. */
const ANIMATION_DESCRIPTIONS = Object.freeze({
  idle: 'standing still, breathing, occasional blink',
  walk: 'a full walk cycle, moving to the right',
  run: 'a faster run cycle, moving to the right',
  sit: 'sitting down on its back legs, tail moving',
  sleep: 'curled up asleep, slow breathing',
  grabbed: 'dangling in mid-air while held by the scruff, legs loose',
  fall: 'falling through the air, legs spread, startled face',
  greet: 'happy reaction: waves a front paw and blinks',
  dance: 'dancing on its back legs, front paws up, swaying side to side',
  hurt: 'dazed after being hit: squashed, dizzy eyes, stars spinning overhead',
});

/** The sheet geometry every built-in pack (and the AI prompt) uses. */
const SHEET_FORMAT = Object.freeze({
  columns: 8,
  rows: ANIMATION_ORDER.length,
  frameWidth: 128,
  frameHeight: 128,
  get width() {
    return this.columns * this.frameWidth;
  },
  get height() {
    return this.rows * this.frameHeight;
  },
});

module.exports = {
  ANIMATION_ORDER,
  ANIMATION_DEFAULTS,
  ANIMATION_DESCRIPTIONS,
  SHEET_FORMAT,
};
