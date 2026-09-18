const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RENDERER = path.join(__dirname, '..', '..', 'src', 'renderer', 'js');
const load = (relative) => import(pathToFileURL(path.join(RENDERER, relative)).href);

/**
 * The spider: a lap of the screen that takes in every corner, and the thread
 * of silk it leaves behind while it does it.
 */

/** A pet without the rendering half of the real one. */
function fakeClimber(overrides = {}) {
  return {
    x: 10,
    y: 200,
    vx: 0,
    vy: 0,
    facing: 1,
    width: 60,
    height: 60,
    surface: 'floor',
    movement: 'climber',
    attention: false,
    face() {},
    animator: { finished: false, play() {} },
    world: {
      width: 300,
      floorY: 200,
      settings: { speed: 1, scale: 1 },
      requestExit() {
        throw new Error('a touring climber must not walk off the screen');
      },
    },
    ...overrides,
  };
}

test('a patrolling climber works its way round every surface', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = fakeClimber();
  const behaviour = new Behaviour(pet);
  behaviour.enter('patrol');

  const visited = new Set([pet.surface]);
  for (let i = 0; i < 4000; i += 1) {
    // It rests between laps; send it round again so one test covers a lap.
    if (behaviour.name !== 'patrol') behaviour.enter('patrol');
    behaviour.update(1 / 60);
    visited.add(pet.surface);
    if (visited.size === 4) break;
  }

  assert.deepEqual(
    [...visited].sort(),
    ['ceiling', 'floor', 'left', 'right'],
    'the spider should reach all four edges, which means all four corners',
  );
  assert.ok(pet.cornerTurns >= 3, `expected at least three corners, turned ${pet.cornerTurns}`);
});

test('no web while it is just walking the edges', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = fakeClimber({ x: 150, y: 150 });
  const behaviour = new Behaviour(pet);
  pet.surface = 'right';
  pet.x = 300;
  behaviour.enter('patrol');

  for (let i = 0; i < 600; i += 1) {
    if (behaviour.name !== 'patrol') behaviour.enter('patrol');
    behaviour.update(1 / 60);
    // A web only belongs to the states that use one, and this is not one.
    if (behaviour.name === 'patrol') {
      assert.ok(!pet.silk, 'a walking spider is not trailing silk behind it');
    }
  }
});

test('a dangling climber goes down the thread and climbs back onto its surface', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = fakeClimber({ x: 150, y: 0 });
  const behaviour = new Behaviour(pet);
  pet.surface = 'ceiling';
  behaviour.enter('dangle');

  assert.equal(pet.silk?.mode, 'hang', 'it hangs from a fixed anchor');
  assert.equal(pet.surface, 'floor', 'and hangs the right way up, whatever it left');

  let lowest = pet.y;
  for (let i = 0; i < 2000 && behaviour.name === 'dangle'; i += 1) {
    behaviour.update(1 / 60);
    lowest = Math.max(lowest, pet.y);
  }

  assert.ok(lowest > 60, `it should have let itself down, reached ${lowest}`);
  assert.ok(lowest < pet.world.floorY, 'but never through the floor');
  assert.equal(pet.surface, 'ceiling', 'and it ends up back where it started');
  // It may set straight off on another lap, which starts a dragged thread -
  // what matters is that it is no longer hanging from the old one.
  assert.notEqual(pet.silk?.mode, 'hang', 'the drop line is reeled in');
});

test('picking a spider up takes the thread away', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = fakeClimber({ x: 150, y: 0 });
  const behaviour = new Behaviour(pet);
  pet.surface = 'ceiling';
  behaviour.enter('dangle');
  assert.ok(pet.silk);

  behaviour.enter('grabbed');
  assert.equal(pet.silk, null);
});
