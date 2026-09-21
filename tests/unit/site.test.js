const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..', '..');
const SITE = path.join(ROOT, 'site');

/**
 * The landing page in `site/` copies three things out of the app: the pets,
 * the sprite-sheet contract and the version number. These tests fail the
 * moment one of them drifts, because a download page advertising the wrong
 * version - or a photo album missing a pet - is worse than no page at all.
 */

/**
 * Import one of the page's modules. `tag` makes the URL unique so the same
 * file can be loaded again under different environment variables, which is
 * how the download config is tested both published and not.
 */
function load(relative, tag = '') {
  const url = pathToFileURL(path.join(SITE, relative)).href;
  return import(tag ? `${url}?${tag}` : url);
}

test('the landing page is not shipped inside the app', () => {
  const forge = require(path.join(ROOT, 'forge.config.js'));
  const ignore = forge.packagerConfig.ignore;

  // Forge packages everything it is not told to ignore, so `site/` - a
  // separate project with its own node_modules - quietly tripled the size of
  // the installer until it was listed here.
  const shipped = (file) => !ignore.some((pattern) => pattern.test(file));

  assert.equal(shipped('/site/package.json'), false, 'the website is in the app bundle');
  assert.equal(shipped('/site/node_modules/next/package.json'), false);
  assert.equal(shipped('/.playwright-mcp/shot.png'), false);

  // …while the app itself still is.
  assert.equal(shipped('/src/index.js'), true);
  assert.equal(shipped('/assets/pets/cat/sprite.png'), true);
  assert.equal(shipped('/tools/sprite-studio.html'), true);
});

test('every pet on the page has the sheet it is drawn from', async () => {
  const { PETS } = await load('lib/pets.js');

  assert.ok(PETS.length >= 7, 'the seven bundled packs should all be on the page');

  for (const pet of PETS) {
    const sheet = path.join(SITE, 'public', 'pets', `${pet.id}.png`);
    assert.ok(fs.existsSync(sheet), `site/public/pets/${pet.id}.png is missing`);

    const pack = path.join(ROOT, 'assets', 'pets', pet.id, 'pet.json');
    assert.ok(fs.existsSync(pack), `${pet.id} is on the page but not in the app`);
  }
});

test('the page plays the sprite sheets the way the app does', async () => {
  const { ANIMATIONS, COLUMNS, ROWS, CELL } = await load('lib/sheet.js');
  const pack = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'assets', 'pets', 'cat', 'pet.json'), 'utf8'),
  );

  assert.equal(COLUMNS, pack.grid.columns);
  assert.equal(ROWS, pack.grid.rows);
  assert.equal(CELL, pack.frame.width);

  for (const [name, clip] of Object.entries(pack.animations)) {
    assert.ok(ANIMATIONS[name], `the page does not know the ${name} row`);
    assert.equal(ANIMATIONS[name].row, clip.row, `${name}: wrong row`);
    assert.equal(ANIMATIONS[name].frames, clip.frames, `${name}: wrong frame count`);
    assert.equal(ANIMATIONS[name].fps, clip.fps, `${name}: wrong speed`);
  }
});

test('the version on the download page is the version being shipped', async () => {
  const { VERSION } = await load('lib/downloads.js', 'version');
  const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

  assert.equal(VERSION, app.version);
});

test('with nowhere to download from, nothing is offered', async () => {
  delete process.env.NEXT_PUBLIC_RELEASE_BASE;
  const { PLATFORMS, PUBLISHED } = await load('lib/downloads.js', 'unpublished');

  assert.equal(PUBLISHED, false);

  for (const platform of PLATFORMS) {
    assert.equal(platform.status, 'soon', `${platform.id}: offered without a host`);
    assert.equal(platform.primary.href, null, `${platform.id}: links to nowhere`);
  }
});

test('once a host is set, the built platforms offer real links', async () => {
  process.env.NEXT_PUBLIC_RELEASE_BASE = 'https://files.example.com/toon/v1/';
  const { PLATFORMS } = await load('lib/downloads.js', 'published');
  delete process.env.NEXT_PUBLIC_RELEASE_BASE;

  assert.deepEqual(
    PLATFORMS.map((platform) => platform.id),
    ['windows', 'macos', 'linux'],
    'all three platforms should be shown, in that order',
  );

  for (const platform of PLATFORMS) {
    assert.ok(platform.note, `${platform.id}: no small print`);
    assert.equal(platform.status, platform.built ? 'ready' : 'soon');

    for (const item of [platform.primary, ...platform.extras]) {
      // A trailing slash on the base must not become a double slash.
      assert.match(
        item.href,
        /^https:\/\/files\.example\.com\/toon\/v1\/[^/]+$/,
        `${platform.id}: ${item.label} has a malformed URL - ${item.href}`,
      );
      assert.ok(item.href.endsWith(item.name), `${platform.id}: ${item.label} points elsewhere`);
      assert.ok(item.size, `${platform.id}: ${item.label} has no size on it`);
    }
  }
});
