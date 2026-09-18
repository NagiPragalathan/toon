import { randomFloat, randomInt, weightedPick, chance } from '../util/random.js';
import { applyBallistics } from './physics.js';
import { PHYSICS } from './tuning.js';
import {
  SURFACES,
  stickToSurface,
  progressAlong,
  pastEnd,
  nextSurface,
  enterSurface,
  edgeMargin,
} from './surfaces.js';
import { trailSilk, anchorSilkAt, hangSilk, cutSilk, ropeSpan } from './silk.js';

/**
 * The pet's behaviour, one object per state.
 *
 * Each state declares the animation it plays, an optional `enter` hook and an
 * `update` hook that returns the name of the next state (or nothing to stay
 * put). Keeping them this small makes new behaviours cheap to add: write one
 * object, list it here, and reference it from a transition.
 *
 * A pack's `movement` decides which states it uses:
 *
 *   ground   walks along the bottom of the screen (the default)
 *   climber  the same, but can carry on up the sides and across the top
 *   flyer    ignores gravity and drifts wherever it likes
 */

/**
 * How close another pet has to be, as a share of this pet's width, before it
 * is "in the way". Walking through each other is what made a screenful of
 * pets look like one pile.
 */
const PERSONAL_SPACE = 1.15;

/** How long a pet stays in a state, in seconds, before reconsidering. */
const DURATIONS = {
  idle: [1.2, 4.5],
  walk: [2.5, 7],
  run: [0.8, 2.2],
  sit: [3, 9],
  sleep: [12, 40],
  dance: [4, 8],
  hurt: [0.7, 1.1],
  hover: [0.6, 2.2],
};

/** How fast a climber lets itself down its thread, in pixels a second. */
const ABSEIL_SPEED = 150;

/** The push-off of a jump, in pixels a second: sideways, then upwards. */
const LEAP = { x: 320, y: -540 };

/**
 * Gravity for jumping and swinging.
 *
 * Lower than the gravity a thrown pet falls under: a swing under 2000 px/s^2
 * is over before the eye follows it, and the whole point of this is the arc.
 */
const AIR_GRAVITY = 1100;

/**
 * The web.
 *
 * `maxRope` is the important one. A web anchored on the ceiling from down on
 * the floor would be as long as the screen, and a pendulum that long is
 * indistinguishable from falling - so a web is only shot when there is
 * something within reach, which is why a spider climbs before it swings.
 */
const WEB = {
  reachMin: 170,
  reachMax: 380,
  maxRope: 760,
  minRise: 110,
  minRope: 150,
  reelSpeed: 260,
};

/** How much a swing is pumped at the bottom of its arc, in px/s^2. */
const PUMP = 420;

/** The fastest a swing is allowed to get, in pixels a second. */
const MAX_SWING_SPEED = 900;

/** Swings in one run before it comes down and walks again. */
const SWINGS_PER_RUN = [2, 4];

/** A pause at each corner, long enough to read as "it stopped to look". */
const CORNER_PAUSE = 0.35;

/** Relative likelihood of each activity once a pet gets bored, per movement. */
const NEXT_ACTIVITY = {
  ground: { walk: 6, run: 2, sit: 3, sleep: 1.2, greet: 0.5, dance: 0.6 },
  // A climber would rather be going round the edges than standing about.
  climber: {
    patrol: 6,
    leap: 5,
    walk: 2.5,
    run: 1.5,
    dangle: 3,
    sit: 1,
    sleep: 0.6,
    greet: 0.4,
    dance: 0.5,
  },
  flyer: { fly: 7, dart: 2.5, hover: 1.5, perch: 1.2, greet: 0.4, dance: 0.5 },
};

/** How long a thrown flyer tumbles before it catches itself. */
const FLYER_RECOVERY_SECONDS = 0.45;

function duration(name, pet) {
  const [min, max] = DURATIONS[name];
  // A "hyper" pet does everything for shorter stretches.
  return randomFloat(min, max) / pet.world.settings.speed;
}

/** What a pet goes back to when it has finished doing something. */
function restState(pet) {
  return pet.movement === 'flyer' ? 'hover' : 'idle';
}

function pickActivity(pet) {
  const table = NEXT_ACTIVITY[pet.movement] ?? NEXT_ACTIVITY.ground;
  const choice = weightedPick(table) ?? (pet.movement === 'flyer' ? 'fly' : 'walk');

  // Nothing to hang from down on the floor: go up the wall first.
  if (choice === 'dangle' && pet.surface === 'floor') return 'patrol';
  // A jump is for swinging, and a web needs something within reach above:
  // from the floor in the middle of a big screen there is nothing, so it goes
  // up the wall first and leaps from there.
  if (choice === 'leap' && (pet.surface === 'floor' || pet.world.floorY < 240)) return 'patrol';
  return choice;
}

