const { createDrawContext, blob, limb, sparkle } = require('./draw-helpers');

/**
 * Placeholder art for the two pets that do not walk along the floor:
 *
 *   butterfly  a flyer - drifts through the air, never touches the ground
 *              unless it decides to perch
 *   spider     a climber - walks up the sides of the screen and across the top
 *
 * They exist so the flying and climbing movement modes work out of the box,
 * and so a pack author has a worked example of each.
 *
 * Coordinates are fractions of the frame, exactly as in critter.js.
 */

/** Where the feet sit inside the frame; must match `anchor.y` in pet.json. */
const GROUND = 0.92;

const PALETTES = {
  butterfly: {
    wing: [123, 164, 240],
    wingDark: [88, 124, 200],
    wingLight: [206, 224, 255],
    body: [92, 72, 120],
    outline: [46, 38, 72],
    eye: [32, 26, 48],
    blush: [244, 156, 176],
    spot: [255, 232, 150],
  },
  spider: {
    body: [86, 76, 112],
    bodyDark: [62, 54, 86],
    belly: [176, 158, 214],
    outline: [36, 30, 52],
    eye: [250, 250, 255],
    pupil: [30, 24, 44],
    blush: [236, 142, 168],
    thread: [214, 214, 226],
  },
};

/**
 * @param {import('./raster').Raster} raster target, assumed square
 * @param {'butterfly'|'spider'} species
 * @param {object} pose same shape as the one critter.js takes
 */
function drawBug(raster, species, pose) {
  const ctx = createDrawContext(raster, PALETTES[species], species);
  const postures = species === 'butterfly' ? BUTTERFLY : SPIDER;
  const posture = postures[pose.posture] ?? postures.stand;
  posture(ctx, pose);
}

/* ------------------------------------------------------------------ *
 * Shared face
 * ------------------------------------------------------------------ */

function drawEyes(ctx, hx, hy, r, pose, { white = false } = {}) {
  const { raster, px, palette } = ctx;
  const near = hx + r * 0.36;
  const far = hx - r * 0.24;
  const eyeY = hy - r * 0.08;
  const eyeR = r * 0.2;

  const one = (x) => {
    switch (pose.eyes) {
      case 'closed':
        raster.capsule(px(x - eyeR), px(eyeY), px(x + eyeR), px(eyeY), px(eyeR * 0.32), palette.pupil || palette.eye);
        break;
      case 'happy':
        raster.capsule(px(x - eyeR), px(eyeY + eyeR * 0.4), px(x), px(eyeY - eyeR * 0.5), px(eyeR * 0.3), palette.pupil || palette.eye);
        raster.capsule(px(x), px(eyeY - eyeR * 0.5), px(x + eyeR), px(eyeY + eyeR * 0.4), px(eyeR * 0.3), palette.pupil || palette.eye);
        break;
      case 'x':
        raster.capsule(px(x - eyeR), px(eyeY - eyeR), px(x + eyeR), px(eyeY + eyeR), px(eyeR * 0.3), palette.pupil || palette.eye);
        raster.capsule(px(x - eyeR), px(eyeY + eyeR), px(x + eyeR), px(eyeY - eyeR), px(eyeR * 0.3), palette.pupil || palette.eye);
        break;
      default: {
        if (white) {
          raster.circle(px(x), px(eyeY), px(eyeR * 1.15), palette.eye);
          raster.circle(px(x), px(eyeY), px(eyeR * 0.6), palette.pupil);
        } else {
          raster.ellipse(px(x), px(eyeY), px(eyeR * 0.75), px(eyeR), palette.eye);
        }
        raster.circle(px(x + eyeR * 0.25), px(eyeY - eyeR * 0.35), px(eyeR * 0.26), [255, 255, 255]);
        break;
      }
    }
  };

  one(far);
  one(near);
  raster.circle(px(hx + r * 0.72), px(hy + r * 0.3), px(r * 0.17), palette.blush, { alpha: 0.5 });
  raster.circle(px(hx - r * 0.55), px(hy + r * 0.32), px(r * 0.15), palette.blush, { alpha: 0.45 });
}

