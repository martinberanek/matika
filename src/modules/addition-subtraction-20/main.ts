import '../../styles.css';
import { mountEquation, type EquationHandle, type StepResult, type Token } from '../../shared/equation';
import { renderHeader } from '../../shared/header';
import { showFeedback } from '../../shared/feedback';
import { recordProblemOutcome, recordRoundSummary } from '../../shared/progress';
import { generateProblem, type Problem } from './problems';
import { getDecomposition, getSolvingFact, type Decomposition } from './hint';

const MODULE_ID = 'addition-subtraction-20';
const ROUND_LENGTH = 10;
const RECENT_FACTS_TO_AVOID = 3;

type CrossingDecomposition = Extract<Decomposition, { crosses: true }>;

interface ProblemOutcome {
  wrongAttempts: number;
  usedHint: boolean;
}

const equationContainerEl = document.getElementById('equation-container') as HTMLElement;
const feedbackEl = document.getElementById('feedback') as HTMLElement;
const summaryEl = document.getElementById('summary') as HTMLElement;

let recentFactKeys: string[] = [];
let currentProblem: Problem;
let wrongAttempts = 0;
let usedHint = false;
let activeDecomposition: CrossingDecomposition | null = null;
let roundOutcomes: ProblemOutcome[] = [];
let equationHandle: EquationHandle | null = null;

function clearFeedback(): void {
  feedbackEl.textContent = '';
  feedbackEl.className = 'h-8';
}

function startRound(): void {
  roundOutcomes = [];
  summaryEl.classList.add('hidden');
  summaryEl.innerHTML = '';
  equationContainerEl.classList.remove('hidden');
  nextProblem();
}

function nextProblem(): void {
  wrongAttempts = 0;
  usedHint = false;
  activeDecomposition = null;
  clearFeedback();

  currentProblem = generateProblem({ avoid: new Set(recentFactKeys) });
  recentFactKeys.push(currentProblem.factKey);
  if (recentFactKeys.length > RECENT_FACTS_TO_AVOID) recentFactKeys.shift();

  mountMainEquation();
}

function mountMainEquation(): void {
  equationHandle?.destroy();
  equationContainerEl.innerHTML = '';
  equationHandle = mountEquation(equationContainerEl, currentProblem.tokens, {
    onStep: evaluateMainAnswer,
    onComplete: onProblemSolved,
  });
}

function evaluateMainAnswer(values: Record<string, number>): StepResult {
  if (values[currentProblem.unknownSlot] === currentProblem.answer) {
    showFeedback(feedbackEl, 'correct');
    return { verdict: 'correct' };
  }

  wrongAttempts += 1;

  // Never reveal the answer: on the first wrong attempt, either offer an
  // interactive "cross the ten" decomposition, or - if that wouldn't help for
  // this fact - just let the child retry the same problem.
  if (wrongAttempts === 1) {
    const decomposition = getDecomposition(getSolvingFact(currentProblem));
    if (decomposition.crosses) {
      usedHint = true;
      activeDecomposition = decomposition;
      showFeedback(feedbackEl, 'incorrect', 'Zkusme si to rozložit.');
      mountDecompositionEquation();
      return { verdict: 'redirect' };
    }
  }

  showFeedback(feedbackEl, 'incorrect');
  return { verdict: 'error', blankIds: [currentProblem.unknownSlot] };
}

function tokensToText(tokens: Token[]): string {
  return tokens
    .map((token) => (token.type === 'value' ? String(token.value) : token.type === 'op' ? token.value : '?'))
    .join(' ');
}

function mountDecompositionEquation(): void {
  if (!activeDecomposition) return;
  equationHandle?.destroy();
  equationContainerEl.innerHTML = '';

  const contextEl = document.createElement('div');
  contextEl.className = 'mb-2 text-center';
  contextEl.innerHTML = `
    <p class="text-lg text-slate-500">${tokensToText(currentProblem.tokens)}</p>
    <p class="text-xl font-semibold text-slate-700">Rozlož ${activeDecomposition.whole}</p>
  `;
  equationContainerEl.appendChild(contextEl);

  const fact = getSolvingFact(currentProblem);
  const tokens: Token[] = [
    { type: 'value', value: fact.x },
    { type: 'op', value: fact.op },
    { type: 'blank', id: 'first' },
    { type: 'op', value: fact.op },
    { type: 'blank', id: 'second' },
    { type: 'op', value: '=' },
    { type: 'blank', id: 'finalResult' },
  ];
  equationHandle = mountEquation(equationContainerEl, tokens, {
    onStep: validateDecompositionStep,
    onComplete: onProblemSolved,
    showResetControl: true,
    resetLabel: 'Začít rozklad znovu',
  });
}

