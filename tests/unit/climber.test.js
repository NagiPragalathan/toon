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

test('it pays out a thread while it is off the floor, and drops it on landing', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = fakeClimber({ x: 300, y: 150 });
  const behaviour = new Behaviour(pet);
  // The constructor starts every pet falling, which lands it on the floor.
  pet.surface = 'right';
  behaviour.enter('patrol');

  behaviour.update(1 / 60);
  assert.equal(pet.silk?.mode, 'drag', 'a climber on a wall trails silk');
  assert.ok(pet.silk.points.length >= 1);

  // Off the tour and back on the floor, there is nothing to hang from.
  behaviour.enter('walk');
  pet.surface = 'floor';
  pet.x = 150;
  pet.y = pet.world.floorY;
  behaviour.update(1 / 60);
  assert.equal(pet.silk, null, 'the thread is dropped once it is walking the floor');
});

test('the thread is trimmed instead of stretching across the screen', async () => {
  const { trailSilk, silkPath } = await load('pet/silk.js');

  const pet = fakeClimber({ surface: 'ceiling', x: 0, y: 0 });
  trailSilk(pet);

  // Walk it a long way along the ceiling, one step at a time.
  for (let x = 0; x <= 2000; x += 20) {
    pet.x = x;
    trailSilk(pet);
  }

  const path = silkPath(pet);
  let length = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    length += Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y);
  }

  assert.ok(length <= 261, `the drawn thread should stay short, was ${length}`);
  assert.ok(length > 200, 'but it should still be a visible trail');
});

test('turning a corner pins the thread to it', async () => {
  const { trailSilk, anchorSilkAt, silkPath } = await load('pet/silk.js');

  const pet = fakeClimber({ surface: 'floor', x: 100, y: 200 });
  trailSilk(pet);
  pet.x = 300;
  trailSilk(pet);

  // Round the bottom-right corner and up the wall.
  anchorSilkAt(pet, 300, 200);
  pet.surface = 'right';
  pet.y = 120;
  trailSilk(pet);

  const path = silkPath(pet);
  assert.ok(
    path.some((point) => Math.round(point.x) === 300 && Math.round(point.y) === 200),
    'the corner itself should be one of the points, so the thread follows the edges',
  );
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
