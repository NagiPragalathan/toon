/**
 * Which surface a pet is standing on, and the maths that goes with it.
 *
 * A climbing pet is not a special case scattered through the behaviour code:
 * it is an ordinary walking pet whose "floor" happens to be the left edge of
 * the screen. Each surface says which way is up (so the sprite can be rotated)
 * and which way "forward" points, and everything else - walking, turning,
 * hit-testing - keeps working unchanged.
 *
 * Screen coordinates have y pointing down, so a positive angle rotates
 * clockwise.
 */

export const SURFACES = {
  /** The bottom of the work area. Forward is to the right. */
  floor: { angle: 0, tangent: [1, 0], axis: 'x' },
  /** The right edge. Forward is upwards. */
  right: { angle: -Math.PI / 2, tangent: [0, -1], axis: 'y' },
  /** The top of the work area, walked upside down. Forward is to the left. */
  ceiling: { angle: Math.PI, tangent: [-1, 0], axis: 'x' },
  /** The left edge. Forward is downwards. */
  left: { angle: Math.PI / 2, tangent: [0, 1], axis: 'y' },
};

/**
 * The surfaces in the order a pet meets them walking forward, so a climber
 * can loop right round the screen: floor -> right wall -> ceiling -> left
 * wall -> floor.
 */
const CYCLE = ['floor', 'right', 'ceiling', 'left'];

/** Pin the coordinate the surface owns; the other one is free to move. */
export function stickToSurface(pet, world) {
  switch (pet.surface) {
    case 'ceiling':
      pet.y = 0;
      break;
    case 'left':
      pet.x = 0;
      break;
    case 'right':
      pet.x = world.width;
      break;
    default:
      pet.y = world.floorY;
      break;
  }
}

/**
 * How far along its surface the pet is, how far it can go, and which way it is
 * heading along that axis.
 *
 * The direction matters: "forward" is up the right-hand wall and leftwards
 * across the ceiling, both of which count *down* in screen coordinates. Reading
 * the sign off the surface rather than assuming forward means "increasing" is
 * what lets a climber find the corner at the top of the right-hand wall.
 */
export function progressAlong(pet, world) {
  const surface = SURFACES[pet.surface] ?? SURFACES.floor;
  const horizontal = surface.axis === 'x';
  const along = horizontal ? surface.tangent[0] : surface.tangent[1];

  return {
    value: horizontal ? pet.x : pet.y,
    max: horizontal ? world.width : world.floorY,
    direction: along * (pet.facing ?? 1),
  };
}

/** True when the pet has walked off the end of the surface it is on. */
export function pastEnd(pet, world) {
  const { value, max, direction } = progressAlong(pet, world);
  return direction > 0 ? value >= max : value <= 0;
}

/** The surface a pet walks onto when it runs off the end of this one. */
export function nextSurface(surface, facing) {
  const index = CYCLE.indexOf(surface);
  if (index < 0) return 'floor';
  const step = facing > 0 ? 1 : CYCLE.length - 1;
  return CYCLE[(index + step) % CYCLE.length];
}

/**
 * Move a pet onto another surface, keeping it in the corner where the two
 * meet so the turn looks continuous.
 */
export function enterSurface(pet, world, surface) {
  pet.surface = surface;
  stickToSurface(pet, world);
  pet.x = Math.min(Math.max(pet.x, 0), world.width);
  pet.y = Math.min(Math.max(pet.y, 0), world.floorY);
}
