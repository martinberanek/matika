import type { Operator, Problem } from './problems';

/** Two known numbers and an operation that directly compute the hidden value. */
export interface SolvingFact {
  x: number;
  y: number;
  op: Operator;
}

export function getSolvingFact(problem: Problem): SolvingFact {
  const { a, b, result, operator, unknownSlot } = problem;

  if (operator === '+') {
    if (unknownSlot === 'result') return { x: a, y: b, op: '+' };
    if (unknownSlot === 'b') return { x: result, y: a, op: '-' };
    return { x: result, y: b, op: '-' }; // unknownSlot === 'a'
  }

  if (unknownSlot === 'result') return { x: a, y: b, op: '-' };
  if (unknownSlot === 'b') return { x: a, y: result, op: '-' };
  return { x: result, y: b, op: '+' }; // unknownSlot === 'a'
}

export type Decomposition =
  | { crosses: true; whole: number; parts: [number, number] }
  | { crosses: false };

/**
 * Offers a "cross the ten" decomposition of `fact.y` when it helps. For
 * addition, and for subtraction where the subtrahend is under 10, splits
 * `fact.y` into the chunk that brings `fact.x` exactly to 10, plus the
 * remainder. For subtraction where the subtrahend is 10 or more, it's
 * simpler to peel off the round ten first, so `fact.y` is split as
 * `[10, fact.y - 10]` instead (e.g. `19-12` becomes `19-10-2`, not `19-9-3`).
 * Returns `{crosses: false}` when the fact is already a simple, non-crossing
 * calculation (including subtracting exactly 10) and decomposing it wouldn't
 * make it any easier.
 */
export function getDecomposition(fact: SolvingFact): Decomposition {
  const { x, y, op } = fact;

  if (op === '+' && x < 10 && x + y > 10) {
    const first = 10 - x;
    if (first > 0 && first < y) {
      return { crosses: true, whole: y, parts: [first, y - first] };
    }
  }

  if (op === '-' && x > 10 && x - y < 10 && y !== 10) {
    if (y > 10) {
      return { crosses: true, whole: y, parts: [10, y - 10] };
    }
    const first = x - 10;
    if (first > 0 && first < y) {
      return { crosses: true, whole: y, parts: [first, y - first] };
    }
  }

  return { crosses: false };
}
