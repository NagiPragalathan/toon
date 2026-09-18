const { EventEmitter } = require('node:events');

/**
 * The authoritative list of live pets.
 *
 * The renderer simulates and draws pets, but the main process owns *which*
 * pets exist and *which display* each one is currently on - that is the only
 * way to hand a pet over from one monitor's overlay to another's.
 *
 * Emits: "added" (pet), "removed" (pet), "moved" (pet, previousDisplayId)
 */
class PetRegistry extends EventEmitter {
  constructor() {
    super();
    /** @type {Map<string, {instanceId: string, packId: string, displayId: number}>} */
    this.pets = new Map();
    this.counter = 0;
  }

  /**
   * @param {string} packId sprite pack to spawn
   * @param {number} displayId Electron display the pet starts on
   */
  add(packId, displayId) {
    this.counter += 1;
    const pet = { instanceId: `${packId}-${this.counter}`, packId, displayId };
    this.pets.set(pet.instanceId, pet);
    this.emit('added', pet);
    return pet;
  }

  remove(instanceId) {
    const pet = this.pets.get(instanceId);
    if (!pet) return null;
    this.pets.delete(instanceId);
    this.emit('removed', pet);
    return pet;
  }

  /** Record that a pet walked onto another monitor. */
  move(instanceId, displayId) {
    const pet = this.pets.get(instanceId);
    if (!pet || pet.displayId === displayId) return null;
    const previous = pet.displayId;
    pet.displayId = displayId;
    this.emit('moved', pet, previous);
    return pet;
  }

  get(instanceId) {
    return this.pets.get(instanceId) ?? null;
  }

  list() {
    return [...this.pets.values()];
  }

  onDisplay(displayId) {
    return this.list().filter((pet) => pet.displayId === displayId);
  }

  /** Reassign every pet from a disconnected monitor to a surviving one. */
  reassignFrom(missingDisplayId, targetDisplayId) {
    const moved = [];
    for (const pet of this.pets.values()) {
      if (pet.displayId !== missingDisplayId) continue;
      pet.displayId = targetDisplayId;
      moved.push(pet);
    }
    return moved;
  }

  clear() {
    const all = this.list();
    this.pets.clear();
    for (const pet of all) this.emit('removed', pet);
    return all;
  }

  get size() {
    return this.pets.size;
  }
}

module.exports = { PetRegistry };
