const {
  ANIMATION_ORDER,
  ANIMATION_DEFAULTS,
  SHEET_FORMAT,
} = require('../../shared/animations');

/**
 * How a pack gets around the screen.
 *
 *   ground   walks along the bottom of the work area
 *   climber  also climbs the sides and crosses the ceiling
 *   flyer    ignores gravity and drifts through the air
 */
const MOVEMENTS = ['ground', 'climber', 'flyer'];

/**
 * Validates and normalises a `pet.json` sprite-pack manifest.
 *
 * Pure (no fs, no Electron) so it can be unit-tested and reused by the tools.
 * A pack author only has to declare what differs from the defaults; everything
 * else is filled in from the shared animation contract.
 */

class ManifestError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ManifestError';
  }
}

/**
 * @param {unknown} raw parsed contents of pet.json
 * @param {string} fallbackId folder name, used when the manifest omits "id"
 * @returns {object} normalised manifest
 * @throws {ManifestError} when the manifest cannot be used at all
 */
function normaliseManifest(raw, fallbackId) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ManifestError('pet.json must contain a JSON object');
  }

  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : fallbackId;
  if (!/^[a-z0-9][a-z0-9_-]*$/i.test(id)) {
    throw new ManifestError(`invalid pack id "${id}" (use letters, digits, - and _)`);
  }

  const sheet = typeof raw.sheet === 'string' && raw.sheet.trim() ? raw.sheet.trim() : 'sprite.png';
  if (sheet.includes('..') || sheet.startsWith('/')) {
    throw new ManifestError(`invalid sheet path "${sheet}"`);
  }

  const frame = {
    width: positiveInt(raw.frame?.width, SHEET_FORMAT.frameWidth),
    height: positiveInt(raw.frame?.height, SHEET_FORMAT.frameHeight),
  };
  const grid = {
    columns: positiveInt(raw.grid?.columns, SHEET_FORMAT.columns),
    rows: positiveInt(raw.grid?.rows, SHEET_FORMAT.rows),
  };

  const animations = {};
  for (const [index, name] of ANIMATION_ORDER.entries()) {
    const defaults = ANIMATION_DEFAULTS[name];
    const override = raw.animations?.[name] ?? {};
    const wantedRow = override.row ?? defaults.row ?? index;

    // A pack whose sheet is shorter than the contract (an older eight-row
    // sheet, say) borrows a row it does have rather than drawing nothing.
    if (wantedRow > grid.rows - 1 && defaults.fallback && animations[defaults.fallback]) {
      animations[name] = { ...animations[defaults.fallback] };
      continue;
    }

    animations[name] = {
      row: clampInt(wantedRow, 0, grid.rows - 1),
      frames: clampInt(override.frames ?? defaults.frames, 1, grid.columns),
      fps: clampNumber(override.fps ?? defaults.fps, 0.5, 60),
      loop: override.loop === undefined ? defaults.loop : Boolean(override.loop),
    };
  }

  return {
    id,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : capitalise(id),
    author: typeof raw.author === 'string' ? raw.author : '',
    sheet,
    frame,
    grid,
    /** Natural on-screen size multiplier baked into the pack. */
    scale: clampNumber(raw.scale, 0.1, 4, 1),
    /** Turn off image smoothing so pixel art stays crisp. */
    pixelArt: Boolean(raw.pixelArt),
    /** ground | climber | flyer; anything else falls back to walking. */
    movement: MOVEMENTS.includes(raw.movement) ? raw.movement : 'ground',
    /**
     * Where the sprite "stands" inside its frame, as a 0-1 fraction.
     * y = 1 means the very bottom edge of the cell touches the floor.
     */
    anchor: {
      x: clampNumber(raw.anchor?.x, 0, 1, 0.5),
      y: clampNumber(raw.anchor?.y, 0, 1, 0.95),
    },
    /** Clickable area as a fraction of the frame, centred on the anchor. */
    hitbox: {
      width: clampNumber(raw.hitbox?.width, 0.05, 1, 0.6),
      height: clampNumber(raw.hitbox?.height, 0.05, 1, 0.7),
    },
    animations,
  };
}

function positiveInt(value, fallback) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function clampInt(value, min, max) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function clampNumber(value, min, max, fallback = min) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

module.exports = { normaliseManifest, ManifestError, MOVEMENTS };
