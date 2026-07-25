import '../../styles.css';
import { mountEquation, type EquationHandle, type Token } from '../../shared/equation';
import { renderHeader } from '../../shared/header';
import { showFeedback } from '../../shared/feedback';
import { recordProblemOutcome, recordRoundSummary } from '../../shared/progress';
import { generateProblem, type Problem } from './problems';
import { getDecomposition, getSolvingFact, type Decomposition } from './hint';

const MODULE_ID = 'addition-subtraction-20';
const ROUND_LENGTH = 10;
const RECENT_FACTS_TO_AVOID = 3;
const NEXT_PROBLEM_DELAY_MS = 600;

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
    onComplete: (values) => handleMainAnswer(values[currentProblem.unknownSlot]),
  });
}

function handleMainAnswer(value: number): void {
  if (value === currentProblem.answer) {
    onProblemSolved();
    return;
  }

  wrongAttempts += 1;

  if (wrongAttempts === 1) {
    showFeedback(feedbackEl, false);
    mountMainEquation();
    return;
  }

  // Never reveal the answer: from the 2nd wrong attempt on, either offer an
  // interactive "cross the ten" decomposition, or - if that wouldn't help for
  // this fact - just keep letting the child retry the same problem.
  const decomposition = getDecomposition(getSolvingFact(currentProblem));
  if (decomposition.crosses) {
    usedHint = true;
    activeDecomposition = decomposition;
    mountDecompositionEquation();
  } else {
    showFeedback(feedbackEl, false);
    mountMainEquation();
  }
}

function mountDecompositionEquation(): void {
  if (!activeDecomposition) return;
  equationHandle?.destroy();
  equationContainerEl.innerHTML = '';

  const tokens: Token[] = [
    { type: 'blank', id: 'first' },
    { type: 'op', value: '+' },
    { type: 'blank', id: 'second' },
    { type: 'op', value: '=' },
    { type: 'value', value: activeDecomposition.whole },
  ];
  equationHandle = mountEquation(equationContainerEl, tokens, {
    onComplete: handleDecompositionAnswer,
  });
}

function handleDecompositionAnswer(values: Record<string, number>): void {
  if (!activeDecomposition) return;

  const isValidSplit =
    values.first === activeDecomposition.parts[0] &&
    values.first + values.second === activeDecomposition.whole;

  if (!isValidSplit) {
    wrongAttempts += 1;
    showFeedback(feedbackEl, false, 'Zkus rozklad znovu.');
    mountDecompositionEquation();
    return;
  }

  mountFinalDecomposedEquation();
}

function mountFinalDecomposedEquation(): void {
  if (!activeDecomposition) return;
  const fact = getSolvingFact(currentProblem);
  const [first, second] = activeDecomposition.parts;

  equationHandle?.destroy();
  equationContainerEl.innerHTML = '';

  const tokens: Token[] = [
    { type: 'value', value: fact.x },
    { type: 'op', value: fact.op },
    { type: 'value', value: first },
    { type: 'op', value: fact.op },
    { type: 'value', value: second },
    { type: 'op', value: '=' },
    { type: 'blank', id: 'finalResult' },
  ];
  equationHandle = mountEquation(equationContainerEl, tokens, {
    onComplete: (values) => handleFinalDecomposedAnswer(values.finalResult),
  });
}

function handleFinalDecomposedAnswer(value: number): void {
  if (value === currentProblem.answer) {
    onProblemSolved();
    return;
  }
  wrongAttempts += 1;
  showFeedback(feedbackEl, false);
  mountFinalDecomposedEquation();
}

function onProblemSolved(): void {
  showFeedback(feedbackEl, true);
  recordProblemOutcome(MODULE_ID, { factKey: currentProblem.factKey, wrongAttempts, usedHint });
  roundOutcomes.push({ wrongAttempts, usedHint });

  window.setTimeout(() => {
    if (roundOutcomes.length >= ROUND_LENGTH) {
      endRound();
    } else {
      nextProblem();
    }
  }, NEXT_PROBLEM_DELAY_MS);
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
