/**
 * Drawing helpers shared by every placeholder species.
 *
 * Each body part is drawn outline-first - a slightly larger shape in the
 * outline colour, then the fill on top - so the sprites stay readable against
 * any wallpaper, which is the one thing a desktop pet cannot compromise on.
 */

/** Outline thickness, as a fraction of the frame. */
const STROKE = 0.016;

/**
 * Bundle a raster and a palette into the little context the shape helpers
 * take, with `px` converting fractional coordinates into pixels.
 */
function createDrawContext(raster, palette, species) {
  return {
    raster,
    palette,
    species,
    size: raster.width,
    stroke: STROKE * raster.width,
    px: (value) => value * raster.width,
  };
}

/* ------------------------------------------------------------------ *
 * Shape helpers - every body part is drawn outline-first so the pet
 * stays readable on top of any wallpaper.
 * ------------------------------------------------------------------ */

function blob(ctx, cx, cy, rx, ry, colour, rotation = 0) {
  const { raster, px, stroke, palette } = ctx;
  raster.ellipse(px(cx), px(cy), px(rx) + stroke, px(ry) + stroke, palette.outline, { rotation });
  raster.ellipse(px(cx), px(cy), px(rx), px(ry), colour, { rotation });
}

function limb(ctx, x0, y0, x1, y1, radius, colour) {
  const { raster, px, stroke, palette } = ctx;
  raster.capsule(px(x0), px(y0), px(x1), px(y1), px(radius) + stroke, palette.outline);
  raster.capsule(px(x0), px(y0), px(x1), px(y1), px(radius), colour);
}

function spike(ctx, points, colour) {
  const { raster, px, palette, stroke } = ctx;
  // Grow the triangle around its centroid to fake an outline.
  const cx = (points[0][0] + points[1][0] + points[2][0]) / 3;
  const cy = (points[0][1] + points[1][1] + points[2][1]) / 3;
  const grown = points.map(([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    const length = Math.hypot(dx, dy) || 1;
    const grow = stroke / ctx.size;
    return [px(x + (dx / length) * grow * 1.6), px(y + (dy / length) * grow * 1.6)];
  });
  raster.triangle(grown, palette.outline);
  raster.triangle(points.map(([x, y]) => [px(x), px(y)]), colour);
}

/** A four-pointed sparkle, for the stars that spin over a dazed pet. */
function sparkle(ctx, x, y, size, colour) {
  const { raster, px } = ctx;
  raster.capsule(px(x - size), px(y), px(x + size), px(y), px(size * 0.3), colour);
  raster.capsule(px(x), px(y - size), px(x), px(y + size), px(size * 0.3), colour);
}


module.exports = { createDrawContext, blob, limb, spike, sparkle, STROKE };
