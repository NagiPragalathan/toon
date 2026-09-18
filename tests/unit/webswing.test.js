const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RENDERER = path.join(__dirname, '..', '..', 'src', 'renderer', 'js');
const load = (relative) => import(pathToFileURL(path.join(RENDERER, relative)).href);

/**
 * The rope, and swinging on it: the spider jumps, shoots a web at something
 * above it, swings, lets go at the top of the arc and does it again.
 */

function fakeSpider(overrides = {}) {
  return {
    x: 1600,
    y: 500,
    vx: 0,
    vy: 0,
    facing: 1,
    width: 64,
    height: 64,
    bank: 0,
    surface: 'right',
    movement: 'climber',
    attention: false,
    webSwings: 0,
    face(direction) {
      if (direction > 0) this.facing = 1;
      else if (direction < 0) this.facing = -1;
    },
    animator: { finished: false, play() {} },
    world: {
      width: 1600,
      floorY: 900,
      settings: { speed: 1, scale: 1 },
      requestExit() {},
    },
    ...overrides,
  };
}

/** Put the spider on a wall: the Behaviour constructor starts it falling. */
function spiderOnWall() {
  const pet = fakeSpider();
  return pet;
}

test('a slack rope sags instead of hanging straight', async () => {
  const { Rope } = await load('pet/rope.js');

  const anchor = { x: 0, y: 0 };
  const tip = { x: 200, y: 0 };
  // 300 px of rope between two points 200 px apart: 100 px of slack.
  const rope = new Rope(anchor, tip, 300);

  for (let i = 0; i < 90; i += 1) rope.update(1 / 60, anchor, tip);

  const middle = rope.points[Math.floor(rope.points.length / 2)];
  assert.ok(middle.y > 40, `the middle should hang below the ends, it is at ${middle.y}`);
  assert.ok(middle.y < 300, 'but not below the rope it has');
});

test('a rope does not stretch', async () => {
  const { Rope } = await load('pet/rope.js');

  const anchor = { x: 0, y: 0 };
  const tip = { x: 0, y: 400 };
  const rope = new Rope(anchor, tip, 400);

  // Whip the far end about; the segments must keep their length.
  for (let i = 0; i < 120; i += 1) {
    tip.x = Math.sin(i / 6) * 300;
    rope.update(1 / 60, anchor, tip);
  }

  const rest = rope.segmentLength;
  for (let i = 0; i < rope.points.length - 1; i += 1) {
    const a = rope.points[i];
    const b = rope.points[i + 1];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    assert.ok(
      length < rest * 1.6,
      `segment ${i} stretched to ${Math.round(length)} from a rest length of ${Math.round(rest)}`,
    );
  }
});

test('the spider jumps, webs, swings and gets somewhere', async () => {
  const { Behaviour } = await load('pet/behaviour.js');
  const { updateSilk } = await load('pet/silk.js');

  const pet = spiderOnWall();
  const behaviour = new Behaviour(pet);
  pet.surface = 'right';
  pet.x = 1600;
  pet.y = 500;
  behaviour.enter('leap');

  const startX = pet.x;
  const seen = new Set();
  let swungWhileHanging = false;
  let lowest = 0;

  for (let i = 0; i < 8 * 60; i += 1) {
    behaviour.update(1 / 60);
    if (pet.silk) updateSilk(pet, 1 / 60);
    seen.add(behaviour.name);
    lowest = Math.max(lowest, pet.y);

    if (behaviour.name === 'swing') {
      assert.equal(pet.silk?.mode, 'hang', 'a swing hangs from a web');
      if (Math.abs(pet.bank) > 0.2) swungWhileHanging = true;
    }
  }

  assert.ok(seen.has('swing'), 'it should have found something to swing from');
  assert.ok(swungWhileHanging, 'and hung along its rope rather than bolt upright');
  assert.ok(startX - pet.x > 400, `it should travel across the screen, it moved ${Math.round(startX - pet.x)}px`);
  assert.ok(lowest <= pet.world.floorY, 'and never swing through the floor');
  assert.ok(['left', 'floor', 'ceiling', 'right'].includes(pet.surface), 'and end up on a surface');
});

test('letting go of a web keeps the speed the swing built up', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = spiderOnWall();
  const behaviour = new Behaviour(pet);
  pet.surface = 'right';
  pet.x = 1600;
  pet.y = 500;
  behaviour.enter('leap');

  let fastestSwing = 0;
  let speedAfterRelease = null;

  for (let i = 0; i < 8 * 60; i += 1) {
    const wasSwinging = behaviour.name === 'swing';
    const before = Math.hypot(pet.vx, pet.vy);
    behaviour.update(1 / 60);

    if (wasSwinging) fastestSwing = Math.max(fastestSwing, before);
    if (wasSwinging && behaviour.name === 'leap' && speedAfterRelease === null) {
      speedAfterRelease = Math.hypot(pet.vx, pet.vy);
    }
  }

  assert.ok(speedAfterRelease !== null, 'it should let go of the web at some point');
  assert.ok(
    speedAfterRelease > 300,
    `the release should carry its momentum, it was ${Math.round(speedAfterRelease)}px/s`,
  );
  assert.ok(fastestSwing > 300, 'and pumping should build the swing up');
});

test('grabbing a swinging spider cuts the web', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = spiderOnWall();
  const behaviour = new Behaviour(pet);
  pet.surface = 'right';
  behaviour.enter('leap');

  for (let i = 0; i < 300 && behaviour.name !== 'swing'; i += 1) behaviour.update(1 / 60);
  assert.equal(behaviour.name, 'swing');

  behaviour.enter('grabbed');
  assert.equal(pet.silk, null);
});
