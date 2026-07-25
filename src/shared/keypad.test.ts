import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountKeypad } from './keypad';

function press(container: HTMLElement, key: string): void {
  const button = container.querySelector<HTMLButtonElement>(`button[data-key="${key}"]`);
  if (!button) throw new Error(`No key button for "${key}"`);
  button.click();
}

function displayText(container: HTMLElement): string | null {
  return container.querySelector('[data-role="display"]')?.textContent ?? null;
}

describe('mountKeypad', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  it('composes a multi-digit number and shows it in the display', () => {
    const onConfirm = vi.fn();
    const keypad = mountKeypad(container, { onConfirm });

    press(container, '1');
    press(container, '2');

    expect(keypad.getValue()).toBe('12');
    expect(displayText(container)).toBe('12');
  });

  it('does not accept more digits than maxDigits', () => {
    const onConfirm = vi.fn();
    const keypad = mountKeypad(container, { onConfirm, maxDigits: 2 });

    press(container, '1');
    press(container, '2');
    press(container, '3');

    expect(keypad.getValue()).toBe('12');
  });

  it('backspace removes the last digit', () => {
    const onConfirm = vi.fn();
    const keypad = mountKeypad(container, { onConfirm });

    press(container, '1');
    press(container, '2');
    press(container, 'back');

    expect(keypad.getValue()).toBe('1');
  });

  it('calls onConfirm with the parsed number only when non-empty', () => {
    const onConfirm = vi.fn();
    mountKeypad(container, { onConfirm });

    press(container, 'confirm');
    expect(onConfirm).not.toHaveBeenCalled();

    press(container, '7');
    press(container, 'confirm');
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith(7);
  });

  it('reset clears the composed value', () => {
    const onConfirm = vi.fn();
    const keypad = mountKeypad(container, { onConfirm });

    press(container, '5');
    keypad.reset();

    expect(keypad.getValue()).toBe('');
  });

  it('destroy empties the container', () => {
    const onConfirm = vi.fn();
    const keypad = mountKeypad(container, { onConfirm });

    keypad.destroy();

    expect(container.innerHTML).toBe('');
  });
});
