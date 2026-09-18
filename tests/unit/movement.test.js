const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RENDERER = path.join(__dirname, '..', '..', 'src', 'renderer', 'js');
const load = (relative) => import(pathToFileURL(path.join(RENDERER, relative)).href);

/**
 * Climbing pets are ordinary walking pets whose floor happens to be a wall.
 * These tests pin down the geometry that makes that work.
 */

test('walking forward off each surface leads round the screen', async () => {
  const { nextSurface } = await load('pet/surfaces.js');

  assert.equal(nextSurface('floor', 1), 'right');
  assert.equal(nextSurface('right', 1), 'ceiling');
  assert.equal(nextSurface('ceiling', 1), 'left');
  assert.equal(nextSurface('left', 1), 'floor');
});

test('walking backwards goes round the other way', async () => {
  const { nextSurface } = await load('pet/surfaces.js');

  assert.equal(nextSurface('floor', -1), 'left');
  assert.equal(nextSurface('left', -1), 'ceiling');
  assert.equal(nextSurface('ceiling', -1), 'right');
  assert.equal(nextSurface('right', -1), 'floor');
});

test('the end of a surface is found in the direction the pet is walking', async () => {
  const { pastEnd } = await load('pet/surfaces.js');
  const world = { width: 1000, floorY: 600 };

  // Forward up the right-hand wall means y falling to zero, not rising to the
  // floor - reading this off `facing` alone stranded climbers above the screen.
  assert.equal(pastEnd({ surface: 'right', x: 1000, y: 0, facing: 1 }, world), true);
  assert.equal(pastEnd({ surface: 'right', x: 1000, y: 300, facing: 1 }, world), false);
  assert.equal(pastEnd({ surface: 'right', x: 1000, y: 600, facing: -1 }, world), true);

  // Forward along the ceiling means x falling to zero.
  assert.equal(pastEnd({ surface: 'ceiling', x: 0, y: 0, facing: 1 }, world), true);
  assert.equal(pastEnd({ surface: 'ceiling', x: 500, y: 0, facing: 1 }, world), false);

  // And the two that do count upwards still work.
  assert.equal(pastEnd({ surface: 'floor', x: 1000, y: 600, facing: 1 }, world), true);
  assert.equal(pastEnd({ surface: 'left', x: 0, y: 600, facing: 1 }, world), true);
});

test('each surface pins the coordinate it owns', async () => {
  const { stickToSurface } = await load('pet/surfaces.js');
  const world = { width: 1600, floorY: 900 };

  const onCeiling = { surface: 'ceiling', x: 400, y: 123 };
  stickToSurface(onCeiling, world);
  assert.equal(onCeiling.y, 0);
  assert.equal(onCeiling.x, 400, 'the free coordinate must be left alone');

  const onLeft = { surface: 'left', x: 55, y: 400 };
  stickToSurface(onLeft, world);
  assert.equal(onLeft.x, 0);

  const onRight = { surface: 'right', x: 55, y: 400 };
  stickToSurface(onRight, world);
  assert.equal(onRight.x, 1600);

  const onFloor = { surface: 'floor', x: 55, y: 400 };
  stickToSurface(onFloor, world);
  assert.equal(onFloor.y, 900);
});

test('forward on a wall means up, and along the ceiling means left', async () => {
  const { SURFACES } = await load('pet/surfaces.js');

  // y grows downwards, so "up the right-hand wall" is a negative y step.
  assert.deepEqual(SURFACES.right.tangent, [0, -1]);
  assert.deepEqual(SURFACES.left.tangent, [0, 1]);
  assert.deepEqual(SURFACES.ceiling.tangent, [-1, 0]);
  assert.deepEqual(SURFACES.floor.tangent, [1, 0]);
});

test('a thrown pet bounces off the side of the screen instead of leaving it', async () => {
  const { applyBallistics } = await load('pet/physics.js');
  const bounds = { width: 1000, floorY: 600 };
  const pet = { x: 980, y: 300, vx: 900, vy: 0, width: 96, facing: 1, face(d) { this.facing = d > 0 ? 1 : -1; } };

  for (let i = 0; i < 10; i += 1) applyBallistics(pet, 1 / 60, bounds);

  assert.ok(pet.x <= bounds.width, 'should never pass the right-hand edge');
  assert.ok(pet.vx < 0, 'should be travelling back towards the middle');
});

test('a pet thrown upwards is pushed back down by the ceiling', async () => {
  const { applyBallistics } = await load('pet/physics.js');
  const bounds = { width: 1000, floorY: 600 };
  const pet = { x: 500, y: 60, vx: 0, vy: -1200, width: 96, facing: 1, face() {} };

  for (let i = 0; i < 10; i += 1) applyBallistics(pet, 1 / 60, bounds);

  assert.ok(pet.y >= 0, 'should not go above the top of the screen');
  assert.ok(pet.vy > 0, 'should be coming back down');
});

test('a flying pet catches itself instead of hitting the floor', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = {
    x: 300,
    y: 50,
    vx: 0,
    vy: 0,
    facing: 1,
    width: 96,
    movement: 'flyer',
    surface: 'floor',
    face() {},
    animator: { finished: false, play() {} },
    world: { width: 1000, floorY: 800, settings: { speed: 1, scale: 1 }, requestExit() {} },
  };

  const behaviour = new Behaviour(pet);
  assert.equal(behaviour.name, 'fall');

  for (let i = 0; i < 60 && behaviour.name === 'fall'; i += 1) behaviour.update(1 / 60);

  assert.equal(behaviour.name, 'hover', 'a flyer recovers into a hover');
  assert.ok(pet.y < pet.world.floorY, 'and never reaches the floor');
});
