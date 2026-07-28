import { expect, test, type Page } from '@playwright/test';
import { getDecomposition, getSolvingFact } from '../src/modules/addition-subtraction-20/hint';
import type { Operator, Problem, UnknownSlot } from '../src/modules/addition-subtraction-20/problems';

// These helpers read the rendered equation straight from the DOM so the test
// can drive (and assert against) whatever problem the app happens to
// generate, instead of needing a seeded RNG seam in production code.

interface ParsedEquation {
  a?: number;
  b?: number;
  result?: number;
  operator: Operator;
  unknownSlot: UnknownSlot;
}

async function readMainEquation(page: Page): Promise<ParsedEquation> {
  const texts = await page.locator('[data-role="equation-row"] > span').allTextContents();
  const [aText, operator, bText, , resultText] = texts;
  const parseSlot = (text: string): number | undefined => (text === '?' ? undefined : Number(text));

  const a = parseSlot(aText);
  const b = parseSlot(bText);
  const result = parseSlot(resultText);
  const unknownSlot: UnknownSlot = a === undefined ? 'a' : b === undefined ? 'b' : 'result';

  return { a, b, result, operator: operator as Operator, unknownSlot };
}

function toProblem(parsed: ParsedEquation): Problem {
  const { operator } = parsed;
  let { a, b, result } = parsed;

  if (a === undefined) a = operator === '+' ? result! - b! : result! + b!;
  if (b === undefined) b = operator === '+' ? result! - a! : a! - result!;
  if (result === undefined) result = operator === '+' ? a + b : a - b;

  const answer = parsed.unknownSlot === 'a' ? a : parsed.unknownSlot === 'b' ? b : result;

  return {
    a,
    b,
    operator,
    result,
    unknownSlot: parsed.unknownSlot,
    answer,
    factKey: `${a}${operator}${b}`,
    tokens: [],
  };
}

async function typeNumber(page: Page, value: number): Promise<void> {
  for (const digit of String(value)) {
    await page.locator(`button[data-key="${digit}"]`).click();
  }
  await page.locator('button[data-key="confirm"]').click();
}

/** Any value guaranteed to differ from `answer`, safely within the keypad's 0-20 domain. */
function aWrongAnswerFor(answer: number): number {
  return answer === 0 ? 1 : 0;
}

/** Reloads the module until the generated problem satisfies `predicate` (bounded to avoid infinite loops). */
async function findProblem(
  page: Page,
  predicate: (problem: Problem) => boolean,
): Promise<{ parsed: ParsedEquation; problem: Problem }> {
  for (let attempt = 0; attempt < 200; attempt++) {
    await page.goto('modules/addition-subtraction-20/index.html');
    const parsed = await readMainEquation(page);
    const problem = toProblem(parsed);
    if (predicate(problem)) return { parsed, problem };
  }
  throw new Error('Could not find a matching problem after many attempts');
}

test('answers correctly on the first try and requires tapping "Další" to move on', async ({ page }) => {
  await page.goto('modules/addition-subtraction-20/index.html');

  const problem = toProblem(await readMainEquation(page));
  await typeNumber(page, problem.answer);

  await expect(page.locator('#feedback')).toHaveText('Správně!');
  await expect(page.locator(`[data-blank-id="${problem.unknownSlot}"]`)).toHaveClass(/border-green-500/);

  await page.getByRole('button', { name: 'Další' }).click();
  await expect(page.locator('[data-blank-id]').first()).toHaveText('?');
});

test('a wrong answer on a non-crossing fact freezes red and requires "Opravit" before retrying, without revealing it', async ({
  page,
}) => {
  const { parsed, problem } = await findProblem(page, (p) => !getDecomposition(getSolvingFact(p)).crosses);

  await typeNumber(page, aWrongAnswerFor(problem.answer));

  await expect(page.locator('#feedback')).toHaveText('Zkus to znovu.');
  await expect(page.locator(`[data-blank-id="${problem.unknownSlot}"]`)).toHaveClass(/border-red-500/);
  await expect(page.locator('button[data-key]')).toHaveCount(0);

  await page.getByRole('button', { name: 'Opravit' }).click();

  expect(await readMainEquation(page)).toEqual(parsed);

  await typeNumber(page, problem.answer);
  await expect(page.locator('#feedback')).toHaveText('Správně!');
});

