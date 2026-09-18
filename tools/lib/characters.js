const { createDrawContext, blob, limb, spike, sparkle } = require('./draw-helpers');

/**
 * Placeholder art for the character kinds that are not animals: a person, a
 * vehicle and a mascot blob.
 *
 * They exist so every kind offered in the "make a pet" window has a working
 * example on screen - you can see what a person or a car is supposed to look
 * like in each of the ten rows before generating your own.
 *
 * Coordinates are fractions of the frame, as in critter.js.
 */

/** Where the feet (or wheels) sit inside the frame; matches `anchor.y`. */
const GROUND = 0.92;

const PALETTES = {
  person: {
    skin: [247, 206, 172],
    skinDark: [222, 176, 140],
    hair: [92, 60, 48],
    shirt: [104, 152, 214],
    shirtDark: [78, 122, 182],
    trousers: [76, 86, 112],
    outline: [58, 42, 38],
    eye: [46, 34, 32],
    blush: [244, 150, 150],
    spark: [255, 214, 110],
  },
  car: {
    body: [226, 94, 86],
    bodyDark: [190, 68, 62],
    window: [176, 214, 236],
    tyre: [62, 58, 66],
    hub: [214, 214, 220],
    outline: [58, 38, 36],
    eye: [46, 34, 32],
    light: [255, 232, 160],
    blush: [244, 150, 150],
    spark: [255, 214, 110],
  },
  blob: {
    body: [126, 206, 168],
    bodyDark: [96, 176, 140],
    shine: [214, 246, 228],
    outline: [42, 82, 68],
    eye: [32, 54, 46],
    blush: [244, 156, 168],
    spark: [255, 226, 130],
  },
};

/**
 * @param {import('./raster').Raster} raster target, assumed square
 * @param {'person'|'car'|'blob'} species
 * @param {object} pose same shape as the one critter.js takes
 */
function drawCharacter(raster, species, pose) {
  const ctx = createDrawContext(raster, PALETTES[species], species);
  const postures = POSTURES[species];

  // The greeting pose arrives as "sitting, with a raised paw"; these
  // characters wave standing up instead.
  const posture =
    pose.wave !== undefined && postures.wave
      ? postures.wave
      : postures[pose.posture] ?? postures.stand;

  posture(ctx, pose);
}

/* ------------------------------------------------------------------ *
 * Faces
 * ------------------------------------------------------------------ */

function eyes(ctx, cx, cy, r, pose, { spacing = 0.42, white = false } = {}) {
  const { raster, px, palette } = ctx;
  const eyeR = r * 0.18;
  const positions = [cx - r * spacing * 0.6, cx + r * spacing];

  for (const x of positions) {
    switch (pose.eyes) {
      case 'closed':
        raster.capsule(px(x - eyeR), px(cy), px(x + eyeR), px(cy), px(eyeR * 0.32), palette.eye);
        break;
      case 'happy':
        raster.capsule(px(x - eyeR), px(cy + eyeR * 0.4), px(x), px(cy - eyeR * 0.5), px(eyeR * 0.3), palette.eye);
        raster.capsule(px(x), px(cy - eyeR * 0.5), px(x + eyeR), px(cy + eyeR * 0.4), px(eyeR * 0.3), palette.eye);
        break;
      case 'x':
        raster.capsule(px(x - eyeR), px(cy - eyeR), px(x + eyeR), px(cy + eyeR), px(eyeR * 0.3), palette.eye);
        raster.capsule(px(x - eyeR), px(cy + eyeR), px(x + eyeR), px(cy - eyeR), px(eyeR * 0.3), palette.eye);
        break;
      case 'wide':
        raster.circle(px(x), px(cy), px(eyeR * 1.3), [255, 255, 255]);
        raster.circle(px(x), px(cy), px(eyeR * 0.7), palette.eye);
        break;
      default:
        if (white) raster.circle(px(x), px(cy), px(eyeR * 1.15), [255, 255, 255]);
        raster.ellipse(px(x), px(cy), px(eyeR * 0.8), px(eyeR), palette.eye);
        raster.circle(px(x + eyeR * 0.3), px(cy - eyeR * 0.35), px(eyeR * 0.3), [255, 255, 255]);
        break;
    }
  }

  raster.circle(px(cx + r * 0.72), px(cy + r * 0.32), px(r * 0.16), palette.blush, { alpha: 0.5 });
  raster.circle(px(cx - r * 0.62), px(cy + r * 0.34), px(r * 0.15), palette.blush, { alpha: 0.45 });
}

