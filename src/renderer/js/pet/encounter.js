import { PHYSICS } from './tuning.js';
import { chance, randomFloat, weightedPick } from '../util/random.js';

/**
 * Pets noticing each other.
 *
 * Every so often two pets that happen to be near each other stop what they
 * are doing and have a moment together - a hello, a dance, a chase, or (for a
 * flyer) a lap around the other one. Like a fight, one controller drives both
 * pets so they stay in step; unlike a fight, nobody gets hurt.
 *
 * The routine is chosen from how the two get around: two walkers chase each
 * other along the floor, a flyer circles a walker, two flyers spiral together.
 */

/** How close they end up before the routine proper starts. */
const MEETING_GAP = 84;
/** How high above the floor a flyer hovers when it comes to say hello. */
const FLYER_HEIGHT = 120;
/** Radius a flyer keeps while circling. */
const ORBIT_RADIUS = 96;

const PHASES = { approach: 'approach', play: 'play', done: 'done' };

export class Encounter {
  /**
   * @param {import('./pet.js').Pet} a
   * @param {import('./pet.js').Pet} b
   * @param {string} routine one of greet | dance | chase | orbit
   * @param {object} world
   */
  constructor(a, b, routine, world) {
    this.a = a;
    this.b = b;
    this.routine = routine;
    this.world = world;

    this.phase = PHASES.approach;
    this.timer = 6;
    this.angle = Math.random() * Math.PI * 2;

    const meetX = clamp(
      (a.x + b.x) / 2,
      world.width * 0.12,
      world.width * 0.88,
    );
    this.targets = new Map([
      [a, this.meetingPoint(a, meetX - MEETING_GAP / 2)],
      [b, this.meetingPoint(b, meetX + MEETING_GAP / 2)],
    ]);

    for (const pet of this.pets) {
      pet.frozen = true;
      pet.vx = 0;
      pet.vy = 0;
      pet.surface = 'floor';
      pet.bank = 0;
      pet.animator.speed = 1;
      pet.animator.play('walk');
    }
  }

  get pets() {
    return [this.a, this.b];
  }

  /** Where one pet should stand (or hover) for the meeting. */
  meetingPoint(pet, x) {
    return {
      x,
      y: pet.movement === 'flyer' ? this.world.floorY - FLYER_HEIGHT : this.world.floorY,
    };
  }

  /** @returns {boolean} true while the encounter is still going */
  update(dt) {
    if (!this.stillValid()) {
      this.end();
      return false;
    }

    this.faceEachOther();
    this.timer -= dt;

    if (this.phase === PHASES.approach) {
      const arrived = this.pets.every((pet) => this.walkTowards(pet, dt));
      if (arrived || this.timer <= 0) this.start();
      return true;
    }

    if (this.timer <= 0) {
      this.end();
      return false;
    }

    this.play(dt);
    return true;
  }

  stillValid() {
    return this.pets.every(
      (pet) => this.world.pets.has(pet.instanceId) && pet.state !== 'grabbed',
    );
  }

  faceEachOther() {
    if (this.routine === 'chase' && this.phase === PHASES.play) return;
    this.a.facing = this.a.x <= this.b.x ? 1 : -1;
    this.b.facing = this.b.x < this.a.x ? 1 : -1;
  }

  /** @returns {boolean} whether the pet is there yet */
  walkTowards(pet, dt) {
    const target = this.targets.get(pet);
    const dx = target.x - pet.x;
    const dy = target.y - pet.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 8) {
      pet.vx = 0;
      pet.vy = 0;
      return true;
    }

