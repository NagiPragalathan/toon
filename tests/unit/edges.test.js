const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RENDERER = path.join(__dirname, '..', '..', 'src', 'renderer', 'js');
const load = (relative) => import(pathToFileURL(path.join(RENDERER, relative)).href);

/**
 * What a pet does when it runs out of floor. The position of a pet is the
 * point it stands on, so walking to the very edge leaves half of it hanging
 * off the screen - which looks like a pet trying to escape.
 */

function fakePet(overrides = {}) {
  return {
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
    face(direction) {
      if (direction > 0) this.facing = 1;
      else if (direction < 0) this.facing = -1;
    },
    animator: { finished: false, play() {} },
    world: {
      width: 1000,
      floorY: 600,
      settings: { speed: 1, scale: 1, crossDisplays: true },
      requested: 0,
      requestExit() {
        this.requested += 1;
      },
    },
    ...overrides,
  };
}

test('a pet stops half its own width short of the edge', async () => {
  const { pastEnd, edgeMargin } = await load('pet/surfaces.js');
  const pet = fakePet();
  const world = pet.world;

  assert.equal(edgeMargin(pet), 48, 'half of a 96 px pet');
  assert.equal(pastEnd({ ...pet, x: 900 }, world), false);
  assert.equal(pastEnd({ ...pet, x: 953 }, world), true, 'the far edge is width - margin');
  assert.equal(pastEnd({ ...pet, x: 40, facing: -1 }, world), true, 'and the near edge is the margin');
});

test('walking into the edge stops there, asks about the next monitor, and waits', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = fakePet({ x: 940 });
  const behaviour = new Behaviour(pet);
  behaviour.enter('walk');
  pet.facing = 1;

  for (let i = 0; i < 120 && behaviour.name === 'walk'; i += 1) behaviour.update(1 / 60);

  assert.equal(behaviour.name, 'edge', 'it should stand at the edge, not walk through it');
  assert.equal(pet.world.requested, 1, 'and ask whether there is a monitor next door');
  assert.ok(pet.x <= pet.world.width - 48, `it stays on screen, x=${Math.round(pet.x)}`);
  assert.equal(pet.vx, 0, 'standing still while it waits');
  assert.equal(pet.facing, 1, 'still facing the edge while the answer is pending');
});

test('once the answer comes back it has a look, then turns round and walks off', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = fakePet({ x: 940 });
  const behaviour = new Behaviour(pet);
  behaviour.enter('walk');
  pet.facing = 1;

  for (let i = 0; i < 120 && behaviour.name === 'walk'; i += 1) behaviour.update(1 / 60);
  assert.equal(behaviour.name, 'edge');

  // The main process is still deciding: it must not turn round yet.
  pet.exitPending = true;
  for (let i = 0; i < 120; i += 1) behaviour.update(1 / 60);
  assert.equal(behaviour.name, 'edge');
  assert.equal(pet.facing, 1);

  // Refused: stay here.
  pet.exitPending = false;
  for (let i = 0; i < 180 && behaviour.name === 'edge'; i += 1) behaviour.update(1 / 60);

  assert.notEqual(behaviour.name, 'edge', 'it gets going again');
  assert.equal(pet.facing, -1, 'having turned back towards the middle');
});

test('a flyer peels away from the edge instead of pressing against it', async () => {
  const { Behaviour } = await load('pet/behaviour.js');

  const pet = fakePet({ movement: 'flyer', x: 990, y: 120, width: 80, height: 80 });
  const behaviour = new Behaviour(pet);
  behaviour.enter('hover');

  let worst = 0;
  for (let i = 0; i < 240; i += 1) {
    behaviour.update(1 / 60);
    worst = Math.max(worst, pet.x);
  }

  assert.ok(worst <= pet.world.width - 40, `it should stay inside, reached x=${Math.round(worst)}`);
  assert.ok(pet.y >= 0, 'and not leave through the top');
});
