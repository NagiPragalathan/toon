const fs = require('node:fs');
const path = require('node:path');
const { BrowserWindow, screen } = require('electron');
const { APP_PROTOCOL } = require('../../shared/constants');
const { ANIMATION_ORDER, ANIMATION_DEFAULTS, SHEET_FORMAT } = require('../../shared/animations');
const { userPetsDir } = require('../util/paths');
const { resolveInside } = require('../util/safePath');
const { createLogger } = require('../util/logger');

const log = createLogger('creator');

const CREATOR_URL = `${APP_PROTOCOL}://toon/creator/index.html`;
const MOVEMENTS = ['ground', 'climber', 'flyer'];
/** A sheet should never be bigger than this; guards against a runaway canvas. */
const MAX_SHEET_BYTES = 24 * 1024 * 1024;

/**
 * The "create a pet" window.
 *
 * Sprite Studio does the same job in a browser, but it cannot write to the
 * sprite-packs folder, so it ends with "download these two files and put them
 * somewhere". This window is the same flow with the last step joined up: it
 * saves the pack, reloads the catalog and puts the new pet on screen.
 */
class CreatorManager {
  /**
   * @param {object} deps
   * @param {import('../pets/petService').PetService} deps.pets
   * @param {() => void} deps.onReloadPacks
   */
  constructor({ pets, onReloadPacks }) {
    this.pets = pets;
    this.onReloadPacks = onReloadPacks;
    this.window = null;
  }

  get isOpen() {
    return Boolean(this.window && !this.window.isDestroyed());
  }

  open() {
    if (this.isOpen) {
      this.window.show();
      this.window.focus();
      return;
    }

    try {
      const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
      const { width, height } = display.workAreaSize;

      this.window = new BrowserWindow({
        width: Math.min(880, Math.round(width * 0.8)),
        height: Math.min(760, Math.round(height * 0.88)),
        minWidth: 620,
        minHeight: 540,
        title: 'Make a pet',
        backgroundColor: '#14100e',
        autoHideMenuBar: true,
        show: false,
        webPreferences: {
          preload: path.join(__dirname, '..', '..', 'preload', 'creatorPreload.js'),
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
        },
      });

      this.window.once('ready-to-show', () => this.window?.show());
      this.window.on('closed', () => {
        this.window = null;
      });

      this.window.loadURL(CREATOR_URL).catch((error) => {
        log.error('could not load the creator:', error.message);
      });
    } catch (error) {
      log.error('could not open the creator:', error.message);
    }
  }

  close() {
    if (this.isOpen) this.window.close();
  }

  /** Sprite packs already installed, so the form can warn about a clash. */
  existingPackIds() {
    return this.pets.catalog.list().map((pack) => pack.id);
  }

  /**
   * Write a finished pack to disk and put the pet on screen.
   *
   * @param {object} payload from the creator page
   * @returns {{ok: true, id: string} | {ok: false, error: string}}
   */
  save(payload) {
    try {
      const pack = this.validate(payload);
      const dir = resolveInside(userPetsDir(), pack.id);
      if (!dir) throw new Error('that name cannot be used as a folder');

      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'sprite.png'), Buffer.from(pack.png));
      fs.writeFileSync(
        path.join(dir, 'pet.json'),
        `${JSON.stringify(buildManifest(pack), null, 2)}\n`,
        'utf8',
      );

      log.info(`saved new pack "${pack.id}" to ${dir}`);

      // Pick it up straight away and show it off.
      this.onReloadPacks();
      this.pets.spawn(pack.id);

      return { ok: true, id: pack.id };
    } catch (error) {
      log.error('could not save the pack:', error.message);
      return { ok: false, error: error.message };
    }
  }

  /** Everything arriving from the page is checked before anything is written. */
  validate(payload) {
    if (!payload || typeof payload !== 'object') throw new Error('nothing to save');

    const id = String(payload.id ?? '').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(id)) {
      throw new Error('the name must start with a letter or digit, and use only letters, digits, - and _');
    }

    const png = payload.png instanceof Uint8Array ? payload.png : new Uint8Array(payload.png ?? []);
    if (!png.length) throw new Error('there is no picture to save');
    if (png.length > MAX_SHEET_BYTES) throw new Error('that sheet is too large');

    return {
      id,
      name: String(payload.name ?? id).trim().slice(0, 60) || id,
      movement: MOVEMENTS.includes(payload.movement) ? payload.movement : 'ground',
      scale: clamp(Number(payload.scale), 0.2, 3, 1),
      columns: clampInt(payload.columns, 1, 16, SHEET_FORMAT.columns),
      rows: clampInt(payload.rows, 1, 16, SHEET_FORMAT.rows),
      frame: clampInt(payload.frame, 16, 512, SHEET_FORMAT.frameWidth),
      anchor: clamp(Number(payload.anchor), 0, 1, 0.92),
      pixelArt: Boolean(payload.pixelArt),
      png,
    };
  }

  destroy() {
    if (this.isOpen) this.window.destroy();
    this.window = null;
  }
}

/** The pet.json for a freshly made pack. */
function buildManifest(pack) {
  const animations = {};
  for (const [row, animation] of ANIMATION_ORDER.entries()) {
    if (row > pack.rows - 1) continue;
    const defaults = ANIMATION_DEFAULTS[animation];
    animations[animation] = {
      row,
      frames: Math.min(defaults.frames, pack.columns),
      fps: defaults.fps,
      loop: defaults.loop,
    };
  }

  return {
    id: pack.id,
    name: pack.name,
    author: 'made in Toon',
    sheet: 'sprite.png',
    frame: { width: pack.frame, height: pack.frame },
    grid: { columns: pack.columns, rows: pack.rows },
    scale: pack.scale,
    movement: pack.movement,
    anchor: { x: 0.5, y: pack.anchor },
    hitbox: { width: 0.62, height: 0.68 },
    pixelArt: pack.pixelArt,
    animations,
  };
}

function clamp(value, min, max, fallback) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function clampInt(value, min, max, fallback) {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

module.exports = { CreatorManager, buildManifest };
