#!/usr/bin/env node
/**
 * Turn a generated sprite sheet into an installed Toon pet.
 *
 * This is the other half of `make-prompt.js`: describe a character, generate
 * the image, then hand the file to this and it becomes a pet you can add from
 * the tray or the control panel.
 *
 *   node tools/make-pack.js --image puppy.png --id puppy --name "Puppy" --install
 *
 * It rescales the sheet onto the grid, cleans up the background, writes
 * sprite.png and pet.json, and (with --install) drops them straight into the
 * app's sprite-packs folder.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { decodePng, encodePng } = require('./lib/png');
const { resize, keyOut, clearFaintPixels, cornerColour } = require('./lib/resample');
const { contentBox, tidyCells } = require('./lib/grid-tidy');
const { ANIMATION_ORDER, ANIMATION_DEFAULTS, SHEET_FORMAT } = require('../src/shared/animations');

const MOVEMENTS = ['ground', 'flyer', 'climber'];

/** Where the installed app keeps user sprite packs, per platform. */
function userPetsDir() {
  if (process.platform === 'win32') {
    return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Toon', 'pets');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Toon', 'pets');
  }
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'Toon', 'pets');
}

/* ------------------------------------------------------------------ *
 * Arguments
 * ------------------------------------------------------------------ */

function parseArgs(argv) {
  const args = {
    image: null,
    id: null,
    name: null,
    columns: SHEET_FORMAT.columns,
    rows: SHEET_FORMAT.rows,
    frame: SHEET_FORMAT.frameWidth,
    key: 'auto',
    tolerance: 60,
    alphaThreshold: 24,
    cellTrim: 3,
    tidy: true,
    scale: 1,
    anchor: 0.92,
    hitbox: 0.62,
    movement: 'ground',
    pixelArt: false,
    install: false,
    out: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const value = argv[i + 1];

    switch (flag) {
      case '--image': args.image = value; i += 1; break;
      case '--id': args.id = value; i += 1; break;
      case '--name': args.name = value; i += 1; break;
      case '--columns': args.columns = Number(value); i += 1; break;
      case '--rows': args.rows = Number(value); i += 1; break;
      case '--frame': args.frame = Number(value); i += 1; break;
      case '--key': args.key = value; i += 1; break;
      case '--tolerance': args.tolerance = Number(value); i += 1; break;
      case '--alpha-threshold': args.alphaThreshold = Number(value); i += 1; break;
      case '--cell-trim': args.cellTrim = Number(value); i += 1; break;
      case '--no-tidy': args.tidy = false; break;
      case '--scale': args.scale = Number(value); i += 1; break;
      case '--anchor': args.anchor = Number(value); i += 1; break;
      case '--hitbox': args.hitbox = Number(value); i += 1; break;
      case '--movement': args.movement = value; i += 1; break;
      case '--pixel-art': args.pixelArt = true; break;
      case '--install': args.install = true; break;
      case '--out': args.out = value; i += 1; break;
      case '--help':
      case '-h': args.help = true; break;
      default:
        if (flag.startsWith('--')) throw new Error(`unknown option ${flag}`);
        if (!args.image) args.image = flag;
    }
  }

  return args;
}

const USAGE = `
Turn a sprite sheet into a Toon pet pack.

  node tools/make-pack.js --image <file.png> [options]

Options
  --image <file>        the sheet to import (PNG)
  --id <id>             pack id and folder name       (default: the file name)
  --name <name>         name shown in the menus       (default: from the id)
  --columns <n>         cells across                  (default: ${SHEET_FORMAT.columns})
  --rows <n>            cells down                    (default: ${SHEET_FORMAT.rows})
  --frame <px>          final size of one cell        (default: ${SHEET_FORMAT.frameWidth})
  --key auto|none|#hex  background colour to remove   (default: auto)
  --tolerance <n>       how close a colour must be    (default: 60)
  --alpha-threshold <n> drop faint pixels below this  (default: 24)
  --cell-trim <px>      erase this border inside each cell (default: 3)
  --no-tidy             keep the sheet exactly as drawn: do not trim the
                        border or centre each pose in its cell
  --scale <n>           pack's natural size           (default: 1)
  --anchor <0-1>        where the feet are in a cell  (default: 0.92)
  --hitbox <0-1>        clickable width               (default: 0.62)
  --movement <mode>     ${MOVEMENTS.join(' | ')}      (default: ground)
  --pixel-art           keep hard pixel edges
  --install             write straight into the app's pets folder
  --out <dir>           write somewhere else          (default: ./out/packs)

Example
  node tools/make-pack.js --image puppy.png --id puppy --name Puppy --install
`;

/* ------------------------------------------------------------------ *
 * Work
 * ------------------------------------------------------------------ */

