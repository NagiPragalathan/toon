/**
 * The spider's rope.
 *
 * A climbing pet drags a line of silk behind it while it is off the floor, and
 * can lower itself down one to hang in mid-air. Both are the same thing: a
 * short path of points ending at the pet, drawn behind the sprite.
 *
 * Two kinds:
 *
 *   drag  the line a climber lays behind it as it walks. A path of points,
 *         pinned to each corner it turns.
 *   hang  a real rope ([`rope.js`](./rope.js)) it is hanging or swinging from,
 *         which sags and whips under its own weight.
 *
 * The dragged trail is deliberately kept short. Toon only repaints the
 * rectangles that changed, and a thread stretching right round the screen
 * would mean repainting the whole screen on every frame - which is exactly
 * what the rest of the renderer works to avoid.
 */
import { Rope } from './rope.js';

/** How long a dragged thread may get, in pixels, before it is trimmed. */
const MAX_TRAIL = 260;

/** How many corners a thread remembers before the oldest is dropped. */
const MAX_POINTS = 8;

/** Extra pixels around the thread when working out what to repaint. */
const REPAINT_PADDING = 2;

function distance(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** A point `t` of the way from `a` to `b`. */
function lerp(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * Where the thread meets the pet: its feet when it is walking (the silk is
 * laid on the surface behind it) and the top of its head when it is hanging.
 */
export function silkTip(pet) {
  if (pet.silk?.mode === 'hang') return { x: pet.x, y: pet.y - (pet.height ?? 0) * 0.92 };
  return { x: pet.x, y: pet.y };
}

/** Start, or continue, the line a climber lays behind itself. */
export function trailSilk(pet) {
  if (pet.silk?.mode !== 'drag') pet.silk = { mode: 'drag', points: [{ x: pet.x, y: pet.y }] };
  trim(pet.silk, silkTip(pet));
}

/** The pet has turned a corner: pin the thread to it so it follows the walls. */
export function anchorSilkAt(pet, x, y) {
  if (pet.silk?.mode !== 'drag') return;
  pet.silk.points.push({ x, y });
  if (pet.silk.points.length > MAX_POINTS) pet.silk.points.shift();
}

/**
 * Shoot a web at a point and hold on to it.
 *
 * @param {number} length how much rope is let out; longer sags more
 */
export function hangSilk(pet, x, y, length) {
  const anchor = { x, y };
  // Where the pet holds the web: the top of its head, not its feet.
  const tip = { x: pet.x, y: pet.y - (pet.height ?? 0) * 0.92 };

  pet.silk = {
    mode: 'hang',
    points: [anchor],
    anchor,
    rope: new Rope(anchor, tip, length),
  };
}

/**
 * Advance the rope. Called every frame from the pet, not from the state, so
 * the rope keeps swinging even while the pet is doing something else.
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

/** Let go of it: grabbed, knocked off, or back on the floor. */
export function cutSilk(pet) {
  pet.silk = null;
}

/**
 * Pull the far end along the path until the thread is no longer than
 * MAX_TRAIL, so what is drawn stays a trailing strand rather than a map of
 * everywhere the pet has been.
 */
function trim(silk, tip) {
  const points = silk.points;

  if (points.length === 1) {
    const length = distance(points[0], tip);
    if (length > MAX_TRAIL) points[0] = lerp(points[0], tip, (length - MAX_TRAIL) / length);
    return;
  }

  let total = distance(points[points.length - 1], tip);
  for (let i = 0; i < points.length - 1; i += 1) total += distance(points[i], points[i + 1]);

  while (total > MAX_TRAIL && points.length > 1) {
    const first = distance(points[0], points[1]);

    // Drop whole segments, then shorten what is left of the first one.
    if (total - first >= MAX_TRAIL) {
      points.shift();
      total -= first;
      continue;
    }

    points[0] = lerp(points[0], points[1], (total - MAX_TRAIL) / first);
    total = MAX_TRAIL;
  }
}

/** The whole thread, anchor first, pet last - or null if there is none. */
export function silkPath(pet) {
  if (!pet.silk) return null;
  // A hanging rope is simulated, so its shape is the rope's own.
  if (pet.silk.rope) return pet.silk.rope.path();
  if (!pet.silk.points?.length) return null;
  return [...pet.silk.points, silkTip(pet)];
}

/**
 * Draw the thread. Two strokes: a dark one for contrast on a pale wallpaper,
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

  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  if (path.length > 3) {
    // Through the midpoints, so a simulated rope draws as one smooth curve.
    for (let i = 1; i < path.length - 1; i += 1) {
      const midX = (path[i].x + path[i + 1].x) / 2;
      const midY = (path[i].y + path[i + 1].y) / 2;
      ctx.quadraticCurveTo(path[i].x, path[i].y, midX, midY);
    }
    ctx.lineTo(path[path.length - 1].x, path[path.length - 1].y);
  } else {
    for (let i = 1; i < path.length; i += 1) ctx.lineTo(path[i].x, path[i].y);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = width + 1.4;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = width;
  ctx.stroke();

  // A little blob where it is anchored, so the thread does not look cut off.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(path[0].x, path[0].y, width * 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** The rectangle the thread paints into, or null when there is no thread. */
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
 * Everything about the thread that changes its pixels, as a short string, for
 * the renderer's "has anything changed?" test.
 */
export function silkKey(pet) {
  if (!pet.silk) return '';

  // A simulated rope changes shape without moving its ends, so the middle of
  // it goes into the key as well.
  if (pet.silk.rope) {
    const points = pet.silk.rope.points;
    const middle = points[Math.floor(points.length / 2)];
    return `hang.${Math.round(pet.silk.anchor.x)}.${Math.round(pet.silk.anchor.y)}.${Math.round(middle.x)}.${Math.round(middle.y)}`;
  }

  if (!pet.silk.points?.length) return '';
  const first = pet.silk.points[0];
  return `${pet.silk.mode}${pet.silk.points.length}.${Math.round(first.x)}.${Math.round(first.y)}`;
}
