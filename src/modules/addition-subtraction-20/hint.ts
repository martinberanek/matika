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
 * Offers a "cross the ten" decomposition of `fact.y` when it helps: split it
 * into the chunk that brings `fact.x` exactly to 10, plus the remainder.
 * Returns `{crosses: false}` when the fact is already a simple, non-crossing
 * calculation and decomposing it wouldn't make it any easier.
 */
export function getDecomposition(fact: SolvingFact): Decomposition {
  const { x, y, op } = fact;

  if (op === '+' && x < 10 && x + y > 10) {
    const first = 10 - x;
    if (first > 0 && first < y) {
      return { crosses: true, whole: y, parts: [first, y - first] };
    }
  }

  if (op === '-' && x > 10 && x - y < 10) {
    const first = x - 10;
    if (first > 0 && first < y) {
      return { crosses: true, whole: y, parts: [first, y - first] };
    }
  }

  return { crosses: false };
}
