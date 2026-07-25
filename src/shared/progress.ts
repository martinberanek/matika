const MAX_ROUNDS = 20;

export interface FactStat {
  timesSeen: number;
  /** Solved on the very first attempt, without needing the decomposition hint. */
  timesFirstTryCorrect: number;
  /** Solved only via the decomposition hint. */
  timesNeededHint: number;
  /** Sum of wrong attempts across every time this fact was seen. */
  totalWrongAttempts: number;
  lastSeen: number;
}

export interface RoundSummary {
  at: number;
  total: number;
  firstTryCorrect: number;
  solvedWithRetry: number;
  solvedWithHint: number;
  totalWrongAttempts: number;
}

export interface Progress {
  version: 1;
  moduleId: string;
  totals: {
    firstTryCorrect: number;
    solvedWithRetry: number;
    solvedWithHint: number;
    totalWrongAttempts: number;
  };
  /** Consecutive problems solved first-try, without a hint. Any wrong attempt or hint resets it. */
  currentStreak: number;
  bestStreak: number;
  facts: Record<string, FactStat>;
  rounds: RoundSummary[];
  lastPlayedAt: number | null;
}

function storageKey(moduleId: string): string {
  return `matika:progress:${moduleId}`;
}

function defaultProgress(moduleId: string): Progress {
  return {
    version: 1,
    moduleId,
    totals: { firstTryCorrect: 0, solvedWithRetry: 0, solvedWithHint: 0, totalWrongAttempts: 0 },
    currentStreak: 0,
    bestStreak: 0,
    facts: {},
    rounds: [],
    lastPlayedAt: null,
  };
}

export function getProgress(moduleId: string): Progress {
  try {
    const raw = localStorage.getItem(storageKey(moduleId));
    if (!raw) return defaultProgress(moduleId);
    const parsed = JSON.parse(raw) as Progress;
    if (parsed.version !== 1 || parsed.moduleId !== moduleId) return defaultProgress(moduleId);
    return parsed;
  } catch {
    return defaultProgress(moduleId);
  }
}

function saveProgress(progress: Progress): Progress {
  try {
    localStorage.setItem(storageKey(progress.moduleId), JSON.stringify(progress));
  } catch {
    // localStorage unavailable (e.g. private browsing quota) - progress just won't persist.
  }
  return progress;
}

export function recordProblemOutcome(
  moduleId: string,
  args: { factKey: string; wrongAttempts: number; usedHint: boolean },
): Progress {
  const { factKey, wrongAttempts, usedHint } = args;
  const progress = getProgress(moduleId);
  const now = Date.now();

  const fact = progress.facts[factKey] ?? {
    timesSeen: 0,
    timesFirstTryCorrect: 0,
    timesNeededHint: 0,
    totalWrongAttempts: 0,
    lastSeen: 0,
  };
  fact.timesSeen += 1;
  fact.totalWrongAttempts += wrongAttempts;
  fact.lastSeen = now;

  if (usedHint) {
    fact.timesNeededHint += 1;
    progress.totals.solvedWithHint += 1;
  } else if (wrongAttempts === 0) {
    fact.timesFirstTryCorrect += 1;
    progress.totals.firstTryCorrect += 1;
  } else {
    progress.totals.solvedWithRetry += 1;
  }
  progress.totals.totalWrongAttempts += wrongAttempts;

  if (wrongAttempts === 0 && !usedHint) {
    progress.currentStreak += 1;
    progress.bestStreak = Math.max(progress.bestStreak, progress.currentStreak);
  } else {
    progress.currentStreak = 0;
  }

  progress.facts[factKey] = fact;
  progress.lastPlayedAt = now;

  return saveProgress(progress);
}

export function recordRoundSummary(
  moduleId: string,
  summary: Omit<RoundSummary, 'at'>,
): Progress {
  const progress = getProgress(moduleId);
  const now = Date.now();

  progress.rounds.push({ ...summary, at: now });
  if (progress.rounds.length > MAX_ROUNDS) {
    progress.rounds = progress.rounds.slice(-MAX_ROUNDS);
  }
  progress.lastPlayedAt = now;

  return saveProgress(progress);
}

export function resetProgress(moduleId: string): void {
  try {
    localStorage.removeItem(storageKey(moduleId));
  } catch {
    // ignore
  }
}
