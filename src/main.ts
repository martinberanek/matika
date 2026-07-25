import './styles.css';
import { MODULES, type ModuleMeta } from './shared/registry';
import { renderHeader } from './shared/header';

const headerEl = document.getElementById('app-header');
if (headerEl) {
  renderHeader(headerEl, { title: 'Matika', showBackLink: false });
}

function renderModuleCard(module: ModuleMeta): string {
  return `
    <a
      href="${module.path}"
      class="flex flex-col gap-2 rounded-2xl bg-white p-6 shadow transition active:scale-95"
    >
      <span class="text-4xl">${module.icon}</span>
      <span class="text-xl font-bold">${module.title}</span>
      <span class="text-sm text-slate-600">${module.description}</span>
    </a>
  `;
}

const moduleListEl = document.getElementById('module-list');
if (moduleListEl) {
  moduleListEl.innerHTML = MODULES.map(renderModuleCard).join('');
}
