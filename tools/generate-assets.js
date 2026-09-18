#!/usr/bin/env node
/**
 * Generates everything under assets/: the two placeholder sprite packs and the
 * tray / application icons.
 *
 * Run with `npm run assets`. It is deterministic - the same input always makes
 * the same PNGs - so regenerating never produces a noisy diff.
 */
const fs = require('node:fs');
const path = require('node:path');
const { Raster } = require('./lib/raster');
const { encodePng } = require('./lib/png');
const { drawCritter } = require('./lib/critter');
const { drawBug } = require('./lib/bugs');
const { drawCharacter } = require('./lib/characters');
const { buildIco, buildIcns } = require('./lib/icons');
const {
  ANIMATION_ORDER,
  ANIMATION_DEFAULTS,
  SHEET_FORMAT,
} = require('../src/shared/animations');

/** Frames are drawn at this multiple of their final size, then shrunk. */
const SUPERSAMPLE = 3;

const ROOT = path.join(__dirname, '..');
const PETS_DIR = path.join(ROOT, 'assets', 'pets');
const ICONS_DIR = path.join(ROOT, 'assets', 'icons');

/* ------------------------------------------------------------------ *
 * Poses
 * ------------------------------------------------------------------ */

/**
 * Turn "frame 3 of the walk animation" into a pose for the critter renderer.
 *
 * @param {string} animation one of ANIMATION_ORDER
 * @param {number} index frame number within the row
 * @param {number} frames total frames in the row
 */
function poseFor(animation, index, frames) {
  const t = frames > 1 ? index / frames : 0;
  const wave = Math.sin(t * Math.PI * 2);

  switch (animation) {
    case 'idle':
      return {
        posture: 'stand',
        t,
        bob: Math.sin(t * Math.PI * 2) * 0.006,
        legSwing: 0,
        // Blink on the last frame of the loop.
        eyes: index === frames - 1 ? 'closed' : 'open',
      };

    case 'walk':
      return {
        posture: 'stand',
        t,
        bob: Math.abs(Math.sin(t * Math.PI * 2)) * 0.007,
        legSwing: 0.05,
        eyes: 'open',
      };

    case 'run':
      return {
        posture: 'stand',
        t,
        bob: Math.abs(Math.sin(t * Math.PI * 2)) * 0.012,
        lift: Math.max(0, wave) * 0.02,
        legSwing: 0.095,
        earTilt: 0.02,
        eyes: 'happy',
      };

    case 'sit':
      return { posture: 'sit', t, bob: Math.sin(t * Math.PI * 2) * 0.004, eyes: 'open' };

    case 'sleep':
      return { posture: 'curl', t, bob: Math.sin(t * Math.PI * 2) * 0.006, eyes: 'closed' };

    case 'grabbed':
      return { posture: 'dangle', t, eyes: 'wide' };

    case 'fall':
      return { posture: 'fall', t, tilt: -0.25 - index * 0.12, eyes: 'wide' };

    case 'greet':
      return {
        posture: 'sit',
        t,
        // Raise the paw, wave it twice, put it down.
        wave: Math.sin((index / Math.max(1, frames - 1)) * Math.PI),
        eyes: 'happy',
        bob: Math.sin(t * Math.PI * 4) * 0.004,
      };

    case 'dance':
      return { posture: 'dance', t, eyes: 'happy' };

    case 'hurt':
      return { posture: 'dizzy', t, eyes: 'x' };

    default:
      return { posture: 'stand', t, eyes: 'open' };
  }
}

/* ------------------------------------------------------------------ *
 * Sprite packs
 * ------------------------------------------------------------------ */

/**
 * The packs that ship with the app. Between them they cover all three ways a
 * pet can move, so every mode has a working example.
 */
const SPECIES = {
  cat: { name: 'Cat', draw: (raster, pose) => drawCritter(raster, 'cat', pose), movement: 'ground', scale: 1 },
  dog: { name: 'Dog', draw: (raster, pose) => drawCritter(raster, 'dog', pose), movement: 'ground', scale: 1 },
  butterfly: {
    name: 'Butterfly',
    draw: (raster, pose) => drawBug(raster, 'butterfly', pose),
    movement: 'flyer',
    scale: 0.7,
  },
  spider: {
    name: 'Spider',
    draw: (raster, pose) => drawBug(raster, 'spider', pose),
    movement: 'climber',
    scale: 0.65,
  },
  person: {
    name: 'Person',
    draw: (raster, pose) => drawCharacter(raster, 'person', pose),
    movement: 'ground',
    scale: 1,
  },
  car: {
    name: 'Car',
    draw: (raster, pose) => drawCharacter(raster, 'car', pose),
    movement: 'ground',
    scale: 0.95,
  },
  blob: {
    name: 'Blob',
    draw: (raster, pose) => drawCharacter(raster, 'blob', pose),
    movement: 'ground',
    scale: 0.8,
  },
};