function stars(ctx, cx, cy, pose) {
  for (let i = 0; i < 3; i += 1) {
    const angle = pose.t * Math.PI * 2 + (i * Math.PI * 2) / 3;
    sparkle(ctx, cx + Math.cos(angle) * 0.13, cy + Math.sin(angle) * 0.035, 0.028, ctx.palette.spark);
  }
}

function sleepBubbles(ctx, cx, cy, pose, colour) {
  for (let i = 0; i < 3; i += 1) {
    const progress = (pose.t + i / 3) % 1;
    ctx.raster.circle(
      ctx.px(cx + progress * 0.08),
      ctx.px(cy - progress * 0.22),
      ctx.px(0.013 + progress * 0.02),
      colour,
      { alpha: 0.75 * (1 - progress) },
    );
  }
}

/* ------------------------------------------------------------------ *
 * Person
 * ------------------------------------------------------------------ */

function personBody(ctx, cx, cy, pose, { armSwing = 0, legSwing = 0, lift = 0 } = {}) {
  const { raster, px, palette } = ctx;
  const headR = 0.145;
  const headY = cy - 0.2;

  // Legs, alternating.
  const hipY = cy + 0.11;
  for (const side of [-1, 1]) {
    const swing = Math.sin(pose.t * Math.PI * 2 + (side > 0 ? 0 : Math.PI)) * legSwing;
    const colour = side > 0 ? palette.trousers : palette.trousers;
    limb(ctx, cx + side * 0.03, hipY, cx + side * 0.03 + swing, GROUND - lift, 0.036, colour);
  }

  // Torso.
  blob(ctx, cx, cy, 0.093, 0.125, palette.shirt);
  raster.ellipse(px(cx + 0.02), px(cy + 0.03), px(0.05), px(0.06), palette.shirtDark, { alpha: 0.5 });

  // Arms.
  for (const side of [-1, 1]) {
    const swing = Math.sin(pose.t * Math.PI * 2 + (side > 0 ? Math.PI : 0)) * armSwing;
    const colour = side > 0 ? palette.skin : palette.skinDark;
    limb(ctx, cx + side * 0.06, cy - 0.06, cx + side * 0.1 + swing, cy + 0.08, 0.028, colour);
  }

  // Head, hair and face.
  blob(ctx, cx, headY, headR, headR * 0.96, palette.skin);
  spike(
    ctx,
    [
      [cx - headR * 1.05, headY - headR * 0.35],
      [cx + headR * 1.0, headY - headR * 0.45],
      [cx - headR * 0.1, headY - headR * 1.35],
    ],
    palette.hair,
  );
  eyes(ctx, cx + 0.015, headY + 0.005, headR, pose);
}

