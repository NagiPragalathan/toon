const test = require('node:test');
const assert = require('node:assert/strict');

const { PetRegistry } = require('../../src/main/pets/petRegistry');

test('adds pets with unique ids and reports them per display', () => {
  const registry = new PetRegistry();

  const first = registry.add('cat', 1);
  const second = registry.add('cat', 2);

  assert.notEqual(first.instanceId, second.instanceId);
  assert.equal(registry.size, 2);
  assert.deepEqual(registry.onDisplay(1), [first]);
  assert.deepEqual(registry.onDisplay(2), [second]);
});

test('emits events as pets come and go', () => {
  const registry = new PetRegistry();
  const seen = [];
  registry.on('added', (pet) => seen.push(['added', pet.instanceId]));
  registry.on('removed', (pet) => seen.push(['removed', pet.instanceId]));

  const pet = registry.add('dog', 1);
  registry.remove(pet.instanceId);

  assert.deepEqual(seen, [
    ['added', pet.instanceId],
    ['removed', pet.instanceId],
  ]);
});

test('removing an unknown pet is a no-op', () => {
  const registry = new PetRegistry();
  assert.equal(registry.remove('nobody'), null);
});

test('moving a pet between displays reports the previous one', () => {
  const registry = new PetRegistry();
  const pet = registry.add('cat', 1);

  let reported = null;
  registry.on('moved', (moved, previous) => {
    reported = [moved.displayId, previous];
  });

  registry.move(pet.instanceId, 2);
  assert.deepEqual(reported, [2, 1]);

  // Moving to the display it is already on changes nothing.
  reported = null;
  assert.equal(registry.move(pet.instanceId, 2), null);
  assert.equal(reported, null);
});

test('reassigns every pet from a disconnected monitor', () => {
  const registry = new PetRegistry();
  registry.add('cat', 7);
  registry.add('dog', 7);
  const untouched = registry.add('cat', 1);

  const moved = registry.reassignFrom(7, 1);

  assert.equal(moved.length, 2);
  assert.equal(registry.onDisplay(7).length, 0);
  assert.equal(registry.onDisplay(1).length, 3);
  assert.equal(untouched.displayId, 1);
});

test('clearing removes everything and announces each pet', () => {
  const registry = new PetRegistry();
  registry.add('cat', 1);
  registry.add('dog', 1);

  let removals = 0;
  registry.on('removed', () => {
    removals += 1;
  });

  const cleared = registry.clear();
  assert.equal(cleared.length, 2);
  assert.equal(removals, 2);
  assert.equal(registry.size, 0);
});
