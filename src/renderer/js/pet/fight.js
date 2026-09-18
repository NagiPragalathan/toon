import { applyBallistics } from './physics.js';
import { PHYSICS } from './tuning.js';
import { randomFloat } from '../util/random.js';

/**
 * A scripted scrap between two pets.
 *
 * While a fight is running both pets are frozen - their own behaviour is
 * suspended - and this drives them instead: walk up to each other, take turns
 * lunging in, and finish with a winner dancing over a dazed loser. Driving
 * both pets from one place is what keeps them in step; two independent state
 * machines would drift apart within a round.
 */

/** How close the two have to be before the first punch is thrown. */
const SQUARE_UP_DISTANCE = 96;
/** Contact range during a lunge. */
const HIT_DISTANCE = 58;
/** How many hits are traded before someone wins. */
const ROUNDS = 6;

const PHASES = {
  approach: 'approach',
  windUp: 'windUp',
  lunge: 'lunge',
  recover: 'recover',
  finish: 'finish',
};

export class Fight {
  /**
   * @param {import('./pet.js').Pet} a
   * @param {import('./pet.js').Pet} b
   * @param {object} world
   */
  constructor(a, b, world) {
    this.a = a;
    this.b = b;
    this.world = world;

    this.phase = PHASES.approach;
    this.timer = 0;
    this.round = 0;
    this.attacker = a;
    this.defender = b;
    this.winner = null;

    for (const pet of [a, b]) {
      pet.frozen = true;
      pet.vx = 0;
      pet.vy = 0;
      // Fighting happens on the floor, whatever they were clinging to.
      pet.surface = 'floor';
      pet.animator.play('walk');
    }
  }

  get pets() {
    return [this.a, this.b];
  }

  /** Distance between the two, along the floor. */
  get gap() {
    return Math.abs(this.a.x - this.b.x);
  }

  /** @returns {boolean} true while the fight is still going */
  update(dt) {
    // If either pet is picked up or sent away, the fight is off.
    if (!this.world.pets.has(this.a.instanceId) || !this.world.pets.has(this.b.instanceId)) {
      this.end();
      return false;
    }
    if (this.a.state === 'grabbed' || this.b.state === 'grabbed') {
      this.end();
      return false;
    }

    this.faceEachOther();

    switch (this.phase) {
      case PHASES.approach:
        return this.approach(dt);
      case PHASES.windUp:
        return this.windUp(dt);
      case PHASES.lunge:
        return this.lunge(dt);
      case PHASES.recover:
        return this.recover(dt);
      default:
        return this.finish(dt);
    }
  }

  faceEachOther() {
    this.a.facing = this.a.x <= this.b.x ? 1 : -1;
    this.b.facing = this.b.x < this.a.x ? 1 : -1;
  }

  /** Both walk towards the middle until they are within arm's reach. */
  approach(dt) {
    const speed = PHYSICS.walkSpeed * 1.6 * this.world.settings.speed;

    for (const pet of this.pets) {
      const other = pet === this.a ? this.b : this.a;
      const direction = Math.sign(other.x - pet.x) || 1;
      pet.vx = direction * speed;
      pet.x += pet.vx * dt;
      pet.y = this.world.floorY;
      pet.animator.play('walk');
    }

    if (this.gap <= SQUARE_UP_DISTANCE) this.enter(PHASES.windUp, 0.35);
    return true;
  }

  /** A beat of anticipation before the attacker goes in. */
  windUp(dt) {
    this.timer -= dt;
    for (const pet of this.pets) {
      pet.vx = 0;
      pet.animator.play('idle');
    }
    if (this.timer <= 0) this.enter(PHASES.lunge, 1.2);
    return true;
  }

  /** The attacker charges; on contact the defender is knocked back. */
  lunge(dt) {
    this.timer -= dt;
    const { attacker, defender } = this;
    const direction = Math.sign(defender.x - attacker.x) || 1;
    const speed = PHYSICS.runSpeed * 2.2 * this.world.settings.speed;

    attacker.animator.play('run');
    attacker.vx = direction * speed;
    attacker.x += attacker.vx * dt;
    attacker.y = this.world.floorY;

    if (this.gap <= HIT_DISTANCE || this.timer <= 0) {
      this.land(direction);
      this.enter(PHASES.recover, 0.7);
    }
    return true;
  }

  /** Apply one hit: the defender is flung, the attacker rebounds. */
  land(direction) {
    const { attacker, defender } = this;

    defender.vx = direction * randomFloat(520, 760);
    defender.vy = -randomFloat(260, 420);
    defender.squash(0.3);
    defender.animator.play('hurt', true);

    attacker.vx = -direction * 160;
    attacker.animator.play('idle');
    this.round += 1;
    this.winner = attacker;
  }

  /** Let the knock-back play out, then swap roles or call it. */
  recover(dt) {
    this.timer -= dt;

    for (const pet of this.pets) {
      applyBallistics(pet, dt, this.world);
    }

    if (this.timer > 0) return true;

    if (this.round >= ROUNDS) {
      this.enter(PHASES.finish, 2.6);
      this.winner.animator.play('dance');
      const loser = this.winner === this.a ? this.b : this.a;
      loser.animator.play('hurt');
      return true;
    }

    // Swap attacker and defender, and close the gap again if they drifted.
    [this.attacker, this.defender] = [this.defender, this.attacker];
    this.enter(this.gap > SQUARE_UP_DISTANCE ? PHASES.approach : PHASES.windUp, 0.35);
    return true;
  }

  /** Victory dance, then hand both pets back to their own behaviour. */
  finish(dt) {
    this.timer -= dt;
    for (const pet of this.pets) applyBallistics(pet, dt, this.world);

    if (this.timer > 0) return true;
    this.end();
    return false;
  }

  enter(phase, seconds) {
    this.phase = phase;
    this.timer = seconds;
  }

  /** Release both pets, whatever state the fight was in. */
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