export const STATES = {
  /** Airborne: thrown, dropped, or spawned above the floor. */
  fall: {
    animation: 'fall',
    enter(pet, machine) {
      // However it was tumbling, it lands the right way up.
      pet.surface = 'floor';
      machine.timer = 0;
    },
    update(pet, dt, machine) {
      machine.timer += dt;

      // A flyer only falls for a moment before it spreads its wings again.
      if (pet.movement === 'flyer' && machine.timer > FLYER_RECOVERY_SECONDS) return 'hover';

      const result = applyBallistics(pet, dt, pet.world);
      if (result === 'landed') return chance(0.25) ? 'sit' : restState(pet);
      // Face the way it is being flung.
      pet.face(pet.vx);
      return null;
    },
  },

  /**
   * It has run out of floor.
   *
   * Rather than stopping dead against an invisible wall, the pet stands at the
   * edge, has a look over it while the main process decides whether there is
   * another monitor to step onto, and then turns round and walks back.
   */
  edge: {
    animation: 'idle',
    enter(pet, machine) {
      pet.vx = 0;
      pet.vy = 0;
      machine.timer = randomFloat(0.4, 1.3) / pet.world.settings.speed;
    },
    update(pet, dt, machine) {
      // Waiting to hear about the monitor next door; it may yet walk on.
      if (pet.exitPending) return null;

      machine.timer -= dt;
      if (machine.timer > 0) return null;

      // Turn round and carry on along the same surface. The flag stops the
      // next walk from immediately turning it back towards the edge.
      pet.facing *= -1;
      pet.justTurned = true;
      if (chance(0.15)) return 'sit';
      return chance(0.3) ? 'run' : 'walk';
    },
  },

  /** Standing around, deciding what to do next. */
  idle: {
    animation: 'idle',
    enter(pet, machine) {
      pet.vx = 0;
      pet.vy = 0;
      machine.timer = duration('idle', pet);
    },
    update(pet, dt, machine) {
      machine.timer -= dt;
      if (machine.timer > 0) return null;
      return pickActivity(pet);
    },
  },

  walk: {
    animation: 'walk',
    enter(pet, machine) {
      machine.timer = duration('walk', pet);
      chooseDirection(pet);
    },
    update(pet, dt, machine) {
      machine.timer -= dt;
      return travel(pet, dt, PHYSICS.walkSpeed, machine.timer <= 0);
    },
  },

  run: {
    animation: 'run',
    enter(pet, machine) {
      machine.timer = duration('run', pet);
      chooseDirection(pet, 0.5);
    },
    update(pet, dt, machine) {
      machine.timer -= dt;
      return travel(pet, dt, PHYSICS.runSpeed, machine.timer <= 0);
    },
  },

  sit: {
    animation: 'sit',
    enter(pet, machine) {
      pet.vx = 0;
      pet.vy = 0;
      clearFlightPose(pet);
      machine.timer = duration('sit', pet);
    },
    update(pet, dt, machine) {
      machine.timer -= dt;
      if (machine.timer > 0) return null;
      return chance(0.3) ? 'sleep' : restState(pet);
    },
  },

  sleep: {
    animation: 'sleep',
    enter(pet, machine) {
      pet.vx = 0;
      pet.vy = 0;
      machine.timer = duration('sleep', pet);
    },
    update(pet, dt, machine) {
      machine.timer -= dt;
      return machine.timer <= 0 ? restState(pet) : null;
    },
  },

  /** Held by the pointer; the input layer moves the pet directly. */
  grabbed: {
    animation: 'grabbed',
    enter(pet) {
      pet.vx = 0;
      pet.vy = 0;
      // Held up by hand, not clinging to anything, and not leaning.
      pet.surface = 'floor';
      cutSilk(pet);
      clearFlightPose(pet);
    },
    update() {
      return null;
    },
  },

  /** One-shot reaction to being clicked. */
  greet: {
    animation: 'greet',
    enter(pet, machine) {
      pet.vx = 0;
      pet.vy = 0;
      machine.timer = 0;
      pet.animator.play('greet', true);
    },
    update(pet) {
      return pet.animator.finished ? restState(pet) : null;
    },
  },

  /** Dancing on the spot, until it gets tired. */
  dance: {
    animation: 'dance',
    enter(pet, machine) {
      pet.vx = 0;
      pet.vy = 0;
      machine.timer = duration('dance', pet);
    },
    update(pet, dt, machine) {
      machine.timer -= dt;
      if (machine.timer > 0) return null;
      return chance(0.4) ? 'sit' : restState(pet);
    },
  },

  /**
   * Dazed after being slapped or hammered. The pet keeps whatever velocity
   * the hit gave it, so it slides or tumbles before picking itself up.
   */
  hurt: {
    animation: 'hurt',
    enter(pet, machine) {
      machine.timer = duration('hurt', pet);
      // Knocked off whatever it was clinging to, thread and all.
      pet.surface = 'floor';
      cutSilk(pet);
      clearFlightPose(pet);
    },
    update(pet, dt, machine) {
      machine.timer -= dt;
      const result = applyBallistics(pet, dt, pet.world);
      if (machine.timer <= 0 && result === 'landed') return restState(pet);
      return null;
    },
  },

  /* ---------------------------------------------------------------- *
   * Climbers
   * ---------------------------------------------------------------- */

  /**
   * A lap of the screen: along the floor, up the wall, across the ceiling and
   * down the other side, with a beat at every corner and a thread of silk
   * paid out behind it.
   */
  patrol: {
    animation: 'walk',
    enter(pet, machine) {
      // Often the whole way round; otherwise a couple of corners and a rest.
      machine.corners = chance(0.45) ? 4 : randomInt(2, 3);
      machine.turned = 0;
      machine.pause = 0;
      // A safety net: whatever happens, it stops touring eventually.
      machine.timer = 90 / pet.world.settings.speed;
      pet.touring = true;
      trailSilk(pet);
    },
    exit(pet) {
      pet.touring = false;
    },
    update(pet, dt, machine) {
      machine.timer -= dt;

      // Stopped at a corner for a moment.
      if (machine.pause > 0) {
        machine.pause -= dt;
        pet.vx = 0;
        pet.vy = 0;
        return null;
      }

      const before = pet.cornerTurns ?? 0;
      const next = travel(pet, dt, PHYSICS.walkSpeed * 1.25, false);
      if (next) return next;

      if ((pet.cornerTurns ?? 0) > before) {
        machine.turned += 1;
        machine.pause = CORNER_PAUSE;
        if (machine.turned >= machine.corners) return chance(0.55) ? 'dangle' : restState(pet);
      }

      return machine.timer <= 0 ? restState(pet) : null;
    },
  },

  /**
   * A jump. It pushes off whatever it is standing on and flies, and while it
   * is in the air it looks for something above to shoot a web at - which is
   * where a swing comes from.
   */
  leap: {
    animation: 'fall',
    enter(pet, machine) {
      cutSilk(pet);

      // Which way to push has to be read before the pet leaves the surface.
      const from = pet.surface;

      // A fresh run: decide how many swings it is going to take.
      if (!pet.webSwings) pet.webAllowance = randomInt(...SWINGS_PER_RUN);

      pet.surface = 'floor'; // in the air, the right way up
      pet.bank = 0;
      machine.timer = 0;

      // Let go of a web and it carries on at whatever speed the swing gave
      // it; jump off a wall and it gets a push instead.
      if (machine.released) {
        machine.released = false;
        pet.face(pet.vx);
        return;
      }

      const away = pushOff(pet, from);
      pet.vx = away.x;
      pet.vy = away.y;
      pet.face(pet.vx);

      // Push clear of whatever it just let go of, or it would "land" on it
      // again on the very next frame.
      const speed = Math.hypot(away.x, away.y) || 1;
      pet.x += (away.x / speed) * 8;
      pet.y += (away.y / speed) * 8;
    },
    update(pet, dt, machine) {
      machine.timer += dt;

      pet.vy += AIR_GRAVITY * dt;
      pet.x += pet.vx * dt;
      pet.y += pet.vy * dt;

      // A web goes out on the way down, the way a swing actually works.
      const descending = pet.vy > 60 || machine.timer > 0.8;
      if (machine.timer > 0.12 && descending && pet.webSwings < pet.webAllowance) {
        const anchor = webAnchor(pet);
        if (anchor) {
          hangSilk(pet, anchor.x, anchor.y, anchor.length);
          return 'swing';
        }
      }

      // Ignore the surface it has just left for a moment.
      if (machine.timer > 0.12 && landed(pet)) {
        pet.webSwings = 0;
        pet.bank = 0;
        return chance(0.7) ? 'patrol' : restState(pet);
      }

      // Never fall for ever if the screen is an odd shape.
      return machine.timer > 6 ? 'fall' : null;
    },
  },

  /**
   * Swinging on a web: a pendulum, pumped at the bottom of the arc the way a
   * child pumps a swing, and let go of near the top so the pet is thrown
   * forwards into the next jump.
   */
  swing: {
    animation: 'grabbed',
    enter(pet, machine) {
      machine.timer = 0;
      pet.surface = 'floor';
      pet.webSwings += 1;
    },
    update(pet, dt, machine) {
      machine.timer += dt;

      const anchor = pet.silk?.anchor;
      if (!anchor) return 'leap';

      swingOnRope(pet, dt, anchor, pet.silk.rope.length);
      pumpSwing(pet, dt, anchor);
      hangFromRope(pet, anchor);
      pet.face(pet.vx);

      if (landed(pet)) {
        cutSilk(pet);
        pet.webSwings = 0;
        pet.bank = 0;
        return restState(pet);
      }

      // Let go near the top of the forward arc, so it is thrown up and on -
      // but only once it has actually been round the bottom.
      const rising = pet.vy < -40;
      const angle = Math.abs(Math.atan2(pet.x - anchor.x, Math.max(1, pet.y - anchor.y)));
      if ((machine.timer > 0.45 && rising && angle > 0.5) || machine.timer > 6) {
        cutSilk(pet);
        machine.released = true;
        return 'leap';
      }

      return null;
    },
  },

  /**
   * Lowering itself on a thread, swinging there for a while, then climbing
   * back up to the wall or ceiling it set off from.
   */
  dangle: {
    animation: 'grabbed',
    enter(pet, machine) {
      machine.from = pet.surface;
      machine.anchor = { x: pet.x, y: pet.y };
      machine.phase = 'down';
      machine.timer = randomFloat(2.4, 5.5) / pet.world.settings.speed;

      // As far down as there is room for, and never through the floor.
      const room = Math.max(50, pet.world.floorY - pet.y - (pet.height ?? 0));
      machine.depth = Math.min(randomFloat(90, 340), room);

      // However it was clinging, it hangs the right way up on the thread.
      pet.surface = 'floor';
      pet.vx = randomFloat(-40, 40); // a nudge, so the rope swings for real
      pet.vy = 0;
      hangSilk(pet, pet.x, pet.y, 12);
    },
    update(pet, dt, machine) {
      const anchor = machine.anchor;
      const speed = ABSEIL_SPEED * pet.world.settings.speed;

      if (machine.phase === 'down') {
        // Letting the web out: the rope, not the pet, decides where it ends up.
        pet.silk.rope.setLength(Math.min(machine.depth, pet.silk.rope.length + speed * dt));
        if (pet.silk.rope.length >= machine.depth - 0.5) machine.phase = 'hang';
      } else if (machine.phase === 'hang') {
        machine.timer -= dt;
        if (machine.timer <= 0) machine.phase = 'up';
      } else {
        // Climbing back up the thread it came down.
        pet.silk.rope.setLength(Math.max(8, pet.silk.rope.length - speed * 1.2 * dt));
      }

      // Hanging is the same physics as swinging, with nothing pumping it: it
      // falls, the rope stops it, and it swings itself out.
      swingOnRope(pet, dt, anchor, pet.silk.rope.length);
      hangFromRope(pet, anchor);

      if (machine.phase !== 'up' || pet.silk.rope.length > 10) return null;

      pet.x = anchor.x;
      pet.y = anchor.y;
      pet.bank = 0;
      pet.surface = machine.from;
      stickToSurface(pet, pet.world);
      cutSilk(pet);
      return chance(0.5) ? 'patrol' : restState(pet);
    },
  },

  /* ---------------------------------------------------------------- *
   * Flyers
   * ---------------------------------------------------------------- */

  /** Holding position in mid-air, wings going. */
  hover: {
    animation: 'idle',
    enter(pet, machine) {
      machine.timer = duration('hover', pet);
      machine.anchor = { x: pet.x, y: pet.y };
    },
    update(pet, dt, machine) {
      machine.timer -= dt;

      // Hold roughly one spot, bobbing on the spot rather than freezing.
      pet.flutterPhase = (pet.flutterPhase ?? 0) + dt * FLUTTER.rate;
      const bob = Math.sin(pet.flutterPhase) * 26;
      const drift = Math.sin(pet.flutterPhase * 0.31) * 14;
      const anchor = machine.anchor ?? { x: pet.x, y: pet.y };

      pet.vx = (anchor.x + drift - pet.x) * 2.2;
      pet.vy = (anchor.y - pet.y) * 2.2 + bob;
      pet.x += pet.vx * dt;
      pet.y += pet.vy * dt;
      keepInside(pet);
      applyFlightPose(pet, dt);

      if (machine.timer > 0) return null;
      return pickActivity(pet);
    },
  },

  /** Drifting to somewhere else in the air. */
  fly: {
    animation: 'walk',
    enter(pet, machine) {
      machine.target = randomAirPoint(pet.world, pet);
      machine.timer = 6;
    },
    update(pet, dt, machine) {
      machine.timer -= dt;
      // Give up on a target it cannot reach rather than drifting forever.
      if (machine.timer <= 0) return 'hover';
      return steer(pet, dt, machine.target, PHYSICS.walkSpeed * 1.6, 'hover');
    },
  },

  /** A quick dash across the screen. */
  dart: {
    animation: 'run',
    enter(pet, machine) {
      machine.target = randomAirPoint(pet.world, pet);
      machine.timer = 4;
    },
    update(pet, dt, machine) {
      machine.timer -= dt;
      if (machine.timer <= 0) return 'hover';
      return steer(pet, dt, machine.target, PHYSICS.runSpeed, 'hover');
    },
  },

  /** Coming down to rest on the floor. */
  perch: {
    animation: 'walk',
    enter(pet, machine) {
      machine.target = {
        x: randomFloat(pet.world.width * 0.1, pet.world.width * 0.9),
        y: pet.world.floorY,
      };
      machine.timer = 8;
    },
    update(pet, dt, machine) {
      machine.timer -= dt;
      if (machine.timer <= 0) return 'hover';
      return steer(pet, dt, machine.target, PHYSICS.walkSpeed * 1.4, 'sit');
    },
  },
};

