import { Animator } from '../core/animator.js';
import { Behaviour } from './behaviour.js';
import { FRAME } from './tuning.js';
import { SURFACES } from './surfaces.js';
import { drawSilk, silkBounds, silkKey, updateSilk } from './silk.js';

/** Extra pixels around a sprite when working out what to repaint. */
const REPAINT_PADDING = 3;

/** How quickly a squashed pet springs back to its normal shape. */
const SQUASH_RECOVERY = 6;

/**
 * One animated creature on screen.
 *
 * Position (x, y) is the point the pet stands on - horizontally its centre,
 * vertically its feet - in CSS pixels inside the overlay. Keeping the anchor
 * at the feet is what lets a pet sit on the floor, on any monitor, at any
 * size, without per-pack fudge factors.
 */
export class Pet {
  /**
   * @param {object} options
   * @param {string} options.instanceId unique id owned by the main process
   * @param {object} options.pack normalised manifest
   * @param {import('../core/spriteSheet.js').SpriteSheet} options.sheet
   * @param {object} options.world
   */
  constructor({ instanceId, pack, sheet, world }) {
    this.instanceId = instanceId;
    this.pack = pack;
    this.sheet = sheet;
    this.world = world;

    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    /** 1 = forward along its surface, -1 = backwards. */
    this.facing = 1;
    /** Which surface it is on: floor, left, right or ceiling. */
    this.surface = 'floor';
    /** Temporary shape distortion, used when a pet is hit. 1 = normal. */
    this.squashX = 1;
    this.squashY = 1;
    /** Wing-beat phase for flyers; random so a pair are never in step. */
    this.flutterPhase = Math.random() * Math.PI * 2;
    /** Extra tilt, in radians: a flyer leans into the way it is going. */
    this.bank = 0;
    /** Set while a fight is driving this pet instead of its own behaviour. */
    this.frozen = false;
    /** True while the cursor is over this pet, so it stops and looks round. */
    this.attention = false;
    /** A climber's thread of silk, while it has one out. See silk.js. */
    this.silk = null;
    /** Corners turned so far, which is how a lap of the screen is counted. */
    this.cornerTurns = 0;
    /** Set while the pet is deliberately going round the edges. */
    this.touring = false;
    /** Swings taken on the current web-slinging run. */
    this.webSwings = 0;

    this.animator = new Animator(pack.animations);
    this.behaviour = new Behaviour(this);
    /** Set while a cross-monitor handoff is in flight, to avoid asking twice. */
    this.exitPending = false;

    /** What was last painted, so the renderer can repaint only what moved. */
    this.lastBounds = null;
    this.lastKey = '';
  }

  /** On-screen size, after both the pack's own scale and the user's setting. */
  get width() {
    return this.pack.frame.width * this.pack.scale * this.world.settings.scale * this.squashX;
  }

  get height() {
    return this.pack.frame.height * this.pack.scale * this.world.settings.scale * this.squashY;
  }

  get state() {
    return this.behaviour.name;
  }

  /** How this pack gets around: 'ground', 'flyer' or 'climber'. */
  get movement() {
    return this.pack.movement ?? 'ground';
  }

