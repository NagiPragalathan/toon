const test = require('node:test');
const assert = require('node:assert/strict');

const { normaliseManifest, ManifestError } = require('../../src/main/pets/petManifest');
const { ANIMATION_ORDER, SHEET_FORMAT } = require('../../src/shared/animations');

test('fills in every animation from the shared contract', () => {
  const manifest = normaliseManifest({}, 'cat');

  assert.equal(manifest.id, 'cat');
  assert.equal(manifest.name, 'Cat');
  assert.equal(manifest.sheet, 'sprite.png');
  assert.deepEqual(Object.keys(manifest.animations), [...ANIMATION_ORDER]);

  for (const [index, name] of ANIMATION_ORDER.entries()) {
    assert.equal(manifest.animations[name].row, index, `${name} should default to row ${index}`);
  }
});

test('keeps the author overrides it is given', () => {
  const manifest = normaliseManifest(
    {
      id: 'space-fox',
      name: 'Space Fox',
      sheet: 'fox.png',
      scale: 1.5,
      animations: { walk: { frames: 6, fps: 12, loop: false } },
    },
    'ignored',
  );

  assert.equal(manifest.id, 'space-fox');
  assert.equal(manifest.name, 'Space Fox');
  assert.equal(manifest.sheet, 'fox.png');
  assert.equal(manifest.scale, 1.5);
  assert.equal(manifest.animations.walk.frames, 6);
  assert.equal(manifest.animations.walk.fps, 12);
  assert.equal(manifest.animations.walk.loop, false);
});

test('falls back to the folder name when no id is given', () => {
  assert.equal(normaliseManifest({ name: 'Blue Dog' }, 'blue-dog').id, 'blue-dog');
});

test('clamps values that would break rendering', () => {
  const manifest = normaliseManifest(
    {
      scale: 99,
      anchor: { x: -3, y: 5 },
      hitbox: { width: 0, height: 100 },
      animations: {
        idle: { frames: 999, fps: 0, row: 50 },
      },
    },
    'cat',
  );

  assert.equal(manifest.scale, 4);
  assert.equal(manifest.anchor.x, 0);
  assert.equal(manifest.anchor.y, 1);
  assert.equal(manifest.hitbox.width, 0.05);
  assert.equal(manifest.hitbox.height, 1);
  // Frames can never exceed the number of columns in the grid.
  assert.equal(manifest.animations.idle.frames, SHEET_FORMAT.columns);
  assert.equal(manifest.animations.idle.fps, 0.5);
  assert.equal(manifest.animations.idle.row, SHEET_FORMAT.rows - 1);
});

test('rejects manifests that cannot be used', () => {
  assert.throws(() => normaliseManifest(null, 'cat'), ManifestError);
  assert.throws(() => normaliseManifest([], 'cat'), ManifestError);
  assert.throws(() => normaliseManifest({ id: 'bad id!' }, 'cat'), ManifestError);
});

test('refuses a sheet path that points outside the pack', () => {
  assert.throws(() => normaliseManifest({ sheet: '../../secrets.png' }, 'cat'), ManifestError);
  assert.throws(() => normaliseManifest({ sheet: '/etc/passwd' }, 'cat'), ManifestError);
});