/* ------------------------------------------------------------------ *
 * Butterfly
 * ------------------------------------------------------------------ */

/**
 * @param {number} spread 0 = wings folded together, 1 = wings fully open
 */
function butterflyBody(ctx, cx, cy, pose, spread, tilt = 0) {
  const { raster, px, palette } = ctx;
  const wingWidth = 0.07 + spread * 0.14;

  // Back wings first, then front, so the near pair reads on top.
  for (const side of [-1, 1]) {
    const dx = side * (0.05 + spread * 0.1);
    blob(ctx, cx + dx * 0.9, cy + 0.06, wingWidth * 0.8, 0.085, palette.wingDark, tilt + side * 0.25);
    blob(ctx, cx + dx, cy - 0.04, wingWidth, 0.1, palette.wing, tilt + side * 0.15);
    raster.ellipse(
      px(cx + dx * 1.15),
      px(cy - 0.06),
      px(wingWidth * 0.35),
      px(0.035),
      palette.wingLight,
      { alpha: 0.85, rotation: tilt + side * 0.15 },
    );
    raster.circle(px(cx + dx * 1.1), px(cy + 0.02), px(0.016), palette.spot, { alpha: 0.9 });
  }

  // Body and antennae.
  blob(ctx, cx, cy, 0.035, 0.085, palette.body, tilt);
  const headY = cy - 0.085;
  blob(ctx, cx, headY, 0.045, 0.042, palette.body, tilt);
  for (const side of [-1, 1]) {
    limb(ctx, cx + side * 0.01, headY - 0.02, cx + side * 0.07, headY - 0.09, 0.008, palette.body);
    raster.circle(px(cx + side * 0.07), px(headY - 0.09), px(0.016), palette.spot);
  }

  drawEyes(ctx, cx, headY, 0.045, pose);
}

const BUTTERFLY = {
  /** Hovering / flying: wings beat with the animation phase. */
  stand(ctx, pose) {
    const beat = Math.sin(pose.t * Math.PI * 2);
    const spread = 0.55 + beat * 0.45;
    const lift = (pose.bob ?? 0) * 3 + beat * 0.012;
    butterflyBody(ctx, 0.5, 0.52 + lift, pose, spread);
  },

  /** Perched: wings held up and together. */
  sit(ctx, pose) {
    const { palette } = ctx;
    const cy = GROUND - 0.16;
    for (const side of [-1, 1]) {
      limb(ctx, 0.5 + side * 0.02, cy + 0.07, 0.5 + side * 0.05, GROUND, 0.009, palette.body);
    }
    butterflyBody(ctx, 0.5, cy, pose, 0.12);
  },

  /** Asleep on a perch, wings shut. */
  curl(ctx, pose) {
    const { palette } = ctx;
    const cy = GROUND - 0.14 + (pose.bob ?? 0) * 2;
    for (const side of [-1, 1]) {
      limb(ctx, 0.5 + side * 0.02, cy + 0.07, 0.5 + side * 0.05, GROUND, 0.009, palette.body);
    }
    butterflyBody(ctx, 0.5, cy, { ...pose, eyes: 'closed' }, 0.06);

    // Sleep bubbles drifting up.
    for (let i = 0; i < 3; i += 1) {
      const progress = (pose.t + i / 3) % 1;
      ctx.raster.circle(
        ctx.px(0.62 + progress * 0.07),
        ctx.px(cy - 0.14 - progress * 0.2),
        ctx.px(0.012 + progress * 0.018),
        palette.wingLight,
        { alpha: 0.75 * (1 - progress) },
      );
    }
  },

  /** Held by the cursor: wings drooping. */
  dangle(ctx, pose) {
    const sway = Math.sin(pose.t * Math.PI * 2) * 0.02;
    butterflyBody(ctx, 0.5 + sway, 0.55, { ...pose, eyes: 'wide' }, 0.3, sway * 4);
  },

  /** Tumbling after being thrown. */
  fall(ctx, pose) {
    butterflyBody(ctx, 0.5, 0.52, { ...pose, eyes: 'wide' }, 0.75, -0.5 - pose.t * 0.6);
  },

  /** Looping happily. */
  dance(ctx, pose) {
    const angle = pose.t * Math.PI * 2;
    butterflyBody(
      ctx,
      0.5 + Math.cos(angle) * 0.06,
      0.5 + Math.sin(angle) * 0.05,
      { ...pose, eyes: 'happy' },
      0.9,
      Math.cos(angle) * 0.5,
    );
  },

  /** Dazed, wings crooked, stars overhead. */
  dizzy(ctx, pose) {
    const { palette } = ctx;
    butterflyBody(ctx, 0.5, 0.58, { ...pose, eyes: 'x' }, 0.35, 0.4);
    for (let i = 0; i < 3; i += 1) {
      const angle = pose.t * Math.PI * 2 + (i * Math.PI * 2) / 3;
      sparkle(ctx, 0.5 + Math.cos(angle) * 0.13, 0.3 + Math.sin(angle) * 0.03, 0.028, palette.spot);
    }
  },
};

