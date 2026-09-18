const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RENDERER = path.join(__dirname, '..', '..', 'src', 'renderer', 'js');
const load = (relative) => import(pathToFileURL(path.join(RENDERER, relative)).href);

/** A stand-in for Pet with only what the fight touches. */
function fakeFighter(instanceId, x, world) {
  const played = [];
  const pet = {
    instanceId,
    x,
    y: world.floorY,
    vx: 0,
    vy: 0,
    facing: 1,
    width: 96,
    movement: 'ground',
    surface: 'floor',
    frozen: false,
    state: 'idle',
    played,
    squashed: 0,
    world,
    face(direction) {
      if (direction > 0) pet.facing = 1;
      else if (direction < 0) pet.facing = -1;
    },
    squash(amount) {
      pet.squashed += amount;
    },
    animator: {
      play(name) {
        played.push(name);
      },
    },
    behaviour: {
      entered: [],
      enter(name) {
        this.entered.push(name);
      },
    },
  };
  return pet;
}

function fakeWorld() {
  return {
    width: 1200,
    floorY: 700,
    settings: { speed: 1, scale: 1 },
    pets: new Map(),
  };
}

function setUp({ gap = 600 } = {}) {
  const world = fakeWorld();
  const a = fakeFighter('a', 300, world);
  const b = fakeFighter('b', 300 + gap, world);
  world.pets.set('a', a);
  world.pets.set('b', b);
  return { world, a, b };
}

/** Run the fight for `seconds`, in 1/60 steps, and say whether it is still on. */
function run(fight, seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) {
    if (!fight.update(1 / 60)) return false;
  }
  return true;
}

test('both pets are taken over for the duration of the fight', async () => {
  const { Fight } = await load('pet/fight.js');
  const { world, a, b } = setUp();

  const fight = new Fight(a, b, world);
  assert.equal(a.frozen, true);
  assert.equal(b.frozen, true);

  fight.end();
  assert.equal(a.frozen, false);
  assert.equal(b.frozen, false);
});

test('they walk towards each other and square up', async () => {
  const { Fight } = await load('pet/fight.js');
  const { world, a, b } = setUp({ gap: 600 });

  const fight = new Fight(a, b, world);
  const startingGap = fight.gap;
  run(fight, 2);

  assert.ok(fight.gap < startingGap, 'the gap should be closing');
  assert.equal(a.facing, 1, 'the left-hand pet faces right');
  assert.equal(b.facing, -1, 'the right-hand pet faces left');
});

test('hits land, and each one knocks the other back', async () => {
  const { Fight } = await load('pet/fight.js');
  const { world, a, b } = setUp({ gap: 200 });

  const fight = new Fight(a, b, world);
  run(fight, 4);

  assert.ok(fight.round > 0, 'at least one hit should have landed');
  const hurt = a.played.includes('hurt') || b.played.includes('hurt');
  assert.ok(hurt, 'the pet being hit plays the hurt animation');
  assert.ok(a.squashed > 0 || b.squashed > 0, 'and gets squashed');
});

test('the fight ends by itself and hands the pets back', async () => {
  const { Fight } = await load('pet/fight.js');
  const { world, a, b } = setUp({ gap: 160 });

  const fight = new Fight(a, b, world);
  const stillGoing = run(fight, 40);

  assert.equal(stillGoing, false, 'it should have finished within 40 seconds');
  assert.equal(a.frozen, false);
  assert.equal(b.frozen, false);
  assert.ok(a.behaviour.entered.includes('idle') || b.behaviour.entered.includes('idle'));
});

test('picking a fighter up calls the fight off', async () => {
  const { Fight } = await load('pet/fight.js');
  const { world, a, b } = setUp();

  const fight = new Fight(a, b, world);
  run(fight, 0.5);

  a.state = 'grabbed';
  assert.equal(fight.update(1 / 60), false);
  assert.equal(a.frozen, false);
  assert.equal(b.frozen, false);
});

test('sending a fighter away calls the fight off', async () => {
  const { Fight } = await load('pet/fight.js');
  const { world, a, b } = setUp();

  const fight = new Fight(a, b, world);
  run(fight, 0.5);

  world.pets.delete('b');
  assert.equal(fight.update(1 / 60), false);
  assert.equal(a.frozen, false);
});
