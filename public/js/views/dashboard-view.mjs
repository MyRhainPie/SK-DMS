import { apiFetch, getSession, ROLES } from '../auth-guard.mjs';
import {
  escapeHtml,
  formatDate,
  icon,
  renderDashboardSkeleton,
  renderEmptyState,
  statusTagClass,
} from '../ui-utils.mjs';

export async function renderDashboardView(container, { navigate, openInspector, openNewRequestModal, openNewDocModal }) {
  const { user } = getSession();
  container.innerHTML = renderDashboardSkeleton();

  let data;
  try {
    data = await apiFetch('/api/dashboard');
  } catch (err) {
    container.innerHTML = `<div class="civic-card p-6 text-sm text-[#9F1239]">${escapeHtml(err.message)}</div>`;
    return;
  }

  if (user.role === ROLES.CITIZEN) {
    renderCitizenDashboard(container, data, { navigate, openInspector, openNewRequestModal });
  } else {
    renderOfficialDashboard(container, data, user, { navigate, openInspector, openNewDocModal });
  }
}

function renderCitizenDashboard(container, data, { navigate, openInspector, openNewRequestModal }) {
  const m = data.metrics;
  container.innerHTML = `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 class="font-display text-2xl font-bold text-[#0B1F3A]">Youth Services Overview</h2>
          <p class="text-sm text-slate-600 mt-1">Track your submitted requests and browse published Barangay Pugaan SK resolutions.</p>
        </div>
        <button type="button" id="dashSubmitRequestBtn" class="btn-primary">
          ${icon('plus', 'w-4 h-4')}
          <span>Submit Youth Request</span>
        </button>
      </div>

      <!-- 4-KPI Strip -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="civic-kpi-card">
          <p class="text-xs font-medium text-slate-500">My Requests</p>
          <p class="font-display text-2xl font-bold text-[#0B1F3A] tabular-nums mt-1.5">${m.total_requests}</p>
        </div>
        <div class="civic-kpi-card">
          <p class="text-xs font-medium text-slate-500">Under Review</p>
          <p class="font-display text-2xl font-bold text-[#16468A] tabular-nums mt-1.5">${m.under_review}</p>
        </div>
        <div class="civic-kpi-card">
          <p class="text-xs font-medium text-slate-500">Approved</p>
          <p class="font-display text-2xl font-bold text-[#065F46] tabular-nums mt-1.5">${m.approved}</p>
        </div>
        <div class="civic-kpi-card">
          <p class="text-xs font-medium text-slate-500">Public Resolutions</p>
          <p class="font-display text-2xl font-bold text-[#0B1F3A] tabular-nums mt-1.5">${m.public_resolutions}</p>
        </div>
      </div>

      <div class="grid lg:grid-cols-12 gap-6">
        <!-- My Requests -->
        <section class="lg:col-span-7 civic-card civic-callout-gold overflow-hidden">
          <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 class="font-display text-base font-bold text-[#0B1F3A]">My Recent Requests</h3>
            <button type="button" data-go="/my-requests" class="text-xs font-semibold text-[#16468A] hover:underline">View all</button>
          </div>
          ${
            data.my_requests.length === 0
              ? renderEmptyState({
                  iconName: 'inbox',
                  title: 'No requests submitted yet',
                  description: 'Submit a youth certificate or educational assistance endorsement to track its progress here.',
                  actionId: 'dashEmptySubmitBtn',
                  actionLabel: 'Submit Youth Request',
                })
              : `
            <div class="divide-y divide-slate-100">
              ${data.my_requests
                .map(
                  (doc) => `
                <button type="button" data-inspect="${escapeHtml(doc.doc_id)}" class="w-full px-5 py-3.5 text-left hover:bg-slate-50 flex items-center justify-between gap-4 transition-colors">
                  <div class="min-w-0">
                    <p class="text-sm font-semibold text-slate-900 truncate">${escapeHtml(doc.title)}</p>
                    <p class="text-xs text-slate-500 font-mono-tabular mt-0.5">${escapeHtml(doc.ref_no)} · Updated ${formatDate(doc.updated_at)}</p>
                  </div>
                  <span class="${statusTagClass(doc.status)}">${escapeHtml(doc.status)}</span>
                </button>
              `
                )
                .join('')}
            </div>
          `
          }
        </section>

        <!-- Public Transparency -->
        <section class="lg:col-span-5 civic-card overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 class="font-display text-base font-bold text-[#0B1F3A]">Published SK Resolutions</h3>
            <button type="button" data-go="/transparency" class="text-xs font-semibold text-[#16468A] hover:underline">Browse</button>
          </div>
          <div class="divide-y divide-slate-100">
            ${data.public_resolutions
              .map(
                (doc) => `
              <button type="button" data-inspect="${escapeHtml(doc.doc_id)}" class="w-full px-5 py-3.5 text-left hover:bg-slate-50 block transition-colors">
                <p class="text-sm font-semibold text-slate-900">${escapeHtml(doc.title)}</p>
                <p class="text-xs text-slate-500 font-mono-tabular mt-0.5">${escapeHtml(doc.ref_no)} · FY ${escapeHtml(doc.fiscal_year)} · ${escapeHtml(doc.status)}</p>
              </button>
            `
              )
              .join('')}
          </div>
        </section>
      </div>
    </div>
  `;

  container.querySelector('#dashSubmitRequestBtn')?.addEventListener('click', () => {
    if (openNewRequestModal) openNewRequestModal();
  });
  container.querySelector('#dashEmptySubmitBtn')?.addEventListener('click', () => {
    if (openNewRequestModal) openNewRequestModal();
  });
  container.querySelectorAll('[data-go]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.getAttribute('data-go')));
  });
  container.querySelectorAll('[data-inspect]').forEach((el) => {
    el.addEventListener('click', () => openInspector(el.getAttribute('data-inspect')));
  });
}

