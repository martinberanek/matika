export function showFeedback(el: HTMLElement, correct: boolean, message?: string): void {
  const defaultMessage = correct ? 'Správně!' : 'Zkus to znovu.';
  el.textContent = message ?? defaultMessage;
  el.className = correct
    ? 'animate-bounce text-center text-2xl font-bold text-green-600'
    : 'animate-pulse text-center text-2xl font-bold text-red-600';
}
