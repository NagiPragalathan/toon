/**
 * Draws the placeholder cat and dog, one frame at a time.
 *
 * These sprites exist so the app is usable the second it is installed, and so
 * every row of the sheet format has a working reference implementation. They
 * are intentionally simple: the real art is meant to come from an artist or
 * from the AI prompt in docs/ai-prompt.md.
 *
 * All coordinates are fractions of the frame, so the same code draws a 128px
 * sprite or a 512px one.
 */

/** Where the feet sit inside the frame; must match `anchor.y` in pet.json. */
const GROUND = 0.92;

const PALETTES = {
  cat: {
    fur: [242, 162, 92],
    furDark: [214, 132, 66],
    belly: [255, 230, 205],
    outline: [92, 56, 33],
    nose: [228, 115, 107],
    inner: [247, 183, 176],
    eye: [58, 38, 28],
    blush: [247, 150, 140],
  },
  dog: {
    fur: [214, 165, 110],
    furDark: [176, 127, 78],
    belly: [248, 232, 208],
    outline: [78, 52, 34],
    nose: [74, 52, 40],
    inner: [236, 180, 168],
    eye: [52, 36, 28],
    blush: [235, 160, 150],
  },
};

const { createDrawContext, blob, limb, spike, sparkle } = require('./draw-helpers');

/**
 * @param {import('./raster').Raster} raster target, assumed square
 * @param {'cat'|'dog'} species
 * @param {object} pose see POSTURES below
 */
function drawCritter(raster, species, pose) {
  const ctx = createDrawContext(raster, PALETTES[species], species);
  const posture = POSTURES[pose.posture] ?? POSTURES.stand;
  posture(ctx, pose);
}

/* ------------------------------------------------------------------ *
 * Face
 * ------------------------------------------------------------------ */

function drawFace(ctx, hx, hy, hr, pose) {
  const { raster, px, palette, species } = ctx;
  const eyeY = hy - hr * 0.1;
  const near = hx + hr * 0.42;
  const far = hx - hr * 0.3;
  const eyeR = hr * 0.17;

  const drawEye = (x) => {
    switch (pose.eyes) {
      case 'closed':
        raster.capsule(px(x - eyeR), px(eyeY), px(x + eyeR), px(eyeY), px(eyeR * 0.34), palette.eye);
        break;
      case 'happy':
        // A "^" made of two short strokes.
        raster.capsule(px(x - eyeR), px(eyeY + eyeR * 0.4), px(x), px(eyeY - eyeR * 0.5), px(eyeR * 0.3), palette.eye);
        raster.capsule(px(x), px(eyeY - eyeR * 0.5), px(x + eyeR), px(eyeY + eyeR * 0.4), px(eyeR * 0.3), palette.eye);
        break;
      case 'wide':
        raster.circle(px(x), px(eyeY), px(eyeR * 1.35), [255, 255, 255]);
        raster.circle(px(x), px(eyeY), px(eyeR * 0.8), palette.eye);
        break;
      case 'x':
        // Knocked-out eyes.
        raster.capsule(px(x - eyeR), px(eyeY - eyeR), px(x + eyeR), px(eyeY + eyeR), px(eyeR * 0.3), palette.eye);
        raster.capsule(px(x - eyeR), px(eyeY + eyeR), px(x + eyeR), px(eyeY - eyeR), px(eyeR * 0.3), palette.eye);
        break;
      default:
        raster.ellipse(px(x), px(eyeY), px(eyeR * 0.8), px(eyeR), palette.eye);
        raster.circle(px(x + eyeR * 0.3), px(eyeY - eyeR * 0.35), px(eyeR * 0.3), [255, 255, 255]);
        break;
    }
  };

  drawEye(far);
  drawEye(near);

  // Muzzle: a long snout for the dog, a small round one for the cat.
  const muzzleX = hx + hr * 0.5;
  const muzzleY = hy + hr * 0.42;
  if (species === 'dog') {
    raster.ellipse(px(muzzleX + hr * 0.1), px(muzzleY), px(hr * 0.5), px(hr * 0.34), palette.belly);
    raster.ellipse(px(muzzleX + hr * 0.55), px(muzzleY - hr * 0.06), px(hr * 0.17), px(hr * 0.14), palette.nose);
  } else {
    raster.ellipse(px(muzzleX), px(muzzleY), px(hr * 0.42), px(hr * 0.28), palette.belly);
    spike(
      ctx,
      [
        [muzzleX - hr * 0.12, muzzleY - hr * 0.12],
        [muzzleX + hr * 0.12, muzzleY - hr * 0.12],
        [muzzleX, muzzleY + hr * 0.04],
      ],
      palette.nose,
    );
    // Whiskers.
    for (const offset of [-0.1, 0.08]) {
      raster.capsule(
        px(muzzleX + hr * 0.25),
        px(muzzleY + hr * offset),
        px(muzzleX + hr * 1.1),
        px(muzzleY + hr * (offset - 0.2)),
        px(hr * 0.035),
        palette.outline,
        { alpha: 0.75 },
      );
    }
  }

  // Cheeks, for the cute factor.
  raster.circle(px(hx + hr * 0.8), px(hy + hr * 0.3), px(hr * 0.2), palette.blush, { alpha: 0.5 });
  raster.circle(px(hx - hr * 0.6), px(hy + hr * 0.32), px(hr * 0.18), palette.blush, { alpha: 0.45 });
}

