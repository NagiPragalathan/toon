const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const {
  ANIMATION_ORDER,
  ANIMATION_DEFAULTS,
  ANIMATION_DESCRIPTIONS,
  SHEET_FORMAT,
} = require('../../src/shared/animations');
const { CHANNELS } = require('../../src/main/ipc/channels');
const { PHYSICS } = require('../../src/shared/constants');

const ROOT = path.join(__dirname, '..', '..');

/**
 * These tests guard the places where the same fact is written down twice
 * because the two halves of the app cannot import from each other.
 */

test('the sheet format matches the animation list', () => {
  assert.equal(SHEET_FORMAT.rows, ANIMATION_ORDER.length);
  assert.equal(SHEET_FORMAT.width, SHEET_FORMAT.columns * SHEET_FORMAT.frameWidth);
  assert.equal(SHEET_FORMAT.height, SHEET_FORMAT.rows * SHEET_FORMAT.frameHeight);
});

test('every animation has defaults, a description and a unique row', () => {
  const rows = new Set();
  for (const [index, name] of ANIMATION_ORDER.entries()) {
    const defaults = ANIMATION_DEFAULTS[name];
    assert.ok(defaults, `${name} has no defaults`);
    assert.ok(ANIMATION_DESCRIPTIONS[name], `${name} has no description`);
    assert.equal(defaults.row, index, `${name} must live on row ${index}`);
    assert.ok(defaults.frames >= 1 && defaults.frames <= SHEET_FORMAT.columns);
    assert.ok(defaults.fps > 0);
    assert.ok(!rows.has(defaults.row));
    rows.add(defaults.row);
  }
});

test('the sandboxed preloads use exactly the channels the main process registers', () => {
  // Preload scripts cannot require shared code, so they repeat the channel
  // names as literals. If one side is renamed, this test fails.
  const sources = ['preload.js', 'panelPreload.js', 'creatorPreload.js']
    .map((file) => fs.readFileSync(path.join(ROOT, 'src', 'preload', file), 'utf8'))
    .join(' ');

  for (const channel of Object.values(CHANNELS)) {
    assert.ok(
      sources.includes(`'${channel}'`),
      `no preload script mentions the "${channel}" channel`,
    );
  }
});

test('the creator window loads the shared tool scripts, and they exist', () => {
  // Both are served to the creator over app://toon/tools/..., so a rename here
  // breaks the window silently in a packaged build.
  const page = fs.readFileSync(
    path.join(ROOT, 'src', 'renderer', 'creator', 'index.html'),
    'utf8',
  );

  for (const script of ['/tools/lib/prompt-data.js', '/tools/lib/grid-tidy.js']) {
    assert.ok(page.includes(`src="${script}"`), `the creator does not load ${script}`);
    assert.ok(fs.existsSync(path.join(ROOT, script.slice(1))), `${script} is missing`);
  }
});

test('the prompt tools describe the same sheet the app reads', () => {
  // tools/lib/prompt-data.js is loaded by a browser as a plain script, so it
  // cannot import the animation contract and keeps its own copy.
  const prompt = require('../../tools/lib/prompt-data');

  assert.equal(prompt.SHEET.columns, SHEET_FORMAT.columns);
  assert.equal(prompt.SHEET.rows, SHEET_FORMAT.rows);
  assert.equal(prompt.SHEET.frameSize, SHEET_FORMAT.frameWidth);
  assert.equal(prompt.SHEET.width, SHEET_FORMAT.width);
  assert.equal(prompt.SHEET.height, SHEET_FORMAT.height);

  assert.deepEqual(
    prompt.ROWS.map((row) => row.name),
    [...ANIMATION_ORDER],
    'the prompt rows are in a different order from the sheet',
  );

  for (const row of prompt.ROWS) {
    assert.equal(
      row.frames,
      ANIMATION_DEFAULTS[row.name].frames,
      `the prompt asks for the wrong number of ${row.name} frames`,
    );
  }

  // Every character kind has to describe every row, or the prompt would ask
  // for a blank one.
  for (const id of prompt.KIND_IDS) {
    for (const name of ANIMATION_ORDER) {
      assert.ok(prompt.KINDS[id].rows[name], `kind "${id}" does not describe the ${name} row`);
    }
  }
});

test('a generated prompt mentions the grid and every row', () => {
  const prompt = require('../../tools/lib/prompt-data');
  const text = prompt.buildPrompt({ subject: 'a tiny red dragon', kind: 'creature' });

  assert.match(text, /1024 x 1280 pixels/);
  assert.match(text, /8 columns x 10 rows/);
  assert.match(text, /a tiny red dragon/);
  for (const name of ANIMATION_ORDER) {
    assert.ok(text.includes(name.toUpperCase()), `the prompt never mentions ${name}`);
  }
});

test('the renderer physics constants match the shared ones', async () => {
  // tuning.js is an ES module inside the renderer bundle; the main process
  // keeps its own copy in shared/constants.js.
  const tuning = await import(
    pathToFileURL(path.join(ROOT, 'src', 'renderer', 'js', 'pet', 'tuning.js')).href
  );

  assert.deepEqual(tuning.PHYSICS, PHYSICS);
});

test('the shipped sprite packs match the sheet format', () => {
  const petsDir = path.join(ROOT, 'assets', 'pets');
  const packs = fs.readdirSync(petsDir, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  assert.ok(packs.length >= 2, 'expected the cat and dog packs to exist');

  for (const pack of packs) {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(petsDir, pack.name, 'pet.json'), 'utf8'),
    );
    assert.equal(manifest.grid.columns, SHEET_FORMAT.columns, `${pack.name} columns`);
    assert.equal(manifest.grid.rows, SHEET_FORMAT.rows, `${pack.name} rows`);
    assert.ok(
      fs.existsSync(path.join(petsDir, pack.name, manifest.sheet)),
      `${pack.name} is missing ${manifest.sheet}`,
    );
  }
});