function slugify(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function titleise(id) {
  return id.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function parseColour(value) {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(value).trim());
  if (!match) throw new Error(`"${value}" is not a colour like #FF00FF`);
  const number = parseInt(match[1], 16);
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
}

function buildManifest(args) {
  const animations = {};
  for (const [row, animation] of ANIMATION_ORDER.entries()) {
    const defaults = ANIMATION_DEFAULTS[animation];
    // Rows the sheet does not have fall back inside the app; only describe
    // the ones that are really there.
    if (row > args.rows - 1) continue;
    animations[animation] = {
      row,
      frames: Math.min(defaults.frames, args.columns),
      fps: defaults.fps,
      loop: defaults.loop,
    };
  }

  return {
    id: args.id,
    name: args.name,
    author: 'made with Toon Sprite Studio',
    sheet: 'sprite.png',
    frame: { width: args.frame, height: args.frame },
    grid: { columns: args.columns, rows: args.rows },
    scale: args.scale,
    movement: args.movement,
    anchor: { x: 0.5, y: args.anchor },
    hitbox: { width: args.hitbox, height: 0.68 },
    pixelArt: args.pixelArt,
    animations,
  };
}

/**
 * Clear a thin border inside every cell.
 *
 * Image models draw sprites that touch - and often cross - the cell
 * boundaries they were asked to respect. A few stray pixels are invisible in
 * the sheet and very visible in the app, where they show up as a smear beside
 * the pet, so the edge of each cell is wiped.
 *
 * @returns {number} how many pixels were cleared
 */
/** Cut a rectangle out of an image, keeping the same pixel format. */
function crop(image, x0, y0, width, height) {
  const data = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    const from = ((y + y0) * image.width + x0) * 4;
    data.set(image.data.subarray(from, from + width * 4), y * width * 4);
  }

  return { width, height, data };
}

function trimCells(image, columns, rows, trim) {
  const { data, width } = image;
  const cellWidth = Math.floor(image.width / columns);
  const cellHeight = Math.floor(image.height / rows);
  let cleared = 0;

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x0 = column * cellWidth;
      const y0 = row * cellHeight;

      for (let y = y0; y < y0 + cellHeight; y += 1) {
        for (let x = x0; x < x0 + cellWidth; x += 1) {
          const insideBorder =
            x - x0 < trim ||
            y - y0 < trim ||
            x0 + cellWidth - x <= trim ||
            y0 + cellHeight - y <= trim;
          if (!insideBorder) continue;

          const i = (y * width + x) * 4;
          if (data[i + 3] === 0) continue;
          data[i + 3] = 0;
          cleared += 1;
        }
      }
    }
  }
  return cleared;
}

function main(argv) {
  const args = parseArgs(argv);

  if (args.help || !args.image) {
    console.log(USAGE);
    process.exitCode = args.image ? 0 : 1;
    return;
  }

  if (!MOVEMENTS.includes(args.movement)) {
    throw new Error(`--movement must be one of: ${MOVEMENTS.join(', ')}`);
  }

  args.id = slugify(args.id || path.basename(args.image, path.extname(args.image)));
  if (!args.id) throw new Error('could not work out a pack id - pass --id');
  args.name = args.name || titleise(args.id);

  console.log(`Reading ${args.image}`);
  let image = decodePng(fs.readFileSync(args.image));
  console.log(`  ${image.width} x ${image.height}`);

  // 1. Background.
  if (args.key !== 'none') {
    const colour = args.key === 'auto' ? cornerColour(image) : parseColour(args.key);
    if (colour) {
      const cleared = keyOut(image, colour, args.tolerance);
      console.log(`  keyed out rgb(${colour.join(', ')}): ${cleared} pixels`);
    } else {
      console.log('  background is already transparent');
    }
  }

  const faint = clearFaintPixels(image, args.alphaThreshold);
  if (faint) console.log(`  cleared ${faint} faint edge pixels`);

  // 2. Cut off any border around the artwork. Scaling a margin onto the grid
  //    is what puts every column slightly out of line.
  if (args.tidy) {
    const box = contentBox(image);
    if (box) {
      const width = box.right - box.left + 1;
      const height = box.bottom - box.top + 1;
      console.log(`  trimming the border: ${image.width} x ${image.height} -> ${width} x ${height}`);
      image = crop(image, box.left, box.top, width, height);
    }
  }

  // 3. Fit the grid.
  const target = { width: args.columns * args.frame, height: args.rows * args.frame };
  if (image.width !== target.width || image.height !== target.height) {
    console.log(`  rescaling to ${target.width} x ${target.height}`);
    image = resize(image, target.width, target.height);
  }

  // 4. Straighten the columns: drop the slivers, centre each pose in its cell.
  if (args.tidy) {
    const { moved, cleared } = tidyCells(image, args.columns, args.rows);
    if (moved) console.log(`  straightened ${moved} poses`);
    if (cleared) console.log(`  removed ${cleared} stray bits of a neighbouring frame`);
  }

  // 5. Stop neighbouring frames bleeding into each other.
  if (args.cellTrim > 0) {
    const bled = trimCells(image, args.columns, args.rows, args.cellTrim);
    if (bled) console.log(`  trimmed ${bled} pixels of spill from the cell edges`);
  }

  // 6. Write it out.
  const root = args.install ? userPetsDir() : args.out || path.join(__dirname, '..', 'out', 'packs');
  const dir = path.join(root, args.id);
  fs.mkdirSync(dir, { recursive: true });

  fs.writeFileSync(path.join(dir, 'sprite.png'), encodePng(image.width, image.height, image.data));
  fs.writeFileSync(
    path.join(dir, 'pet.json'),
    `${JSON.stringify(buildManifest(args), null, 2)}\n`,
    'utf8',
  );

  console.log(`\nPack "${args.id}" written to ${dir}`);
  if (args.install) {
    console.log('In Toon: tray icon -> Reload sprite packs, then Add a pet.');
  } else {
    console.log(`Copy that folder into ${userPetsDir()} to install it.`);
  }
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`\nmake-pack failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { parseArgs, buildManifest, slugify, userPetsDir };
