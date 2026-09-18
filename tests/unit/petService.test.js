const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const { PetService } = require('../../src/main/pets/petService');
const { PetRegistry } = require('../../src/main/pets/petRegistry');
const { CHANNELS } = require('../../src/main/ipc/channels');

/* ------------------------------------------------------------------ *
 * Test doubles - the real catalog reads the disk and the real overlay
 * manager needs Electron, neither of which this logic depends on.
 * ------------------------------------------------------------------ */

function fakeCatalog(ids = ['cat', 'dog']) {
  return {
    ids,
    has: (id) => ids.includes(id),
    list: () => ids.map((id) => ({ id, name: id, source: 'builtin' })),
    describe: (id) =>
      ids.includes(id)
        ? { id, name: id, sheetUrl: `pet://${id}/sprite.png`, animations: {} }
        : null,
  };
}

class FakeOverlays extends EventEmitter {
  constructor({ handoffTarget = null } = {}) {
    super();
    this.sent = [];
    this.handoffTarget = handoffTarget;
  }

  displayUnderCursor() {
    return 1;
  }

  send(displayId, channel, payload) {
    this.sent.push({ displayId, channel, payload });
    return true;
  }

  broadcast(channel, payload) {
    this.sent.push({ displayId: 'all', channel, payload });
  }

  resolveHandoff() {
    return this.handoffTarget;
  }

  windowFor(displayId) {
    return this.handoffTarget && this.handoffTarget.displayId === displayId ? {} : null;
  }
}

function fakeConfig(initial = {}) {
  const settings = { pets: [], crossDisplays: true, ...initial };
  return {
    get: (key) => settings[key],
    all: () => ({ ...settings }),
    set: (patch) => Object.assign(settings, patch),
  };
}

function build(options = {}) {
  const catalog = options.catalog ?? fakeCatalog();
  const registry = new PetRegistry();
  const overlays = options.overlays ?? new FakeOverlays();
  const config = options.config ?? fakeConfig();
  const pets = new PetService({ catalog, registry, overlays, config });
  return { pets, catalog, registry, overlays, config };
}

/* ------------------------------------------------------------------ */

test('spawning sends the pack to the overlay and records the pet', () => {
  const { pets, registry, overlays, config } = build();

  const pet = pets.spawn('cat');

  assert.ok(pet);
  assert.equal(registry.size, 1);
  const message = overlays.sent.at(-1);
  assert.equal(message.channel, CHANNELS.PET_ADD);
  assert.equal(message.displayId, 1);
  assert.equal(message.payload.pack.id, 'cat');
  assert.equal(message.payload.spawn.entry, 'drop');
  assert.deepEqual(config.get('pets'), ['cat']);
});

test('spawning an unknown pack does nothing', () => {
  const { pets, registry, overlays } = build();

  assert.equal(pets.spawn('dinosaur'), null);
  assert.equal(registry.size, 0);
  assert.equal(overlays.sent.length, 0);
});

test('removing a pet tells its own overlay', () => {
  const { pets, overlays, registry } = build();
  const pet = pets.spawn('cat');

  pets.remove(pet.instanceId);

  const message = overlays.sent.at(-1);
  assert.equal(message.channel, CHANNELS.PET_REMOVE);
  assert.equal(message.payload.instanceId, pet.instanceId);
  assert.equal(registry.size, 0);
});

test('restore spawns the saved pets', () => {
  const { pets, registry } = build({ config: fakeConfig({ pets: ['cat', 'dog'] }) });

  pets.restore();

  assert.deepEqual(
    registry.list().map((pet) => pet.packId),
    ['cat', 'dog'],
  );
});

test('restore falls back to a real pack when the saved one is gone', () => {
  const { pets, registry } = build({
    catalog: fakeCatalog(['dog']),
    config: fakeConfig({ pets: ['unicorn'] }),
  });

  pets.restore();

  // The user should never be left with an empty screen and no explanation.
  assert.equal(registry.size, 1);
  assert.equal(registry.list()[0].packId, 'dog');
});

test('a pet walking off the edge moves to the neighbouring monitor', () => {
  const overlays = new FakeOverlays({ handoffTarget: { displayId: 2, x: 0, y: 500 } });
  const { pets, registry } = build({ overlays });
  const pet = pets.spawn('cat');
  overlays.sent.length = 0;

  const result = pets.handoff(pet.instanceId, { x: 1922, y: 500, vx: 46, vy: 0, facing: 1, state: 'walk' });

  assert.deepEqual(result, { accepted: true });
  assert.equal(registry.get(pet.instanceId).displayId, 2);

  const [removal, addition] = overlays.sent;
  assert.equal(removal.channel, CHANNELS.PET_REMOVE);
  assert.equal(removal.displayId, 1);
  assert.equal(addition.channel, CHANNELS.PET_ADD);
  assert.equal(addition.displayId, 2);
  assert.equal(addition.payload.spawn.entry, 'handoff');
  assert.equal(addition.payload.spawn.state, 'walk');
});

test('a pet is refused when there is no monitor in that direction', () => {
  const { pets } = build();
  const pet = pets.spawn('cat');

  assert.deepEqual(pets.handoff(pet.instanceId, { x: -2, y: 100 }), { accepted: false });
});

test('handoff is refused when the user turned off cross-monitor walking', () => {
  const overlays = new FakeOverlays({ handoffTarget: { displayId: 2, x: 0, y: 500 } });
  const { pets } = build({ overlays, config: fakeConfig({ crossDisplays: false }) });
  const pet = pets.spawn('cat');

  assert.deepEqual(pets.handoff(pet.instanceId, { x: 1922, y: 500 }), { accepted: false });
});

test('pets on a disconnected monitor are moved to the fallback display', () => {
  const overlays = new FakeOverlays();
  const { pets, registry } = build({ overlays });
  const pet = pets.spawn('cat');

  overlays.emit('display-lost', 1, 3);

  assert.equal(registry.get(pet.instanceId).displayId, 3);
  assert.equal(overlays.sent.at(-1).displayId, 3);
});

test('clearing removes every pet and empties the saved roster', () => {
  const { pets, registry, config, overlays } = build();
  pets.spawn('cat');
  pets.spawn('dog');

  pets.clear();

  assert.equal(registry.size, 0);
  assert.deepEqual(config.get('pets'), []);
  assert.equal(overlays.sent.at(-1).channel, CHANNELS.PET_CLEAR);
});
