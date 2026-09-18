/**
 * The "make a pet" window.
 *
 * Four steps in one page: describe the character, copy the prompt, drop the
 * generated picture back in, name it. The last step is what Sprite Studio
 * cannot do from a browser - it hands the finished sheet to the main process,
 * which writes the pack and puts the pet on screen.
 *
 * The prompt itself comes from tools/lib/prompt-data.js, the same file the
 * command-line tools use.
 */
const api = window.toonCreator;
const P = window.ToonPrompt;
/** Shared with the command-line packer: see tools/lib/grid-tidy.js. */
const G = window.ToonGrid;
const $ = (id) => document.getElementById(id);

const state = {
  kind: 'creature',
  /** True once the user has typed in the prompt themselves. */
  promptEdited: false,
  /** The cleaned-up sheet, ready to save. */
  sheet: null,
  /** The picture as it was dropped in, so tweaks re-run from the original. */
  source: null,
  /** Extra background colours the user has clicked on. */
  keyed: [],
  /** The reference picture, when the user says they are attaching one. */
  reference: null,
  flip: false,
  playing: 0,
  lastTick: 0,
  takenNames: [],
  /** Pending debounced re-slice, and the readouts beside the sliders. */
  timer: 0,
  readouts: [],
  /** True once the feet line has been moved by hand, so nothing overrides it. */
  anchorTouched: false,
};

/* ------------------------------------------------------------------ *
 * Step 1 and 2: description and prompt
 * ------------------------------------------------------------------ */

function buildKindButtons() {
  for (const id of P.KIND_IDS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.kind = id;
    button.textContent = P.KINDS[id].label;
    button.addEventListener('click', () => {
      state.kind = id;
      // Flying and climbing characters almost always want the matching mode.
      if (id === 'flyer') $('movement').value = 'flyer';
      else if (id === 'climber') $('movement').value = 'climber';
      refreshKinds();
      refreshPrompt();
    });
    $('kinds').appendChild(button);
  }
  refreshKinds();
}

function refreshKinds() {
  for (const button of $('kinds').querySelectorAll('button')) {
    button.classList.toggle('selected', button.dataset.kind === state.kind);
  }
}

function promptOptions() {
  return {
    subject: $('subject').value.trim() || $('subject').placeholder,
    kind: state.kind,
    style: $('style').value.trim(),
    colours: $('colours').value.trim(),
    background: $('background').value,
    pixelArt: $('pixelArt').checked,
    padding: Number($('padding').value),
    // The picture itself is attached in the user's image tool; the prompt only
    // has to know that there will be one.
    reference: $('useReference').checked,
    notes: $('notes').value.trim(),
  };
}

/** Rewrite the prompt, unless the user has taken it over. */
function refreshPrompt({ force = false } = {}) {
  if (state.promptEdited && !force) return;
  $('prompt').value = P.buildPrompt(promptOptions());
  state.promptEdited = false;
  $('promptState').textContent = '';
}

function wireDescription() {
  for (const id of ['subject', 'style', 'colours', 'notes', 'background', 'pixelArt']) {
    $(id).addEventListener('input', () => refreshPrompt());
    $(id).addEventListener('change', () => refreshPrompt());
  }

  // The reference slot only appears once the box is ticked.
  $('useReference').addEventListener('change', () => {
    const wanted = $('useReference').checked;
    $('referenceBox').hidden = !wanted;
    if (!wanted) clearReference();
    refreshPrompt();
  });

  $('padding').addEventListener('input', () => {
    const percent = Number($('padding').value);
    $('paddingValue').textContent = `${percent}%`;
    refreshPrompt();

    // The margin the prompt asks for is also where the feet will end up, so
    // the feet line follows it - until the user moves that slider themselves.
    if (!state.anchorTouched) {
      $('anchor').value = String((Math.min(96, 100 - percent) / 100).toFixed(2));
      updateReadouts();
      drawPreview();
    }
  });

  // Typing in the prompt takes it over: the form stops overwriting it.
  $('prompt').addEventListener('input', () => {
    state.promptEdited = true;
    $('promptState').textContent = 'edited by you';
  });

  $('resetPrompt').addEventListener('click', () => {
    refreshPrompt({ force: true });
    $('promptState').textContent = 'rewritten';
    setTimeout(() => {
      if ($('promptState').textContent === 'rewritten') $('promptState').textContent = '';
    }, 2000);
  });

  $('copyPrompt').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('prompt').value);
      $('promptState').textContent = 'copied';
    } catch {
      $('prompt').select();
      $('promptState').textContent = 'press Ctrl/Cmd + C';
    }
    setTimeout(() => {
      if (!state.promptEdited) $('promptState').textContent = '';
    }, 2500);
  });
}

