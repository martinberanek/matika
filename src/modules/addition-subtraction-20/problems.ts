import type { Token } from '../../shared/equation';
import { randomInt } from '../../shared/random';

export type Operator = '+' | '-';
export type UnknownSlot = 'a' | 'b' | 'result';

export interface Problem {
  a: number;
  b: number;
  operator: Operator;
  result: number;
  unknownSlot: UnknownSlot;
  answer: number;
  factKey: string;
  tokens: Token[];
}

export interface GenerateProblemOptions {
  avoid?: Set<string>;
  rng?: () => number;
}

const UNKNOWN_SLOTS: UnknownSlot[] = ['a', 'b', 'result'];
const OPERATORS: Operator[] = ['+', '-'];
const MAX_ATTEMPTS = 30;

interface Candidate {
  a: number;
  b: number;
  operator: Operator;
  result: number;
}

function generateCandidate(rng: () => number): Candidate {
  const operator = OPERATORS[Math.floor(rng() * OPERATORS.length)];
  let a: number;
  let b: number;
  if (operator === '+') {
    a = randomInt(0, 20, rng);
    b = randomInt(0, 20 - a, rng);
  } else {
    a = randomInt(0, 20, rng);
    b = randomInt(0, a, rng);
  }
  const result = operator === '+' ? a + b : a - b;
  return { a, b, operator, result };
}

function factKeyOf(candidate: Candidate): string {
  return `${candidate.a}${candidate.operator}${candidate.b}`;
}

function isTrivial(candidate: Candidate): boolean {
  return candidate.a === 0 && candidate.b === 0;
}

function buildTokens(
  a: number,
  b: number,
  operator: Operator,
  result: number,
  unknownSlot: UnknownSlot,
): Token[] {
  const aToken: Token =
    unknownSlot === 'a' ? { type: 'blank', id: 'a' } : { type: 'value', value: a };
  const bToken: Token =
    unknownSlot === 'b' ? { type: 'blank', id: 'b' } : { type: 'value', value: b };
  const resultToken: Token =
    unknownSlot === 'result' ? { type: 'blank', id: 'result' } : { type: 'value', value: result };
  return [aToken, { type: 'op', value: operator }, bToken, { type: 'op', value: '=' }, resultToken];
}

/** Generates a random +/- problem within 0-20, with the unknown at a random position. */
export function generateProblem(opts: GenerateProblemOptions = {}): Problem {
  const { avoid = new Set<string>(), rng = Math.random } = opts;

  let candidate: Candidate | undefined;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const generated = generateCandidate(rng);
    if (isTrivial(generated) || avoid.has(factKeyOf(generated))) continue;
    candidate = generated;
    break;
  }
  while (!candidate) {
    const generated = generateCandidate(rng);
    if (!isTrivial(generated)) candidate = generated;
  }

  const unknownSlot = UNKNOWN_SLOTS[Math.floor(rng() * UNKNOWN_SLOTS.length)];
  const { a, b, operator, result } = candidate;
  const answer = unknownSlot === 'a' ? a : unknownSlot === 'b' ? b : result;

  return {
    a,
    b,
    operator,
    result,
    unknownSlot,
    answer,
    factKey: factKeyOf(candidate),
    tokens: buildTokens(a, b, operator, result, unknownSlot),
  };
}