function buildSheet(species) {
  const { columns, rows, frameWidth, frameHeight } = SHEET_FORMAT;
  const sheet = new Raster(columns * frameWidth, rows * frameHeight);

  ANIMATION_ORDER.forEach((animation, row) => {
    const { frames } = ANIMATION_DEFAULTS[animation];
    for (let index = 0; index < frames; index += 1) {
      const cell = new Raster(frameWidth * SUPERSAMPLE, frameHeight * SUPERSAMPLE);
      SPECIES[species].draw(cell, poseFor(animation, index, frames));
      cell.downsample(SUPERSAMPLE).blitInto(sheet, index * frameWidth, row * frameHeight);
    }
  });

  return encodePng(sheet.width, sheet.height, sheet.data);
}

function manifestFor(species) {
  const definition = SPECIES[species];
  const animations = {};
  for (const [row, animation] of ANIMATION_ORDER.entries()) {
    const defaults = ANIMATION_DEFAULTS[animation];
    animations[animation] = {
      row,
      frames: defaults.frames,
      fps: defaults.fps,
      loop: defaults.loop,
    };
  }

  return {
    id: species,
    name: definition.name,
    author: 'Toon placeholder art',
    sheet: 'sprite.png',
    frame: { width: SHEET_FORMAT.frameWidth, height: SHEET_FORMAT.frameHeight },
    grid: { columns: SHEET_FORMAT.columns, rows: SHEET_FORMAT.rows },
    scale: definition.scale,
    movement: definition.movement,
    // The placeholder art puts the feet at 92% of the frame height.
    anchor: { x: 0.5, y: 0.92 },
    hitbox: { width: 0.62, height: 0.68 },
    pixelArt: false,
    animations,
  };
}

function writePack(species, name) {
  const dir = path.join(PETS_DIR, species);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'sprite.png'), buildSheet(species));
  fs.writeFileSync(
    path.join(dir, 'pet.json'),
    `${JSON.stringify(manifestFor(species, name), null, 2)}\n`,
    'utf8',
  );
  console.log(`  assets/pets/${species}/sprite.png + pet.json`);
}

/* ------------------------------------------------------------------ *
 * Icons
 * ------------------------------------------------------------------ */

/** A paw print, drawn to fill the given raster. */
function drawPaw(raster, colour, { alpha = 1 } = {}) {
  const size = raster.width;
  const unit = (value) => value * size;

  // Main pad.
  raster.ellipse(unit(0.5), unit(0.66), unit(0.26), unit(0.22), colour, { alpha });
  // Four toes.
  const toes = [
    [0.22, 0.38, 0.1, 0.13],
    [0.41, 0.27, 0.11, 0.14],
    [0.62, 0.28, 0.11, 0.14],
    [0.79, 0.41, 0.1, 0.12],
  ];
  for (const [x, y, rx, ry] of toes) {
    raster.ellipse(unit(x), unit(y), unit(rx), unit(ry), colour, { alpha });
  }
}

function appIcon(size) {
  const raster = new Raster(size * 2, size * 2);
  const full = raster.width;
  // Rounded-square background, the shape both platforms expect.
  raster.roundedRect(full * 0.04, full * 0.04, full * 0.92, full * 0.92, full * 0.22, [244, 158, 76]);
  raster.roundedRect(full * 0.04, full * 0.04, full * 0.92, full * 0.5, full * 0.22, [250, 186, 116], {
    alpha: 0.55,
  });

  const paw = new Raster(Math.round(full * 0.62), Math.round(full * 0.62));
  drawPaw(paw, [255, 252, 246]);
  paw.blitInto(raster, Math.round(full * 0.19), Math.round(full * 0.2));

  const scaled = raster.downsample(2);
  return { size, png: encodePng(scaled.width, scaled.height, scaled.data) };
}

function trayIcon(size, colour, { alpha = 1 } = {}) {
  const raster = new Raster(size * 3, size * 3);
  drawPaw(raster, colour, { alpha });
  const scaled = raster.downsample(3);
  return encodePng(scaled.width, scaled.height, scaled.data);
}

/* ------------------------------------------------------------------ *
 * Cursors
 * ------------------------------------------------------------------ */