const PERSON = {
  stand(ctx, pose) {
    const bob = pose.bob ?? 0;
    personBody(ctx, 0.5, 0.62 + bob, pose, {
      armSwing: (pose.legSwing ?? 0) * 0.8,
      legSwing: pose.legSwing ?? 0,
      lift: pose.lift ?? 0,
    });
  },

  /** Sitting cross-legged on the floor. */
  sit(ctx, pose) {
    const { palette, raster, px } = ctx;
    const cy = GROUND - 0.16;
    // Crossed legs in front.
    raster.capsule(px(0.38), px(GROUND - 0.04), px(0.64), px(GROUND - 0.04), px(0.036) + ctx.stroke, palette.outline);
    raster.capsule(px(0.38), px(GROUND - 0.04), px(0.64), px(GROUND - 0.04), px(0.036), palette.trousers);
    blob(ctx, 0.5, cy, 0.093, 0.12, palette.shirt);
    for (const side of [-1, 1]) {
      limb(ctx, 0.5 + side * 0.06, cy - 0.04, 0.5 + side * 0.12, cy + 0.08, 0.028, palette.skin);
    }
    const headR = 0.145;
    blob(ctx, 0.5, cy - 0.2, headR, headR * 0.96, palette.skin);
    spike(
      ctx,
      [[0.5 - headR * 1.05, cy - 0.2 - headR * 0.35], [0.5 + headR, cy - 0.2 - headR * 0.45], [0.5 - headR * 0.1, cy - 0.2 - headR * 1.35]],
      palette.hair,
    );
    eyes(ctx, 0.515, cy - 0.195, headR, pose);
  },

  /** Lying on the floor asleep. */
  curl(ctx, pose) {
    const { palette } = ctx;
    const cy = GROUND - 0.09 + (pose.bob ?? 0);
    for (const side of [-1, 1]) {
      limb(ctx, 0.46, cy + 0.02, 0.3, cy + 0.04 + side * 0.03, 0.033, palette.trousers);
    }
    blob(ctx, 0.52, cy, 0.13, 0.075, palette.shirt);
    const headR = 0.12;
    blob(ctx, 0.68, cy - 0.03, headR, headR * 0.95, palette.skin);
    spike(ctx, [[0.6, cy - 0.08], [0.78, cy - 0.1], [0.66, cy - 0.17]], palette.hair);
    eyes(ctx, 0.69, cy - 0.025, headR, { ...pose, eyes: 'closed' });
    sleepBubbles(ctx, 0.8, cy - 0.16, pose, palette.shine ?? [255, 255, 255]);
  },

  /** Held up by the collar. */
  dangle(ctx, pose) {
    const sway = Math.sin(pose.t * Math.PI * 2) * 0.025;
    const cx = 0.5 + sway;
    const { palette } = ctx;
    for (const side of [-1, 1]) {
      limb(ctx, cx + side * 0.03, 0.72, cx + side * 0.06 + sway, GROUND - 0.02, 0.035, palette.trousers);
      limb(ctx, cx + side * 0.06, 0.56, cx + side * 0.11 + sway * 2, 0.7, 0.027, palette.skin);
    }
    blob(ctx, cx, 0.62, 0.09, 0.12, palette.shirt);
    const headR = 0.14;
    blob(ctx, cx, 0.41, headR, headR * 0.96, palette.skin);
    spike(ctx, [[cx - headR, 0.38], [cx + headR, 0.37], [cx, 0.27]], palette.hair);
    eyes(ctx, cx + 0.01, 0.415, headR, { ...pose, eyes: 'wide' });
  },

  fall(ctx, pose) {
    const { palette } = ctx;
    const cy = 0.6;
    for (const [dx, dy] of [[-0.13, 0.14], [0.12, 0.16]]) {
      limb(ctx, 0.5, cy + 0.08, 0.5 + dx, cy + dy, 0.034, palette.trousers);
    }
    for (const [dx, dy] of [[-0.15, -0.1], [0.15, -0.12]]) {
      limb(ctx, 0.5, cy - 0.05, 0.5 + dx, cy + dy, 0.027, palette.skin);
    }
    blob(ctx, 0.5, cy, 0.09, 0.12, palette.shirt, -0.3);
    const headR = 0.14;
    blob(ctx, 0.55, cy - 0.21, headR, headR * 0.96, palette.skin);
    spike(ctx, [[0.44, cy - 0.25], [0.66, cy - 0.27], [0.53, cy - 0.37]], palette.hair);
    eyes(ctx, 0.565, cy - 0.205, headR, { ...pose, eyes: 'wide' });
  },

  /** Waving hello, or dancing - both are the standing pose with the arms up. */
  wave(ctx, pose) {
    const { palette, raster, px } = ctx;
    const wave = pose.wave ?? 1;
    const bob = pose.bob ?? 0;
    const cy = 0.62 + bob;

    limb(ctx, 0.47, cy + 0.11, 0.45, GROUND, 0.036, palette.trousers);
    limb(ctx, 0.53, cy + 0.11, 0.56, GROUND, 0.036, palette.trousers);
    blob(ctx, 0.5, cy, 0.093, 0.125, palette.shirt);
    limb(ctx, 0.44, cy - 0.06, 0.39, cy + 0.07, 0.028, palette.skinDark);

    const headR = 0.145;
    const headY = cy - 0.2;
    blob(ctx, 0.5, headY, headR, headR * 0.96, palette.skin);
    spike(ctx, [[0.5 - headR * 1.05, headY - headR * 0.35], [0.5 + headR, headY - headR * 0.45], [0.5 - headR * 0.1, headY - headR * 1.35]], palette.hair);
    eyes(ctx, 0.515, headY + 0.005, headR, pose);

    // Raised arm, drawn last so it sits in front of the head.
    const tipX = 0.62 + wave * 0.06;
    const tipY = cy - 0.12 - wave * 0.16;
    limb(ctx, 0.56, cy - 0.07, tipX, tipY, 0.028, palette.skin);
    raster.circle(px(tipX), px(tipY), px(0.034) + ctx.stroke, palette.outline);
    raster.circle(px(tipX), px(tipY), px(0.034), palette.skin);
  },

  dance(ctx, pose) {
    const sway = Math.sin(pose.t * Math.PI * 2) * 0.04;
    PERSON.wave(ctx, { ...pose, wave: 0.6 + Math.abs(sway) * 6, bob: -Math.abs(sway) * 0.4, eyes: 'happy' });
  },

  dizzy(ctx, pose) {
    const { palette } = ctx;
    const cy = GROUND - 0.08;
    for (const side of [-1, 1]) {
      limb(ctx, 0.46, cy, 0.3 + side * 0.03, cy - 0.02 + side * 0.05, 0.033, palette.trousers);
    }
    blob(ctx, 0.52, cy, 0.13, 0.07, palette.shirt);
    const headR = 0.12;
    blob(ctx, 0.69, cy - 0.02, headR, headR * 0.95, palette.skin, 0.3);
    spike(ctx, [[0.61, cy - 0.07], [0.79, cy - 0.09], [0.67, cy - 0.16]], palette.hair);
    eyes(ctx, 0.7, cy - 0.015, headR, { ...pose, eyes: 'x' });
    stars(ctx, 0.69, cy - 0.22, pose);
  },
};