  /**
   * Rotation applied to the sprite: the surface it is standing on, plus any
   * lean from flying. Hit-testing uses the same angle, so the clickable box
   * turns with the pet.
   */
  get angle() {
    return (SURFACES[this.surface] ?? SURFACES.floor).angle + this.bank;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  /** @param {number} dt seconds */
  update(dt) {
    // A fight drives its two pets directly; their own behaviour steps aside.
    if (!this.frozen) this.behaviour.update(dt);
    this.animator.update(dt);

    // The rope has its own physics and keeps swinging whatever the pet does.
    if (this.silk) updateSilk(this, dt);

    // Ease any squash back out.
    if (this.squashX !== 1 || this.squashY !== 1) {
      const recovery = Math.min(1, SQUASH_RECOVERY * dt);
      this.squashX += (1 - this.squashX) * recovery;
      this.squashY += (1 - this.squashY) * recovery;
      if (Math.abs(1 - this.squashX) < 0.01) this.squashX = 1;
      if (Math.abs(1 - this.squashY) < 0.01) this.squashY = 1;
    }
  }

  /**
   * Flatten the pet for a moment - a hammer blow squashes it downwards, a
   * slap stretches it sideways. Volume is roughly preserved so it still reads
   * as the same animal.
   *
   * @param {number} amount 0-1, how hard
   */
  squash(amount) {
    this.squashX = 1 + amount;
    this.squashY = Math.max(0.35, 1 - amount * 0.8);
  }

  /** How many frames per second this pet needs right now. */
  neededFps() {
    if (this.state === 'grabbed') return FRAME.interactiveFps;

    const speed = this.speed;
    if (speed > FRAME.fastMotionSpeed) return FRAME.interactiveFps;
    if (speed > 0.5 || this.squashX !== 1) return this.world.motionFps;

    // Standing still: the animation's own rate is all that is needed.
    const fps = this.animator.current.fps;
    return Math.min(FRAME.maxAnimationFps, Math.max(FRAME.minAnimationFps, fps));
  }

  /**
   * Where the sprite sits relative to the pet's feet, before the surface
   * rotation is applied. The anchor in the manifest says which point of the
   * frame touches the ground.
   */
  spriteOffset() {
    const { width, height } = this;
    return {
      x: (0.5 - this.pack.anchor.x) * width * this.facing,
      y: (0.5 - this.pack.anchor.y) * height,
    };
  }

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const { width, height } = this;
    const { row, col } = this.animator.frame;
    const offset = this.spriteOffset();
    const angle = this.angle;

    // The thread first, in world coordinates, so the pet hangs in front of it.
    if (this.silk) drawSilk(ctx, this);

    // Everything else is drawn in the pet's own frame, with its feet at the
    // origin, so a pet on a wall is the same code as one on the floor.
    ctx.save();
    ctx.translate(this.x, this.y);
    if (angle) ctx.rotate(angle);

    this.sheet.draw(ctx, {
      row,
      col,
      x: offset.x,
      y: offset.y,
      width,
      height,
      flip: this.facing < 0,
    });

    ctx.restore();
  }

  /** The rectangle this pet paints into, padded for anti-aliased edges. */
  bounds() {
    const { width, height } = this;
    const offset = this.spriteOffset();
    const angle = this.angle;

    const half = { x: width / 2, y: height / 2 };
    const corners = [
      [offset.x - half.x, offset.y - half.y],
      [offset.x + half.x, offset.y - half.y],
      [offset.x + half.x, offset.y + half.y],
      [offset.x - half.x, offset.y + half.y],
    ];

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;

    for (const [lx, ly] of corners) {
      const x = this.x + lx * cos - ly * sin;
      const y = this.y + lx * sin + ly * cos;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }

    const box = {
      left: left - REPAINT_PADDING,
      top: top - REPAINT_PADDING,
      right: right + REPAINT_PADDING,
      bottom: bottom + REPAINT_PADDING,
    };

    // The thread is painted too, so it has to be repainted too.
    const silk = silkBounds(this);
    if (!silk) return box;

    return {
      left: Math.min(box.left, silk.left),
      top: Math.min(box.top, silk.top),
      right: Math.max(box.right, silk.right),
      bottom: Math.max(box.bottom, silk.bottom),
    };
  }

  /**
   * Everything that changes what the pet looks like, as one string. If this
   * and the bounds are unchanged, the pixels would be identical and the
   * renderer can skip the pet entirely.
   */
  frameKey() {
    const { row, col } = this.animator.frame;
    // The lean is rounded: a hundredth of a radian is under a pixel of travel
    // at these sizes, and a finer key would repaint on every frame.
    return `${row}.${col}.${this.facing}.${this.surface}.${this.bank.toFixed(2)}.${silkKey(this)}`;
  }

  /**
   * Clickable box in the pet's own frame: centred on its feet, standing up.
   * World-space hit-testing rotates the cursor into this frame instead of
   * rotating the box, which keeps it a simple rectangle test.
   */
  hitbox() {
    const width = this.width * this.pack.hitbox.width;
    const height = this.height * this.pack.hitbox.height;
    return { left: -width / 2, right: width / 2, top: -height, bottom: 0 };
  }

  containsPoint(px, py, margin = 0) {
    const angle = this.angle;
    const dx = px - this.x;
    const dy = py - this.y;

    // Rotate the point by -angle, into the pet's frame.
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);
    const localX = dx * cos - dy * sin;
    const localY = dx * sin + dy * cos;

    const box = this.hitbox();
    return (
      localX >= box.left - margin &&
      localX <= box.right + margin &&
      localY >= box.top - margin &&
      localY <= box.bottom + margin
    );
  }

  /** Turn to face a horizontal direction (-1 or 1), ignoring zero. */
  face(direction) {
    if (direction > 0) this.facing = 1;
    else if (direction < 0) this.facing = -1;
  }
}
