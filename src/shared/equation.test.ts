import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountEquation, type StepResult, type Token } from './equation';

function press(container: HTMLElement, key: string): void {
  const button = container.querySelector<HTMLButtonElement>(`button[data-key="${key}"]`);
  if (!button) throw new Error(`No key button for "${key}"`);
  button.click();
}

function findButtonByText(container: HTMLElement, text: string): HTMLButtonElement | undefined {
  return Array.from(container.querySelectorAll('button')).find((button) => button.textContent === text);
}

describe('mountEquation', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  it('renders a single blank as "?"', () => {
    const tokens: Token[] = [
      { type: 'value', value: 4 },
      { type: 'op', value: '+' },
      { type: 'value', value: 7 },
      { type: 'op', value: '=' },
      { type: 'blank', id: 'result' },
    ];
    mountEquation(container, tokens, { onComplete: vi.fn() });

    const blank = container.querySelector('[data-blank-id="result"]');
    expect(blank?.textContent).toBe('?');
  });

  it('shows digits being typed live in the active blank before confirming', () => {
    const tokens: Token[] = [
      { type: 'value', value: 4 },
      { type: 'op', value: '+' },
      { type: 'value', value: 7 },
      { type: 'op', value: '=' },
      { type: 'blank', id: 'result' },
    ];
    mountEquation(container, tokens, { onComplete: vi.fn() });

    press(container, '1');
    expect(container.querySelector('[data-blank-id="result"]')?.textContent).toBe('1');

    press(container, '1');
    expect(container.querySelector('[data-blank-id="result"]')?.textContent).toBe('11');
  });

  it('freezes green and waits for the "Další" button before calling onComplete', () => {
    const tokens: Token[] = [
      { type: 'value', value: 4 },
      { type: 'op', value: '+' },
      { type: 'value', value: 7 },
      { type: 'op', value: '=' },
      { type: 'blank', id: 'result' },
    ];
    const onComplete = vi.fn();
    mountEquation(container, tokens, { onComplete });

    press(container, '1');
    press(container, '1');
    press(container, 'confirm');

    expect(onComplete).not.toHaveBeenCalled();
    expect(container.querySelector('[data-blank-id="result"]')?.className).toContain('border-green-500');
    expect(container.querySelector('button[data-key]')?.closest('.hidden')).not.toBeNull();

    const nextButton = findButtonByText(container, 'Další');
    expect(nextButton).toBeDefined();
    nextButton?.click();

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ result: 11 });
  });

  it('advances focus across multiple blanks, then requires "Další" to complete', () => {
    const tokens: Token[] = [
      { type: 'blank', id: 'first' },
      { type: 'op', value: '+' },
      { type: 'blank', id: 'second' },
      { type: 'op', value: '=' },
      { type: 'value', value: 7 },
    ];
    const onComplete = vi.fn();
    mountEquation(container, tokens, { onComplete });

    press(container, '6');
    press(container, 'confirm');

    expect(onComplete).not.toHaveBeenCalled();
    expect(container.querySelector('[data-blank-id="first"]')?.textContent).toBe('6');
    expect(container.querySelector('[data-blank-id="second"]')?.textContent).toBe('?');

    press(container, '1');
    press(container, 'confirm');

    expect(onComplete).not.toHaveBeenCalled();
    const nextButton = findButtonByText(container, 'Další');
    expect(nextButton).toBeDefined();
    nextButton?.click();

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ first: 6, second: 1 });
  });

  it('freezes with errored blanks in red and waits for the retry button', () => {
    const tokens: Token[] = [
      { type: 'blank', id: 'first' },
      { type: 'op', value: '+' },
      { type: 'blank', id: 'second' },
      { type: 'op', value: '=' },
      { type: 'value', value: 7 },
    ];
    const onComplete = vi.fn();
    const onStep = vi.fn(
      (values: Record<string, number>, _blankId: string, isLast: boolean): StepResult | void => {
        if (isLast && values.first + values.second !== 7) {
          return { verdict: 'error', blankIds: ['first', 'second'] };
        }
      },
    );
    mountEquation(container, tokens, { onComplete, onStep });

    press(container, '5');
    press(container, 'confirm');
    press(container, '5');
    press(container, 'confirm');

    expect(onComplete).not.toHaveBeenCalled();
    expect(container.querySelector('[data-blank-id="first"]')?.className).toContain('border-red-500');
    expect(container.querySelector('[data-blank-id="second"]')?.className).toContain('border-red-500');
    expect(container.querySelector('button[data-key]')?.closest('.hidden')).not.toBeNull();

    const retryButton = findButtonByText(container, 'Opravit');
    expect(retryButton).toBeDefined();
    expect(retryButton?.closest('.hidden')).toBeNull();
    retryButton?.click();

    expect(container.querySelector('[data-blank-id="first"]')?.textContent).toBe('?');
    expect(container.querySelector('[data-blank-id="first"]')?.className).not.toContain('border-red-500');
    expect(container.querySelector('button[data-key]')?.closest('.hidden')).toBeNull();
    expect(retryButton?.closest('.hidden')).not.toBeNull();

    press(container, '3');
    press(container, 'confirm');
    press(container, '4');
    press(container, 'confirm');

    expect(onComplete).not.toHaveBeenCalled();
    const nextButton = findButtonByText(container, 'Další');
    expect(nextButton).toBeDefined();
    nextButton?.click();

    expect(onComplete).toHaveBeenCalledWith({ first: 3, second: 4 });
  });

  it('colors blanks amber for a non-terminal warning verdict and keeps going', () => {
    const tokens: Token[] = [
      { type: 'blank', id: 'first' },
      { type: 'op', value: '+' },
      { type: 'blank', id: 'second' },
      { type: 'op', value: '=' },
      { type: 'blank', id: 'result' },
    ];
    const onComplete = vi.fn();
    const onStep = vi.fn(
      (_values: Record<string, number>, blankId: string, isLast: boolean): StepResult | void => {
        if (blankId === 'second') {
          return { verdict: 'warning', blankIds: ['first', 'second'] };
        }
        if (isLast) return { verdict: 'correct' };
      },
    );
    mountEquation(container, tokens, { onComplete, onStep });

    press(container, '3');
    press(container, 'confirm');
    press(container, '4');
    press(container, 'confirm');

    expect(container.querySelector('[data-blank-id="first"]')?.className).toContain('border-amber-500');
    expect(container.querySelector('[data-blank-id="second"]')?.className).toContain('border-amber-500');
    expect(container.querySelector('button[data-key]')?.closest('.hidden')).toBeNull();
    expect(onComplete).not.toHaveBeenCalled();

    press(container, '7');
    press(container, 'confirm');

    expect(onComplete).not.toHaveBeenCalled();
    const nextButton = findButtonByText(container, 'Další');
    expect(nextButton).toBeDefined();
    nextButton?.click();

    expect(onComplete).toHaveBeenCalledWith({ first: 3, second: 4, result: 7 });
    expect(container.querySelector('[data-blank-id="first"]')?.className).toContain('border-amber-500');
    expect(container.querySelector('[data-blank-id="result"]')?.className).toContain('border-green-500');
  });

  it('shows an always-available reset control that clears entry mid-flow', () => {
    const tokens: Token[] = [
      { type: 'blank', id: 'first' },
      { type: 'op', value: '+' },
      { type: 'blank', id: 'second' },
      { type: 'op', value: '=' },
      { type: 'value', value: 7 },
    ];
    mountEquation(container, tokens, {
      onComplete: vi.fn(),
      showResetControl: true,
      resetLabel: 'Začít znovu',
    });

    const resetButton = findButtonByText(container, 'Začít znovu');
    expect(resetButton).toBeDefined();

    press(container, '6');
    press(container, 'confirm');
    expect(container.querySelector('[data-blank-id="first"]')?.textContent).toBe('6');

    resetButton?.click();

    expect(container.querySelector('[data-blank-id="first"]')?.textContent).toBe('?');
    expect(container.querySelector('[data-blank-id="second"]')?.textContent).toBe('?');
  });

  it('does not show a reset control for a single-blank equation', () => {
    const tokens: Token[] = [
      { type: 'value', value: 4 },
      { type: 'op', value: '+' },
      { type: 'value', value: 7 },
      { type: 'op', value: '=' },
      { type: 'blank', id: 'result' },
    ];
    mountEquation(container, tokens, { onComplete: vi.fn(), showResetControl: true });

    expect(findButtonByText(container, 'Začít znovu')).toBeUndefined();
  });

  it('destroy empties the container', () => {
    const tokens: Token[] = [
      { type: 'value', value: 1 },
      { type: 'op', value: '=' },
      { type: 'blank', id: 'result' },
    ];
    const handle = mountEquation(container, tokens, { onComplete: vi.fn() });
    handle.destroy();
    expect(container.innerHTML).toBe('');
  });
});