/** The optional picture of the character, shown so it is not forgotten. */
function wireReference() {
  const drop = $('refDrop');

  drop.addEventListener('click', () => $('refFile').click());
  drop.addEventListener('dragover', (event) => {
    event.preventDefault();
    drop.classList.add('over');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (event) => {
    event.preventDefault();
    drop.classList.remove('over');
    showReference(event.dataTransfer.files[0]);
  });

  $('refFile').addEventListener('change', () => showReference($('refFile').files[0]));
  $('refClear').addEventListener('click', clearReference);
}

function showReference(file) {
  if (!file || !file.type.startsWith('image/')) return;

  clearReference();
  state.reference = { name: file.name, url: URL.createObjectURL(file) };
  $('refImage').src = state.reference.url;
  $('refName').textContent = file.name;
  $('refPreview').hidden = false;
  $('refDrop').hidden = true;
}

function clearReference() {
  if (state.reference) URL.revokeObjectURL(state.reference.url);
  state.reference = null;
  $('refImage').removeAttribute('src');
  $('refPreview').hidden = true;
  $('refDrop').hidden = false;
  $('refFile').value = '';
}

/* ------------------------------------------------------------------ *
 * Step 3: the picture
 * ------------------------------------------------------------------ */

function grid() {
  return {
    columns: clamp(parseInt($('columns').value, 10) || P.SHEET.columns, 1, 16),
    rows: clamp(parseInt($('rows').value, 10) || P.SHEET.rows, 1, 16),
    frame: clamp(parseInt($('frameSize').value, 10) || P.SHEET.frameSize, 16, 512),
    tolerance: clamp(parseInt($('tolerance').value, 10) || 0, 0, 160),
    trim: clamp(parseInt($('cellTrim').value, 10) || 0, 0, 24),
  };
}

function wireDrop() {
  const drop = $('drop');
  drop.addEventListener('click', () => $('file').click());
  drop.addEventListener('dragover', (event) => {
    event.preventDefault();
    drop.classList.add('over');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (event) => {
    event.preventDefault();
    drop.classList.remove('over');
    loadFiles([...event.dataTransfer.files]);
  });
  $('file').addEventListener('change', () => loadFiles([...$('file').files]));

  $('flip').addEventListener('click', () => {
    state.flip = !state.flip;
  });

  // Clicking a background pixel removes that colour as well.
  $('sheet').addEventListener('click', (event) => {
    if (!state.sheet) return;
    const bounds = $('sheet').getBoundingClientRect();
    const x = Math.floor(((event.clientX - bounds.left) / bounds.width) * state.sheet.width);
    const y = Math.floor(((event.clientY - bounds.top) / bounds.height) * state.sheet.height);
    const [r, g, b, a] = state.sheet
      .getContext('2d', { willReadFrequently: true })
      .getImageData(x, y, 1, 1).data;

    if (a === 0) {
      setStatus('That pixel is already transparent.');
      return;
    }
    state.keyed.push([r, g, b]);
    process();
    setStatus(`Removed rgb(${r}, ${g}, ${b}).`);
  });
}

async function loadFiles(files) {
  const images = files.filter((file) => file.type.startsWith('image/'));
  if (!images.length) {
    setStatus('That was not an image file.', true);
    return;
  }

  try {
    state.source = await Promise.all(images.map((file) => createImageBitmap(file)));
    state.keyed = [];
    if (state.source.length > 1) $('rows').value = String(state.source.length);
    updateReadouts();
    process();

    $('previewWrap').hidden = false;
    $('tweaks').hidden = false;
    if (!$('name').value.trim()) $('name').value = suggestName();
    updateSaveButton();
  } catch (error) {
    setStatus(`Could not read that image: ${error.message}`, true);
  }
}

/** Re-run the whole clean-up from the original picture. */
function process() {
  if (!state.source) return;

  const { columns, rows, frame, tolerance, trim } = grid();
  const sheetRows = state.source.length > 1 ? state.source.length : rows;
  const tidy = $('tidy').checked;

  const canvas = document.createElement('canvas');
  canvas.width = columns * frame;
  canvas.height = sheetRows * frame;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  if (state.source.length > 1) {
    // One image per row, stacked in the order they were chosen.
    state.source.forEach((bitmap, index) => {
      ctx.drawImage(bitmap, 0, index * frame, canvas.width, frame);
    });
  } else {
    // Models rarely return exactly the canvas they were asked for, so the
    // sheet is scaled onto the grid - after the border around the artwork has
    // been measured, because a stray margin shifts every column along.
    const source = tidy ? croppedSource(state.source[0], tolerance) : null;
    if (source) ctx.drawImage(source.canvas, source.x, source.y, source.width, source.height, 0, 0, canvas.width, canvas.height);
    else ctx.drawImage(state.source[0], 0, 0, canvas.width, canvas.height);
  }

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const colours = [...state.keyed];

  // Whatever is in the corner is almost always the background.
  const corner = image.data.slice(0, 4);
  if (corner[3] > 0) colours.unshift([corner[0], corner[1], corner[2]]);

  for (const colour of colours) keyOut(image, colour, tolerance);
  clearFaint(image, 24);

  const tidied = tidy ? G.tidyCells(image, columns, sheetRows) : { moved: 0, cleared: 0 };
  if (trim > 0) trimCells(image, columns, sheetRows, trim);

  ctx.putImageData(image, 0, 0);
  state.sheet = canvas;
  drawPreview();

  const notes = [];
  if (tidied.moved) notes.push(`${tidied.moved} pose${tidied.moved === 1 ? '' : 's'} straightened`);
  if (tidied.cleared) notes.push(`${tidied.cleared} stray bit${tidied.cleared === 1 ? '' : 's'} removed`);
  const tail = notes.length ? `, ${notes.join(', ')}` : '';
  setStatus(`Ready: ${canvas.width} x ${canvas.height}, ${columns} x ${rows} frames${tail}.`);
}

/**
 * The artwork inside the picture, without the empty border around it.
 *
 * Models like to leave a margin round the outside of a sheet. Scaling that
 * margin onto the grid pushes every pose off its cell, which is what a
 * crooked-looking sheet usually is - so it is measured and cut off first.
 *
 * @returns {{canvas: HTMLCanvasElement, x: number, y: number, width: number, height: number}|null}
 */
function croppedSource(bitmap, tolerance) {
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const colours = [...state.keyed];
  const corner = image.data.slice(0, 4);
  if (corner[3] > 0) colours.unshift([corner[0], corner[1], corner[2]]);
  for (const colour of colours) keyOut(image, colour, tolerance);

  const box = G.contentBox(image);
  if (!box) return null;

  return {
    canvas,
    x: box.left,
    y: box.top,
    width: box.right - box.left + 1,
    height: box.bottom - box.top + 1,
  };
}

/** Re-slicing a whole sheet is not cheap, so a dragged slider waits its turn. */
function scheduleProcess() {
  clearTimeout(state.timer);
  state.timer = setTimeout(process, 150);
}

/** Make everything close to `colour` transparent, fading the edge. */
function keyOut(image, [r, g, b], tolerance) {
  const feather = Math.max(8, tolerance * 0.5);
  const { data } = image;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const distance = Math.sqrt((data[i] - r) ** 2 + (data[i + 1] - g) ** 2 + (data[i + 2] - b) ** 2);
    if (distance <= tolerance) data[i + 3] = 0;
    else if (distance <= tolerance + feather) {
      data[i + 3] = Math.min(data[i + 3], Math.round(255 * ((distance - tolerance) / feather)));
    }
  }
}

/** Drop the soft glow image models like to add around a sprite. */
function clearFaint(image, threshold) {
  const { data } = image;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 0 && data[i] < threshold) data[i] = 0;
  }
}

