/**
 * The web a climbing pet hangs and swings from.
 *
 * It exists only while the pet is actually using it - lowering itself down one
 * (`dangle`) or swinging across the screen on one (`swing`). A spider walking
 * the edges has no web out: silk trailing behind it everywhere it went made
 * the screen look like a cobweb, and meant repainting a line right across the
 * screen on every frame.
 *
 * The shape of the rope is simulated rather than drawn - see
 * [`rope.js`](./rope.js) - so it sags, whips and settles on its own.
 */
import { Rope } from './rope.js';

/** Extra pixels around the web when working out what to repaint. */
const REPAINT_PADDING = 2;

/** Where the pet holds the web: the top of its head, not its feet. */
export function silkTip(pet) {
  return { x: pet.x, y: pet.y - (pet.height ?? 0) * 0.92 };
}

/**
 * Shoot a web at a point and hold on to it.
 *
 * @param {number} length how much rope is let out; more than the distance to
 *   the anchor sags, less than it pulls the pet in
 */
export function hangSilk(pet, x, y, length) {
  const anchor = { x, y };

  pet.silk = {
    mode: 'hang',
    anchor,
    rope: new Rope(anchor, silkTip(pet), length),
  };
}

/**
 * Advance the rope. Called every frame from the pet, not from the state, so
 * the rope keeps moving whatever else the pet is doing.
 */
export function updateSilk(pet, dt) {
  const silk = pet.silk;
  if (!silk?.rope) return;

  silk.rope.update(dt, silk.anchor, silkTip(pet));
}

/** How far the pet is from the point it is hanging on. */
export function ropeSpan(pet) {
  const silk = pet.silk;
  if (!silk?.anchor) return 0;

  const tip = silkTip(pet);
  return Math.hypot(tip.x - silk.anchor.x, tip.y - silk.anchor.y);
}

/** Let go of it: landed, grabbed, or knocked off. */
export function cutSilk(pet) {
  pet.silk = null;
}

/** The web as a list of points, anchor first - or null when there is none. */
export function silkPath(pet) {
  if (!pet.silk?.rope) return null;
  return pet.silk.rope.path();
}

/**
 * Draw the web. Two strokes: a dark one for contrast on a pale wallpaper,
 * then the silk itself on top.
 *
 * @param {CanvasRenderingContext2D} ctx
 */
export function drawSilk(ctx, pet) {
  const path = silkPath(pet);
  if (!path) return;

  const scale = pet.world?.settings?.scale ?? 1;
  const width = Math.max(1, 1.1 * scale);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Through the midpoints, so the simulated rope draws as one smooth curve.
  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length - 1; i += 1) {
    const midX = (path[i].x + path[i + 1].x) / 2;
    const midY = (path[i].y + path[i + 1].y) / 2;
    ctx.quadraticCurveTo(path[i].x, path[i].y, midX, midY);
  }
  ctx.lineTo(path[path.length - 1].x, path[path.length - 1].y);

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = width + 1.4;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = width;
  ctx.stroke();

  // A little blob where it is stuck, so the web does not look cut off.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(path[0].x, path[0].y, width * 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** The rectangle the web paints into, or null when there is none. */
export function silkBounds(pet) {
  const path = silkPath(pet);
  if (!path) return null;

  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;

  for (const point of path) {
    left = Math.min(left, point.x);
    right = Math.max(right, point.x);
    top = Math.min(top, point.y);
    bottom = Math.max(bottom, point.y);
  }

  return {
    left: left - REPAINT_PADDING,
    top: top - REPAINT_PADDING,
    right: right + REPAINT_PADDING,
    bottom: bottom + REPAINT_PADDING,
  };
}

/**
 * Everything about the web that changes its pixels, as a short string, for
 * the renderer's "has anything changed?" test. A rope changes shape without
 * either of its ends moving, so the middle of it goes in as well.
 */
export function silkKey(pet) {
  if (!pet.silk?.rope) return '';

  const points = pet.silk.rope.points;
  const middle = points[Math.floor(points.length / 2)];
  return `hang.${Math.round(pet.silk.anchor.x)}.${Math.round(pet.silk.anchor.y)}.${Math.round(middle.x)}.${Math.round(middle.y)}`;
}
