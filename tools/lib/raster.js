/**
 * A very small software rasteriser: enough shapes to draw a cartoon animal,
 * with alpha blending and supersampled edges.
 *
 * Shapes are described as implicit functions (is this point inside?) and each
 * pixel is sampled on a sub-grid, which gives clean anti-aliased curves
 * without any geometry code.
 */

/** Sub-samples per axis inside one pixel. 3 means 9 samples. */
const SAMPLES = 3;

class Raster {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  clear() {
    this.data.fill(0);
  }

  /** Source-over blend of one colour into one pixel. */
  blend(x, y, [r, g, b], alpha) {
    if (alpha <= 0 || x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const i = (y * this.width + x) * 4;
    const dstA = this.data[i + 3] / 255;
    const outA = alpha + dstA * (1 - alpha);
    if (outA <= 0) return;

    this.data[i] = (r * alpha + this.data[i] * dstA * (1 - alpha)) / outA;
    this.data[i + 1] = (g * alpha + this.data[i + 1] * dstA * (1 - alpha)) / outA;
    this.data[i + 2] = (b * alpha + this.data[i + 2] * dstA * (1 - alpha)) / outA;
    this.data[i + 3] = outA * 255;
  }

  /**
   * Fill every pixel whose sub-samples fall inside `inside`.
   *
   * @param {{x0: number, y0: number, x1: number, y1: number}} bounds area to test
   * @param {(x: number, y: number) => boolean} inside implicit shape test
   * @param {number[]} colour [r, g, b]
   * @param {number} [alpha=1]
   */
  fill(bounds, inside, colour, alpha = 1) {
    const x0 = Math.max(0, Math.floor(bounds.x0));
    const y0 = Math.max(0, Math.floor(bounds.y0));
    const x1 = Math.min(this.width - 1, Math.ceil(bounds.x1));
    const y1 = Math.min(this.height - 1, Math.ceil(bounds.y1));
    const step = 1 / SAMPLES;
    const total = SAMPLES * SAMPLES;

    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        let hits = 0;
        for (let sy = 0; sy < SAMPLES; sy += 1) {
          for (let sx = 0; sx < SAMPLES; sx += 1) {
            if (inside(x + (sx + 0.5) * step, y + (sy + 0.5) * step)) hits += 1;
          }
        }
        if (hits > 0) this.blend(x, y, colour, (hits / total) * alpha);
      }
    }
  }

  /** Axis-aligned or rotated ellipse. `rotation` is in radians. */
  ellipse(cx, cy, rx, ry, colour, { alpha = 1, rotation = 0 } = {}) {
    const cos = Math.cos(-rotation);
    const sin = Math.sin(-rotation);
    const reach = Math.max(rx, ry) + 1;
    this.fill(
      { x0: cx - reach, y0: cy - reach, x1: cx + reach, y1: cy + reach },
      (x, y) => {
        const dx = x - cx;
        const dy = y - cy;
        const rotatedX = dx * cos - dy * sin;
        const rotatedY = dx * sin + dy * cos;
        return (rotatedX / rx) ** 2 + (rotatedY / ry) ** 2 <= 1;
      },
      colour,
      alpha,
    );
  }

  circle(cx, cy, radius, colour, options) {
    this.ellipse(cx, cy, radius, radius, colour, options);
  }

  /** Rectangle with rounded corners, given as two opposite corners. */
  roundedRect(x, y, width, height, radius, colour, { alpha = 1 } = {}) {
    const r = Math.min(radius, width / 2, height / 2);
    this.fill(
      { x0: x - 1, y0: y - 1, x1: x + width + 1, y1: y + height + 1 },
      (px, py) => {
        if (px < x || py < y || px > x + width || py > y + height) return false;
        const cx = Math.min(Math.max(px, x + r), x + width - r);
        const cy = Math.min(Math.max(py, y + r), y + height - r);
        return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
      },
      colour,
      alpha,
    );
  }

  /** A thick line with rounded ends - used for legs, tails and whiskers. */
  capsule(x0, y0, x1, y1, radius, colour, { alpha = 1 } = {}) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const lengthSquared = dx * dx + dy * dy || 1;
    const reach = radius + 1;
    this.fill(
      {
        x0: Math.min(x0, x1) - reach,
        y0: Math.min(y0, y1) - reach,
        x1: Math.max(x0, x1) + reach,
        y1: Math.max(y0, y1) + reach,
      },
      (px, py) => {
        // Distance from the point to the segment.
        let t = ((px - x0) * dx + (py - y0) * dy) / lengthSquared;
        t = Math.min(1, Math.max(0, t));
        const nx = x0 + t * dx;
        const ny = y0 + t * dy;
        return (px - nx) ** 2 + (py - ny) ** 2 <= radius * radius;
      },
      colour,
      alpha,
    );
  }

  triangle(points, colour, { alpha = 1 } = {}) {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const sign = (ax, ay, bx, by, cx, cy) => (ax - cx) * (by - cy) - (bx - cx) * (ay - cy);

    this.fill(
      { x0: Math.min(...xs) - 1, y0: Math.min(...ys) - 1, x1: Math.max(...xs) + 1, y1: Math.max(...ys) + 1 },
      (px, py) => {
        const d1 = sign(px, py, points[0][0], points[0][1], points[1][0], points[1][1]);
        const d2 = sign(px, py, points[1][0], points[1][1], points[2][0], points[2][1]);
        const d3 = sign(px, py, points[2][0], points[2][1], points[0][0], points[0][1]);
        const hasNegative = d1 < 0 || d2 < 0 || d3 < 0;
        const hasPositive = d1 > 0 || d2 > 0 || d3 > 0;
        return !(hasNegative && hasPositive);
      },
      colour,
      alpha,
    );
  }

  /**
   * Box-downsample into a smaller raster. Drawing at 3x and shrinking gives
   * the sprites smooth edges without a real anti-aliasing pipeline.
   */
  downsample(factor) {
    const out = new Raster(this.width / factor, this.height / factor);
    const area = factor * factor;

    for (let y = 0; y < out.height; y += 1) {
      for (let x = 0; x < out.width; x += 1) {
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        for (let sy = 0; sy < factor; sy += 1) {
          for (let sx = 0; sx < factor; sx += 1) {
            const i = ((y * factor + sy) * this.width + (x * factor + sx)) * 4;
            const alpha = this.data[i + 3] / 255;
            // Weight colour by alpha so transparent pixels do not darken edges.
            r += this.data[i] * alpha;
            g += this.data[i + 1] * alpha;
            b += this.data[i + 2] * alpha;
            a += alpha;
          }
        }
        const i = (y * out.width + x) * 4;
        if (a > 0) {
          out.data[i] = r / a;
          out.data[i + 1] = g / a;
          out.data[i + 2] = b / a;
        }
        out.data[i + 3] = (a / area) * 255;
      }
    }
    return out;
  }

  /** Copy this raster into another at (dx, dy). */
  blitInto(target, dx, dy) {
    for (let y = 0; y < this.height; y += 1) {
      const targetY = dy + y;
      if (targetY < 0 || targetY >= target.height) continue;
      for (let x = 0; x < this.width; x += 1) {
        const targetX = dx + x;
        if (targetX < 0 || targetX >= target.width) continue;
        const from = (y * this.width + x) * 4;
        const to = (targetY * target.width + targetX) * 4;
        target.data[to] = this.data[from];
        target.data[to + 1] = this.data[from + 1];
        target.data[to + 2] = this.data[from + 2];
        target.data[to + 3] = this.data[from + 3];
      }
    }
  }
}

module.exports = { Raster, SAMPLES };