/**
 * Wipe a thin border inside every cell. Models routinely let a tail cross
 * into the next frame, and in the app that shows up as a smear beside the pet.
 */
function trimCells(image, columns, rows, trim) {
  const cellWidth = Math.floor(image.width / columns);
  const cellHeight = Math.floor(image.height / rows);
  const { data, width } = image;

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x0 = column * cellWidth;
      const y0 = row * cellHeight;

      for (let y = y0; y < y0 + cellHeight; y += 1) {
        for (let x = x0; x < x0 + cellWidth; x += 1) {
          const border =
            x - x0 < trim || y - y0 < trim || x0 + cellWidth - x <= trim || y0 + cellHeight - y <= trim;
          if (border) data[(y * width + x) * 4 + 3] = 0;
        }
      }
    }
  }
}

/* ------------------------------------------------------------------ *
 * The preview, and the guides drawn over it
 * ------------------------------------------------------------------ */

/** Draw the cleaned-up sheet, then the guides on top of it. */
function drawPreview() {
  if (!state.sheet) return;

  const preview = $('sheet');
  preview.width = state.sheet.width;
  preview.height = state.sheet.height;

  const ctx = preview.getContext('2d');
  ctx.clearRect(0, 0, preview.width, preview.height);
  ctx.drawImage(state.sheet, 0, 0);
  drawGuides(ctx, preview);
}

