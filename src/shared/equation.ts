import { mountKeypad } from './keypad';

export type Token =
  | { type: 'value'; value: number }
  | { type: 'op'; value: '+' | '-' | '=' }
  | { type: 'blank'; id: string };

export type StepVerdict = 'correct' | 'warning' | 'error' | 'redirect';

export interface StepResult {
  verdict: StepVerdict;
  /** Blanks to color for this verdict. Defaults to `[blankId]` for error/warning. Ignored for 'redirect'. */
  blankIds?: string[];
}

/**
 * Runs after each blank is confirmed. Returning `undefined` (or `{verdict: 'correct'}`) keeps
 * going normally. Use `'error'` for a blocking mistake (freezes with a retry button), `'warning'`
 * for a non-blocking note (colors the blanks but keeps going), and `'redirect'` when the caller
 * has already replaced this equation with a different follow-up one.
 */
export type StepHandler = (
  values: Record<string, number>,
  blankId: string,
  isLast: boolean,
) => StepResult | void;

export interface EquationOptions {
  onComplete: (values: Record<string, number>) => void;
  maxDigits?: number;
  onStep?: StepHandler;
  retryLabel?: string;
  nextLabel?: string;
  /** Shows an always-available "start over" control while there's more than one blank to fill. */
  showResetControl?: boolean;
  resetLabel?: string;
}

export interface EquationHandle {
  destroy(): void;
}

/**
 * Renders an equation as a sequence of tokens and drives a single shared
 * keypad across every `blank` token in order: fill active blank -> confirm
 * -> advance to the next blank. Once the whole equation is submitted (or a
 * step reports an error), it freezes with colored blanks and exactly one
 * action button ("Další" to call `onComplete`, or "Opravit" to reset).
 */
export function mountEquation(
  container: HTMLElement,
  tokens: Token[],
  options: EquationOptions,
): EquationHandle {
  const blankIds = tokens.filter((token) => token.type === 'blank').map((token) => token.id);
  const values: Record<string, number> = {};
  let activeIndex = 0;
  let draftValue = '';
  let blankState: Record<string, 'error' | 'warning' | 'correct'> = {};
  let frozen: 'error' | 'correct' | null = null;

  const rowEl = document.createElement('div');
  rowEl.dataset.role = 'equation-row';
  rowEl.className = 'mb-4 flex flex-wrap items-center justify-center gap-2 text-3xl font-bold';

  const keypadContainer = document.createElement('div');

  const actionContainer = document.createElement('div');
  actionContainer.className = 'hidden justify-center';
  const actionButton = document.createElement('button');
  actionButton.type = 'button';
  actionContainer.appendChild(actionButton);

  let resetControlEl: HTMLButtonElement | null = null;

  function tokenLabel(token: Token, isActive: boolean): string {
    if (token.type === 'value') return String(token.value);
    if (token.type === 'op') return token.value;
    if (isActive && draftValue !== '') return draftValue;
    return values[token.id] !== undefined ? String(values[token.id]) : '?';
  }

  function render(): void {
    rowEl.innerHTML = '';
    for (const token of tokens) {
      const span = document.createElement('span');
      if (token.type === 'blank') {
        const isActive = !frozen && blankIds[activeIndex] === token.id;
        const state = blankState[token.id];
        span.dataset.blankId = token.id;
        span.className =
          'inline-flex min-w-12 items-center justify-center rounded-xl border-2 px-2 ' +
          (state === 'error'
            ? 'border-red-500 bg-red-50 text-red-600'
            : state === 'warning'
              ? 'border-amber-500 bg-amber-50 text-amber-700'
              : state === 'correct'
                ? 'border-green-500 bg-green-50 text-green-600'
                : isActive
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-slate-300 bg-white');
        span.textContent = tokenLabel(token, isActive);
      } else {
        span.className = token.type === 'op' ? 'text-slate-500' : '';
        span.textContent = tokenLabel(token, false);
      }
      rowEl.appendChild(span);
    }
  }

  render();
  container.appendChild(rowEl);
  container.appendChild(keypadContainer);

  if (options.showResetControl && blankIds.length > 1) {
    resetControlEl = document.createElement('button');
    resetControlEl.type = 'button';
    resetControlEl.textContent = options.resetLabel ?? 'Začít znovu';
    resetControlEl.className =
      'mb-2 block text-center text-sm font-medium text-slate-500 underline active:text-slate-700';
    resetControlEl.addEventListener('click', () => resetAll());
    container.appendChild(resetControlEl);
  }

  container.appendChild(actionContainer);

  function freeze(kind: 'error' | 'correct', ids: string[]): void {
    frozen = kind;
    for (const id of ids) blankState[id] = kind;
    render();
    keypadContainer.classList.add('hidden');
    resetControlEl?.classList.add('hidden');
    actionButton.textContent = kind === 'error' ? (options.retryLabel ?? 'Opravit') : (options.nextLabel ?? 'Další');
    actionButton.className =
      kind === 'error'
        ? 'rounded-2xl bg-amber-500 px-6 py-3 text-lg font-bold text-white transition active:scale-95'
        : 'rounded-2xl bg-green-500 px-6 py-3 text-lg font-bold text-white transition active:scale-95';
    actionButton.onclick = kind === 'error' ? resetAll : () => options.onComplete({ ...values });
    actionContainer.classList.remove('hidden');
    actionContainer.classList.add('flex');
  }

  function resetAll(): void {
    for (const id of Object.keys(values)) delete values[id];
    blankState = {};
    activeIndex = 0;
    frozen = null;
    draftValue = '';
    keypad.reset();
    keypadContainer.classList.remove('hidden');
    resetControlEl?.classList.remove('hidden');
    actionContainer.classList.add('hidden');
    actionContainer.classList.remove('flex');
    render();
  }

  const keypad = mountKeypad(keypadContainer, {
    maxDigits: options.maxDigits ?? 2,
    onChange(partial) {
      draftValue = partial;
      render();
    },
    onConfirm(value) {
      const currentBlankId = blankIds[activeIndex];
      if (currentBlankId === undefined) return;

      values[currentBlankId] = value;
      draftValue = '';
      keypad.reset();
      activeIndex += 1;
      const isLast = activeIndex >= blankIds.length;

      const result = options.onStep?.({ ...values }, currentBlankId, isLast) ?? { verdict: 'correct' };

      if (result.verdict === 'redirect') return;

      if (result.verdict === 'error') {
        freeze('error', result.blankIds ?? [currentBlankId]);
        return;
      }

      if (result.verdict === 'warning') {
        for (const id of result.blankIds ?? [currentBlankId]) blankState[id] = 'warning';
      }

      if (isLast) {
        freeze(
          'correct',
          blankIds.filter((id) => blankState[id] !== 'warning'),
        );
        return;
      }

      render();
    },
  });

  return {
    destroy(): void {
      keypad.destroy();
      container.innerHTML = '';
    },
  };
}
