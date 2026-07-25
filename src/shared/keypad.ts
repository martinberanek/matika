export interface KeypadOptions {
  onConfirm: (value: number) => void;
  maxDigits?: number;
}

export interface KeypadHandle {
  reset(): void;
  getValue(): string;
  destroy(): void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'confirm'] as const;

function keyLabel(key: string): string {
  if (key === 'back') return '⌫';
  if (key === 'confirm') return 'OK';
  return key;
}

/** Low-level touch numeric keypad primitive. Modules normally use `mountEquation` instead. */
export function mountKeypad(container: HTMLElement, options: KeypadOptions): KeypadHandle {
  const maxDigits = options.maxDigits ?? 2;
  let value = '';

  const displayEl = document.createElement('div');
  displayEl.dataset.role = 'display';
  displayEl.className =
    'mb-3 flex h-14 items-center justify-center rounded-xl bg-white text-3xl font-bold shadow-inner';

  const gridEl = document.createElement('div');
  gridEl.dataset.role = 'keys';
  gridEl.className = 'grid grid-cols-3 gap-2';

  for (const key of KEYS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.key = key;
    button.textContent = keyLabel(key);
    button.className =
      'min-h-16 rounded-2xl bg-white text-2xl font-semibold shadow transition active:scale-95' +
      (key === 'confirm' ? ' bg-green-500 text-white' : '');
    gridEl.appendChild(button);
  }

  container.appendChild(displayEl);
  container.appendChild(gridEl);

  function render(): void {
    displayEl.textContent = value === '' ? ' ' : value;
  }

  function handleClick(event: Event): void {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLButtonElement>('button[data-key]');
    if (!button || !gridEl.contains(button)) return;
    const key = button.dataset.key;

    if (key === 'back') {
      value = value.slice(0, -1);
      render();
    } else if (key === 'confirm') {
      if (value !== '') {
        options.onConfirm(Number(value));
      }
    } else if (key !== undefined) {
      if (value.length < maxDigits) {
        value += key;
        render();
      }
    }
  }

  gridEl.addEventListener('click', handleClick);
  render();

  return {
    reset(): void {
      value = '';
      render();
    },
    getValue(): string {
      return value;
    },
    destroy(): void {
      gridEl.removeEventListener('click', handleClick);
      container.innerHTML = '';
    },
  };
}