function drawEars(ctx, hx, hy, hr, tilt = 0) {
  const { raster, px, palette, species } = ctx;
  if (species === 'cat') {
    spike(
      ctx,
      [
        [hx + hr * 0.15, hy - hr * 0.78],
        [hx + hr * 0.78, hy - hr * 0.62],
        [hx + hr * 0.5, hy - hr * 1.25 - tilt],
      ],
      palette.fur,
    );
    spike(
      ctx,
      [
        [hx - hr * 0.75, hy - hr * 0.55],
        [hx - hr * 0.15, hy - hr * 0.8],
        [hx - hr * 0.5, hy - hr * 1.2 - tilt],
      ],
      palette.fur,
    );
  } else {
    // Floppy ears hanging beside the head.
    blob(ctx, hx + hr * 0.82, hy - hr * 0.12 + tilt, hr * 0.28, hr * 0.5, palette.furDark, 0.25);
    blob(ctx, hx - hr * 0.8, hy - hr * 0.18 + tilt, hr * 0.26, hr * 0.46, palette.furDark, -0.25);
  }
}

/* ------------------------------------------------------------------ *
 * Postures
 * ------------------------------------------------------------------ */

function drawTail(ctx, baseX, baseY, pose, { curl = 0, length = 0.22 } = {}) {
  const { palette, species } = ctx;
  const wag = Math.sin(pose.t * Math.PI * 2) * 0.05;
  const thickness = species === 'cat' ? 0.028 : 0.038;
  const midX = baseX - length * 0.55;
  const midY = baseY - length * 0.35 + wag;
  const tipX = baseX - length * 0.75 + curl;
  const tipY = baseY - length * 0.9 + wag * 2;

  limb(ctx, baseX, baseY, midX, midY, thickness, palette.fur);
  limb(ctx, midX, midY, tipX, tipY, thickness * 0.85, palette.fur);
}

function drawStandingLegs(ctx, bodyX, bodyY, pose) {
  const { palette } = ctx;
  const swing = pose.legSwing ?? 0;
  const phase = Math.sin(pose.t * Math.PI * 2) * swing;
  const counterPhase = Math.sin(pose.t * Math.PI * 2 + Math.PI) * swing;
  const hipY = bodyY + 0.09;
  const lift = pose.lift ?? 0;

  const leg = (x, offset, colour) => {
    const footY = GROUND - Math.max(0, offset) * 0.35;
    limb(ctx, x, hipY, x + offset, footY - lift, 0.032, colour);
  };

  // Far legs first, in a darker tone, so the pet reads as three-dimensional.
  leg(bodyX - 0.11, counterPhase * 0.8, palette.furDark);
  leg(bodyX + 0.11, phase * 0.8, palette.furDark);
  leg(bodyX - 0.07, phase, palette.fur);
  leg(bodyX + 0.14, counterPhase, palette.fur);
}

