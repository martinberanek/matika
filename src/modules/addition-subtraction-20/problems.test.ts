import { describe, expect, it } from 'vitest';
import { generateProblem } from './problems';

describe('generateProblem', () => {
  it('keeps a, b and result within 0-20 across many samples', () => {
    for (let i = 0; i < 500; i++) {
      const problem = generateProblem();
      expect(problem.a).toBeGreaterThanOrEqual(0);
      expect(problem.a).toBeLessThanOrEqual(20);
      expect(problem.b).toBeGreaterThanOrEqual(0);
      expect(problem.b).toBeLessThanOrEqual(20);
      expect(problem.result).toBeGreaterThanOrEqual(0);
      expect(problem.result).toBeLessThanOrEqual(20);
      expect(problem.result).toBe(
        problem.operator === '+' ? problem.a + problem.b : problem.a - problem.b,
      );
    }
  });

  it('never generates the trivial 0 op 0 problem', () => {
    for (let i = 0; i < 500; i++) {
      const problem = generateProblem();
      expect(problem.a === 0 && problem.b === 0).toBe(false);
    }
  });

  it('sets answer to the value of the hidden slot', () => {
    for (let i = 0; i < 500; i++) {
      const problem = generateProblem();
      const expected =
        problem.unknownSlot === 'a'
          ? problem.a
          : problem.unknownSlot === 'b'
            ? problem.b
            : problem.result;
      expect(problem.answer).toBe(expected);
    }
  });

  it('renders exactly one blank token, matching unknownSlot, and the other tokens as values', () => {
    for (let i = 0; i < 500; i++) {
      const problem = generateProblem();
      const blanks = problem.tokens.filter((t) => t.type === 'blank');
      expect(blanks).toHaveLength(1);
      expect(blanks[0].id).toBe(problem.unknownSlot);

      const values = problem.tokens.filter((t) => t.type === 'value');
      expect(values).toHaveLength(2);
      const shown = values.map((t) => (t.type === 'value' ? t.value : NaN));
      const expectedShown = (['a', 'b', 'result'] as const)
        .filter((slot) => slot !== problem.unknownSlot)
        .map((slot) => problem[slot]);
      expect(shown.sort()).toEqual(expectedShown.sort());
    }
  });

  it('produces a factKey formatted as "a<operator>b"', () => {
    const problem = generateProblem();
    expect(problem.factKey).toBe(`${problem.a}${problem.operator}${problem.b}`);
  });

  it('covers all 6 operator/unknownSlot combinations over enough samples', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const problem = generateProblem();
      seen.add(`${problem.operator}:${problem.unknownSlot}`);
    }
    expect(seen.size).toBe(6);
  });

  it('avoids immediately repeating a recently seen fact when an alternative exists', () => {
    const first = generateProblem();
    const avoid = new Set([first.factKey]);

    let sawDifferent = false;
    for (let i = 0; i < 20; i++) {
      const next = generateProblem({ avoid });
      if (next.factKey !== first.factKey) {
        sawDifferent = true;
        break;
      }
    }
    expect(sawDifferent).toBe(true);
  });

  it('is deterministic given an injected rng', () => {
    function makeRng(): () => number {
      const values = [0.1, 0.2, 0.45, 0.9];
      let i = 0;
      return () => values[i++ % values.length];
    }

    const a = generateProblem({ rng: makeRng() });
    const b = generateProblem({ rng: makeRng() });

    expect(a).toEqual(b);
  });
});
