import { describe, expect, it } from 'vitest';
import { randomInt } from './random';

describe('randomInt', () => {
  it('includes the lower bound when rng returns 0', () => {
    expect(randomInt(5, 10, () => 0)).toBe(5);
  });

  it('includes the upper bound when rng returns just under 1', () => {
    expect(randomInt(5, 10, () => 0.999999)).toBe(10);
  });

  it('stays within [min, max] across many samples', () => {
    for (let i = 0; i < 200; i++) {
      const value = randomInt(0, 20);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(20);
      expect(Number.isInteger(value)).toBe(true);
    }
  });
});
