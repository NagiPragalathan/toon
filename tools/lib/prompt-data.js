/**
 * The sprite-sheet prompt, as data.
 *
 * Loaded two ways: `require`d by tools/make-prompt.js in Node, and pulled in
 * as a plain <script> by Sprite Studio in the browser - so the prompt the CLI
 * prints and the prompt the tool shows can never drift apart.
 *
 * The row list mirrors src/shared/animations.js; a unit test fails if the two
 * stop matching.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ToonPrompt = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  /** Sheet geometry. Must match SHEET_FORMAT in src/shared/animations.js. */
  var SHEET = { columns: 8, rows: 10, frameSize: 128, width: 1024, height: 1280 };

  /**
   * What to say when the user is attaching a picture of the character. The
   * model is told to copy the character and nothing else about the picture -
   * a reference is about who is being drawn, not about the layout, which the
   * grid rules own.
   */
  var REFERENCE_LINES = [
    'REFERENCE IMAGE (attached with this prompt):',
    '- The attached picture shows the character. Copy it exactly: same colours, same markings, same proportions, same style, same outfit.',
    '- Redraw that same character in every pose below. Do not invent a different one, and do not change its design between frames.',
    '- Take only the character from it. Ignore its background, its pose, its framing and its size - the layout is set by the grid rules in this prompt.',
  ];

  /**
   * The last line of every prompt: why the grid has to be exact, in plain
   * words. Repeating it at the end is on purpose - the closing instruction is
   * the one a model is most likely to still be holding on to as it draws.
   */
  var CLOSING_LINE =
    'IMPORTANT: please make sure it has proper grid sizes, because I am going to split this image using the grid - so please make it a proper one. You must follow this while creating the image.';

  /**
   * How much of each cell is asked to stay empty around the pose, as a
   * percentage of the cell. Image models let tails, ears and wings drift over
   * a cell boundary, which shows up as a smear beside the pet; asking for a
   * margin is the cheapest fix, because it is in the picture from the start.
   *
   * The default 8% matches the app's own anchor of 0.92 - the bottom margin is
   * exactly the gap between the feet and the bottom of the cell.
   */
  var PADDING = { percent: 8, min: 0, max: 25 };

  /** Clamp a padding percentage, falling back to the default. */
  function readPadding(value) {
    if (value === undefined || value === null || value === '') return PADDING.percent;
    var percent = Number(value);
    if (!isFinite(percent)) return PADDING.percent;
    return Math.min(PADDING.max, Math.max(PADDING.min, Math.round(percent)));
  }

  /** Rows in sheet order, with the frame count each one uses. */
  var ROWS = [
    { name: 'idle', frames: 4 },
    { name: 'walk', frames: 8 },
    { name: 'run', frames: 6 },
    { name: 'sit', frames: 4 },
    { name: 'sleep', frames: 4 },
    { name: 'grabbed', frames: 2 },
    { name: 'fall', frames: 2 },
    { name: 'greet', frames: 6 },
    { name: 'dance', frames: 8 },
    { name: 'hurt', frames: 4 },
  ];

  /**
   * What each row should show, per kind of character. A cat sits on its back
   * legs; a person sits cross-legged; a car settles on its suspension. Getting
   * this right is most of the difference between a usable sheet and a mess.
   */
  var KINDS = {
    creature: {
      label: 'Animal or creature',
      noun: 'character',
      style: 'cute chibi cartoon, clean flat vector style with bold dark outlines and soft cel shading',
      rows: {
        idle: 'standing still, gentle breathing, blinking on the last frame',
        walk: 'one complete walk cycle moving right, legs alternating smoothly',
        run: 'a faster run cycle, body stretched forward, ears back',
        sit: 'sitting down on its back legs, tail flicking',
        sleep: 'curled up asleep on the ground, eyes closed, breathing slowly',
        grabbed: 'dangling in mid-air, held from above, legs loose, surprised face',
        fall: 'falling through the air, legs spread, eyes wide',
        greet: 'sitting and waving one front paw hello, happy closed eyes',
        dance: 'dancing up on its back legs, front paws in the air, swaying side to side',
        hurt: 'squashed flat on the ground and dazed, X-shaped eyes, stars spinning overhead',
      },
    },

    human: {
      label: 'Person or humanoid',
      noun: 'character',
      style: 'cute chibi cartoon person with a big head and small body, clean flat vector style with bold dark outlines',
      rows: {
        idle: 'standing still, breathing, blinking on the last frame',
        walk: 'one complete walk cycle moving right, arms swinging naturally',
        run: 'a faster run cycle, leaning forward, arms pumping',
        sit: 'sitting cross-legged on the ground',
        sleep: 'lying on the ground asleep, curled on one side',
        grabbed: 'dangling in mid-air, held up by the back of the collar, arms and legs loose',
        fall: 'falling through the air, arms and legs flailing, eyes wide',
        greet: 'waving hello with one hand, smiling',
        dance: 'dancing, arms up, hips swaying side to side',
        hurt: 'knocked over and dazed, X-shaped eyes, stars spinning overhead',
      },
    },

    vehicle: {
      label: 'Vehicle',
      noun: 'vehicle',
      style: 'cute cartoon vehicle with big friendly headlight eyes, clean flat vector style with bold dark outlines',
      rows: {
        idle: 'parked with the engine idling, body bouncing very slightly',
        walk: 'driving slowly to the right, wheels turning through a full rotation',
        run: 'speeding to the right, wheels blurred, small speed lines behind it',
        sit: 'parked and settled down on its suspension, lights off',
        sleep: 'parked and asleep, headlights dark, a tiny puff from the exhaust',
        grabbed: 'hanging in mid-air held from above, tilted, wheels dangling',
        fall: 'falling through the air, nose tipped down, wheels spinning',
        greet: 'bouncing once and flashing its headlights, cheerful',
        dance: 'bouncing up and down on its suspension, hopping side to side',
        hurt: 'dented and dazed, smoke puffing out, stars spinning overhead',
      },
    },

    flyer: {
      label: 'Flying creature',
      noun: 'creature',
      style: 'cute chibi cartoon, clean flat vector style with bold dark outlines and soft cel shading',
      rows: {
        idle: 'hovering in one place, wings beating gently',
        walk: 'flying slowly to the right, one complete wing-beat cycle',
        run: 'darting fast to the right, wings blurred, small speed lines',
        sit: 'perched on the ground, wings folded',
        sleep: 'perched asleep, wings closed, eyes shut',
        grabbed: 'held in mid-air from above, wings drooping, surprised face',
        fall: 'tumbling through the air, wings crumpled, eyes wide',
        greet: 'hovering and waving hello with one wing, happy eyes',
        dance: 'looping and spinning happily in the air',
        hurt: 'dazed in mid-air, wings crooked, stars spinning overhead',
      },
    },

    climber: {
      label: 'Climbing creature',
      noun: 'creature',
      style: 'cute chibi cartoon, clean flat vector style with bold dark outlines and soft cel shading',
      rows: {
        idle: 'clinging in place, breathing, blinking on the last frame',
        walk: 'crawling to the right, legs alternating through a full cycle',
        run: 'scurrying fast to the right, legs blurred',
        sit: 'crouched down still, legs tucked in',
        sleep: 'curled up asleep, legs folded under it',
        grabbed: 'dangling from a thread held from above, legs loose, surprised',
        fall: 'falling through the air, legs flailing, eyes wide',
        greet: 'waving one front leg hello, happy eyes',
        dance: 'bouncing on the spot and waving its legs in the air',
        hurt: 'flipped onto its back and dazed, legs curled up, stars spinning overhead',
      },
    },

    object: {
      label: 'Object, food or mascot',
      noun: 'character',
      style: 'cute cartoon mascot with simple arms, legs and a face, clean flat vector style with bold dark outlines',
      rows: {
        idle: 'resting still, squashing and stretching very slightly',
        walk: 'one complete hopping cycle moving right',
        run: 'hopping fast to the right, stretched out',
        sit: 'settled down on the ground, squashed a little',
        sleep: 'asleep on the ground, sagging, eyes closed',
        grabbed: 'held up in mid-air from above, hanging limply',
        fall: 'falling through the air, stretched, startled face',
        greet: 'bouncing happily and waving one arm',
        dance: 'bouncing and spinning to a beat, arms up',
        hurt: 'squashed flat and dazed, X-shaped eyes, stars spinning overhead',
      },
    },
  };

  var KIND_IDS = Object.keys(KINDS);

  /** "0, 128, 256, ..." - where each column or row starts, in pixels. */
  function edgeList(count, size) {
    var edges = [];
    for (var i = 0; i < count; i += 1) edges.push(i * size);
    return edges.join(', ');
  }

  /** "64, 192, 320, ..." - the middle of each column or row, in pixels. */
  function centreList(count, size) {
    var centres = [];
    for (var i = 0; i < count; i += 1) centres.push(i * size + size / 2);
    return centres.join(', ');
  }

  /**
   * Build the image prompt.
   *
   * @param {object} options
   * @param {string} options.subject what to draw, e.g. "a shiba inu puppy"
   * @param {string} [options.kind] one of KIND_IDS; defaults to "creature"
   * @param {string} [options.style] override the default art style line
   * @param {string} [options.colours] e.g. "cream fur, brown ears, pink nose"
   * @param {string} [options.background] "magenta" (default) or "transparent"
   * @param {boolean} [options.pixelArt] ask for pixel art instead of vector
   * @param {boolean} [options.reference] a picture of the character is attached
   * @param {number} [options.padding] percent of each cell to keep empty
   *   around the pose, 0-25; defaults to PADDING.percent
   * @param {string} [options.notes] anything else to append
   * @returns {string}
   */
  function buildPrompt(options) {
    var opts = options || {};
    var kind = KINDS[opts.kind] || KINDS.creature;
    var subject = (opts.subject || 'a cute cartoon cat').trim();
    var style = (opts.style || kind.style).trim();
    var transparent = opts.background === 'transparent';
    var frame = SHEET.frameSize;
    var padding = readPadding(opts.padding);
    var margin = Math.round((frame * padding) / 100);
    // The ground line sits on the bottom margin, and the pose fills whatever
    // is left between the two side margins.
    var ground = Math.min(96, 100 - padding);
    var fill = Math.max(50, Math.min(92, 100 - padding * 2));

    var cells = SHEET.columns * SHEET.rows;

    var lines = [];

    lines.push('Create a 2D game sprite sheet of ' + subject + ', drawn as a ' + style + '.');

    if (opts.reference) {
      lines.push('');
      for (var r = 0; r < REFERENCE_LINES.length; r += 1) lines.push(REFERENCE_LINES[r]);
    }

    lines.push('');
    lines.push(
      'This sheet is cut up by a program, not by a person. It slices the picture into ' +
        SHEET.columns + ' x ' + SHEET.rows + ' equal squares and uses each square as one frame of ' +
        'animation, so the grid has to be exact. Getting the grid right matters more than the drawing.',
    );

    lines.push('');
    lines.push('THE GRID (follow to the pixel):');
    lines.push(
      '- Canvas: exactly ' + SHEET.width + ' x ' + SHEET.height +
        ' pixels. Do not resize it, crop it, rotate it or add a border.',
    );
    lines.push(
      '- Layout: a strict uniform grid of ' + SHEET.columns + ' columns x ' + SHEET.rows +
        ' rows, each cell exactly ' + frame + ' x ' + frame + ' px. Every cell is the same size.',
    );
    lines.push('- The columns start at x = ' + edgeList(SHEET.columns, frame) + '.');
    lines.push('- The rows start at y = ' + edgeList(SHEET.rows, frame) + '.');
    lines.push(
      '- Centre every pose on its cell centre: x = ' + centreList(SHEET.columns, frame) +
        ', y = ' + centreList(SHEET.rows, frame) + '.',
    );
    lines.push(
      '- Equal spacing everywhere: the centres of two poses side by side are exactly ' + frame +
        ' px apart, in every row, with no bigger gap anywhere and no drift to the right as the row goes on.',
    );
    lines.push(
      '- Every pose in a row stands on the same line, and every pose in a column has its middle on the same vertical line. The finished sheet should look like a spreadsheet, not a scrapbook.',
    );
    lines.push(
      '- The grid starts at the very first pixel and ends at the very last one: no outer margin, ' +
        'no frame around the sheet, no gutters or gaps between the cells, no title row, nothing ' +
        'added above or beside the grid.',
    );
    lines.push(
      '- Exactly one pose per cell, drawn inside that one cell and centred left to right in it. ' +
        'A pose never spans two cells and never leans into a neighbour.',
    );
    if (padding > 0) {
      lines.push(
        '- Padding: leave at least ' + padding + '% of every cell empty as a margin on all four sides - about ' +
          margin + ' px of clear space inside each ' + frame + ' px cell.',
      );
      lines.push(
        '- Nothing may enter that margin or touch a cell edge: no tail, ear, wing, antenna, paw, hat, shadow, speed line or motion blur. Clear space between the poses matters more than drawing them big, so make the ' +
          kind.noun + ' smaller rather than let anything cross a boundary.',
      );
    }
    lines.push(
      '- Every pose is the same size and sits at the same place in its cell, so the ' + kind.noun +
        's line up in straight rows and straight columns all the way across the sheet.',
    );
    lines.push(
      '- CHECK BEFORE YOU FINISH: cut the finished picture into ' + frame + ' px squares. You must get ' +
        cells + ' squares, and each one holds either a single complete pose or nothing but background. ' +
        'If any square catches a piece of the pose beside it, or a pose is split across two squares, ' +
        'the sheet is wrong - redraw it smaller inside its cells.',
    );

    lines.push('');
    lines.push('MISTAKES TO AVOID (these are the ones that ruin a sheet):');
    lines.push('- A margin or border around the whole picture, so the first column starts late.');
    lines.push(
      '- Poses packed together on the left of a row with the space left over on the right: each pose gets its own ' +
        frame + ' px slot, however narrow the drawing is.',
    );
    lines.push('- Poses creeping a little further right in each column, so the columns are not straight.');
    lines.push('- A pose drawn bigger, smaller or lower than the others in its row.');
    lines.push(
      '- Stretching a short row to fill the width. A ' + ROWS[0].frames + '-frame row uses the first ' +
        ROWS[0].frames + ' cells at the normal spacing and leaves the rest empty.',
    );
    lines.push(
      '- If your tool cannot output exactly ' + SHEET.width + ' x ' + SHEET.height +
        ' px, keep the same shape and proportions: the picture must still divide into ' + SHEET.columns +
        ' equal columns and ' + SHEET.rows + ' equal rows with nothing left over.',
    );

    lines.push('');
    lines.push('BACKGROUND:');
    if (transparent) {
      lines.push('- Fully transparent (alpha channel), with no shadows and no backdrop.');
    } else {
      lines.push('- Solid flat magenta #FF00FF everywhere, with no shadows and no gradient.');
    }
    lines.push(
      '- Do not draw the grid itself: no grid lines, guide lines, boxes, borders, labels, numbers, captions or text anywhere in the image.',
    );

    lines.push('');
    lines.push('THE ' + kind.noun.toUpperCase() + ':');
    lines.push('- Drawn from a SIDE VIEW, facing RIGHT, in every single cell.');
    lines.push(
      '- Identical in every cell: same colours, same proportions, same line weight, same size.',
    );
    lines.push(
      '- The feet (or wheels) touch an invisible ground line at ' + ground +
        '% of the cell height, so the sprite sits at the same height in every frame.',
    );
    lines.push('- It fills about ' + fill + '% of the cell height, centred left to right in its cell.');
    if (opts.colours) lines.push('- Colours: ' + opts.colours.trim() + '.');
    if (opts.pixelArt) {
      lines.push('- Drawn as crisp 16-bit pixel art with hard pixel edges and no anti-aliasing.');
    }
    lines.push('');
    lines.push('ROWS (top to bottom, each row is one animation read left to right):');

    for (var i = 0; i < ROWS.length; i += 1) {
      var row = ROWS[i];
      var description = kind.rows[row.name] || '';
      lines.push(
        'Row ' + (i + 1) + ' - ' + row.name.toUpperCase() + ', ' + row.frames + ' frames: ' + description + '.',
      );
    }

    lines.push(
      'A row with fewer frames than ' + SHEET.columns + ' still has all ' + SHEET.columns +
        ' cells: fill the frames from the left and leave the unused cells on the right as plain ' +
        (transparent ? 'transparent' : 'magenta') +
        ' background. Never stretch the poses to fill the row, and never shift them to the middle.',
    );
    lines.push('');
    lines.push(
      'STYLE: adorable, friendly, simple shapes, big expressive eyes, thick readable outlines so it stays clear at 64 px on a desktop wallpaper. No text, no watermark, no drop shadows on the background.',
    );
    if (opts.notes) {
      lines.push('');
      lines.push('EXTRA: ' + opts.notes.trim());
    }

    lines.push('');
    lines.push(CLOSING_LINE);

    return lines.join('\n');
  }

  /**
   * The fallback prompt for one row at a time, which most image models handle
   * far better than a ten-row grid.
   */
  function buildRowPrompt(options, rowName) {
    var opts = options || {};
    var kind = KINDS[opts.kind] || KINDS.creature;
    var subject = (opts.subject || 'a cute cartoon cat').trim();
    var style = (opts.style || kind.style).trim();
    var transparent = opts.background === 'transparent';
    var row = null;

    for (var i = 0; i < ROWS.length; i += 1) {
      if (ROWS[i].name === rowName) row = ROWS[i];
    }
    if (!row) return '';

    var background = transparent ? 'a fully transparent' : 'a flat #FF00FF magenta';
    var frame = SHEET.frameSize;
    var padding = readPadding(opts.padding);
    var margin = Math.round((frame * padding) / 100);
    var ground = Math.min(96, 100 - padding);

    var lines = [
      'Create a single horizontal strip of ' + row.frames + ' frames, ' + row.frames * frame + ' x ' + frame +
        ' pixels, on ' + background + ' background. Each frame is exactly ' + frame + ' x ' + frame + ' px.',
      '',
      'The strip is cut into ' + frame + ' px squares by a program, so the grid must be exact: the frames start at x = ' +
        edgeList(row.frames, frame) +
        ', there is no border or gap between them, and each frame holds one complete pose, centred in it and never crossing into the next frame.',
      '',
      'The subject is ' + subject + ', drawn as a ' + style + ', side view, facing RIGHT, identical in every frame, feet on an invisible ground line at ' +
        ground + '% of the frame height.',
      opts.reference
        ? 'It is the character in the attached reference picture: copy it exactly - same colours, same markings, same proportions, same style - and ignore that picture\'s own background, pose and framing.'
        : null,
      '',
      'The ' + row.frames + ' frames together show: ' + (kind.rows[row.name] || '') + '.',
    ];

    // The reference line is only there when a picture is attached.
    lines = lines.filter(function (line) {
      return line !== null;
    });

    if (padding > 0) {
      lines.push('');
      lines.push(
        'Padding: leave at least ' + padding + '% of every frame empty as a margin on all four sides - about ' +
          margin + ' px - and let nothing, not even a tail or a wing tip, enter it or touch a frame edge.',
      );
    }

    lines.push('');
    lines.push('No text, no grid lines, no borders, no watermark.');
    lines.push('');
    lines.push(CLOSING_LINE);

    return lines.join('\n');
  }

  return {
    SHEET: SHEET,
    PADDING: PADDING,
    CLOSING_LINE: CLOSING_LINE,
    REFERENCE_LINES: REFERENCE_LINES,
    ROWS: ROWS,
    KINDS: KINDS,
    KIND_IDS: KIND_IDS,
    buildPrompt: buildPrompt,
    buildRowPrompt: buildRowPrompt,
  };
});
