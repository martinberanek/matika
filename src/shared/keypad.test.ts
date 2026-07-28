import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountKeypad } from './keypad';

function press(container: HTMLElement, key: string): void {
  const button = container.querySelector<HTMLButtonElement>(`button[data-key="${key}"]`);
  if (!button) throw new Error(`No key button for "${key}"`);
  button.click();
}

describe('mountKeypad', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  it('composes a multi-digit number and reports it via onChange', () => {
    const onConfirm = vi.fn();
    const onChange = vi.fn();
    const keypad = mountKeypad(container, { onConfirm, onChange });

    press(container, '1');
    press(container, '2');

    expect(keypad.getValue()).toBe('12');
    expect(onChange).toHaveBeenNthCalledWith(1, '1');
    expect(onChange).toHaveBeenNthCalledWith(2, '12');
  });

  it('does not accept more digits than maxDigits', () => {
    const onConfirm = vi.fn();
    const keypad = mountKeypad(container, { onConfirm, maxDigits: 2 });

    press(container, '1');
    press(container, '2');
    press(container, '3');

    expect(keypad.getValue()).toBe('12');
  });

  it('backspace removes the last digit and reports it via onChange', () => {
    const onConfirm = vi.fn();
    const onChange = vi.fn();
    const keypad = mountKeypad(container, { onConfirm, onChange });

    press(container, '1');
    press(container, '2');
    press(container, 'back');

    expect(keypad.getValue()).toBe('1');
    expect(onChange).toHaveBeenLastCalledWith('1');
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

  it('reset clears the composed value and reports it via onChange', () => {
    const onConfirm = vi.fn();
    const onChange = vi.fn();
    const keypad = mountKeypad(container, { onConfirm, onChange });

    press(container, '5');
    keypad.reset();

    expect(keypad.getValue()).toBe('');
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('destroy empties the container', () => {
    const onConfirm = vi.fn();
    const keypad = mountKeypad(container, { onConfirm });

    keypad.destroy();

    expect(container.innerHTML).toBe('');
  });
});