function renderOfficialDashboard(container, data, user, { navigate, openInspector, openNewDocModal }) {
  const m = data.metrics;
  container.innerHTML = `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 class="font-display text-2xl font-bold text-[#0B1F3A]">Registry Overview</h2>
          <p class="text-sm text-slate-600 mt-1">Barangay Pugaan SK document queue and compliance status for FY 2026.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2.5">
          <button type="button" data-go="/studio" class="btn-secondary">
            ${icon('fileEdit', 'w-4 h-4')}
            <span>Document Studio</span>
          </button>
          <button type="button" id="dashNewDocBtn" class="btn-primary">
            ${icon('plus', 'w-4 h-4')}
            <span>Log Document</span>
          </button>
        </div>
      </div>

      <!-- 4-KPI Strip -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="civic-kpi-card">
          <p class="text-xs font-medium text-slate-500">Total Registry Records</p>
          <p class="font-display text-2xl font-bold text-[#0B1F3A] tabular-nums mt-1.5">${m.total_documents}</p>
        </div>
        <div class="civic-kpi-card">
          <p class="text-xs font-medium text-slate-500">Awaiting Review</p>
          <p class="font-display text-2xl font-bold text-[#16468A] tabular-nums mt-1.5">${m.awaiting_review}</p>
        </div>
        <div class="civic-kpi-card">
          <p class="text-xs font-medium text-slate-500">Returned for Revision</p>
          <p class="font-display text-2xl font-bold text-[#B47B12] tabular-nums mt-1.5">${m.needs_revision}</p>
        </div>
        <div class="civic-kpi-card">
          <p class="text-xs font-medium text-slate-500">${user.role === ROLES.ADMIN ? 'Active Accounts' : 'Approved & Archived'}</p>
          <p class="font-display text-2xl font-bold text-[#065F46] tabular-nums mt-1.5">${user.role === ROLES.ADMIN ? m.active_users : m.approved_or_archived}</p>
        </div>
      </div>

      <!-- Priority Action Queue -->
      <section class="civic-card civic-callout-gold overflow-hidden">
        <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 class="font-display text-base font-bold text-[#0B1F3A]">Priority Action Queue</h3>
            <p class="text-xs text-slate-500 mt-0.5">Submissions pending Chairperson decision or preparer revision.</p>
          </div>
          <button type="button" data-go="/review-queue" class="text-xs font-semibold text-[#16468A] hover:underline">
            Open Review Queue
          </button>
        </div>

        ${
          data.priority_queue.length === 0
            ? renderEmptyState({
                iconName: 'checkSquare',
                title: 'All submissions cleared',
                description: 'There are no pending reviews or returned revisions requiring attention right now.',
              })
            : `
          <div class="overflow-x-auto">
            <table class="civic-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Document Title</th>
                  <th>Submitted By</th>
                  <th>Status</th>
                  <th class="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                ${data.priority_queue
                  .map(
                    (doc) => `
                  <tr>
                    <td class="font-mono-tabular text-xs font-medium text-slate-700 whitespace-nowrap">${escapeHtml(doc.ref_no)}</td>
                    <td>
                      <p class="font-medium text-slate-900">${escapeHtml(doc.title)}</p>
                      <p class="text-xs text-slate-500">${escapeHtml(doc.type_name)} · FY ${escapeHtml(doc.fiscal_year)}</p>
                    </td>
                    <td class="text-sm text-slate-700 whitespace-nowrap">${escapeHtml(doc.uploader_name)}</td>
                    <td><span class="${statusTagClass(doc.status)}">${escapeHtml(doc.status)}</span></td>
                    <td class="text-right">
                      <button type="button" data-inspect="${escapeHtml(doc.doc_id)}" class="btn-secondary text-xs py-1.5 px-3">
                        Inspect
                      </button>
                    </td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `
        }
      </section>
    </div>
  `;

  container.querySelector('#dashNewDocBtn')?.addEventListener('click', () => {
    if (openNewDocModal) openNewDocModal();
  });
  container.querySelectorAll('[data-go]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.getAttribute('data-go')));
  });
  container.querySelectorAll('[data-inspect]').forEach((el) => {
    el.addEventListener('click', () => openInspector(el.getAttribute('data-inspect')));
  });
}
