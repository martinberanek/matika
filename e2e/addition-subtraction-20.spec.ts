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

test('answers correctly on the first try and moves to the next problem', async ({ page }) => {
  await page.goto('modules/addition-subtraction-20/index.html');

  const problem = toProblem(await readMainEquation(page));
  await typeNumber(page, problem.answer);

  await expect(page.locator('#feedback')).toHaveText('Správně!');
  // After the short delay, a freshly-mounted equation shows "?" again.
  await expect(page.locator('[data-blank-id]').first()).toHaveText('?', { timeout: 2000 });
});

test('one wrong answer prompts a retry on the same problem without revealing it', async ({
  page,
}) => {
  await page.goto('modules/addition-subtraction-20/index.html');

  const parsed = await readMainEquation(page);
  const problem = toProblem(parsed);

  await typeNumber(page, aWrongAnswerFor(problem.answer));

  await expect(page.locator('#feedback')).toHaveText('Zkus to znovu.');
  expect(await readMainEquation(page)).toEqual(parsed);
});

test('a second wrong answer offers a decomposition hint, or keeps retrying without ever revealing the answer', async ({
  page,
}) => {
  await page.goto('modules/addition-subtraction-20/index.html');

  const parsed = await readMainEquation(page);
  const problem = toProblem(parsed);
  const decomposition = getDecomposition(getSolvingFact(problem));
  const wrongValue = aWrongAnswerFor(problem.answer);

  await typeNumber(page, wrongValue); // 1st wrong attempt
  await typeNumber(page, wrongValue); // 2nd wrong attempt

  if (decomposition.crosses) {
    await expect(page.locator('[data-blank-id]')).toHaveCount(3);

    const [correctFirst, correctSecond] = decomposition.parts;
    const wrongFirst = correctFirst === 0 ? correctFirst + 1 : correctFirst - 1;

    // An invalid split freezes with the entered values shown in red, without
    // revealing the correct one, until the child taps "Opravit" to retry.
    await typeNumber(page, wrongFirst);
    await typeNumber(page, 0);
    await expect(page.locator('#feedback')).toHaveText('Zkus rozklad znovu.');
    await expect(page.locator('button[data-key]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Opravit' }).click();

    // The correct split unlocks the final blank for the easier equation.
    await typeNumber(page, correctFirst);
    await typeNumber(page, correctSecond);
    await typeNumber(page, problem.answer);
    await expect(page.locator('#feedback')).toHaveText('Správně!');
  } else {
    await expect(page.locator('#feedback')).toHaveText('Zkus to znovu.');
    await expect(page.locator('[data-blank-id]')).toHaveCount(1);
    expect(await readMainEquation(page)).toEqual(parsed);

    await typeNumber(page, problem.answer);
    await expect(page.locator('#feedback')).toHaveText('Správně!');
  }
});

test('completing a round shows a rating summary, can be replayed, and records progress', async ({
  page,
}) => {
  await page.goto('modules/addition-subtraction-20/index.html');

  for (let i = 0; i < 10; i++) {
    const problem = toProblem(await readMainEquation(page));
    await typeNumber(page, problem.answer);
    await expect(page.locator('#feedback')).toHaveText('Správně!');
    // Every round but the last transitions to a fresh "?" equation; wait for
    // it before parsing again so the next iteration doesn't read stale DOM
    // from the just-answered problem.
    if (i < 9) {
      await expect(page.locator('[data-blank-id]').first()).toHaveText('?', { timeout: 2000 });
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