test('a wrong answer on a crossing fact offers a decomposition immediately, with error, warning, and success paths', async ({
  page,
}) => {
  const { problem } = await findProblem(page, (p) => {
    const decomposition = getDecomposition(getSolvingFact(p));
    return decomposition.crosses && decomposition.whole >= 3;
  });
  const decomposition = getDecomposition(getSolvingFact(problem));
  if (!decomposition.crosses) throw new Error('expected a crossing decomposition');
  const [correctFirst, correctSecond] = decomposition.parts;
  const whole = decomposition.whole;

  await typeNumber(page, aWrongAnswerFor(problem.answer));

  // Decomposition appears immediately after the first wrong attempt (not the second).
  await expect(page.locator('[data-blank-id]')).toHaveCount(3);

  // An invalid split (doesn't even sum correctly) freezes red without revealing anything.
  const invalidFirst = correctFirst >= whole - 1 ? correctFirst - 1 : correctFirst + 1;
  await typeNumber(page, invalidFirst);
  await typeNumber(page, 0);
  await expect(page.locator('#feedback')).toHaveText('Zkus rozklad znovu.');
  await expect(page.locator(`[data-blank-id="first"]`)).toHaveClass(/border-red-500/);
  await expect(page.locator('button[data-key]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Opravit' }).click();

  // A valid but unhelpful split (sums correctly, doesn't land on ten) warns but doesn't block progress.
  const altFirst = correctFirst <= 1 ? correctFirst + 1 : correctFirst - 1;
  const altSecond = whole - altFirst;
  await typeNumber(page, altFirst);
  await typeNumber(page, altSecond);
  await expect(page.locator('#feedback')).toHaveText('Rozklad je správný, ale moc nepomohl.');
  await expect(page.locator('[data-blank-id="first"]')).toHaveClass(/border-amber-500/);
  await expect(page.locator('[data-blank-id="second"]')).toHaveClass(/border-amber-500/);
  await expect(page.locator('button[data-key="confirm"]')).toBeVisible();

  // The final result still needs to be computed correctly to finish.
  await typeNumber(page, problem.answer);
  await expect(page.locator('#feedback')).toHaveText('Správně!');
  await expect(page.locator('[data-blank-id="finalResult"]')).toHaveClass(/border-green-500/);

  await page.getByRole('button', { name: 'Další' }).click();
  await expect(page.locator('[data-blank-id]').first()).toHaveText('?');
  // Silence unused-variable lint for a part not needed once split above is derived from correctFirst.
  void correctSecond;
});

test('the decomposition equation offers a persistent reset control that clears entry before any error', async ({
  page,
}) => {
  const { problem } = await findProblem(page, (p) => getDecomposition(getSolvingFact(p)).crosses);

  await typeNumber(page, aWrongAnswerFor(problem.answer));
  await expect(page.locator('[data-blank-id]')).toHaveCount(3);

  await page.getByRole('button', { name: 'Začít rozklad znovu' }).click();
  await expect(page.locator('[data-blank-id="first"]')).toHaveText('?');

  await typeNumber(page, 1);
  await expect(page.locator('[data-blank-id="first"]')).toHaveText('1');

  await page.getByRole('button', { name: 'Začít rozklad znovu' }).click();
  await expect(page.locator('[data-blank-id="first"]')).toHaveText('?');
  await expect(page.locator('[data-blank-id="second"]')).toHaveText('?');
});

test('completing a round shows a rating summary, can be replayed, and records progress', async ({ page }) => {
  await page.goto('modules/addition-subtraction-20/index.html');

  for (let i = 0; i < 10; i++) {
    const problem = toProblem(await readMainEquation(page));
    await typeNumber(page, problem.answer);
    await expect(page.locator('#feedback')).toHaveText('Správně!');
    await page.getByRole('button', { name: 'Další' }).click();
    // Every round but the last transitions to a fresh "?" equation; wait for
    // it before parsing again so the next iteration doesn't read stale DOM
    // from the just-answered problem.
    if (i < 9) {
      await expect(page.locator('[data-blank-id]').first()).toHaveText('?');
    }
  }

  const summary = page.locator('#summary');
  await expect(summary).toBeVisible();
  await expect(summary).toContainText('⭐');

  const stored = await page.evaluate(() =>
    localStorage.getItem('matika:progress:addition-subtraction-20'),
  );
  expect(stored).not.toBeNull();
  const progress = JSON.parse(stored as string);
  expect(progress.rounds).toHaveLength(1);
  expect(progress.rounds[0].total).toBe(10);
  expect(progress.rounds[0].firstTryCorrect).toBe(10);
  expect(progress.totals.firstTryCorrect).toBe(10);

  await page.getByRole('button', { name: 'Hrát znovu' }).click();
  await expect(summary).toBeHidden();
  await expect(page.locator('[data-blank-id]')).toHaveCount(1);
});