/* ------------------------------------------------------------------ *
 * Spider
 * ------------------------------------------------------------------ */

/**
 * Eight legs, four a side, each bent at a knee.
 *
 * @param {number} phase 0-1 through the walk cycle
 * @param {number} swing how far the legs move; 0 is a still stance
 */
function spiderLegs(ctx, cx, cy, phase, swing, palette) {
  const bases = [-0.055, -0.02, 0.015, 0.05];

  bases.forEach((offset, index) => {
    for (const side of [-1, 1]) {
      // Legs on the same side alternate, like a real spider's gait.
      const step = Math.sin(phase * Math.PI * 2 + index * 1.6 + (side > 0 ? 0 : Math.PI)) * swing;
      const reach = 0.1 + index * 0.02;
      const kneeX = cx + side * (reach * 0.7);
      const kneeY = cy - 0.05 - Math.abs(step) * 0.3;
      const footX = cx + side * (reach + 0.05) + step * 0.6;
      const footY = GROUND - Math.max(0, step) * 0.25;

      limb(ctx, cx + offset * side, cy, kneeX, kneeY, 0.012, palette.bodyDark);
      limb(ctx, kneeX, kneeY, footX, footY, 0.011, palette.bodyDark);
    }
  });
}

function spiderBody(ctx, cx, cy, pose) {
  const { raster, px, palette } = ctx;
  // Abdomen behind, head in front.
  blob(ctx, cx - 0.075, cy - 0.01, 0.085, 0.075, palette.body);
  raster.ellipse(px(cx - 0.075), px(cy + 0.005), px(0.05), px(0.04), palette.belly, { alpha: 0.85 });

  const headR = 0.072;
  blob(ctx, cx + 0.045, cy, headR, headR * 0.92, palette.body);
  drawEyes(ctx, cx + 0.045, cy, headR, pose, { white: true });
}