/* ------------------------------------------------------------------ *
 * Car
 * ------------------------------------------------------------------ */

/** Height of the car's body above the ground: wheel radius plus the axle. */
const CAR_RIDE_HEIGHT = 0.13;

function carBody(ctx, cx, cy, pose, { spin = 0, tilt = 0, squash = 1, lightsOn = true } = {}) {
  const { raster, px, palette } = ctx;
  const width = 0.3 * squash;
  const height = 0.075 / squash;
  const wheelR = 0.055;

  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);

  // Wheels, positioned relative to the body so they stay attached when the
  // car is tipped up or lifted off the ground.
  for (const side of [-1, 1]) {
    const dx = side * width * 0.58;
    const dy = height * 0.95;
    const wx = cx + dx * cos - dy * sin;
    const wy = cy + dx * sin + dy * cos;

    raster.circle(px(wx), px(wy), px(wheelR) + ctx.stroke, palette.outline);
    raster.circle(px(wx), px(wy), px(wheelR), palette.tyre);
    raster.circle(px(wx), px(wy), px(wheelR * 0.42), palette.hub);
    // A spoke, so the wheel visibly turns.
    raster.capsule(
      px(wx - Math.cos(spin) * wheelR * 0.7),
      px(wy - Math.sin(spin) * wheelR * 0.7),
      px(wx + Math.cos(spin) * wheelR * 0.7),
      px(wy + Math.sin(spin) * wheelR * 0.7),
      px(0.009),
      palette.tyre,
    );
  }

  // Cabin, sitting on the back half of the body. Its offset is rotated with
  // the body so it stays put when the car is tipped up.
  const cabinDx = -width * 0.16;
  const cabinDy = -height * 1.55;
  const cabinX = cx + cabinDx * cos - cabinDy * sin;
  const cabinY = cy + cabinDx * sin + cabinDy * cos;

  blob(ctx, cabinX, cabinY, width * 0.42, 0.062, palette.bodyDark, tilt);
  raster.ellipse(px(cabinX), px(cabinY - 0.004), px(width * 0.26), px(0.036), palette.window, {
    alpha: 0.95,
    rotation: tilt,
  });

  // Main body.
  blob(ctx, cx, cy, width, height, palette.body, tilt);

  // Headlight at the front, and the eyes on the bonnet.
  if (lightsOn) {
    raster.ellipse(px(cx + width * 0.88), px(cy - 0.012), px(0.03), px(0.024), palette.light);
  }
  eyes(ctx, cx + width * 0.34, cy - 0.018, 0.095, pose, { white: true, spacing: 0.5 });
}

