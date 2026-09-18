const fs = require('node:fs');
const path = require('node:path');
const { normaliseManifest } = require('./petManifest');
const { builtinPetsDir, userPetsDir } = require('../util/paths');
const { PET_PROTOCOL } = require('../../shared/constants');
const { createLogger } = require('../util/logger');

const log = createLogger('catalog');

/**
 * Discovers sprite packs from two roots:
 *   1. assets/pets   - packs bundled with the app
 *   2. <userData>/pets - packs the user drops in themselves (these win on a
 *      name clash, so a user can replace a built-in pet)
 *
 * A pack is any folder containing a readable `pet.json`.
 */
class PetCatalog {
  constructor() {
    /** @type {Map<string, {manifest: object, dir: string, source: string}>} */
    this.packs = new Map();
  }

  /** Re-scan both roots. Safe to call at any time (tray > Reload packs). */
  refresh() {
    this.packs.clear();
    this.#ensureUserDir();
    this.#scan(builtinPetsDir(), 'builtin');
    this.#scan(userPetsDir(), 'user');
    log.info(`found ${this.packs.size} sprite pack(s):`, [...this.packs.keys()].join(', ') || 'none');
    return this.list();
  }

  /** @returns {Array<{id: string, name: string, source: string}>} */
  list() {
    return [...this.packs.values()].map(({ manifest, source }) => ({
      id: manifest.id,
      name: manifest.name,
      source,
    }));
  }

  has(id) {
    return this.packs.has(id);
  }

  /** Absolute directory of a pack, or null when unknown. */
  dirFor(id) {
    return this.packs.get(id)?.dir ?? null;
  }

  /**
   * The payload the renderer needs to draw a pack: the manifest plus a pet://
   * URL for the sheet. Returns null for an unknown pack.
   */
  describe(id) {
    const pack = this.packs.get(id);
    if (!pack) return null;
    return {
      ...pack.manifest,
      sheetUrl: `${PET_PROTOCOL}://${pack.manifest.id}/${pack.manifest.sheet}`,
    };
  }

  #ensureUserDir() {
    try {
      fs.mkdirSync(userPetsDir(), { recursive: true });
    } catch (error) {
      log.warn('could not create the user pets folder:', error.message);
    }
  }

  #scan(root, source) {
    let entries;
    try {
      entries = fs.readdirSync(root, { withFileTypes: true });
    } catch (error) {
      if (error.code !== 'ENOENT') log.warn(`cannot read ${root}:`, error.message);
      return;
    }

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const dir = path.join(root, entry.name);
      try {
        const manifest = normaliseManifest(
          JSON.parse(fs.readFileSync(path.join(dir, 'pet.json'), 'utf8')),
          entry.name,
        );
        // A missing sheet would only fail later, inside the renderer - catch it here.
        fs.accessSync(path.join(dir, manifest.sheet), fs.constants.R_OK);
        this.packs.set(manifest.id, { manifest, dir, source });
      } catch (error) {
        if (error.code === 'ENOENT') {
          log.debug(`skipping ${dir}: ${error.message}`);
        } else {
          log.warn(`skipping sprite pack ${dir}: ${error.message}`);
        }
      }
    }
  }
}

module.exports = { PetCatalog };