/* ------------------------------------------------------------------ *
 * Shared movement
 * ------------------------------------------------------------------ */

/**
 * Walk along whatever surface the pet is on: the floor, a wall, or the
 * ceiling. Ground pets only ever use the floor; climbers carry on round.
 *
 * @returns {string|null} next state
 */
function travel(pet, dt, baseSpeed, timedOut) {
  const surface = SURFACES[pet.surface] ?? SURFACES.floor;
  const speed = baseSpeed * pet.world.settings.speed * pet.facing;

  pet.vx = surface.tangent[0] * speed;
  pet.vy = surface.tangent[1] * speed;
  pet.x += pet.vx * dt;
  pet.y += pet.vy * dt;
  stickToSurface(pet, pet.world);

  // Somebody in the way: stop short and go the other way rather than walking
  // through them. Pets that want to meet do it through encounter.js.
  if (!pet.touring && crowdedAhead(pet)) {
    pet.vx = 0;
    pet.vy = 0;
    pet.facing *= -1;
    pet.justTurned = true;
    return chance(0.3) ? restState(pet) : null;
  }

  // A climber lays silk behind it while it is anywhere but the floor, and
  // all the way round while it is touring the corners.
  if (pet.movement === 'climber') {
    if (pet.surface !== 'floor' || pet.touring) trailSilk(pet);
    else cutSilk(pet);
  }

  if (pastEnd(pet, pet.world)) return leaveEdge(pet);

  if (timedOut) return chance(0.2) ? 'sit' : restState(pet);

  // The floor can move when the work area changes (a taskbar appears, the
  // resolution changes); drop back down to it instead of hovering.
  if (pet.surface === 'floor' && pet.y < pet.world.floorY - 1) return 'fall';
  return null;
}