const POSTURES = {
  /** Default four-legged stance, used for idle, walk and run. */
  stand(ctx, pose) {
    const { palette } = ctx;
    const bob = pose.bob ?? 0;
    const bodyX = 0.46;
    const bodyY = 0.66 + bob;
    const headX = 0.68;
    const headY = 0.47 + bob * 1.2;
    const headR = 0.135;

    drawTail(ctx, bodyX - 0.19, bodyY - 0.02, pose);
    drawStandingLegs(ctx, bodyX, bodyY, pose);
    blob(ctx, bodyX, bodyY, 0.2, 0.145, palette.fur, pose.tilt ?? 0);
    ctx.raster.ellipse(
      ctx.px(bodyX + 0.02),
      ctx.px(bodyY + 0.06),
      ctx.px(0.14),
      ctx.px(0.07),
      palette.belly,
      { alpha: 0.9 },
    );
    if (ctx.species === 'dog') {
      // One patch, so the dog is not just a differently coloured cat.
      ctx.raster.ellipse(ctx.px(bodyX - 0.08), ctx.px(bodyY - 0.05), ctx.px(0.07), ctx.px(0.05), palette.furDark);
    } else {
      for (const offset of [-0.08, 0, 0.08]) {
        ctx.raster.ellipse(
          ctx.px(bodyX + offset),
          ctx.px(bodyY - 0.1),
          ctx.px(0.02),
          ctx.px(0.045),
          palette.furDark,
          { alpha: 0.85 },
        );
      }
    }

    blob(ctx, headX, headY, headR, headR * 0.94, palette.fur);
    drawEars(ctx, headX, headY, headR, pose.earTilt ?? 0);
    drawFace(ctx, headX, headY, headR, pose);
  },

  /** Sitting on its back legs; also the base for the greeting wave. */
  sit(ctx, pose) {
    const { palette } = ctx;
    const bob = pose.bob ?? 0;
    const bodyX = 0.47;
    const bodyY = 0.68 + bob;
    const headX = 0.6;
    const headY = 0.42 + bob;
    const headR = 0.14;

    drawTail(ctx, bodyX - 0.17, GROUND - 0.04, pose, { length: 0.18 });
    // Folded back leg.
    blob(ctx, bodyX - 0.09, GROUND - 0.08, 0.1, 0.075, palette.furDark);
    blob(ctx, bodyX, bodyY, 0.17, 0.18, palette.fur);
    ctx.raster.ellipse(ctx.px(bodyX + 0.04), ctx.px(bodyY + 0.06), ctx.px(0.1), ctx.px(0.09), palette.belly, {
      alpha: 0.9,
    });

    // Front legs. The far one always stays on the floor.
    const wave = pose.wave ?? 0;
    limb(ctx, bodyX + 0.07, bodyY + 0.02, bodyX + 0.1, GROUND, 0.033, palette.furDark);
    if (wave <= 0) limb(ctx, bodyX + 0.12, bodyY + 0.02, bodyX + 0.15, GROUND, 0.033, palette.fur);

    blob(ctx, headX, headY, headR, headR * 0.94, palette.fur);
    drawEars(ctx, headX, headY, headR, pose.earTilt ?? 0);
    drawFace(ctx, headX, headY, headR, pose);

    // The raised paw is drawn last, in front of the head, or it would be
    // hidden behind it at the top of the wave.
    if (wave > 0) {
      // Beside the head rather than across it, so the face stays visible.
      const tipX = bodyX + 0.26 + wave * 0.1;
      const tipY = bodyY - 0.04 - wave * 0.24;
      limb(ctx, bodyX + 0.11, bodyY - 0.01, tipX, tipY, 0.033, palette.fur);
      ctx.raster.circle(ctx.px(tipX), ctx.px(tipY), ctx.px(0.042) + ctx.stroke, palette.outline);
      ctx.raster.circle(ctx.px(tipX), ctx.px(tipY), ctx.px(0.042), palette.belly);
    }
  },

  /** Curled up asleep. */
  curl(ctx, pose) {
    const { palette, raster, px } = ctx;
    const breathe = pose.bob ?? 0;
    const bodyX = 0.48;
    const bodyY = GROUND - 0.12 + breathe;

    blob(ctx, bodyX, bodyY, 0.26, 0.13 + breathe * 0.3, palette.fur);
    raster.ellipse(px(bodyX + 0.02), px(bodyY + 0.04), px(0.18), px(0.07), palette.belly, { alpha: 0.85 });
    // Tail wrapped around the front.
    limb(ctx, bodyX - 0.2, bodyY + 0.02, bodyX + 0.18, bodyY + 0.09, 0.032, palette.furDark);

    const headX = bodyX + 0.19;
    const headY = bodyY - 0.01;
    const headR = 0.115;
    blob(ctx, headX, headY, headR, headR * 0.95, palette.fur);
    drawEars(ctx, headX, headY, headR, 0.02);
    drawFace(ctx, headX, headY, headR, { ...pose, eyes: 'closed' });

    // Sleep bubbles drifting up and fading out.
    for (let i = 0; i < 3; i += 1) {
      const progress = (pose.t + i / 3) % 1;
      raster.circle(
        px(headX + 0.1 + progress * 0.08),
        px(headY - 0.14 - progress * 0.22),
        px(0.014 + progress * 0.022),
        palette.belly,
        { alpha: 0.75 * (1 - progress) },
      );
    }
  },

  /** Dangling from the user's cursor. */
  dangle(ctx, pose) {
    const { palette } = ctx;
    const sway = Math.sin(pose.t * Math.PI * 2) * 0.03;
    const bodyX = 0.5 + sway;
    const bodyY = 0.62;
    const headX = 0.5 + sway * 1.4;
    const headY = 0.34;
    const headR = 0.135;

    drawTail(ctx, bodyX - 0.1, bodyY + 0.12, pose, { length: 0.16 });
    for (const [dx, spread] of [[-0.09, -0.05], [-0.03, -0.02], [0.04, 0.03], [0.1, 0.06]]) {
      limb(ctx, bodyX + dx, bodyY + 0.06, bodyX + dx + spread + sway, GROUND - 0.06, 0.03, palette.furDark);
    }
    blob(ctx, bodyX, bodyY, 0.145, 0.185, palette.fur);
    ctx.raster.ellipse(ctx.px(bodyX), ctx.px(bodyY + 0.04), ctx.px(0.09), ctx.px(0.1), palette.belly, { alpha: 0.9 });

    blob(ctx, headX, headY, headR, headR * 0.94, palette.fur);
    drawEars(ctx, headX, headY, headR, -0.02);
    drawFace(ctx, headX, headY, headR, pose);
  },

  /** Up on its back legs, front paws in the air, swaying to a beat. */
  dance(ctx, pose) {
    const { palette } = ctx;
    const sway = Math.sin(pose.t * Math.PI * 2) * 0.05;
    const hop = Math.abs(Math.cos(pose.t * Math.PI * 2)) * 0.02;
    const bodyX = 0.5 + sway;
    const bodyY = 0.64 - hop;
    const headX = 0.5 + sway * 1.5;
    const headY = 0.36 - hop;
    const headR = 0.135;

    drawTail(ctx, bodyX - 0.13, bodyY + 0.1, pose, { length: 0.17, curl: sway });

    // Back legs, one bent at a time.
    limb(ctx, bodyX - 0.05, bodyY + 0.12, bodyX - 0.08 - sway, GROUND - Math.max(0, sway) * 0.4, 0.033, palette.furDark);
    limb(ctx, bodyX + 0.06, bodyY + 0.12, bodyX + 0.09 - sway, GROUND + Math.min(0, sway) * 0.4, 0.033, palette.fur);

    blob(ctx, bodyX, bodyY, 0.145, 0.175, palette.fur);
    ctx.raster.ellipse(ctx.px(bodyX), ctx.px(bodyY + 0.04), ctx.px(0.09), ctx.px(0.095), palette.belly, { alpha: 0.9 });

    blob(ctx, headX, headY, headR, headR * 0.94, palette.fur);
    drawEars(ctx, headX, headY, headR, sway * 0.3);
    drawFace(ctx, headX, headY, headR, { ...pose, eyes: 'happy' });

    // Both front paws up, waving in opposite directions.
    for (const side of [-1, 1]) {
      const tipX = bodyX + side * (0.17 + sway * side * 0.4);
      const tipY = bodyY - 0.17 - (side > 0 ? sway : -sway) * 0.8;
      limb(ctx, bodyX + side * 0.08, bodyY - 0.02, tipX, tipY, 0.031, palette.fur);
      ctx.raster.circle(ctx.px(tipX), ctx.px(tipY), ctx.px(0.038) + ctx.stroke, palette.outline);
      ctx.raster.circle(ctx.px(tipX), ctx.px(tipY), ctx.px(0.038), palette.belly);
    }
  },

  /** Flattened and seeing stars, after a slap or a hammer. */
  dizzy(ctx, pose) {
    const { palette, raster, px } = ctx;
    const wobble = Math.sin(pose.t * Math.PI * 2) * 0.01;
    const bodyX = 0.46 + wobble;
    const bodyY = GROUND - 0.07;

    // Legs splayed flat on the floor.
    for (const [dx, dy] of [[-0.17, -0.02], [-0.08, 0.04], [0.06, 0.04], [0.14, -0.02]]) {
      limb(ctx, bodyX + dx * 0.5, bodyY, bodyX + dx, bodyY + dy, 0.028, palette.furDark);
    }
    drawTail(ctx, bodyX - 0.2, bodyY, pose, { length: 0.14, curl: 0.06 });

    blob(ctx, bodyX, bodyY, 0.23, 0.085, palette.fur);
    raster.ellipse(px(bodyX + 0.02), px(bodyY + 0.03), px(0.15), px(0.04), palette.belly, { alpha: 0.85 });

    const headX = bodyX + 0.21;
    const headY = bodyY - 0.05;
    const headR = 0.12;
    blob(ctx, headX, headY, headR, headR * 0.9, palette.fur, 0.25);
    drawEars(ctx, headX, headY, headR, 0.03);
    drawFace(ctx, headX, headY, headR, { ...pose, eyes: 'x' });

    // Stars circling overhead.
    for (let i = 0; i < 3; i += 1) {
      const angle = pose.t * Math.PI * 2 + (i * Math.PI * 2) / 3;
      sparkle(
        ctx,
        headX + Math.cos(angle) * 0.13,
        headY - 0.17 + Math.sin(angle) * 0.035,
        0.028,
        palette.nose,
      );
    }
  },

  /** Falling: legs out, eyes wide. */
  fall(ctx, pose) {
    const { palette } = ctx;
    const tilt = pose.tilt ?? -0.3;
    const bodyX = 0.48;
    const bodyY = 0.58;
    const headX = 0.66;
    const headY = 0.42;
    const headR = 0.135;

    drawTail(ctx, bodyX - 0.17, bodyY - 0.04, pose, { length: 0.2, curl: 0.05 });
    for (const [dx, dy] of [[-0.14, 0.16], [-0.06, 0.2], [0.08, 0.19], [0.15, 0.13]]) {
      limb(ctx, bodyX + dx * 0.5, bodyY + 0.04, bodyX + dx, bodyY + dy, 0.03, palette.furDark);
    }
    blob(ctx, bodyX, bodyY, 0.2, 0.14, palette.fur, tilt);
    blob(ctx, headX, headY, headR, headR * 0.94, palette.fur);
    drawEars(ctx, headX, headY, headR, -0.03);
    drawFace(ctx, headX, headY, headR, { ...pose, eyes: 'wide' });
  },
};

module.exports = { drawCritter, GROUND, PALETTES };
