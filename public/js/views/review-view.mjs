import { apiFetch } from '../auth-guard.mjs';
import {
  escapeHtml,
  formatDate,
  icon,
  renderEmptyState,
  renderTableSkeleton,
  showToast,
  statusTagClass,
} from '../ui-utils.mjs';
import { openDocumentInspector } from './documents-view.mjs';

export async function renderReviewQueueView(container, { onMutated }) {
  let activeTab = 'Under Review';
  let docs = [];

  container.innerHTML = renderTableSkeleton(4);

  async function loadQueue() {
    const res = await apiFetch('/api/documents?scope=review');
    docs = res.documents || [];
    render();
  }

  function render() {
    const counts = {
      'Under Review': docs.filter((d) => d.status === 'Under Review').length,
      'Returned for Revision': docs.filter((d) => d.status === 'Returned for Revision').length,
      Approved: docs.filter((d) => d.status === 'Approved').length,
    };
    const filtered = docs.filter((d) => d.status === activeTab);

    container.innerHTML = `
      <div class="space-y-5">
        <div>
          <h2 class="font-display text-2xl font-bold text-[#0B1F3A]">Chairperson Review Queue</h2>
          <p class="text-sm text-slate-600 mt-1">Evaluate pending SK documents and youth requests, issue revision remarks, or finalize approved records.</p>
        </div>

        <div class="flex flex-wrap gap-2 border-b border-slate-200">
          ${Object.entries(counts)
            .map(
              ([status, count]) => `
            <button
              type="button"
              data-queue-tab="${status}"
              class="px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
                activeTab === status
                  ? 'border-[#0B1F3A] text-[#0B1F3A]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }"
            >
              ${escapeHtml(status)} <span class="font-mono-tabular text-xs ml-1 text-slate-500">(${count})</span>
            </button>
          `
            )
            .join('')}
        </div>

        <div class="space-y-3">
          ${
            filtered.length === 0
              ? `<div class="civic-card">${renderEmptyState({
                  iconName: 'checkSquare',
                  title: `No items in "${activeTab}"`,
                  description: 'Switch status tabs or return to the Document Registry to inspect archived filings.',
                })}</div>`
              : filtered
                  .map(
                    (doc) => `
                <article class="civic-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div class="min-w-0 space-y-1">
                    <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono-tabular">
                      <span class="font-semibold text-slate-700">${escapeHtml(doc.ref_no)}</span>
                      <span>·</span>
                      <span>${escapeHtml(doc.type_name)}</span>
                      <span>·</span>
                      <span>Updated ${formatDate(doc.updated_at)}</span>
                    </div>
                    <h3 class="font-display text-base font-bold text-[#0B1F3A]">${escapeHtml(doc.title)}</h3>
                    <p class="text-sm text-slate-600 line-clamp-2">${escapeHtml(doc.summary || 'No summary provided.')}</p>
                    <p class="text-xs text-slate-500">Submitted by <strong class="text-slate-700">${escapeHtml(doc.uploader_name)}</strong> · Attachments: <span class="font-mono-tabular">${doc.mandatory_met}/${doc.mandatory_total}</span></p>
                  </div>

                  <div class="flex flex-wrap items-center gap-2 shrink-0">
                    <span class="${statusTagClass(doc.status)}">${escapeHtml(doc.status)}</span>
                    ${
                      doc.status === 'Under Review'
                        ? `
                      <button type="button" data-quick-approve="${escapeHtml(doc.doc_id)}" class="btn-primary text-xs py-1.5 px-3">
                        ${icon('check', 'w-3.5 h-3.5')}
                        <span>Approve</span>
                      </button>
                    `
                        : ''
                    }
                    <button type="button" data-review-inspect="${escapeHtml(doc.doc_id)}" class="btn-secondary text-xs py-1.5 px-3">
                      Inspect &amp; Decide
                    </button>
                  </div>
                </article>
              `
                  )
                  .join('')
          }
        </div>
      </div>
    `;

    container.querySelectorAll('[data-queue-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-queue-tab');
        render();
      });
    });

    container.querySelectorAll('[data-quick-approve]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const docId = btn.getAttribute('data-quick-approve');
        btn.disabled = true;
        try {
          await apiFetch(`/api/documents/${encodeURIComponent(docId)}/review`, {
            method: 'POST',
            body: { decision: 'Approved', remarks: 'Approved via Review Queue.' },
          });
          showToast('Submission approved.', 'success');
          await loadQueue();
          if (onMutated) onMutated();
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
        }
      });
    });

    container.querySelectorAll('[data-review-inspect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openDocumentInspector(btn.getAttribute('data-review-inspect'), {
          onUpdated: async () => {
            await loadQueue();
            if (onMutated) onMutated();
          },
        });
      });
    });
  }

  try {
    await loadQueue();
  } catch (err) {
    container.innerHTML = `<div class="civic-card p-6 text-sm text-[#9F1239]">${escapeHtml(err.message)}</div>`;
  }
}