/**
 * Which way to set off walking.
 *
 * Near the end of a surface it heads back towards the middle; in open space it
 * mostly carries on the way it was looking. Without the first rule a pet that
 * reaches the right-hand edge spends the rest of the day bumping into it.
 */
function chooseDirection(pet, flipChance = 0.35) {
  // It has just turned round at an edge, or stepped out of someone's way.
  if (pet.justTurned) {
    pet.justTurned = false;
    return;
  }

  const surface = SURFACES[pet.surface] ?? SURFACES.floor;
  const { value, max } = progressAlong(pet, pet.world);
  const along = surface.axis === 'x' ? surface.tangent[0] : surface.tangent[1];
  const position = value / Math.max(1, max);

  // 1 = towards the far end, -1 = back the way it came.
  const inward = position < 0.18 ? 1 : position > 0.82 ? -1 : 0;
  if (inward !== 0 && chance(0.85)) {
    pet.facing = inward * along;
    return;
  }

  if (chance(flipChance)) pet.facing *= -1;
}

/**
 * Is another pet standing right where this one is about to walk?
 *
 * Only pets on the same surface count: a spider on the ceiling is no obstacle
 * to a cat on the floor.
 */
function crowdedAhead(pet) {
  const surface = SURFACES[pet.surface] ?? SURFACES.floor;
  const horizontal = surface.axis === 'x';
  const reach = pet.width * PERSONAL_SPACE;

  const others = pet.world.pets?.values?.() ?? [];
  for (const other of others) {
    if (other === pet || other.surface !== pet.surface) continue;
    if (other.state === 'grabbed' || other.frozen) continue;

    const ahead = horizontal ? other.x - pet.x : other.y - pet.y;
    const aside = horizontal ? other.y - pet.y : other.x - pet.x;
    const direction = horizontal ? surface.tangent[0] : surface.tangent[1];

    if (Math.abs(aside) > pet.height * 0.7) continue;
    if (ahead * direction * pet.facing <= 0) continue; // behind it
    if (Math.abs(ahead) < reach) return true;
  }

  return false;
}

