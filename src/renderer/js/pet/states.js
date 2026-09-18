import { randomFloat, randomInt, weightedPick, chance } from '../util/random.js';
import { applyBallistics } from './physics.js';
import { PHYSICS } from './tuning.js';
import { SURFACES, stickToSurface, pastEnd, nextSurface, enterSurface } from './surfaces.js';
import { trailSilk, anchorSilkAt, hangSilk, cutSilk } from './silk.js';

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

/** A pause at each corner, long enough to read as "it stopped to look". */
const CORNER_PAUSE = 0.35;

/** Relative likelihood of each activity once a pet gets bored, per movement. */
const NEXT_ACTIVITY = {
  ground: { walk: 6, run: 2, sit: 3, sleep: 1.2, greet: 0.5, dance: 0.6 },
  // A climber would rather be going round the edges than standing about.
  climber: { patrol: 7, walk: 3, run: 2, dangle: 3.5, sit: 1.2, sleep: 0.7, greet: 0.4, dance: 0.5 },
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
      // Usually carry on the way it was already looking.
      if (chance(0.35)) pet.facing *= -1;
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
      if (chance(0.5)) pet.facing *= -1;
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
      pet.vx = 0;
      pet.vy = 0;
      hangSilk(pet, pet.x, pet.y);
    },
    update(pet, dt, machine) {
      const anchor = machine.anchor;
      const speed = ABSEIL_SPEED * pet.world.settings.speed;

      if (machine.phase === 'down') {
        pet.y = Math.min(anchor.y + machine.depth, pet.y + speed * dt);
        pet.vy = speed;
        if (pet.y >= anchor.y + machine.depth - 0.5) machine.phase = 'hang';
        return null;
      }

      if (machine.phase === 'hang') {
        machine.timer -= dt;
        pet.silk.sway += dt * 1.7;

        // A slow pendulum on the end of the thread, and a little bob with it.
        const swing = Math.sin(pet.silk.sway) * Math.min(30, machine.depth * 0.14);
        pet.x = anchor.x + swing;
        pet.y = anchor.y + machine.depth + Math.cos(pet.silk.sway * 0.8) * 4;
        pet.vx = 0;
        pet.vy = 0;

        if (machine.timer <= 0) machine.phase = 'up';
        return null;
      }

      // Climbing back up the thread it came down.
      pet.x += (anchor.x - pet.x) * Math.min(1, dt * 6);
      pet.y = Math.max(anchor.y, pet.y - speed * 1.2 * dt);
      pet.vy = -speed;
      if (pet.y > anchor.y + 0.5) return null;

      pet.x = anchor.x;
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
 * The pet has run out of surface. A climber carries on round the corner; a
 * ground pet asks whether there is another monitor to step onto, and turns
 * round if there is not.
 */
function leaveEdge(pet) {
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

  pet.world.requestExit(pet);
  return null;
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
  applyFlightPose(pet, dt);

  // Only turn round on a decisive sideways move, so the flutter does not make
  // the sprite flicker back and forth.
  if (Math.abs(pet.vx) > speed * 0.25) pet.face(pet.vx);
  return null;
}
