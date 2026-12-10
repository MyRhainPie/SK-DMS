import { escapeHtml, icon } from '../ui-utils.mjs';

export function renderUnauthorizedView(container, { route, user, navigate }) {
  container.innerHTML = `
    <div class="max-w-lg mx-auto py-12">
      <div class="civic-card p-8 text-center">
        <div class="w-12 h-12 rounded-md bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3] flex items-center justify-center mx-auto mb-5">
          ${icon('lock', 'w-6 h-6')}
        </div>
        <p class="font-mono-tabular text-xs font-semibold uppercase tracking-widest text-[#BE123C] mb-1">
          HTTP 403 · Access Restricted
        </p>
        <h2 class="font-display text-2xl font-bold text-[#0B1F3A] mb-2">
          Unauthorized Section
        </h2>
        <p class="text-sm text-slate-600 mb-6">
          Your current role (<strong class="text-slate-900">${escapeHtml(user?.role || 'Guest')}</strong>) does not have permission to open <span class="font-mono-tabular text-slate-800">${escapeHtml(route)}</span>.
        </p>
        <div class="flex flex-wrap items-center justify-center gap-3">
          <button type="button" id="returnHomeBtn" class="btn-primary">
            Return to Dashboard
          </button>
        </div>
      </div>
    </div>
  `;

  const btn = container.querySelector('#returnHomeBtn');
  if (btn) {
    btn.addEventListener('click', () => navigate('/dashboard'));
  }
}