    const speed = PHYSICS.walkSpeed * 1.8 * this.world.settings.speed;
    pet.vx = (dx / distance) * speed;
    pet.vy = pet.movement === 'flyer' ? (dy / distance) * speed : 0;
    pet.x += pet.vx * dt;
    pet.y += pet.movement === 'flyer' ? pet.vy * dt : 0;
    if (pet.movement !== 'flyer') pet.y = this.world.floorY;
    return false;
  }

  /** Begin the routine itself, now that they are face to face. */
  start() {
    this.phase = PHASES.play;

    switch (this.routine) {
      case 'dance':
        this.timer = randomFloat(3.5, 6);
        for (const pet of this.pets) pet.animator.play('dance', true);
        break;

      case 'chase':
        this.timer = randomFloat(3, 5);
        // The one on the left gives chase.
        this.chaser = this.a.x <= this.b.x ? this.a : this.b;
        for (const pet of this.pets) pet.animator.play('run', true);
        break;

      case 'orbit':
        this.timer = randomFloat(3.5, 5.5);
        this.flyer = this.a.movement === 'flyer' ? this.a : this.b;
        this.centre = this.flyer === this.a ? this.b : this.a;
        this.centre.animator.play('idle', true);
        this.flyer.animator.play('walk', true);
        break;

      default:
        this.timer = randomFloat(2, 3);
        for (const pet of this.pets) pet.animator.play('greet', true);
        break;
    }
  }

  play(dt) {
    switch (this.routine) {
      case 'chase':
        this.playChase(dt);
        break;
      case 'orbit':
        this.playOrbit(dt);
        break;
      default:
        // Greeting and dancing happen on the spot.
        for (const pet of this.pets) {
          pet.vx = 0;
          pet.vy = 0;
        }
        break;
    }
  }

  /** One runs, the other runs away, both staying on screen. */
  playChase(dt) {
    const runner = this.chaser === this.a ? this.b : this.a;
    const speed = PHYSICS.runSpeed * this.world.settings.speed;
    const margin = 60;

    // The runner heads for the far side; the chaser follows.
    const away = runner.x < this.chaser.x ? -1 : 1;
    runner.vx = speed * away;
    runner.x = clamp(runner.x + runner.vx * dt, margin, this.world.width - margin);
    runner.facing = away;

    const towards = Math.sign(runner.x - this.chaser.x) || 1;
    this.chaser.vx = speed * 0.92 * towards;
    this.chaser.x = clamp(this.chaser.x + this.chaser.vx * dt, margin, this.world.width - margin);
    this.chaser.facing = towards;

    for (const pet of this.pets) {
      if (pet.movement !== 'flyer') pet.y = this.world.floorY;
    }
  }

  /** The flyer loops around the other one, which watches it go. */
  playOrbit(dt) {
    this.angle += dt * 2.1;

    const previousX = this.flyer.x;
    this.flyer.x = this.centre.x + Math.cos(this.angle) * ORBIT_RADIUS;
    this.flyer.y = this.centre.y - FLYER_HEIGHT * 0.55 + Math.sin(this.angle) * ORBIT_RADIUS * 0.45;
    this.flyer.vx = (this.flyer.x - previousX) / Math.max(dt, 0.001);
    this.flyer.face(this.flyer.vx);

    this.centre.vx = 0;
    this.centre.vy = 0;
    // The one being circled turns to follow it.
    this.centre.face(this.flyer.x - this.centre.x);
  }

  /** Hand both pets back to their own behaviour. */
  end() {
    for (const pet of this.pets) {
      pet.frozen = false;
      pet.vx = 0;
      pet.vy = 0;
      if (this.world.pets.has(pet.instanceId)) {
        pet.behaviour.enter(pet.movement === 'flyer' ? 'hover' : 'idle');
      }
    }
  }
}

/**
 * Pick a routine that suits how the two pets get around. A butterfly cannot
 * chase a cat along the floor, and two cats circling each other in the air
 * would look ridiculous.
 */
export function routineFor(a, b) {
  const flyers = [a, b].filter((pet) => pet.movement === 'flyer').length;

  if (flyers === 1) return weightedPick({ orbit: 5, greet: 2, dance: 1 }) ?? 'orbit';
  if (flyers === 2) return weightedPick({ dance: 4, greet: 3 }) ?? 'dance';
  return weightedPick({ chase: 4, greet: 3, dance: 2 }) ?? 'greet';
}

/**
 * Two pets that are close enough, and calm enough, to notice each other.
 *
 * @param {Map<string, import('./pet.js').Pet>} pets
 * @param {number} maxDistance
 * @returns {[object, object]|null}
 */
export function findPair(pets, maxDistance) {
  const calm = [...pets.values()].filter((pet) => CALM.has(pet.state) && !pet.frozen);
  if (calm.length < 2) return null;

  // Shuffle lightly so it is not always the same two.
  const candidates = calm.sort(() => (chance(0.5) ? 1 : -1));

  for (let i = 0; i < candidates.length; i += 1) {
    for (let j = i + 1; j < candidates.length; j += 1) {
      const a = candidates[i];
      const b = candidates[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) <= maxDistance) return [a, b];
    }
  }
  return null;
}

/** States a pet will happily be interrupted from. */
const CALM = new Set(['idle', 'walk', 'run', 'sit', 'hover', 'fly', 'dart']);

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
