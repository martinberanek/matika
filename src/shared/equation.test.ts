import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountEquation, type Token } from './equation';

function press(container: HTMLElement, key: string): void {
  const button = container.querySelector<HTMLButtonElement>(`button[data-key="${key}"]`);
  if (!button) throw new Error(`No key button for "${key}"`);
  button.click();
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

  it('calls onComplete with the entered value for a single blank', () => {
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

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ result: 11 });
  });

  it('advances focus across multiple blanks before completing', () => {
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
    const validate = vi.fn((values: Record<string, number>) =>
      values.first + values.second === 7 ? [] : ['first', 'second'],
    );
    mountEquation(container, tokens, { onComplete, validate });

    press(container, '5');
    press(container, 'confirm');
    press(container, '5');
    press(container, 'confirm');

    expect(onComplete).not.toHaveBeenCalled();
    expect(container.querySelector('[data-blank-id="first"]')?.className).toContain('border-red-500');
    expect(container.querySelector('[data-blank-id="second"]')?.className).toContain('border-red-500');
    expect(container.querySelector('button[data-key]')?.closest('.hidden')).not.toBeNull();

    const retryButton = Array.from(container.querySelectorAll('button')).find(
      (button) => button.textContent === 'Opravit',
    );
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

    expect(onComplete).toHaveBeenCalledWith({ first: 3, second: 4 });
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
