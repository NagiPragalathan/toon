/**
 * Straightening a sheet the model did not quite line up.
 *
 * Loaded two ways, like prompt-data.js: `require`d by tools/make-pack.js in
 * Node, and pulled in as a plain <script> by the creator window, so the packer
 * and the app do exactly the same thing to a picture.
 *
 * Everything here works on `{ data, width, height }` - an ImageData in the
 * browser, a decoded PNG in Node.
 *
 * Two problems, both of which make a sheet look crooked:
 *
 *   1. a margin around the whole picture, which shifts every column along once
 *      the sheet is scaled onto the grid;
 *   2. poses drawn off-centre, or creeping further right with each column.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ToonGrid = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  /** Alpha at or below this is background, not drawing. */
  var INK = 24;

  /**
   * The box around everything that is not transparent, and how many pixels it
   * is made of. The pixel count is what tells a pose apart from a sliver that
   * leaked in from the frame next door.
   *
   * @returns {{left:number, top:number, right:number, bottom:number, pixels:number}|null}
   */
  function inkBox(image, x0, y0, width, height) {
    var data = image.data;
    var left = Infinity;
    var top = Infinity;
    var right = -1;
    var bottom = -1;
    var pixels = 0;

    for (var y = y0; y < y0 + height; y += 1) {
      for (var x = x0; x < x0 + width; x += 1) {
        if (data[(y * image.width + x) * 4 + 3] <= INK) continue;
        pixels += 1;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }

    return right < 0 ? null : { left: left, top: top, right: right, bottom: bottom, pixels: pixels };
  }

  /** The artwork inside the picture, or null when it already fills it. */
  function contentBox(image) {
    var box = inkBox(image, 0, 0, image.width, image.height);
    if (!box) return null;

    // Under half a percent of border is noise, not a margin worth cutting.
    var slack = Math.max(2, Math.round(Math.min(image.width, image.height) * 0.005));
    var tight =
      box.left <= slack &&
      box.top <= slack &&
      box.right >= image.width - 1 - slack &&
      box.bottom >= image.height - 1 - slack;

    return tight ? null : box;
  }

  /** Wipe one cell. */
  function clearCell(image, x0, y0, width, height) {
    for (var y = y0; y < y0 + height; y += 1) {
      for (var x = x0; x < x0 + width; x += 1) image.data[(y * image.width + x) * 4 + 3] = 0;
    }
  }

  /**
   * Cell by cell: throw away the slivers, and slide each real pose to the
   * middle of its own cell.
   *
   * Nothing is scaled or redrawn - a frame is only moved inside the cell it is
   * already in - so this can only ever straighten the columns, never change
   * the artwork.
   *
   * @returns {{moved:number, cleared:number}}
   */
  function tidyCells(image, columns, rows) {
    var cellWidth = Math.floor(image.width / columns);
    var cellHeight = Math.floor(image.height / rows);
    var source = image.data.slice(0);
    var data = image.data;
    var width = image.width;
    var moved = 0;
    var cleared = 0;

    for (var row = 0; row < rows; row += 1) {
      for (var column = 0; column < columns; column += 1) {
        var x0 = column * cellWidth;
        var y0 = row * cellHeight;
        var box = inkBox(image, x0, y0, cellWidth, cellHeight);
        if (!box) continue;

        // Too thin, too short or too faint to be a drawing: this is the tail
        // or the ear of the pose next door, and centring it would turn it into
        // a ghost frame.
        var debris =
          box.right - box.left < cellWidth * 0.12 ||
          box.bottom - box.top < cellHeight * 0.12 ||
          box.pixels < cellWidth * cellHeight * 0.015;

        if (debris) {
          clearCell(image, x0, y0, cellWidth, cellHeight);
          cleared += 1;
          continue;
        }

        // A pose filling the cell edge to edge is either meant to, or has
        // spilled over from next door; moving it would only make it worse.
        if (box.right - box.left >= cellWidth - 2) continue;

        var middle = x0 + cellWidth / 2;
        var shift = Math.round(middle - (box.left + box.right + 1) / 2);
        shift = Math.max(x0 - box.left, Math.min(x0 + cellWidth - 1 - box.right, shift));
        if (shift === 0) continue;

        clearCell(image, x0, y0, cellWidth, cellHeight);
        for (var y = box.top; y <= box.bottom; y += 1) {
          for (var x = box.left; x <= box.right; x += 1) {
            var from = (y * width + x) * 4;
            if (source[from + 3] === 0) continue;
            var to = (y * width + x + shift) * 4;
            data[to] = source[from];
            data[to + 1] = source[from + 1];
            data[to + 2] = source[from + 2];
            data[to + 3] = source[from + 3];
          }
        }
        moved += 1;
      }
    }

    return { moved: moved, cleared: cleared };
  }

  return {
    INK: INK,
    inkBox: inkBox,
    contentBox: contentBox,
    clearCell: clearCell,
    tidyCells: tidyCells,
  };
});
