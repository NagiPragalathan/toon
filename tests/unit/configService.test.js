const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { ConfigService } = require('../../src/main/config/configService');
const { DEFAULT_SETTINGS } = require('../../src/main/config/defaults');

/** A settings file in a throwaway directory, so no real user data is touched. */
function tempSettingsFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'toon-test-'));
  return path.join(dir, 'settings.json');
}

test('starts from the defaults when there is no settings file', () => {
  const config = new ConfigService({ file: tempSettingsFile() });
  assert.deepEqual(config.load(), DEFAULT_SETTINGS);
});

test('reads a stored file and keeps unknown-free defaults for missing keys', () => {
  const file = tempSettingsFile();
  fs.writeFileSync(file, JSON.stringify({ scale: 1.5, pets: ['dog'] }));

  const settings = new ConfigService({ file }).load();

  assert.equal(settings.scale, 1.5);
  assert.deepEqual(settings.pets, ['dog']);
  assert.equal(settings.speed, DEFAULT_SETTINGS.speed);
});

test('survives a corrupt settings file', () => {
  const file = tempSettingsFile();
  fs.writeFileSync(file, '{ this is not json');

  // A hand-edited file must not stop the app from starting.
  assert.deepEqual(new ConfigService({ file }).load(), DEFAULT_SETTINGS);
});

test('clamps values that would make pets unusable', () => {
  const file = tempSettingsFile();
  fs.writeFileSync(file, JSON.stringify({ scale: 99, speed: -4, pets: ['cat', 7, null] }));

  const settings = new ConfigService({ file }).load();

  assert.equal(settings.scale, 3);
  assert.equal(settings.speed, DEFAULT_SETTINGS.speed);
  assert.deepEqual(settings.pets, ['cat']);
});

test('writes changes to disk and announces them', () => {
  const file = tempSettingsFile();
  const config = new ConfigService({ file });
  config.load();

  let announced = null;
  config.on('change', (settings) => {
    announced = settings;
  });

  config.set({ scale: 1, paused: true });
  config.flush();

  const stored = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(stored.scale, 1);
  assert.equal(stored.paused, true);
  assert.equal(announced.paused, true);
});

test('environment variables override the stored file for one run', (t) => {
  const file = tempSettingsFile();
  fs.writeFileSync(file, JSON.stringify({ scale: 0.5, pets: ['cat'] }));

  process.env.TOON_SCALE = '2';
  process.env.TOON_PETS = 'dog, cat';
  t.after(() => {
    delete process.env.TOON_SCALE;
    delete process.env.TOON_PETS;
  });

  const settings = new ConfigService({ file }).load();

  assert.equal(settings.scale, 2);
  assert.deepEqual(settings.pets, ['dog', 'cat']);
});
