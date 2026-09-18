/**
 * A rope, simulated instead of drawn as a straight line.
 *
 * Verlet integration with distance constraints: every point keeps its own
 * momentum (the difference between where it is and where it was), gravity
 * pulls it down, and then the segments are pulled back to length a few times
 * a frame. Both ends are pinned - one at the anchor, one at whatever is
 * hanging from it - and everything in between sags, whips and settles by
 * itself. That is what makes it read as a rope rather than a drawn line.
 *
 * It knows nothing about pets: it is given two points and a length.
 */

/** Points in the rope. More is smoother and slower; 12 is plenty at this size. */
const SEGMENTS = 12;

/** Constraint passes per frame. More passes means a stiffer, less stretchy rope. */
const ITERATIONS = 5;

/** Gravity on the rope itself, in pixels per second squared. Silk is light. */
const GRAVITY = 1200;

/** Momentum kept each frame, so a whipping rope calms down instead of ringing. */
const DAMPING = 0.97;

export class Rope {
  /**
   * @param {{x: number, y: number}} anchor the fixed end
   * @param {{x: number, y: number}} tip the hanging end
   * @param {number} [length] rope length; defaults to the distance between them
   */
  constructor(anchor, tip, length) {
    const span = Math.hypot(tip.x - anchor.x, tip.y - anchor.y);
    this.length = Math.max(1, length ?? span);
    this.points = [];

    // Start it straight between the two ends: it falls into shape in a frame
    // or two, which looks like the web being pulled taut.
    for (let i = 0; i <= SEGMENTS; i += 1) {
      const t = i / SEGMENTS;
      const x = anchor.x + (tip.x - anchor.x) * t;
      const y = anchor.y + (tip.y - anchor.y) * t;
      this.points.push({ x, y, px: x, py: y });
    }
  }

  /** Rest length of one segment. */
  get segmentLength() {
    return this.length / (this.points.length - 1);
  }

  /** Let the rope out, or reel it in. */
  setLength(length) {
    this.length = Math.max(1, length);
  }

  /**
   * Advance the simulation.
   *
   * @param {number} dt seconds
   * @param {{x: number, y: number}} anchor where the web is stuck
   * @param {{x: number, y: number}} tip where the pet is holding it
   */
  update(dt, anchor, tip) {
    const points = this.points;
    const step = Math.min(dt, 1 / 30); // a long frame must not explode the rope

    for (let i = 1; i < points.length - 1; i += 1) {
      const point = points[i];
      const vx = (point.x - point.px) * DAMPING;
      const vy = (point.y - point.py) * DAMPING;

      point.px = point.x;
      point.py = point.y;
      point.x += vx;
      point.y += vy + GRAVITY * step * step;
    }

    const rest = this.segmentLength;
    for (let pass = 0; pass < ITERATIONS; pass += 1) {
      // The ends are held: the anchor by the web, the tip by the pet.
      points[0].x = anchor.x;
      points[0].y = anchor.y;
      points[points.length - 1].x = tip.x;
      points[points.length - 1].y = tip.y;

      for (let i = 0; i < points.length - 1; i += 1) {
        const a = points[i];
        const b = points[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy) || 0.0001;
        const correction = (distance - rest) / distance / 2;
        const ox = dx * correction;
        const oy = dy * correction;

        // The first and last points are pinned, so they take no correction.
        if (i > 0) {
          a.x += ox;
          a.y += oy;
        }
        if (i + 1 < points.length - 1) {
          b.x -= ox;
          b.y -= oy;
        }
      }
    }
  }

  /** The rope as a list of points, anchor first. */
  path() {
    return this.points.map((point) => ({ x: point.x, y: point.y }));
  }
}
