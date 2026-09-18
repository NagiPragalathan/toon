import { PHYSICS } from './tuning.js';

/**
 * Gravity, drag, the floor and the edges of the screen. Kept separate from
 * behaviour so "how a pet falls" never gets tangled up with "what a pet
 * decides to do".
 *
 * Coordinates: x/y are the pet's feet, in CSS pixels inside the overlay.
 * y grows downwards; the floor is the bottom of the monitor's work area.
 */

/**
 * Advance an airborne pet by one step, keeping it on this screen.
 *
 * A thrown pet bounces off the sides and the top instead of flying away -
 * losing a pet off the edge of the screen just looks like a bug, and it is
 * meant to be fun to throw them about.
 *
 * @param {object} pet
 * @param {number} dt seconds
 * @param {{width: number, floorY: number}} bounds the monitor's work area
 * @returns {'air'|'landed'} whether the pet touched the floor this step
 */
export function applyBallistics(pet, dt, bounds) {
  pet.vy += PHYSICS.gravity * dt;
  pet.x += pet.vx * dt;
  pet.y += pet.vy * dt;

  // Air resistance, frame-rate independent.
  pet.vx *= Math.pow(PHYSICS.airFriction, dt);

  // Keep enough of the pet on screen to still be grabbable.
  const margin = pet.width ? pet.width * 0.3 : 0;
  if (pet.x < margin && pet.vx < 0) {
    pet.x = margin;
    pet.vx = -pet.vx * PHYSICS.wallBounce;
    pet.face(pet.vx);
  } else if (pet.x > bounds.width - margin && pet.vx > 0) {
    pet.x = bounds.width - margin;
    pet.vx = -pet.vx * PHYSICS.wallBounce;
    pet.face(pet.vx);
  }

  // The ceiling only pushes back on a pet moving upwards, so a pet dropping
  // in from above the screen still slides into view.
  if (pet.y < 0 && pet.vy < 0) {
    pet.y = 0;
    pet.vy = -pet.vy * PHYSICS.wallBounce;
  }

  if (pet.y < bounds.floorY) return 'air';

  pet.y = bounds.floorY;
  if (Math.abs(pet.vy) > PHYSICS.restingSpeed) {
    // Bounce, losing most of the energy each time.
    pet.vy = -Math.abs(pet.vy) * PHYSICS.bounciness;
    pet.vx *= 0.7;
    return 'air';
  }

  pet.vy = 0;
  pet.vx = 0;
  return 'landed';
}

/** Clamp a throw so a violent flick cannot fire a pet across the room. */
export function clampThrow(vx, vy) {
  const speed = Math.hypot(vx, vy);
  if (speed <= PHYSICS.maxThrowSpeed || speed === 0) return { vx, vy };
  const factor = PHYSICS.maxThrowSpeed / speed;
  return { vx: vx * factor, vy: vy * factor };
}
