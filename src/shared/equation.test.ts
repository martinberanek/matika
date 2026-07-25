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
