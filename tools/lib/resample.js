/**
 * Image resampling for the sprite-sheet packer.
 *
 * AI models almost never return exactly the canvas size they were asked for -
 * a "1024 x 1280" request comes back as 1122 x 1402 - so a sheet has to be
 * rescaled onto the grid before it can be sliced. Getting that wrong shows up
 * as sprites drifting out of their cells further down the sheet.
 */

/**
 * Resize straight RGBA pixels with a box filter.
 *
 * Alpha-weighted, so the colour of a transparent pixel never bleeds into its
 * visible neighbours and leaves a dark halo around the artwork.
 *
 * @param {{width: number, height: number, data: Uint8ClampedArray}} image
 * @param {number} width target width
 * @param {number} height target height
 * @returns {{width: number, height: number, data: Uint8ClampedArray}}
 */
function resize(image, width, height) {
  if (image.width === width && image.height === height) return image;

  const out = new Uint8ClampedArray(width * height * 4);
  const scaleX = image.width / width;
  const scaleY = image.height / height;

  for (let y = 0; y < height; y += 1) {
    const y0 = Math.floor(y * scaleY);
    const y1 = Math.max(y0 + 1, Math.min(image.height, Math.ceil((y + 1) * scaleY)));

    for (let x = 0; x < width; x += 1) {
      const x0 = Math.floor(x * scaleX);
      const x1 = Math.max(x0 + 1, Math.min(image.width, Math.ceil((x + 1) * scaleX)));

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let samples = 0;

      for (let sy = y0; sy < y1; sy += 1) {
        for (let sx = x0; sx < x1; sx += 1) {
          const i = (sy * image.width + sx) * 4;
          const alpha = image.data[i + 3] / 255;
          r += image.data[i] * alpha;
          g += image.data[i + 1] * alpha;
          b += image.data[i + 2] * alpha;
          a += alpha;
          samples += 1;
        }
      }

      const i = (y * width + x) * 4;
      if (a > 0) {
        out[i] = r / a;
        out[i + 1] = g / a;
        out[i + 2] = b / a;
      }
      out[i + 3] = (a / samples) * 255;
    }
  }

  return { width, height, data: out };
}

/**
 * Make every pixel close to `colour` transparent, and fade the ones just
 * outside the tolerance so the artwork does not keep a coloured fringe.
 *
 * @param {{data: Uint8ClampedArray}} image modified in place
 * @param {[number, number, number]} colour
 * @param {number} tolerance 0-160ish
 * @returns {number} how many pixels were cleared
 */
function keyOut(image, [r, g, b], tolerance) {
  const feather = Math.max(8, tolerance * 0.5);
  const { data } = image;
  let cleared = 0;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const distance = Math.sqrt(
      (data[i] - r) ** 2 + (data[i + 1] - g) ** 2 + (data[i + 2] - b) ** 2,
    );

    if (distance <= tolerance) {
      data[i + 3] = 0;
      cleared += 1;
    } else if (distance <= tolerance + feather) {
      const edge = (distance - tolerance) / feather;
      data[i + 3] = Math.min(data[i + 3], Math.round(255 * edge));
    }
  }
  return cleared;
}

/**
 * Drop nearly-transparent pixels outright.
 *
 * Image models like to add a soft glow around a sprite. It is invisible on
 * their preview and very visible as a halo once the pet is standing on a
 * desktop, so anything below the threshold is cleared.
 *
 * @param {{data: Uint8ClampedArray}} image modified in place
 * @param {number} threshold 0-254
 */
function clearFaintPixels(image, threshold) {
  if (threshold <= 0) return 0;
  const { data } = image;
  let cleared = 0;

  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 0 && data[i] < threshold) {
      data[i] = 0;
      cleared += 1;
    }
  }
  return cleared;
}

/** The most common colour among the four corners, used for auto-keying. */
function cornerColour(image) {
  const at = (x, y) => {
    const i = (y * image.width + x) * 4;
    return [image.data[i], image.data[i + 1], image.data[i + 2], image.data[i + 3]];
  };

  const corners = [
    at(0, 0),
    at(image.width - 1, 0),
    at(0, image.height - 1),
    at(image.width - 1, image.height - 1),
  ];

  // Already transparent in the corners: nothing to key out.
  if (corners.every((corner) => corner[3] === 0)) return null;

  const counts = new Map();
  for (const [r, g, b, a] of corners) {
    if (a === 0) continue;
    const key = `${r},${g},${b}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  if (!counts.size) return null;

  const [best] = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  return best[0].split(',').map(Number);
}

module.exports = { resize, keyOut, clearFaintPixels, cornerColour };