const CAR = {
  /** Idling or driving: the wheels turn with the animation phase. */
  stand(ctx, pose) {
    const bob = (pose.bob ?? 0) * 1.5;
    carBody(ctx, 0.5, GROUND - CAR_RIDE_HEIGHT + bob, pose, { spin: pose.t * Math.PI * 2 * 2 });
  },

  /** Parked. */
  sit(ctx, pose) {
    carBody(ctx, 0.5, GROUND - CAR_RIDE_HEIGHT, pose, { spin: 0 });
  },

  /** Parked and asleep. */
  curl(ctx, pose) {
    const { palette } = ctx;
    carBody(ctx, 0.5, GROUND - CAR_RIDE_HEIGHT + (pose.bob ?? 0), { ...pose, eyes: 'closed' }, {
      spin: 0,
      lightsOn: false,
    });
    sleepBubbles(ctx, 0.72, GROUND - 0.3, pose, palette.window);
  },

  /** Lifted by the cursor. */
  dangle(ctx, pose) {
    const sway = Math.sin(pose.t * Math.PI * 2) * 0.06;
    carBody(ctx, 0.5, 0.56, { ...pose, eyes: 'wide' }, { spin: pose.t * 6, tilt: sway });
  },

  fall(ctx, pose) {
    carBody(ctx, 0.5, 0.56, { ...pose, eyes: 'wide' }, { spin: pose.t * 9, tilt: -0.3 - pose.t * 0.3 });
  },

  /** Flashing its headlights hello, with a little hop. */
  wave(ctx, pose) {
    const hop = (pose.wave ?? 0) * 0.055;
    carBody(ctx, 0.5, GROUND - CAR_RIDE_HEIGHT - hop, { ...pose, eyes: 'happy' }, {
      spin: 0,
      tilt: -hop * 0.8,
    });
  },

  /** Bouncing on its suspension. */
  dance(ctx, pose) {
    const hop = Math.abs(Math.sin(pose.t * Math.PI * 2)) * 0.05;
    carBody(ctx, 0.5, GROUND - CAR_RIDE_HEIGHT - hop, { ...pose, eyes: 'happy' }, {
      spin: 0,
      tilt: Math.sin(pose.t * Math.PI * 2) * 0.14,
    });
  },

  /** Dented, smoking and seeing stars. */
  dizzy(ctx, pose) {
    const { raster, px, palette } = ctx;
    carBody(ctx, 0.5, GROUND - CAR_RIDE_HEIGHT + 0.02, { ...pose, eyes: 'x' }, {
      spin: 0,
      squash: 1.18,
    });
    for (let i = 0; i < 3; i += 1) {
      const progress = (pose.t + i / 3) % 1;
      raster.circle(
        px(0.3 - progress * 0.06),
        px(GROUND - 0.24 - progress * 0.16),
        px(0.018 + progress * 0.022),
        [190, 190, 196],
        { alpha: 0.6 * (1 - progress) },
      );
    }
    stars(ctx, 0.56, GROUND - 0.34, pose);
  },
};

