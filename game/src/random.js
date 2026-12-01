// A small seeded random number generator (mulberry32): the same seed gives the same
// world, which is what makes the screenshot scenes repeatable. The helpers below are
// the only ways the world draws randomness, so a seed fully decides a run.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number from min to max, both ends included. */
export function intBetween(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** A value in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** One of the array's entries, uniformly. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}