const SPIDER = {
  /** Standing or walking on whatever surface it is clinging to. */
  stand(ctx, pose) {
    const { palette } = ctx;
    const cy = GROUND - 0.16 + (pose.bob ?? 0) * 2;
    spiderLegs(ctx, 0.5, cy, pose.t, pose.legSwing ?? 0, palette);
    spiderBody(ctx, 0.5, cy, pose);
  },

  /** Crouched, legs tucked in. */
  sit(ctx, pose) {
    const { palette } = ctx;
    const cy = GROUND - 0.1;
    spiderLegs(ctx, 0.5, cy, 0.25, 0.012, palette);
    spiderBody(ctx, 0.5, cy, pose);
  },

  /** Asleep, folded up. */
  curl(ctx, pose) {
    const { palette } = ctx;
    const cy = GROUND - 0.085 + (pose.bob ?? 0);
    spiderLegs(ctx, 0.5, cy, 0.5, 0.004, palette);
    spiderBody(ctx, 0.5, cy, { ...pose, eyes: 'closed' });

    for (let i = 0; i < 3; i += 1) {
      const progress = (pose.t + i / 3) % 1;
      ctx.raster.circle(
        ctx.px(0.66 + progress * 0.07),
        ctx.px(cy - 0.12 - progress * 0.2),
        ctx.px(0.012 + progress * 0.018),
        palette.belly,
        { alpha: 0.75 * (1 - progress) },
      );
    }
  },

  /** Hanging from its own thread. */
  dangle(ctx, pose) {
    const { raster, px, palette } = ctx;
    const sway = Math.sin(pose.t * Math.PI * 2) * 0.03;
    const cy = 0.6;
    const cx = 0.5 + sway;

    raster.capsule(px(0.5), px(0), px(cx), px(cy - 0.06), px(0.006), palette.thread, { alpha: 0.9 });
    for (const side of [-1, 1]) {
      for (const offset of [-0.04, 0.01, 0.05]) {
        limb(ctx, cx + offset * side, cy, cx + side * 0.1 + sway, cy + 0.16, 0.011, palette.bodyDark);
      }
    }
    spiderBody(ctx, cx, cy, { ...pose, eyes: 'wide' });
  },

  /** Falling, legs everywhere. */
  fall(ctx, pose) {
    const { palette } = ctx;
    const cy = 0.55;
    for (const side of [-1, 1]) {
      for (const [dx, dy] of [[0.11, -0.09], [0.14, 0.02], [0.1, 0.12]]) {
        limb(ctx, 0.5, cy, 0.5 + dx * side, cy + dy, 0.011, palette.bodyDark);
      }
    }
    spiderBody(ctx, 0.5, cy, { ...pose, eyes: 'wide' });
  },

  /** Bouncing with its legs in the air. */
  dance(ctx, pose) {
    const { palette } = ctx;
    const hop = Math.abs(Math.sin(pose.t * Math.PI * 2)) * 0.05;
    const cy = GROUND - 0.16 - hop;

    // Front legs waved overhead, back legs still on the floor.
    for (const side of [-1, 1]) {
      const wave = Math.sin(pose.t * Math.PI * 2 + (side > 0 ? 0 : Math.PI)) * 0.06;
      limb(ctx, 0.5 + 0.03 * side, cy, 0.5 + side * 0.13, cy - 0.12 + wave, 0.012, palette.bodyDark);
      limb(ctx, 0.5 - 0.04 * side, cy + 0.01, 0.5 + side * 0.11, GROUND, 0.011, palette.bodyDark);
    }
    spiderBody(ctx, 0.5, cy, { ...pose, eyes: 'happy' });
  },

  /** Flipped onto its back, legs curled, stars overhead. */
  dizzy(ctx, pose) {
    const { palette } = ctx;
    const cy = GROUND - 0.07;
    for (const side of [-1, 1]) {
      for (const [dx, dy] of [[0.06, -0.09], [0.1, -0.05], [0.12, 0.0]]) {
        limb(ctx, 0.5, cy, 0.5 + dx * side, cy + dy, 0.011, palette.bodyDark);
      }
    }
    spiderBody(ctx, 0.5, cy, { ...pose, eyes: 'x' });

    for (let i = 0; i < 3; i += 1) {
      const angle = pose.t * Math.PI * 2 + (i * Math.PI * 2) / 3;
      sparkle(ctx, 0.5 + Math.cos(angle) * 0.13, cy - 0.2 + Math.sin(angle) * 0.03, 0.028, palette.belly);
    }
  },
};

module.exports = { drawBug, PALETTES, GROUND };