/* ------------------------------------------------------------------ *
 * Blob
 * ------------------------------------------------------------------ */

function blobBody(ctx, cx, cy, pose, { squash = 1, arms = 0 } = {}) {
  const { raster, px, palette } = ctx;
  const rx = 0.2 * squash;
  const ry = 0.17 / squash;

  for (const side of [-1, 1]) {
    limb(ctx, cx + side * rx * 0.7, cy, cx + side * (rx + 0.06), cy - arms * 0.12, 0.026, palette.bodyDark);
  }

  blob(ctx, cx, cy, rx, ry, palette.body);
  raster.ellipse(px(cx - rx * 0.35), px(cy - ry * 0.45), px(rx * 0.3), px(ry * 0.22), palette.shine, {
    alpha: 0.8,
  });
  eyes(ctx, cx + 0.02, cy - 0.02, 0.13, pose, { white: true });
}

const BLOB = {
  /** Resting, or hopping: the hop is a squash and a stretch. */
  stand(ctx, pose) {
    const hop = (pose.legSwing ?? 0) > 0 ? Math.abs(Math.sin(pose.t * Math.PI * 2)) : 0;
    const squash = 1 + (pose.bob ?? 0) * 6 - hop * 0.18;
    blobBody(ctx, 0.5, GROUND - 0.16 - hop * 0.09, pose, { squash });
  },

  sit(ctx, pose) {
    blobBody(ctx, 0.5, GROUND - 0.12, pose, { squash: 1.22 });
  },

  curl(ctx, pose) {
    const { palette } = ctx;
    blobBody(ctx, 0.5, GROUND - 0.1, { ...pose, eyes: 'closed' }, { squash: 1.35 + (pose.bob ?? 0) * 4 });
    sleepBubbles(ctx, 0.72, GROUND - 0.24, pose, palette.shine);
  },

  dangle(ctx, pose) {
    const sway = Math.sin(pose.t * Math.PI * 2) * 0.025;
    blobBody(ctx, 0.5 + sway, 0.58, { ...pose, eyes: 'wide' }, { squash: 0.86, arms: -0.4 });
  },

  fall(ctx, pose) {
    blobBody(ctx, 0.5, 0.56, { ...pose, eyes: 'wide' }, { squash: 0.8, arms: 0.8 });
  },

  wave(ctx, pose) {
    blobBody(ctx, 0.5, GROUND - 0.16, { ...pose, eyes: 'happy' }, { arms: pose.wave ?? 1 });
  },

  dance(ctx, pose) {
    const hop = Math.abs(Math.sin(pose.t * Math.PI * 2));
    blobBody(ctx, 0.5 + Math.sin(pose.t * Math.PI * 2) * 0.05, GROUND - 0.16 - hop * 0.07, {
      ...pose,
      eyes: 'happy',
    }, { squash: 1 - hop * 0.12, arms: 0.6 + hop * 0.5 });
  },

  dizzy(ctx, pose) {
    blobBody(ctx, 0.5, GROUND - 0.1, { ...pose, eyes: 'x' }, { squash: 1.45, arms: -0.2 });
    stars(ctx, 0.5, GROUND - 0.32, pose);
  },
};

const POSTURES = {
  person: { ...PERSON, sit: PERSON.sit, greet: PERSON.wave },
  car: { ...CAR, greet: CAR.wave },
  blob: { ...BLOB, greet: BLOB.wave },
};

module.exports = { drawCharacter, PALETTES, GROUND };
