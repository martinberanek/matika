import { describe, expect, it } from 'vitest';
import { getDecomposition, getSolvingFact } from './hint';
import type { Problem, UnknownSlot } from './problems';

function makeProblem(
  a: number,
  operator: '+' | '-',
  b: number,
  result: number,
  unknownSlot: UnknownSlot,
): Problem {
  const values = { a, b, result };
  return {
    a,
    b,
    operator,
    result,
    unknownSlot,
    answer: values[unknownSlot],
    factKey: `${a}${operator}${b}`,
    tokens: [],
  };
}

describe('getSolvingFact', () => {
  it('+ unknownSlot result: 4 + 7 = ?', () => {
    expect(getSolvingFact(makeProblem(4, '+', 7, 11, 'result'))).toEqual({ x: 4, y: 7, op: '+' });
  });

  it('+ unknownSlot b: 4 + ? = 11', () => {
    expect(getSolvingFact(makeProblem(4, '+', 7, 11, 'b'))).toEqual({ x: 11, y: 4, op: '-' });
  });

  it('+ unknownSlot a: ? + 7 = 11', () => {
    expect(getSolvingFact(makeProblem(4, '+', 7, 11, 'a'))).toEqual({ x: 11, y: 7, op: '-' });
  });

  it('- unknownSlot result: 11 - 7 = ?', () => {
    expect(getSolvingFact(makeProblem(11, '-', 7, 4, 'result'))).toEqual({ x: 11, y: 7, op: '-' });
  });

  it('- unknownSlot b: 11 - ? = 4', () => {
    expect(getSolvingFact(makeProblem(11, '-', 7, 4, 'b'))).toEqual({ x: 11, y: 4, op: '-' });
  });

  it('- unknownSlot a: ? - 7 = 4', () => {
    expect(getSolvingFact(makeProblem(11, '-', 7, 4, 'a'))).toEqual({ x: 4, y: 7, op: '+' });
  });
});

describe('getDecomposition', () => {
  it('decomposes 4 + 7 by crossing ten (6 + 1)', () => {
    expect(getDecomposition({ x: 4, y: 7, op: '+' })).toEqual({
      crosses: true,
      whole: 7,
      parts: [6, 1],
    });
  });

  it('does not decompose 3 + 4 (does not cross ten)', () => {
    expect(getDecomposition({ x: 3, y: 4, op: '+' })).toEqual({ crosses: false });
  });

  it('decomposes 15 - 7 by crossing ten downward (5 + 2)', () => {
    expect(getDecomposition({ x: 15, y: 7, op: '-' })).toEqual({
      crosses: true,
      whole: 7,
      parts: [5, 2],
    });
  });

  it('does not decompose 15 - 3 (stays above ten)', () => {
    expect(getDecomposition({ x: 15, y: 3, op: '-' })).toEqual({ crosses: false });
  });

  it('does not decompose when the addend lands exactly on ten (4 + 6)', () => {
    expect(getDecomposition({ x: 4, y: 6, op: '+' })).toEqual({ crosses: false });
  });

  it('does not decompose when x is already 10 or more for addition', () => {
    expect(getDecomposition({ x: 12, y: 5, op: '+' })).toEqual({ crosses: false });
  });

  it('does not decompose when x is 10 or less for subtraction', () => {
    expect(getDecomposition({ x: 9, y: 4, op: '-' })).toEqual({ crosses: false });
  });

  it('peels off ten first when the subtrahend is 10 or more (19 - 12)', () => {
    expect(getDecomposition({ x: 19, y: 12, op: '-' })).toEqual({
      crosses: true,
      whole: 12,
      parts: [10, 2],
    });
  });

  it('peels off ten first for another subtrahend of 10 or more (20 - 11)', () => {
    expect(getDecomposition({ x: 20, y: 11, op: '-' })).toEqual({
      crosses: true,
      whole: 11,
      parts: [10, 1],
    });
  });

  it('does not decompose when the subtrahend is exactly ten (15 - 10)', () => {
    expect(getDecomposition({ x: 15, y: 10, op: '-' })).toEqual({ crosses: false });
  });
});
