/** Small random helpers shared by the behaviour states. */

export function randomFloat(min, max) {
  return min + Math.random() * (max - min);
}

export function randomInt(min, max) {
  return Math.floor(randomFloat(min, max + 1));
}

export function chance(probability) {
  return Math.random() < probability;
}

/**
 * Pick one key from a map of weights, e.g. { walk: 5, sit: 2, sleep: 1 }.
 * Heavier entries are picked proportionally more often.
 */
export function weightedPick(weights) {
  const entries = Object.entries(weights).filter(([, weight]) => weight > 0);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  if (total <= 0) return null;

  let roll = Math.random() * total;
  for (const [key, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return key;
  }
  return entries[entries.length - 1][0];
}
