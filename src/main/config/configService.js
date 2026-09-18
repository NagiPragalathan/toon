const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { DEFAULT_SETTINGS } = require('./defaults');
const { settingsFile } = require('../util/paths');
const { TOOL_IDS } = require('../../shared/constants');
const { createLogger } = require('../util/logger');

const log = createLogger('config');

/** Environment overrides, applied on top of the stored file. */
const ENV_OVERRIDES = {
  TOON_SCALE: (value, draft) => { draft.scale = Number(value); },
  TOON_SPEED: (value, draft) => { draft.speed = Number(value); },
  TOON_PETS: (value, draft) => { draft.pets = value.split(',').map((s) => s.trim()).filter(Boolean); },
};

/**
 * Persisted app settings.
 *
 * Reads are synchronous and cached; writes are debounced so dragging a slider
 * (or toggling a tray item repeatedly) never hammers the disk.
 *
 * Emits: "change" (settings) whenever a value is written.
 */
class ConfigService extends EventEmitter {
  /**
   * @param {object} [options]
   * @param {string} [options.file] settings file to use; defaults to the one
   *   in the Electron userData folder. Overridable so the tests can point at a
   *   temporary directory without an Electron app running.
   */
  constructor({ file } = {}) {
    super();
    /** @type {typeof DEFAULT_SETTINGS} */
    this.settings = { ...DEFAULT_SETTINGS };
    this.writeTimer = null;
    this.file = file ?? null;
  }

  /** Absolute path of the settings file. */
  get path() {
    return this.file ?? settingsFile();
  }

  /** Load settings.json, falling back to defaults on a missing/corrupt file. */
  load() {
    const file = this.path;
    try {
      const raw = fs.readFileSync(file, 'utf8');
      const stored = JSON.parse(raw);
      this.settings = this.#sanitise({ ...DEFAULT_SETTINGS, ...stored });
      log.info('settings loaded from', file);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        log.warn('could not read settings, falling back to defaults:', error.message);
      }
      this.settings = { ...DEFAULT_SETTINGS };
    }
    this.#applyEnvOverrides();
    return this.settings;
  }

  get(key) {
    return this.settings[key];
  }

  all() {
    return { ...this.settings };
  }

  /**
   * Merge a patch into the settings and persist it.
   * @param {Partial<typeof DEFAULT_SETTINGS>} patch
   */
  set(patch) {
    this.settings = this.#sanitise({ ...this.settings, ...patch });
    this.emit('change', this.all());
    this.#scheduleWrite();
    return this.all();
  }

  #applyEnvOverrides() {
    const draft = { ...this.settings };
    for (const [name, apply] of Object.entries(ENV_OVERRIDES)) {
      const value = process.env[name];
      if (value === undefined || value === '') continue;
      try {
        apply(value, draft);
        log.info(`env override ${name}=${value}`);
      } catch (error) {
        log.warn(`ignoring invalid ${name}:`, error.message);
      }
    }
    this.settings = this.#sanitise(draft);
  }

  /** Keep stored values inside sane bounds so a hand-edited file cannot break the app. */
  #sanitise(draft) {
    const clean = { ...DEFAULT_SETTINGS, ...draft };
    clean.scale = positiveOr(clean.scale, DEFAULT_SETTINGS.scale, 0.25, 3);
    clean.speed = positiveOr(clean.speed, DEFAULT_SETTINGS.speed, 0.2, 4);
    clean.pets = Array.isArray(clean.pets) ? clean.pets.filter((id) => typeof id === 'string') : [];
    if (!TOOL_IDS.includes(clean.tool)) clean.tool = DEFAULT_SETTINGS.tool;
    const flags = ['throwEnabled', 'crossDisplays', 'paused', 'launchAtLogin', 'panelVisible', 'panelCollapsed'];
    for (const flag of flags) {
      clean[flag] = Boolean(clean[flag]);
    }
    return clean;
  }

  #scheduleWrite() {
    if (this.writeTimer) clearTimeout(this.writeTimer);
    this.writeTimer = setTimeout(() => this.flush(), 250);
  }

  /** Write settings to disk immediately (also called on quit). */
  flush() {
    if (this.writeTimer) {
      clearTimeout(this.writeTimer);
      this.writeTimer = null;
    }
    const file = this.path;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(this.settings, null, 2), 'utf8');
    } catch (error) {
      log.error('failed to save settings:', error.message);
    }
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Scale and speed are multipliers: zero or negative is not "out of range", it
 * is meaningless, so those fall back to the default. A value that is merely
 * too large or too small is clamped, because the intent is still clear.
 */
function positiveOr(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return fallback;
  return clamp(number, min, max);
}

module.exports = { ConfigService, clamp };
