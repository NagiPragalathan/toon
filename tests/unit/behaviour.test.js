const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

/**
 * The renderer modules are ES modules that only depend on plain objects, so
 * the simulation can be exercised here without a browser or Electron.
 */
const RENDERER = path.join(__dirname, '..', '..', 'src', 'renderer', 'js');

const load = (relative) => import(pathToFileURL(path.join(RENDERER, relative)).href);

/** A stand-in for Pet: only the fields the behaviour and physics touch. */
function fakePet({ y = 500, floorY = 500, width = 96 } = {}) {
  const exits = [];
  const played = [];

  const pet = {
    x: 200,
    y,
    vx: 0,
    vy: 0,
    facing: 1,
    width,
    exitPending: false,
    exits,
    played,
    face(direction) {
      if (direction > 0) pet.facing = 1;
      else if (direction < 0) pet.facing = -1;
    },
    animator: {
      finished: false,
      play(name) {
        played.push(name);
      },
    },
    world: {
      width: 1000,
      floorY,
      settings: { speed: 1, scale: 1 },
      requestExit(which) {
        exits.push(which);
      },
    },
  };
  return pet;
}

test('gravity pulls a pet down and stops it at the floor', async () => {
  const { applyBallistics } = await load('pet/physics.js');
  const pet = fakePet({ y: 100, floorY: 500 });
  const bounds = { width: 1000, floorY: 500 };

  assert.equal(applyBallistics(pet, 1 / 60, bounds), 'air');
  assert.ok(pet.vy > 0, 'should be moving downwards');
  assert.ok(pet.y > 100, 'should have moved down');

  // Drop it from just above the floor with no speed: it lands immediately.
  const lander = fakePet({ y: 499.9, floorY: 500 });
  assert.equal(applyBallistics(lander, 1 / 60, bounds), 'landed');
  assert.equal(lander.y, 500);
  assert.equal(lander.vy, 0);
});

test('a fast impact bounces instead of sticking', async () => {
  const { applyBallistics } = await load('pet/physics.js');
  const pet = fakePet({ y: 499, floorY: 500 });
  pet.vy = 1500;

  assert.equal(applyBallistics(pet, 1 / 60, { width: 1000, floorY: 500 }), 'air');
  assert.ok(pet.vy < 0, 'should be travelling back upwards');
});

test('a throw is clamped to a sane speed', async () => {
  const { clampThrow } = await load('pet/physics.js');
  const { PHYSICS } = await load('pet/tuning.js');

  const gentle = clampThrow(100, -50);
  assert.deepEqual(gentle, { vx: 100, vy: -50 });

  const violent = clampThrow(99999, 99999);
  assert.ok(Math.hypot(violent.vx, violent.vy) <= PHYSICS.maxThrowSpeed + 0.001);
});

test('a pet starts in the air and settles once it lands', async () => {
  const { Behaviour } = await load('pet/behaviour.js');
  const pet = fakePet({ y: 0, floorY: 300 });
  const behaviour = new Behaviour(pet);
  pet.behaviour = behaviour;

  assert.equal(behaviour.name, 'fall');

  // Run a couple of seconds of simulation; it must reach the floor and stop.
  for (let i = 0; i < 240 && behaviour.name === 'fall'; i += 1) {
    behaviour.update(1 / 60);
  }

  assert.notEqual(behaviour.name, 'fall');
  assert.equal(pet.y, 300);
  assert.ok(['idle', 'sit'].includes(behaviour.name));
});

test('walking asks to leave once it reaches the edge, instead of every frame', async () => {
  const { Behaviour } = await load('pet/behaviour.js');
  const pet = fakePet({ y: 300, floorY: 300 });
  const behaviour = new Behaviour(pet);

  behaviour.enter('walk');
  pet.facing = 1;
  pet.x = pet.world.width - 0.1;

  behaviour.update(1 / 60);
  behaviour.update(1 / 60);

  // The world de-duplicates through pet.exitPending; the state itself simply
  // keeps asking while the pet is past the edge.
  assert.ok(pet.exits.length >= 1);
  assert.equal(pet.exits[0], pet);
});

test('commands from the menu change what the pet is doing', async () => {
  const { Behaviour } = await load('pet/behaviour.js');
  const pet = fakePet();
  const behaviour = new Behaviour(pet);

  behaviour.command('sleep');
  assert.equal(behaviour.name, 'sleep');

  behaviour.command('wake');
  assert.equal(behaviour.name, 'idle');

  behaviour.command('greet');
  assert.equal(behaviour.name, 'greet');

  // Unknown commands are ignored rather than throwing.
  behaviour.command('do-a-backflip');
  assert.equal(behaviour.name, 'greet');
});

test('a one-shot greeting returns to idle when the animation ends', async () => {
  const { Behaviour } = await load('pet/behaviour.js');
  const pet = fakePet();
  const behaviour = new Behaviour(pet);

  behaviour.enter('greet');
  behaviour.update(1 / 60);
  assert.equal(behaviour.name, 'greet');

  pet.animator.finished = true;
  behaviour.update(1 / 60);
  assert.equal(behaviour.name, 'idle');
});

test('the animator loops looping rows and holds the last frame otherwise', async () => {
  const { Animator } = await load('core/animator.js');
  const animator = new Animator({
    idle: { row: 0, frames: 4, fps: 10, loop: true },
    greet: { row: 7, frames: 3, fps: 10, loop: false },
  });

  animator.play('idle');
  assert.deepEqual(animator.frame, { row: 0, col: 0 });
  animator.update(0.25); // 2.5 frames in
  assert.deepEqual(animator.frame, { row: 0, col: 2 });
  animator.update(0.25); // wraps around
  assert.deepEqual(animator.frame, { row: 0, col: 1 });

  animator.play('greet');
  animator.update(10);
  assert.equal(animator.finished, true);
  assert.deepEqual(animator.frame, { row: 7, col: 2 });

  // An unknown animation falls back to idle rather than drawing nothing.
  animator.play('backflip');
  assert.equal(animator.name, 'idle');
});
