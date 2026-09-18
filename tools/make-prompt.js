#!/usr/bin/env node
/**
 * Write the image prompt for a character you describe.
 *
 *   node tools/make-prompt.js "a fluffy shiba inu puppy with a blue collar"
 *   node tools/make-prompt.js --kind vehicle "a little red sports car"
 *   node tools/make-prompt.js --kind human --pixel-art "a tiny astronaut"
 *
 * Paste the result into any image model, then feed what comes back to
 * tools/make-pack.js. Sprite Studio does the same thing with a UI.
 */
const ToonPrompt = require('./lib/prompt-data');

function parseArgs(argv) {
  const args = {
    subject: '',
    kind: 'creature',
    style: '',
    colours: '',
    notes: '',
    background: 'magenta',
    pixelArt: false,
    padding: ToonPrompt.PADDING.percent,
    reference: false,
    row: null,
  };
  const loose = [];

  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const value = argv[i + 1];

    switch (flag) {
      case '--kind': args.kind = value; i += 1; break;
      case '--style': args.style = value; i += 1; break;
      case '--colours':
      case '--colors': args.colours = value; i += 1; break;
      case '--notes': args.notes = value; i += 1; break;
      // The picture itself is attached in the image tool; the prompt only has
      // to tell it to copy the character.
      case '--reference': args.reference = true; break;
      case '--padding': args.padding = Number(value); i += 1; break;
      case '--transparent': args.background = 'transparent'; break;
      case '--pixel-art': args.pixelArt = true; break;
      case '--row': args.row = value; i += 1; break;
      case '--help':
      case '-h': args.help = true; break;
      default:
        if (flag.startsWith('--')) throw new Error(`unknown option ${flag}`);
        loose.push(flag);
    }
  }

  args.subject = loose.join(' ').trim();
  return args;
}

const USAGE = `
Write the sprite-sheet prompt for a character.

  node tools/make-prompt.js "<what you want>" [options]

Options
  --kind <kind>      ${ToonPrompt.KIND_IDS.join(' | ')}   (default: creature)
  --colours "..."    colour notes for the model
  --style "..."      override the art style
  --notes "..."      anything else to add
  --reference        you are attaching a reference picture to the model
  --transparent      ask for a transparent background instead of magenta
  --pixel-art        ask for pixel art
  --padding <0-25>   empty margin inside every cell, in percent (default: ${ToonPrompt.PADDING.percent})
  --row <name>       print the single-row prompt instead of the full sheet

Kinds
${ToonPrompt.KIND_IDS.map((id) => `  ${id.padEnd(10)} ${ToonPrompt.KINDS[id].label}`).join('\n')}

Then
  1. paste the prompt into an image model
  2. node tools/make-pack.js --image <what it gave you> --id <name> --install
`;

function main(argv) {
  const args = parseArgs(argv);

  if (args.help || !args.subject) {
    console.log(USAGE);
    process.exitCode = args.subject ? 0 : 1;
    return;
  }

  if (!ToonPrompt.KIND_IDS.includes(args.kind)) {
    throw new Error(`--kind must be one of: ${ToonPrompt.KIND_IDS.join(', ')}`);
  }

  const prompt = args.row
    ? ToonPrompt.buildRowPrompt(args, args.row)
    : ToonPrompt.buildPrompt(args);

  if (!prompt) throw new Error(`no such row "${args.row}"`);
  console.log(prompt);
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`\nmake-prompt failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { parseArgs };
