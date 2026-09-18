const { CHANNELS } = require('../ipc/channels');
const { createLogger } = require('../util/logger');

const log = createLogger('pets');

/**
 * Coordinates the three things a pet needs: a sprite pack (catalog), an
 * identity and a home monitor (registry), and an overlay to be drawn in
 * (overlayManager). Nothing else in the main process talks to all three.
 */
class PetService {
  /**
   * @param {object} deps
   * @param {import('./petCatalog').PetCatalog} deps.catalog
   * @param {import('./petRegistry').PetRegistry} deps.registry
   * @param {import('../windows/overlayManager').OverlayManager} deps.overlays
   * @param {import('../config/configService').ConfigService} deps.config
   */
  constructor({ catalog, registry, overlays, config }) {
    this.catalog = catalog;
    this.registry = registry;
    this.overlays = overlays;
    this.config = config;

    // A monitor was unplugged: move its pets to the primary display.
    this.overlays.on('display-lost', (lostId, fallbackId) => {
      const moved = this.registry.reassignFrom(lostId, fallbackId);
      for (const pet of moved) this.#push(pet, {});
      if (moved.length) log.info(`moved ${moved.length} pet(s) off display ${lostId}`);
    });
  }

  /** Spawn the pets stored in settings. Called once the overlays exist. */
  restore() {
    const wanted = this.config.get('pets');
    const available = wanted.filter((packId) => {
      if (this.catalog.has(packId)) return true;
      log.warn(`saved pet "${packId}" has no sprite pack any more; skipping`);
      return false;
    });

    // Never leave the user staring at an empty screen after a bad pack edit.
    const toSpawn = available.length ? available : this.catalog.list().slice(0, 1).map((p) => p.id);
    for (const packId of toSpawn) this.spawn(packId, { persist: false });
    this.#persist();
  }

  /**
   * @param {string} packId
   * @param {object} [options]
   * @param {number} [options.displayId] defaults to the monitor under the cursor
   * @param {boolean} [options.persist=true] write the new roster to settings
   */
  spawn(packId, { displayId, persist = true } = {}) {
    const pack = this.catalog.describe(packId);
    if (!pack) {
      log.warn(`cannot spawn "${packId}": no such sprite pack`);
      return null;
    }

    const targetDisplay = displayId ?? this.overlays.displayUnderCursor();
    const pet = this.registry.add(packId, targetDisplay);
    this.#push(pet, { entry: 'drop' });
    if (persist) this.#persist();
    log.info(`spawned ${pet.instanceId} on display ${targetDisplay}`);
    return pet;
  }

  remove(instanceId) {
    const pet = this.registry.remove(instanceId);
    if (!pet) return null;
    this.overlays.send(pet.displayId, CHANNELS.PET_REMOVE, { instanceId });
    this.#persist();
    return pet;
  }

  /** Remove the most recently added pet of a pack (tray menu). */
  removeOneOf(packId) {
    const match = [...this.registry.list()].reverse().find((pet) => pet.packId === packId);
    return match ? this.remove(match.instanceId) : null;
  }

  clear() {
    this.registry.clear();
    this.overlays.broadcast(CHANNELS.PET_CLEAR, null);
    this.#persist();
  }

  /**
   * Send a behaviour command (greet, dance, slap, ...) to one pet, or to every
   * pet on every monitor when no id is given.
   *
   * @param {string} command
   * @param {string|null} [instanceId]
   */
  command(command, instanceId = null) {
    if (instanceId) {
      const pet = this.registry.get(instanceId);
      if (!pet) return;
      this.overlays.send(pet.displayId, CHANNELS.PET_COMMAND, { instanceId, command });
      return;
    }
    this.overlays.broadcast(CHANNELS.PET_COMMAND, { instanceId: null, command });
  }

  /**
   * Set two pets on each other.
   *
   * They have to be on the same monitor to see each other, so if they are
   * not, the second one is moved across first.
   *
   * @returns {boolean} whether the fight was started
   */
  startFight(firstId, secondId) {
    const a = this.registry.get(firstId);
    const b = this.registry.get(secondId);
    if (!a || !b || a.instanceId === b.instanceId) {
      log.warn('cannot start a fight: need two different pets');
      return false;
    }

    if (a.displayId !== b.displayId) {
      log.info(`moving ${b.instanceId} to display ${a.displayId} for the fight`);
      const from = b.displayId;
      this.registry.move(b.instanceId, a.displayId);
      this.overlays.send(from, CHANNELS.PET_REMOVE, { instanceId: b.instanceId });
      this.#push(b, { entry: 'restore' });
    }

    this.overlays.send(a.displayId, CHANNELS.PET_FIGHT, { a: a.instanceId, b: b.instanceId });
    return true;
  }

  /** Payload an overlay needs when its renderer boots or reloads. */
  snapshotFor(displayId) {
    return this.registry
      .onDisplay(displayId)
      .map((pet) => this.#payload(pet, { entry: 'restore' }))
      .filter(Boolean);
  }

  /** Re-send every pet to its overlay (after a sprite-pack reload). */
  refreshAll() {
    this.overlays.broadcast(CHANNELS.PET_CLEAR, null);
    for (const pet of this.registry.list()) this.#push(pet, { entry: 'restore' });
  }

  /**
   * A pet walked off the edge of its monitor. Move it to the neighbouring
   * overlay if there is one.
   *
   * @returns {{accepted: boolean}} accepted=false means "turn around"
   */
  handoff(instanceId, { x, y, vx, vy, facing, state }) {
    if (!this.config.get('crossDisplays')) return { accepted: false };

    const pet = this.registry.get(instanceId);
    if (!pet) return { accepted: false };

    const target = this.overlays.resolveHandoff(pet.displayId, x, y);
    if (!target || !this.overlays.windowFor(target.displayId)) return { accepted: false };

    const from = pet.displayId;
    this.registry.move(instanceId, target.displayId);
    this.overlays.send(from, CHANNELS.PET_REMOVE, { instanceId });
    this.#push(pet, { entry: 'handoff', x: target.x, y: target.y, vx, vy, facing, state });
    log.debug(`${instanceId} walked from display ${from} to ${target.displayId}`);
    return { accepted: true };
  }

  #push(pet, spawnOptions) {
    const payload = this.#payload(pet, spawnOptions);
    if (payload) this.overlays.send(pet.displayId, CHANNELS.PET_ADD, payload);
  }

  #payload(pet, spawnOptions) {
    const pack = this.catalog.describe(pet.packId);
    if (!pack) {
      log.warn(`sprite pack "${pet.packId}" disappeared; dropping ${pet.instanceId}`);
      this.registry.remove(pet.instanceId);
      return null;
    }
    return { instanceId: pet.instanceId, pack, spawn: spawnOptions };
  }

  #persist() {
    this.config.set({ pets: this.registry.list().map((pet) => pet.packId) });
  }
}

module.exports = { PetService };
