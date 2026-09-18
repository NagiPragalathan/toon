const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { resolveInside } = require('../../src/main/util/safePath');

const ROOT = path.resolve('/packs/cat');

test('resolves a plain file inside the root', () => {
  assert.equal(resolveInside(ROOT, 'sprite.png'), path.join(ROOT, 'sprite.png'));
});

test('treats a leading separator as relative to the root', () => {
  // URL pathnames always start with "/" - that must not mean the drive root.
  assert.equal(resolveInside(ROOT, '/sprite.png'), path.join(ROOT, 'sprite.png'));
});

test('allows nested files', () => {
  assert.equal(resolveInside(ROOT, '/frames/idle.png'), path.join(ROOT, 'frames', 'idle.png'));
});

test('refuses paths that escape the root', () => {
  assert.equal(resolveInside(ROOT, '../dog/sprite.png'), null);
  assert.equal(resolveInside(ROOT, '/../../etc/passwd'), null);
  assert.equal(resolveInside(ROOT, 'frames/../../../secret.txt'), null);
});

test('does not treat a sibling folder with a shared prefix as inside', () => {
  // /packs/cat must not match /packs/cat-evil
  assert.equal(resolveInside(ROOT, '../cat-evil/sprite.png'), null);
});