/**
 * The frame lines. They exist to show where the grid falls, so they are
 * painted on the preview canvas only - `state.sheet` is what gets saved, and
 * it never sees them.
 */
function drawGuides(ctx, preview) {
  if (!$('gridOn').checked) return;

  const { columns, rows, frame } = grid();
  const rowCount = state.source && state.source.length > 1 ? state.source.length : rows;

  // The canvas is displayed a lot smaller than it is, so a one-pixel line
  // would disappear. Scale the pen by however much CSS is shrinking it.
  const shownWidth = preview.getBoundingClientRect().width || preview.width;
  const scale = preview.width / Math.max(1, shownWidth);
  const pen = Math.max(1, scale * (Number($('lineWidth').value) || 1.5));
  const colour = $('lineColour').value || '#f49e4c';

  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineWidth = pen;

  // Cell boundaries, with the outside edge pulled in so it is not half-clipped.
  ctx.beginPath();
  for (let column = 0; column <= columns; column += 1) {
    const x = Math.min(column * frame, preview.width - pen / 2);
    ctx.moveTo(x, 0);
    ctx.lineTo(x, preview.height);
  }
  for (let row = 0; row <= rowCount; row += 1) {
    const y = Math.min(row * frame, preview.height - pen / 2);
    ctx.moveTo(0, y);
    ctx.lineTo(preview.width, y);
  }
  ctx.stroke();

  // Where the feet sit inside each frame - the anchor saved with the pack.
  if ($('gridFeet').checked) {
    const anchor = Number($('anchor').value) || 0.92;
    ctx.globalAlpha = 0.5;
    ctx.setLineDash([pen * 5, pen * 5]);
    ctx.beginPath();
    for (let row = 0; row < rowCount; row += 1) {
      const y = row * frame + anchor * frame;
      ctx.moveTo(0, y);
      ctx.lineTo(preview.width, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // Which row is which animation, outlined so it reads on any picture.
  if ($('gridLabels').checked) {
    const size = Math.max(11 * scale, frame * 0.11);
    ctx.font = `650 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textBaseline = 'top';
    ctx.lineWidth = Math.max(1, size / 6);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillStyle = colour;

    for (let row = 0; row < rowCount; row += 1) {
      const name = P.ROWS[row] ? P.ROWS[row].name : `row ${row + 1}`;
      const x = pen + size * 0.35;
      const y = row * frame + pen + size * 0.3;
      ctx.strokeText(name, x, y);
      ctx.fillText(name, x, y);
    }
  }

  ctx.restore();
}

/**
 * Every slider in step 3: how its value reads, and whether changing it means
 * the picture has to be sliced again.
 */
const SLIDERS = {
  columns: { format: (value) => value, reslice: true },
  rows: { format: (value) => value, reslice: true },
  frameSize: { format: (value) => `${value} px`, reslice: true },
  tolerance: { format: (value) => value, reslice: true },
  cellTrim: { format: (value) => `${value} px`, reslice: true },
  // The feet line is a guide only - nothing about the picture changes.
  anchor: { format: (value) => `${Math.round(Number(value) * 100)}%`, reslice: false },
};

/** A function, not a constant: the sheet format is read from P at call time. */
function sliderDefaults() {
  return {
    columns: P.SHEET.columns,
    rows: P.SHEET.rows,
    frameSize: P.SHEET.frameSize,
    tolerance: 60,
    cellTrim: 3,
    anchor: 0.92,
  };
}

function updateReadouts() {
  for (const show of state.readouts) show();
}

function wireGrid() {
  for (const [id, { format, reslice }] of Object.entries(SLIDERS)) {
    const input = $(id);
    const readout = $(`${id}Value`);
    const show = () => {
      readout.textContent = format(input.value);
    };

    state.readouts.push(show);
    show();

    input.addEventListener('input', () => {
      show();
      if (id === 'anchor') state.anchorTouched = true;
      // The lines follow the slider straight away; the slower work waits.
      drawPreview();
      if (reslice) scheduleProcess();
    });
  }

  for (const id of ['gridOn', 'gridLabels', 'gridFeet', 'lineColour', 'lineWidth']) {
    $(id).addEventListener('input', drawPreview);
  }

  $('tidy').addEventListener('change', () => process());

  $('resetGrid').addEventListener('click', () => {
    for (const [id, value] of Object.entries(sliderDefaults())) $(id).value = String(value);
    updateReadouts();
    process();
  });

  // Resizing changes how far the canvas is scaled down, and with it how thick
  // a line has to be to stay visible.
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(drawPreview, 120);
  });
}

/** The little looping preview of one row. */
function tickPreview(now) {
  requestAnimationFrame(tickPreview);
  if (!state.sheet) return;

  const index = parseInt($('animation').value, 10) || 0;
  const row = P.ROWS[index];
  const { columns, frame } = grid();

  if (now - state.lastTick > 1000 / 8) {
    state.lastTick = now;
    state.playing = (state.playing + 1) % row.frames;
  }

  const canvas = $('playhead');
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  if (state.flip) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(
    state.sheet,
    Math.min(state.playing, columns - 1) * frame,
    index * frame,
    frame,
    frame,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  ctx.restore();
}

/* ------------------------------------------------------------------ *
 * Step 4: saving
 * ------------------------------------------------------------------ */

function suggestName() {
  const words = ($('subject').value.trim() || 'my pet').split(/\s+/).filter(Boolean);
  // "a fluffy shiba inu puppy" -> "Shiba Inu"
  const useful = words.filter((word) => !['a', 'an', 'the', 'with', 'and'].includes(word.toLowerCase()));
  return useful
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function packId() {
  return $('name')
    .value.trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function updateSaveButton() {
  const id = packId();
  const ready = Boolean(state.sheet) && Boolean(id);
  $('save').disabled = !ready;

  if (!state.sheet) $('saveState').textContent = 'drop a picture first';
  else if (!id) $('saveState').textContent = 'give it a name';
  else if (state.takenNames.includes(id)) $('saveState').textContent = `replaces the existing "${id}"`;
  else $('saveState').textContent = '';
}

async function save() {
  if (!state.sheet) return;
  const { columns, rows, frame } = grid();

  $('save').disabled = true;
  setStatus('Saving...');

  try {
    const blob = await new Promise((resolve) => state.sheet.toBlob(resolve, 'image/png'));
    const png = new Uint8Array(await blob.arrayBuffer());

    const result = await api.save({
      id: packId(),
      name: $('name').value.trim(),
      movement: $('movement').value,
      scale: Number($('scale').value),
      anchor: Number($('anchor').value),
      columns,
      rows: state.source && state.source.length > 1 ? state.source.length : rows,
      frame,
      pixelArt: $('pixelArt').checked,
      png,
    });

    if (!result?.ok) throw new Error(result?.error ?? 'unknown problem');

    setStatus(`Added! ${$('name').value.trim()} is on your screen now.`);
    $('saveState').textContent = 'added';
    setTimeout(() => api.close(), 1400);
  } catch (error) {
    setStatus(`Could not add it: ${error.message}`, true);
    $('save').disabled = false;
  }
}

/* ------------------------------------------------------------------ */

function setStatus(message, isError = false) {
  const status = $('status');
  status.textContent = message;
  status.classList.toggle('error', isError);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function boot() {
  if (!api || !P || !G) {
    setStatus('This window did not load properly - please close and reopen it.', true);
    return;
  }

  buildKindButtons();
  wireDescription();
  wireReference();
  wireDrop();
  wireGrid();

  for (const row of P.ROWS) {
    const option = document.createElement('option');
    option.value = String(P.ROWS.indexOf(row));
    option.textContent = row.name;
    $('animation').appendChild(option);
  }

  $('name').addEventListener('input', updateSaveButton);
  $('scale').addEventListener('input', (event) => {
    $('scaleValue').textContent = `${Math.round(Number(event.target.value) * 100)}%`;
  });
  $('save').addEventListener('click', save);
  $('close').addEventListener('click', () => api.close());

  refreshPrompt();
  updateSaveButton();
  requestAnimationFrame(tickPreview);

  api
    .ready()
    .then((info) => {
      state.takenNames = info?.packs ?? [];
    })
    .catch(() => {});
}

boot();