/**
 * Which way a jump pushes off: away from the surface it was standing on, and
 * forwards, so a spider leaves a wall sideways and the floor upwards.
 */
function pushOff(pet, from) {
  const speed = pet.world.settings.speed;

  switch (from) {
    case 'left':
      return { x: LEAP.x * speed, y: LEAP.y * 0.6 * speed };
    case 'right':
      return { x: -LEAP.x * speed, y: LEAP.y * 0.6 * speed };
    case 'ceiling':
      return { x: LEAP.x * pet.facing * speed, y: -LEAP.y * 0.25 * speed };
    default:
      return { x: LEAP.x * pet.facing * speed, y: LEAP.y * speed };
  }
}

/**
 * Somewhere above and ahead to stick a web to. The ceiling is the usual
 * answer; close to a wall, the wall ahead is better, which is what makes the
 * pet swing round a corner instead of into it.
 *
 * @returns {{x: number, y: number}|null} null when there is nothing worth hitting
 */
function webAnchor(pet) {
  const world = pet.world;
  const heading = pet.vx >= 0 ? 1 : -1;
  const reach = randomFloat(WEB.reachMin, WEB.reachMax);

  const candidates = [
    // The ceiling ahead: the usual swing.
    { x: Math.min(world.width - 6, Math.max(6, pet.x + heading * reach)), y: 4 },
    // The wall ahead, which is what carries it round a corner.
    { x: heading > 0 ? world.width - 4 : 4, y: Math.max(4, pet.y - reach) },
  ];

  // Long ropes are fine - a swing is slow and wide - but the arc has to stay
  // off the floor, and the web must not yank the pet across the screen.
  const maxRope = Math.min(WEB.maxRope, world.floorY * 0.85);

  for (const anchor of candidates) {
    const rise = pet.y - anchor.y;
    const span = Math.hypot(anchor.x - pet.x, rise);
    const clearance = world.floorY - anchor.y - 80;
    const length = Math.min(span, clearance, maxRope);

    if (rise < WEB.minRise) continue;
    if (Math.abs(anchor.x - pet.x) < 50) continue;
    if (length < WEB.minRope) continue;
    // Anything more than a short tug looks like teleporting.
    if (span - length > 140) continue;

    return { x: anchor.x, y: anchor.y, length };
  }

  return null;
}

