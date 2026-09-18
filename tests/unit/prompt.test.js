/**
 * The prompt builder, and in particular the padding option: how much of each
 * cell the model is told to leave empty around the pose. Too little and the
 * frames bleed into each other, which shows up in the app as a smear beside
 * the pet.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const prompt = require('../../tools/lib/prompt-data');
const { parseArgs } = require('../../tools/make-prompt');

test('the default prompt asks for a margin around every pose', () => {
  const text = prompt.buildPrompt({ subject: 'a panda cub' });

  assert.match(text, /Padding: leave at least 8% of every cell empty/);
  // 8% of a 128 px cell.
  assert.match(text, /about 10 px of clear space/);
  assert.match(text, /may enter that margin or touch a cell edge/);
});

test('the prompt spells the grid out to the pixel', () => {
  const text = prompt.buildPrompt({ subject: 'a panda cub' });
  const { columns, rows, frameSize } = prompt.SHEET;

  // Where every column and row starts, so there is nothing to interpret.
  assert.match(text, /The columns start at x = 0, 128, 256, 384, 512, 640, 768, 896\./);
  assert.match(text, /The rows start at y = 0, 128, 256, 384, 512, 640, 768, 896, 1024, 1152\./);

  assert.match(text, /no outer margin/);
  assert.match(text, /never spans two cells/);

  // The self-check at the end: cut it up and count the squares.
  assert.match(text, new RegExp(`cut the finished picture into ${frameSize} px squares`));
  assert.match(text, new RegExp(`You must get ${columns * rows} squares`));

  // A short row still has all of its cells.
  assert.match(text, new RegExp(`still has all ${columns} cells`));
  assert.equal(rows, 10);
});

test('the single-row prompt gives the frame edges too', () => {
  const row = prompt.buildRowPrompt({ subject: 'a panda cub' }, 'walk');

  assert.match(row, /the frames start at x = 0, 128, 256, 384, 512, 640, 768, 896/);
  assert.match(row, /never crossing into the next frame/);
});

test('more padding moves the ground line and shrinks the subject', () => {
  const roomy = prompt.buildPrompt({ subject: 'a panda cub', padding: 20 });

  assert.match(roomy, /Padding: leave at least 20% of every cell empty/);
  assert.match(roomy, /ground line at 80% of the cell height/);
  assert.match(roomy, /fills about 60% of the cell height/);
});

test('zero padding drops the margin instructions entirely', () => {
  const tight = prompt.buildPrompt({ subject: 'a panda cub', padding: 0 });

  assert.doesNotMatch(tight, /Padding:/);
  assert.match(tight, /ground line at 96% of the cell height/);
});

test('a nonsense padding falls back to the default, and extremes are clamped', () => {
  for (const value of [undefined, null, '', 'lots', NaN]) {
    assert.match(
      prompt.buildPrompt({ subject: 'a panda cub', padding: value }),
      /leave at least 8% of every cell empty/,
      `padding ${String(value)} should have fallen back to the default`,
    );
  }

  assert.match(prompt.buildPrompt({ subject: 'x', padding: 900 }), /leave at least 25% of every cell/);
  assert.doesNotMatch(prompt.buildPrompt({ subject: 'x', padding: -40 }), /Padding:/);
});

test('the single-row prompt carries the same margin', () => {
  const row = prompt.buildRowPrompt({ subject: 'a panda cub', padding: 14 }, 'walk');

  assert.match(row, /Padding: leave at least 14% of every frame empty/);
  assert.match(row, /ground line at 86% of the frame height/);
  assert.doesNotMatch(
    prompt.buildRowPrompt({ subject: 'a panda cub', padding: 0 }, 'walk'),
    /Padding:/,
  );
});

test('a reference picture is only mentioned when there is one', () => {
  const plain = prompt.buildPrompt({ subject: 'a panda cub' });
  assert.doesNotMatch(plain, /REFERENCE IMAGE/);
  assert.doesNotMatch(plain, /attached/i);

  const withReference = prompt.buildPrompt({ subject: 'a panda cub', reference: true });
  assert.match(withReference, /REFERENCE IMAGE \(attached with this prompt\):/);
  assert.match(withReference, /Copy it exactly/);
  // The character comes from the picture; the layout still comes from here.
  assert.match(withReference, /Ignore its background, its pose, its framing/);

  // And it is near the top, before the grid rules, not buried at the bottom.
  assert.ok(
    withReference.indexOf('REFERENCE IMAGE') < withReference.indexOf('THE GRID'),
    'the reference block should come before the grid rules',
  );

  const row = prompt.buildRowPrompt({ subject: 'a panda cub', reference: true }, 'walk');
  assert.match(row, /the character in the attached reference picture/);
  assert.doesNotMatch(prompt.buildRowPrompt({ subject: 'a panda cub' }, 'walk'), /reference/i);
});

test('every prompt signs off with why the grid matters', () => {
  const plain = prompt.buildPrompt({ subject: 'a panda cub' });
  const withNotes = prompt.buildPrompt({ subject: 'a panda cub', notes: 'wearing a red scarf' });
  const row = prompt.buildRowPrompt({ subject: 'a panda cub' }, 'walk');

  for (const text of [plain, withNotes, row]) {
    assert.equal(
      text.trimEnd().endsWith(prompt.CLOSING_LINE),
      true,
      'the closing line has to be the very last thing the model reads',
    );
  }

  assert.match(prompt.CLOSING_LINE, /split this image using the grid/);
});

test('the command line accepts --padding and --reference', () => {
  assert.equal(parseArgs(['--padding', '15', 'a panda cub']).padding, 15);
  // Left alone, it is whatever the shared default says.
  assert.equal(parseArgs(['a panda cub']).padding, prompt.PADDING.percent);

  assert.equal(parseArgs(['a panda cub']).reference, false, 'no reference unless you say so');
  assert.equal(parseArgs(['--reference', 'a panda cub']).reference, true);
  // The subject must survive the flag.
  assert.equal(parseArgs(['--reference', 'a panda cub']).subject, 'a panda cub');
});