function validateDecompositionStep(
  values: Record<string, number>,
  blankId: string,
  isLast: boolean,
): StepResult {
  if (!activeDecomposition) return { verdict: 'correct' };

  if (blankId === 'second') {
    if (values.first + values.second !== activeDecomposition.whole) {
      wrongAttempts += 1;
      showFeedback(feedbackEl, 'incorrect', 'Zkus rozklad znovu.');
      return { verdict: 'error', blankIds: ['first', 'second'] };
    }

    const fact = getSolvingFact(currentProblem);
    const reachesTen = fact.op === '+' ? fact.x + values.first === 10 : fact.x - values.first === 10;
    if (!reachesTen) {
      showFeedback(feedbackEl, 'warning', 'Rozklad je správný, ale moc nepomohl.');
      return { verdict: 'warning', blankIds: ['first', 'second'] };
    }
  }

  if (isLast) {
    if (values.finalResult !== currentProblem.answer) {
      wrongAttempts += 1;
      showFeedback(feedbackEl, 'incorrect');
      return { verdict: 'error', blankIds: ['finalResult'] };
    }
    showFeedback(feedbackEl, 'correct');
  }

  return { verdict: 'correct' };
}

function onProblemSolved(): void {
  recordProblemOutcome(MODULE_ID, { factKey: currentProblem.factKey, wrongAttempts, usedHint });
  roundOutcomes.push({ wrongAttempts, usedHint });

  if (roundOutcomes.length >= ROUND_LENGTH) {
    endRound();
  } else {
    nextProblem();
  }
}

function ratingFor(firstTryCorrect: number, total: number): string {
  const ratio = firstTryCorrect / total;
  if (ratio >= 0.8) return 'Skvělá práce! ⭐⭐⭐';
  if (ratio >= 0.5) return 'Dobrá práce! ⭐⭐';
  return 'Pokračuj v procvičování! ⭐';
}

function endRound(): void {
  const total = roundOutcomes.length;
  const firstTryCorrect = roundOutcomes.filter((o) => o.wrongAttempts === 0 && !o.usedHint).length;
  const solvedWithHint = roundOutcomes.filter((o) => o.usedHint).length;
  const solvedWithRetry = total - firstTryCorrect - solvedWithHint;
  const totalWrongAttempts = roundOutcomes.reduce((sum, o) => sum + o.wrongAttempts, 0);

  recordRoundSummary(MODULE_ID, {
    total,
    firstTryCorrect,
    solvedWithRetry,
    solvedWithHint,
    totalWrongAttempts,
  });

  renderSummary({ total, firstTryCorrect, solvedWithRetry, solvedWithHint });
}

function renderSummary(stats: {
  total: number;
  firstTryCorrect: number;
  solvedWithRetry: number;
  solvedWithHint: number;
}): void {
  equationHandle?.destroy();
  equationHandle = null;
  equationContainerEl.innerHTML = '';
  equationContainerEl.classList.add('hidden');
  clearFeedback();

  summaryEl.classList.remove('hidden');
  summaryEl.innerHTML = `
    <div class="flex flex-col items-center gap-3 rounded-2xl bg-white p-6 text-center shadow">
      <p class="text-2xl font-bold">${ratingFor(stats.firstTryCorrect, stats.total)}</p>
      <p class="text-slate-600">
        ${stats.firstTryCorrect} příkladů ti šlo hned, ${stats.solvedWithRetry} sis musel/a
        zopakovat, ${stats.solvedWithHint} jsme společně rozložili.
      </p>
      <button
        type="button"
        data-action="play-again"
        class="rounded-2xl bg-blue-500 px-6 py-3 text-lg font-bold text-white transition active:scale-95"
      >
        Hrát znovu
      </button>
    </div>
  `;
  summaryEl
    .querySelector('[data-action="play-again"]')
    ?.addEventListener('click', startRound, { once: true });
}

const headerEl = document.getElementById('app-header');
if (headerEl) {
  renderHeader(headerEl, {
    title: 'Sčítání a odčítání do 20',
    showBackLink: true,
    backHref: '../../index.html',
  });
}

startRound();
