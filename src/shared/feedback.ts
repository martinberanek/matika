export type FeedbackVerdict = 'correct' | 'warning' | 'incorrect';

export function showFeedback(el: HTMLElement, verdict: FeedbackVerdict, message?: string): void {
  const defaultMessage =
    verdict === 'correct' ? 'Správně!' : verdict === 'warning' ? 'Pozor.' : 'Zkus to znovu.';
  el.textContent = message ?? defaultMessage;
  el.className =
    verdict === 'correct'
      ? 'animate-bounce text-center text-2xl font-bold text-green-600'
      : verdict === 'warning'
        ? 'text-center text-2xl font-bold text-amber-600'
        : 'animate-pulse text-center text-2xl font-bold text-red-600';
}