/**
 * The mouse pointer becomes one of these while a tool is selected and the
 * cursor is over a pet, so it is obvious what a click is about to do.
 * Both are drawn with the same heavy outline as the pets, to read against any
 * wallpaper.
 */
const CURSOR_INK = [58, 38, 28];

function hammerCursor(raster) {
  const u = (v) => v * raster.width;
  const stroke = raster.width * 0.035;

  // Handle.
  raster.capsule(u(0.42), u(0.42), u(0.86), u(0.9), u(0.055) + stroke, CURSOR_INK);
  raster.capsule(u(0.42), u(0.42), u(0.86), u(0.9), u(0.055), [186, 129, 74]);

  // Head: a thick bar across the top of the handle.
  raster.capsule(u(0.1), u(0.34), u(0.5), u(0.1), u(0.15) + stroke, CURSOR_INK);
  raster.capsule(u(0.1), u(0.34), u(0.5), u(0.1), u(0.15), [166, 172, 182]);
  raster.capsule(u(0.16), u(0.3), u(0.42), u(0.14), u(0.05), [214, 219, 226], { alpha: 0.85 });
}

function slapCursor(raster) {
  const u = (v) => v * raster.width;
  const stroke = raster.width * 0.035;
  const skin = [250, 214, 180];

  // Fingers, slightly fanned out.
  const fingers = [
    [0.33, 0.5, 0.26, 0.16],
    [0.45, 0.46, 0.43, 0.1],
    [0.57, 0.46, 0.61, 0.12],
    [0.68, 0.5, 0.77, 0.2],
  ];
  for (const [x0, y0, x1, y1] of fingers) {
    raster.capsule(u(x0), u(y0), u(x1), u(y1), u(0.06) + stroke, CURSOR_INK);
  }
  // Thumb.
  raster.capsule(u(0.36), u(0.66), u(0.13), u(0.52), u(0.065) + stroke, CURSOR_INK);
  raster.ellipse(u(0.5), u(0.66), u(0.24) + stroke, u(0.24) + stroke, CURSOR_INK);

  for (const [x0, y0, x1, y1] of fingers) {
    raster.capsule(u(x0), u(y0), u(x1), u(y1), u(0.06), skin);
  }
  raster.capsule(u(0.36), u(0.66), u(0.13), u(0.52), u(0.065), skin);
  raster.ellipse(u(0.5), u(0.66), u(0.24), u(0.24), skin);
}

function writeCursors() {
  const dir = path.join(ROOT, 'assets', 'cursors');
  fs.mkdirSync(dir, { recursive: true });

  for (const [name, draw] of [['hammer', hammerCursor], ['slap', slapCursor]]) {
    const raster = new Raster(48 * 3, 48 * 3);
    draw(raster);
    const scaled = raster.downsample(3);
    fs.writeFileSync(path.join(dir, `${name}.png`), encodePng(scaled.width, scaled.height, scaled.data));
  }
  console.log('  assets/cursors/hammer.png, slap.png');
}

function writeIcons() {
  fs.mkdirSync(ICONS_DIR, { recursive: true });

  const sizes = [16, 32, 48, 64, 128, 256, 512];
  const images = sizes.map((size) => appIcon(size));
  const bySize = new Map(images.map((image) => [image.size, image.png]));

  fs.writeFileSync(path.join(ICONS_DIR, 'icon.png'), bySize.get(512));
  fs.writeFileSync(path.join(ICONS_DIR, 'icon.ico'), buildIco(images.filter((i) => i.size <= 256)));
  fs.writeFileSync(path.join(ICONS_DIR, 'icon.icns'), buildIcns(images));

  // Notification-area icon: warm orange reads on both light and dark taskbars.
  fs.writeFileSync(path.join(ICONS_DIR, 'tray.png'), trayIcon(32, [232, 138, 58]));
  // macOS template icons are pure black plus alpha; the system recolours them.
  fs.writeFileSync(path.join(ICONS_DIR, 'trayTemplate.png'), trayIcon(16, [0, 0, 0]));
  fs.writeFileSync(path.join(ICONS_DIR, 'trayTemplate@2x.png'), trayIcon(32, [0, 0, 0]));

  console.log('  assets/icons/icon.png, icon.ico, icon.icns, tray.png, trayTemplate.png');
}

/* ------------------------------------------------------------------ */

function main() {
  console.log('Generating Toon assets...');
  for (const species of Object.keys(SPECIES)) writePack(species);
  writeCursors();
  writeIcons();
  console.log('Done.');
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error('Asset generation failed:', error);
    process.exitCode = 1;
  }
}

module.exports = { poseFor, buildSheet, manifestFor };
