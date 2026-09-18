const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RENDERER = path.join(__dirname, '..', '..', 'src', 'renderer', 'js');
const load = (relative) => import(pathToFileURL(path.join(RENDERER, relative)).href);

/**
 * Keeping a screenful of pets from turning into a pile in one corner: which
 * way they set off, and what they do about somebody standing in the way.
 */

function fakePet(overrides = {}) {
  const pet = {
    x: 500,
    y: 600,
    vx: 0,
    vy: 0,
    facing: 1,
    width: 96,
    height: 96,
    surface: 'floor',
    movement: 'ground',
    attention: false,
    exitPending: false,
    justTurned: false,
    state: 'walk',
    face(direction) {
      if (direction > 0) this.facing = 1;
      else if (direction < 0) this.facing = -1;
    },
    animator: { finished: false, play() {} },
    world: {
      width: 1000,
      floorY: 600,
      pets: new Map(),
      settings: { speed: 1, scale: 1 },
      requestExit() {},
    },
    ...overrides,
  };

  pet.world.pets.set(overrides.id ?? 'self', pet);
  return pet;
}

test('a pet near the edge sets off back towards the middle', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = fakePet({ x: 950 });
  const behaviour = new Behaviour(pet);

  let inward = 0;
  for (let i = 0; i < 300; i += 1) {
    pet.x = 950;
    pet.facing = 1; // pointing at the edge
    pet.justTurned = false;
    behaviour.enter('walk');
    if (pet.facing === -1) inward += 1;
  }

  assert.ok(inward > 240, `should mostly head inwards, did so ${inward} times in 300`);
});

test('in open space it mostly carries on the way it was going', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = fakePet({ x: 500 });
  const behaviour = new Behaviour(pet);

  let kept = 0;
  for (let i = 0; i < 300; i += 1) {
    pet.x = 500;
    pet.facing = 1;
    pet.justTurned = false;
    behaviour.enter('walk');
    if (pet.facing === 1) kept += 1;
  }

  assert.ok(kept > 150 && kept < 260, `expected a mild bias, kept its direction ${kept} times`);
});

test('having just turned at the edge, it is not turned straight back', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = fakePet({ x: 950, facing: -1, justTurned: true });
  const behaviour = new Behaviour(pet);
  behaviour.enter('walk');

  assert.equal(pet.facing, -1, 'the turn it just made is respected');
  assert.equal(pet.justTurned, false, 'and the flag is spent');
});

test('a pet does not walk through one standing in front of it', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = fakePet({ x: 400, id: 'walker' });
  const other = fakePet({ x: 480, id: 'blocker' });
  // One world, two pets.
  pet.world.pets.set('blocker', other);
  other.world = pet.world;

  const behaviour = new Behaviour(pet);
  behaviour.enter('walk');
  pet.facing = 1; // straight at the other one

  for (let i = 0; i < 30; i += 1) behaviour.update(1 / 60);

  assert.equal(pet.facing, -1, 'it turns away instead of walking through');
  assert.ok(pet.x < 480, `and stays on its own side, x=${Math.round(pet.x)}`);
});

test('a pet on another surface is not in the way', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = fakePet({ x: 400, id: 'walker' });
  const spider = fakePet({ x: 480, id: 'spider', surface: 'ceiling', movement: 'climber' });
  pet.world.pets.set('spider', spider);
  spider.world = pet.world;

  const behaviour = new Behaviour(pet);
  behaviour.enter('walk');
  pet.facing = 1;

  for (let i = 0; i < 30; i += 1) behaviour.update(1 / 60);

  assert.equal(pet.facing, 1, 'a pet on the ceiling blocks nobody on the floor');
});
