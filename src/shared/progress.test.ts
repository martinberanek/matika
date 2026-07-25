import { beforeEach, describe, expect, it } from 'vitest';
import { getProgress, recordProblemOutcome, recordRoundSummary, resetProgress } from './progress';

const MODULE_ID = 'addition-subtraction-20';

describe('progress', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns a default progress object when nothing is stored', () => {
    const progress = getProgress(MODULE_ID);
    expect(progress.moduleId).toBe(MODULE_ID);
    expect(progress.totals).toEqual({
      firstTryCorrect: 0,
      solvedWithRetry: 0,
      solvedWithHint: 0,
      totalWrongAttempts: 0,
    });
    expect(progress.facts).toEqual({});
    expect(progress.rounds).toEqual([]);
  });

  it('falls back to default progress on corrupted storage', () => {
    localStorage.setItem(`matika:progress:${MODULE_ID}`, 'not json{{{');
    const progress = getProgress(MODULE_ID);
    expect(progress.totals.firstTryCorrect).toBe(0);
  });

  it('records a first-try-correct outcome', () => {
    const progress = recordProblemOutcome(MODULE_ID, {
      factKey: '4+7',
      wrongAttempts: 0,
      usedHint: false,
    });

    expect(progress.totals.firstTryCorrect).toBe(1);
    expect(progress.totals.solvedWithRetry).toBe(0);
    expect(progress.totals.solvedWithHint).toBe(0);
    expect(progress.currentStreak).toBe(1);
    expect(progress.bestStreak).toBe(1);
    expect(progress.facts['4+7'].timesSeen).toBe(1);
    expect(progress.facts['4+7'].timesFirstTryCorrect).toBe(1);
  });

  it('records a solved-with-retry outcome and resets the streak', () => {
    recordProblemOutcome(MODULE_ID, { factKey: '4+7', wrongAttempts: 0, usedHint: false });
    const progress = recordProblemOutcome(MODULE_ID, {
      factKey: '9+8',
      wrongAttempts: 1,
      usedHint: false,
    });

    expect(progress.totals.solvedWithRetry).toBe(1);
    expect(progress.currentStreak).toBe(0);
    expect(progress.bestStreak).toBe(1);
    expect(progress.totals.totalWrongAttempts).toBe(1);
  });

  it('records a solved-with-hint outcome even when wrongAttempts is high', () => {
    const progress = recordProblemOutcome(MODULE_ID, {
      factKey: '9+8',
      wrongAttempts: 3,
      usedHint: true,
    });

    expect(progress.totals.solvedWithHint).toBe(1);
    expect(progress.totals.firstTryCorrect).toBe(0);
    expect(progress.facts['9+8'].timesNeededHint).toBe(1);
    expect(progress.currentStreak).toBe(0);
  });

  it('caps round history at 20 entries', () => {
    for (let i = 0; i < 25; i++) {
      recordRoundSummary(MODULE_ID, {
        total: 10,
        firstTryCorrect: 10,
        solvedWithRetry: 0,
        solvedWithHint: 0,
        totalWrongAttempts: 0,
      });
    }
    const progress = getProgress(MODULE_ID);
    expect(progress.rounds).toHaveLength(20);
  });

  it('resetProgress clears stored data', () => {
    recordProblemOutcome(MODULE_ID, { factKey: '4+7', wrongAttempts: 0, usedHint: false });
    resetProgress(MODULE_ID);
    const progress = getProgress(MODULE_ID);
    expect(progress.totals.firstTryCorrect).toBe(0);
  });
});
