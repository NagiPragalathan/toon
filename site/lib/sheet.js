/**
 * The sprite-sheet contract, copied from the app so the page can play the
 * real pets rather than pictures of them.
 *
 * Every pack in `assets/pets/` is the same shape: a 1024 x 1280 sheet cut into
 * 8 columns and 10 rows of 128 px cells, one row per animation. Keep this in
 * step with `docs/sprite-sheets.md`.
 */

export const COLUMNS = 8;
export const ROWS = 10;
export const CELL = 128;

/** row: which line of the sheet; frames: how many cells of it are drawn. */
export const ANIMATIONS = {
  idle: { row: 0, frames: 4, fps: 6, loop: true },
  walk: { row: 1, frames: 8, fps: 10, loop: true },
  run: { row: 2, frames: 6, fps: 14, loop: true },
  sit: { row: 3, frames: 4, fps: 5, loop: true },
  sleep: { row: 4, frames: 4, fps: 3, loop: true },
  grabbed: { row: 5, frames: 2, fps: 6, loop: true },
  fall: { row: 6, frames: 2, fps: 8, loop: true },
  greet: { row: 7, frames: 6, fps: 10, loop: true },
  dance: { row: 8, frames: 8, fps: 12, loop: true },
  hurt: { row: 9, frames: 4, fps: 12, loop: true },
};

/** The row names, in sheet order - used by the grid diagram. */
export const ROW_NAMES = Object.keys(ANIMATIONS);