/**
 * One step of a pendulum on a rope: gravity, then the rope refusing to
 * stretch. Shared by swinging and hanging.
 */
function swingOnRope(pet, dt, anchor, length) {
  pet.vy += AIR_GRAVITY * dt;
  pet.x += pet.vx * dt;
  pet.y += pet.vy * dt;

  const tip = { x: pet.x, y: pet.y - pet.height * 0.92 };
  const dx = tip.x - anchor.x;
  const dy = tip.y - anchor.y;
  const distance = Math.hypot(dx, dy) || 0.0001;
  if (distance <= length) return;

  const nx = dx / distance;
  const ny = dy / distance;
  pet.x -= (distance - length) * nx;
  pet.y -= (distance - length) * ny;

  const radial = pet.vx * nx + pet.vy * ny;
  if (radial > 0) {
    pet.vx -= radial * nx;
    pet.vy -= radial * ny;
  }

  // A little friction, or it would swing for ever.
  pet.vx *= 0.999;
  pet.vy *= 0.999;

  const speed = Math.hypot(pet.vx, pet.vy);
  if (speed > MAX_SWING_SPEED) {
    pet.vx *= MAX_SWING_SPEED / speed;
    pet.vy *= MAX_SWING_SPEED / speed;
  }
}

/**
 * Keep a flying pet inside the screen.
 *
 * Clamping it against the edge looks like an insect against a window; turning
 * its speed back instead makes it bank away, which is what a real one does.
 */
