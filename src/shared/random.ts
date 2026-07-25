/** Random integer in [min, max], inclusive on both ends. `rng` is injectable for deterministic tests. */
export function randomInt(min: number, max: number, rng: () => number = Math.random): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}
