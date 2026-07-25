import { mountKeypad } from './keypad';

export type Token =
  | { type: 'value'; value: number }
  | { type: 'op'; value: '+' | '-' | '=' }
  | { type: 'blank'; id: string };

export interface EquationOptions {
  onComplete: (values: Record<string, number>) => void;
  maxDigits?: number;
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

  const rowEl = document.createElement('div');
  rowEl.dataset.role = 'equation-row';
  rowEl.className = 'mb-4 flex flex-wrap items-center justify-center gap-2 text-3xl font-bold';

  const keypadContainer = document.createElement('div');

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
        const isActive = !isFilled && blankIds[activeIndex] === token.id;
        span.dataset.blankId = token.id;
        span.className =
          'inline-flex min-w-12 items-center justify-center rounded-xl border-2 px-2 ' +
          (isActive ? 'border-blue-500 bg-blue-50' : 'border-slate-300 bg-white');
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

  const keypad = mountKeypad(keypadContainer, {
    maxDigits: options.maxDigits ?? 2,
    onConfirm(value) {
      const currentBlankId = blankIds[activeIndex];
      if (currentBlankId === undefined) return;

      values[currentBlankId] = value;
      keypad.reset();
      activeIndex += 1;
      render();

      if (activeIndex >= blankIds.length) {
        options.onComplete({ ...values });
      }
    },
  });

  return {
    destroy(): void {
      keypad.destroy();
      container.innerHTML = '';
    },
  };
}