function keepInside(pet) {
  const world = pet.world;
  const side = Math.max(10, (pet.width ?? 0) * 0.5);
  const top = Math.max(8, (pet.height ?? 0) * 0.4);

  if (pet.x < side) {
    pet.x = side;
    pet.vx = Math.abs(pet.vx) * 0.6 + 20;
  } else if (pet.x > world.width - side) {
    pet.x = world.width - side;
    pet.vx = -Math.abs(pet.vx) * 0.6 - 20;
  }

  if (pet.y < top) {
    pet.y = top;
    pet.vy = Math.abs(pet.vy) * 0.6 + 20;
  } else if (pet.y > world.floorY) {
    // The floor is where a flyer perches, so it stops there rather than
    // bouncing off it.
    pet.y = world.floorY;
    if (pet.vy > 0) pet.vy = 0;
  }
}

/**
 * The push along the arc that makes a swing build instead of dying out - the
 * same thing a child does with their legs. Strongest at the bottom, where it
 * does the most good, and the web is reeled in a little on the way up.
 */
function pumpSwing(pet, dt, anchor) {
  const rope = pet.silk?.rope;
  if (!rope) return;

  const dx = pet.x - anchor.x;
  const dy = pet.y - anchor.y;
  const distance = Math.hypot(dx, dy) || 0.0001;

  // Only while the rope is taut: a slack web pulls on nothing.
  if (distance < rope.length - 4) return;

  const nx = dx / distance;
  const ny = dy / distance;
  const tangent = { x: -ny, y: nx };
  const heading = Math.sign(pet.vx * tangent.x + pet.vy * tangent.y) || 1;
  const lowness = Math.max(0, ny); // 1 directly below the anchor, 0 level with it

  pet.vx += tangent.x * heading * PUMP * lowness * dt;
  pet.vy += tangent.y * heading * PUMP * lowness * dt;

  // Reel the web in, fastest while rising: that is what lifts a swing into
  // the next one instead of letting it die at the bottom of the arc.
  if (rope.length > WEB.minRope) {
    rope.setLength(rope.length - WEB.reelSpeed * (pet.vy < 0 ? 1 : 0.35) * dt);
  }
}

/** Turn the pet so it hangs along its rope rather than bolt upright. */
function hangFromRope(pet, anchor) {
  const dx = pet.x - anchor.x;
  const dy = Math.max(1, pet.y - anchor.y);
  pet.bank = Math.atan2(-dx, dy);
}

/**
 * Has the pet reached something it can hold on to? A climber sticks to
 * whichever edge it touched; anything else only lands on the floor.
 */
function landed(pet) {
  const world = pet.world;

  if (pet.y >= world.floorY) {
    pet.y = world.floorY;
    enterSurface(pet, world, 'floor');
    return true;
  }
  if (pet.movement !== 'climber') return false;

  if (pet.x <= 0) {
    enterSurface(pet, world, 'left');
    return true;
  }
  if (pet.x >= world.width) {
    enterSurface(pet, world, 'right');
    return true;
  }
  if (pet.y <= 0) {
    enterSurface(pet, world, 'ceiling');
    return true;
  }
  return false;
}

/**
 * The pet has run out of surface. A climber carries on round the corner; a
 * ground pet asks whether there is another monitor to step onto, and turns
 * round if there is not.
 */
function leaveEdge(pet) {
  // Stop with the whole animal on the screen, whatever happens next.
  const margin = edgeMargin(pet);
  const world = pet.world;
  pet.x = Math.min(Math.max(pet.x, margin), world.width - margin);
  pet.y = Math.min(Math.max(pet.y, margin), world.floorY);
  stickToSurface(pet, world);

  if (pet.movement === 'climber') {
    // From the floor it will sometimes rather wander onto another monitor -
    // but never in the middle of a lap of this one.
    const preferNextMonitor = !pet.touring && pet.surface === 'floor' && chance(0.35);
    if (!preferNextMonitor) {
      enterSurface(pet, pet.world, nextSurface(pet.surface, pet.facing));
      // Pin the thread to the corner, so it follows the walls round instead
      // of cutting across the middle of the screen.
      anchorSilkAt(pet, pet.x, pet.y);
      pet.cornerTurns = (pet.cornerTurns ?? 0) + 1;
      return null;
    }
  }

  // Ask about the monitor next door, then wait at the edge for the answer.
  pet.world.requestExit(pet);
  return 'edge';
}

