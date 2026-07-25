export interface HeaderOptions {
  title: string;
  showBackLink?: boolean;
  backHref?: string;
}

export function renderHeader(container: HTMLElement, options: HeaderOptions): void {
  const { title, showBackLink = false, backHref = '../../index.html' } = options;

  const backLink = showBackLink
    ? `<a href="${backHref}" class="flex h-10 w-10 items-center justify-center rounded-full text-2xl active:bg-slate-200">←</a>`
    : '<span class="w-10"></span>';

  container.innerHTML = `
    <header class="flex items-center gap-2 p-4">
      ${backLink}
      <h1 class="flex-1 text-center text-xl font-bold">${title}</h1>
      <span class="w-10"></span>
    </header>
  `;
}
