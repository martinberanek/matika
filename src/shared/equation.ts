import { mountKeypad } from './keypad';

export type Token =
  | { type: 'value'; value: number }
  | { type: 'op'; value: '+' | '-' | '=' }
  | { type: 'blank'; id: string };

export interface EquationOptions {
  onComplete: (values: Record<string, number>) => void;
  maxDigits?: number;
  /**
   * Runs after each blank is confirmed. Return the ids of blanks that are
   * wrong to freeze the equation in an error state (shown in red) until the
   * child taps the retry button, which clears every value and starts the
   * blanks over. Return `[]` to keep going normally.
   */
  validate?: (values: Record<string, number>, blankId: string, isLast: boolean) => string[];
  retryLabel?: string;
}

export interface EquationHandle {
  destroy(): void;
}

/**
 * Renders an equation as a sequence of tokens and drives a single shared
 * keypad across every `blank` token in order: fill active blank -> confirm
 * -> advance to the next blank -> onComplete once the last one is filled.
 */
export function mountEquation(
  container: HTMLElement,
  tokens: Token[],
  options: EquationOptions,
): EquationHandle {
  const blankIds = tokens.filter((token) => token.type === 'blank').map((token) => token.id);
  const values: Record<string, number> = {};
  let activeIndex = 0;
  let erroredIds = new Set<string>();

  const rowEl = document.createElement('div');
  rowEl.dataset.role = 'equation-row';
  rowEl.className = 'mb-4 flex flex-wrap items-center justify-center gap-2 text-3xl font-bold';

  const keypadContainer = document.createElement('div');

  const retryContainer = document.createElement('div');
  retryContainer.className = 'hidden justify-center';
  const retryButton = document.createElement('button');
  retryButton.type = 'button';
  retryButton.textContent = options.retryLabel ?? 'Opravit';
  retryButton.className =
    'rounded-2xl bg-amber-500 px-6 py-3 text-lg font-bold text-white transition active:scale-95';
  retryContainer.appendChild(retryButton);

  function tokenLabel(token: Token): string {
    if (token.type === 'value') return String(token.value);
    if (token.type === 'op') return token.value;
    return values[token.id] !== undefined ? String(values[token.id]) : '?';
  }

  function render(): void {
    rowEl.innerHTML = '';
    for (const token of tokens) {
      const span = document.createElement('span');
      if (token.type === 'blank') {
        const isFilled = values[token.id] !== undefined;
        const isErrored = erroredIds.has(token.id);
        const isActive = !isErrored && !isFilled && blankIds[activeIndex] === token.id;
        span.dataset.blankId = token.id;
        span.className =
          'inline-flex min-w-12 items-center justify-center rounded-xl border-2 px-2 ' +
          (isErrored
            ? 'border-red-500 bg-red-50 text-red-600'
            : isActive
              ? 'border-blue-500 bg-blue-50'
              : 'border-slate-300 bg-white');
      } else {
        span.className = token.type === 'op' ? 'text-slate-500' : '';
      }
      span.textContent = tokenLabel(token);
      rowEl.appendChild(span);
    }
  }

  render();
  container.appendChild(rowEl);
  container.appendChild(keypadContainer);
  container.appendChild(retryContainer);

  const keypad = mountKeypad(keypadContainer, {
    maxDigits: options.maxDigits ?? 2,
    onConfirm(value) {
      const currentBlankId = blankIds[activeIndex];
      if (currentBlankId === undefined) return;

      values[currentBlankId] = value;
      keypad.reset();
      activeIndex += 1;
      const isLast = activeIndex >= blankIds.length;

      const invalidIds = options.validate?.({ ...values }, currentBlankId, isLast) ?? [];
      if (invalidIds.length > 0) {
        erroredIds = new Set(invalidIds);
        render();
        keypadContainer.classList.add('hidden');
        retryContainer.classList.remove('hidden');
        retryContainer.classList.add('flex');
        return;
      }

      render();
      if (isLast) {
        options.onComplete({ ...values });
      }
    },
  });

  retryButton.addEventListener('click', () => {
    for (const id of Object.keys(values)) delete values[id];
    erroredIds = new Set();
    activeIndex = 0;
    keypad.reset();
    keypadContainer.classList.remove('hidden');
    retryContainer.classList.add('hidden');
    retryContainer.classList.remove('flex');
    render();
  });

  return {
    destroy(): void {
      keypad.destroy();
      container.innerHTML = '';
    },
  };
}