/**
 * Somewhere to flit off to next: a short hop from where the pet is now, not a
 * point on the other side of the screen. Real insects make lots of small
 * changes of direction, and picking distant targets is what makes a flyer look
 * like it is on rails.
 */
function randomAirPoint(world, pet) {
  const reach = Math.min(world.width, world.floorY) * 0.45;
  const from = pet ?? { x: world.width / 2, y: world.floorY / 2 };

  return {
    x: clamp(from.x + randomFloat(-reach, reach), world.width * 0.06, world.width * 0.94),
    y: clamp(from.y + randomFloat(-reach * 0.7, reach * 0.7), world.floorY * 0.05, world.floorY * 0.88),
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * The wandering, bobbing motion that makes a flyer look alive.
 *
 * Three things are layered on top of "head towards the target": the velocity
 * is eased rather than set, so turns curve; a sideways wave is added at the
 * wing-beat rate; and the speed itself rises and falls. Without these a
 * butterfly slides between waypoints like a cursor.
 */
const FLUTTER = {
  /** How quickly the pet's velocity catches up with where it wants to go. */
  steering: 5.5,
  /** Sideways wave, as a fraction of the flight speed. */
  sway: 0.55,
  /** Wing-beat rate, in radians per second. */
  rate: 7.5,
  /** Slow rise and fall of the flight speed. */
  surge: 0.3,
};

/**
 * Lean the pet into its flight, and beat its wings at a rate that matches how
 * hard it is working. Both are small touches, and between them they are most
 * of the difference between "flying" and "sliding about".
 */
function applyFlightPose(pet, dt) {
  const target = clamp(pet.vx * 0.0011, -0.32, 0.32) * (pet.facing < 0 ? -1 : 1);
  const ease = Math.min(1, 6 * dt);
  pet.bank += (target - pet.bank) * ease;
  if (Math.abs(pet.bank) < 0.005) pet.bank = 0;

  // Wings beat faster the quicker it is going.
  const effort = Math.min(2.2, 0.75 + pet.speed / 90);
  pet.animator.speed = effort;
}

/** Undo the flight pose when a flyer lands or is picked up. */
function clearFlightPose(pet) {
  pet.bank = 0;
  pet.animator.speed = 1;
}

function flutteredVelocity(pet, dt, dirX, dirY, speed) {
  pet.flutterPhase = (pet.flutterPhase ?? 0) + dt * FLUTTER.rate;

  // Speed drifts up and down instead of being constant.
  const surge = 1 + Math.sin(pet.flutterPhase * 0.37) * FLUTTER.surge;
  // A wave across the direction of travel: the actual fluttering.
  const wave = Math.sin(pet.flutterPhase) * FLUTTER.sway;

  const desiredX = (dirX + -dirY * wave) * speed * surge;
  const desiredY = (dirY + dirX * wave) * speed * surge;

  const ease = Math.min(1, FLUTTER.steering * dt);
  pet.vx += (desiredX - pet.vx) * ease;
  pet.vy += (desiredY - pet.vy) * ease;
}

/**
 * Move towards a point at a fixed speed.
 *
 * @returns {string|null} `arrived` once it is there, otherwise null
 */
function steer(pet, dt, target, baseSpeed, arrived) {
  const speed = baseSpeed * pet.world.settings.speed;
  const dx = target.x - pet.x;
  const dy = target.y - pet.y;
  const distance = Math.hypot(dx, dy);

  // "Close enough" has to allow for the sideways wave, or a fluttering pet
  // can circle its target forever.
  if (distance < Math.max(12, speed * dt * 2)) {
    pet.vx *= 0.4;
    pet.vy *= 0.4;
    return arrived;
  }

  flutteredVelocity(pet, dt, dx / distance, dy / distance, speed);
  pet.x += pet.vx * dt;
  pet.y += pet.vy * dt;
  keepInside(pet);
  applyFlightPose(pet, dt);

  // Only turn round on a decisive sideways move, so the flutter does not make
  // the sprite flicker back and forth.
  if (Math.abs(pet.vx) > speed * 0.25) pet.face(pet.vx);
  return null;
}
