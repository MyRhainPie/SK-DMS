import { apiFetch } from '../auth-guard.mjs';
import {
  closeAllOverlays,
  escapeHtml,
  formatDate,
  formatFileSize,
  icon,
  openModal,
  renderCardsSkeleton,
  renderEmptyState,
  renderTableSkeleton,
  showToast,
  statusTagClass,
} from '../ui-utils.mjs';
import { openDocumentInspector } from './documents-view.mjs';

export async function renderMyRequestsView(container, { onMutated }) {
  container.innerHTML = renderTableSkeleton(4);

  let docs = [];
  async function loadRequests() {
    const res = await apiFetch('/api/documents');
    docs = res.documents || [];
    render();
  }

  function render() {
    container.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 class="font-display text-2xl font-bold text-[#0B1F3A]">My Youth Requests</h2>
            <p class="text-sm text-slate-600 mt-1">Submit KK certificates or educational assistance requests and monitor your own status updates.</p>
          </div>
          <button type="button" id="newCitizenRequestBtn" class="btn-primary">
            ${icon('plus', 'w-4 h-4')}
            <span>New Request</span>
          </button>
        </div>

        <div class="civic-card overflow-hidden">
          ${
            docs.length === 0
              ? renderEmptyState({
                  iconName: 'inbox',
                  title: 'No youth requests submitted yet',
                  description: 'Submit a KK certificate or educational assistance endorsement request to track its status here.',
                  actionId: 'emptyNewReqBtn',
                  actionLabel: 'Submit Your First Request',
                })
              : `
            <!-- Mobile Card List (no horizontal scroll) -->
            <div class="md:hidden divide-y divide-slate-200">
              ${docs
                .map(
                  (doc) => `
                <article class="p-4 space-y-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono-tabular text-xs font-semibold text-slate-600">${escapeHtml(doc.ref_no)}</span>
                    <span class="${statusTagClass(doc.status)}">${escapeHtml(doc.status)}</span>
                  </div>
                  <p class="font-medium text-sm text-slate-900 leading-snug">${escapeHtml(doc.title)}</p>
                  <p class="text-xs text-slate-500 line-clamp-2">${escapeHtml(doc.summary || '')}</p>
                  <div class="pt-1 flex items-center justify-between gap-3">
                    <span class="font-mono-tabular text-xs text-slate-500">${formatDate(doc.created_at)}</span>
                    <button type="button" data-inspect-req="${escapeHtml(doc.doc_id)}" class="btn-secondary text-xs py-1.5 px-3">
                      View Status
                    </button>
                  </div>
                </article>
              `
                )
                .join('')}
            </div>

            <!-- Desktop Table -->
            <div class="hidden md:block overflow-x-auto">
              <table class="civic-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Request Title</th>
                    <th>Submitted</th>
                    <th>Status</th>
                    <th class="text-right">Details</th>
                  </tr>
                </thead>
                <tbody>
                  ${docs
                    .map(
                      (doc) => `
                    <tr>
                      <td class="font-mono-tabular text-xs font-medium text-slate-700 whitespace-nowrap">${escapeHtml(doc.ref_no)}</td>
                      <td>
                        <p class="font-medium text-slate-900">${escapeHtml(doc.title)}</p>
                        <p class="text-xs text-slate-500 line-clamp-1">${escapeHtml(doc.summary || '')}</p>
                      </td>
                      <td class="font-mono-tabular text-xs text-slate-600 whitespace-nowrap">${formatDate(doc.created_at)}</td>
                      <td><span class="${statusTagClass(doc.status)}">${escapeHtml(doc.status)}</span></td>
                      <td class="text-right">
                        <button type="button" data-inspect-req="${escapeHtml(doc.doc_id)}" class="btn-secondary text-xs py-1.5 px-3">
                          View Status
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
        </div>
      </div>
    `;

    const triggerNew = () =>
      openNewCitizenRequestModal({
        onSaved: async () => {
          await loadRequests();
          if (onMutated) onMutated();
        },
      });

    container.querySelector('#newCitizenRequestBtn')?.addEventListener('click', triggerNew);
    container.querySelector('#emptyNewReqBtn')?.addEventListener('click', triggerNew);
    container.querySelectorAll('[data-inspect-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openDocumentInspector(btn.getAttribute('data-inspect-req'), {
          onUpdated: async () => {
            await loadRequests();
            if (onMutated) onMutated();
          },
        });
      });
    });
  }

  try {
    await loadRequests();
  } catch (err) {
    container.innerHTML = `<div class="civic-card p-6 text-sm text-[#9F1239]">${escapeHtml(err.message)}</div>`;
  }
}

export function openNewCitizenRequestModal({ onSaved } = {}) {
  let attachedFile = null;

  function renderModal(container) {
    const titleVal = container.querySelector('#citReqTitle')?.value || '';
    const summaryVal = container.querySelector('#citReqSummary')?.value || '';

    container.innerHTML = `
      <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="font-display text-lg font-bold text-[#0B1F3A]">Submit Youth Assistance / Certificate Request</h3>
          <p class="text-xs text-slate-500 mt-0.5">Reviewed directly by the Barangay Pugaan SK Council.</p>
        </div>
        <button type="button" id="closeModalBtn" class="btn-ghost p-1.5" aria-label="Close modal">
          ${icon('x', 'w-5 h-5')}
        </button>
      </div>

      <form id="citizenRequestForm" class="p-6 space-y-5 overflow-y-auto">
        <div>
          <label for="citReqTitle" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">
            Request Subject <span class="text-[#BE123C]">*</span>
          </label>
          <input
            id="citReqTitle"
            type="text"
            required
            minlength="3"
            value="${escapeHtml(titleVal)}"
            placeholder="e.g. Educational Assistance Endorsement or KK Certificate"
            class="civic-input"
          />
        </div>

        <div>
          <label for="citReqSummary" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">
            Purpose &amp; Purok Details <span class="text-[#BE123C]">*</span>
          </label>
          <textarea
            id="citReqSummary"
            rows="3"
            required
            placeholder="Include your Purok, school or youth group, and purpose of the request..."
            class="civic-textarea"
          >${escapeHtml(summaryVal)}</textarea>
        </div>

        <div class="p-4 rounded-md border ${attachedFile ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-[#F8FAFC]'} flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-sm font-medium text-slate-900">
              Barangay Residency / KK Membership Proof or Valid ID <span class="text-[#BE123C]">*</span>
            </p>
            ${
              attachedFile
                ? `<p class="text-xs font-mono-tabular text-[#065F46] mt-0.5 flex items-center gap-1.5">${icon('check', 'w-3.5 h-3.5')} ${escapeHtml(attachedFile.file_name)} (${escapeHtml(attachedFile.file_size)})</p>`
                : `<p class="text-xs font-mono-tabular text-slate-500 mt-0.5">Accepted: .PDF, .JPG, .PNG</p>`
            }
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <label class="btn-secondary text-xs py-1.5 px-3 cursor-pointer">
              ${icon('upload', 'w-3.5 h-3.5')}
              <span>${attachedFile ? 'Replace' : 'Attach File'}</span>
              <input type="file" id="citReqFileInput" class="sr-only" />
            </label>
            ${
              attachedFile
                ? `<button type="button" id="citReqRemoveFile" class="btn-ghost text-xs text-[#BE123C]">Remove</button>`
                : ''
            }
          </div>
        </div>

        <div class="pt-4 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button type="button" id="citSaveDraftBtn" class="btn-secondary">Save Draft</button>
          <button type="submit" id="citSubmitBtn" class="btn-primary">Submit Request</button>
        </div>
      </form>
    `;

    function syncButton() {
      const titleOk = (container.querySelector('#citReqTitle')?.value || '').trim().length >= 3;
      const btn = container.querySelector('#citSubmitBtn');
      if (btn) btn.disabled = !(titleOk && Boolean(attachedFile));
    }
    syncButton();

    container.querySelector('#closeModalBtn')?.addEventListener('click', closeAllOverlays);
    container.querySelector('#citReqTitle')?.addEventListener('input', syncButton);
    container.querySelector('#citReqFileInput')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      attachedFile = {
        req_id: 'REQ-12',
        file_name: f.name,
        file_size: formatFileSize(f.size),
      };
      renderModal(container);
    });
    container.querySelector('#citReqRemoveFile')?.addEventListener('click', () => {
      attachedFile = null;
      renderModal(container);
    });

    async function persist(status) {
      const title = container.querySelector('#citReqTitle').value.trim();
      const summary = container.querySelector('#citReqSummary').value.trim();
      if (title.length < 3) {
        showToast('Enter a request subject (at least 3 characters).', 'error');
        return;
      }
      try {
        await apiFetch('/api/documents', {
          method: 'POST',
          body: {
            type_id: 'TYPE-CIT',
            title,
            summary,
            status,
            attachments: attachedFile ? [attachedFile] : [],
          },
        });
        closeAllOverlays();
        showToast(status === 'Under Review' ? 'Youth request submitted.' : 'Request draft saved.', 'success');
        if (onSaved) await onSaved();
      } catch (err) {
        showToast(err.message, 'error');
      }
    }

    container.querySelector('#citSaveDraftBtn')?.addEventListener('click', () => persist('Draft'));
    container.querySelector('#citizenRequestForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      persist('Under Review');
    });
  }

  openModal('', renderModal);
}

export async function renderTransparencyView(container) {
  container.innerHTML = renderCardsSkeleton(4);

  let docs = [];
  let search = '';

  async function loadPublic() {
    const res = await apiFetch('/api/documents?scope=public');
    docs = res.documents || [];
    render();
  }

  function render() {
    const q = search.trim().toLowerCase();
    const list = q
      ? docs.filter((d) => `${d.ref_no} ${d.title} ${d.summary}`.toLowerCase().includes(q))
      : docs;

    container.innerHTML = `
      <div class="space-y-5">
        <div>
          <h2 class="font-display text-2xl font-bold text-[#0B1F3A]">Public Transparency Portal</h2>
          <p class="text-sm text-slate-600 mt-1">Approved and transmitted Sangguniang Kabataan resolutions of Barangay Pugaan, Iligan City.</p>
        </div>

        <div class="civic-card p-4">
          <div class="relative max-w-md">
            <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon('search', 'w-4 h-4')}</span>
            <input id="pubSearchInput" type="search" value="${escapeHtml(search)}" placeholder="Search published resolutions..." class="civic-input pl-9" />
          </div>
        </div>

        <div class="grid md:grid-cols-2 gap-4">
          ${
            list.length === 0
              ? `<div class="md:col-span-2 civic-card">${renderEmptyState({
                  iconName: 'globe',
                  title: 'No matching public resolutions',
                  description: 'Try broadening your search keyword to view published SK Barangay Pugaan resolutions.',
                })}</div>`
              : list
                  .map(
                    (doc) => `
                <article class="civic-card p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div class="flex items-center justify-between gap-2 mb-2">
                      <span class="font-mono-tabular text-xs font-semibold text-[#16468A]">${escapeHtml(doc.ref_no)}</span>
                      <span class="${statusTagClass(doc.status)}">${escapeHtml(doc.status)}</span>
                    </div>
                    <h3 class="font-display text-base font-bold text-[#0B1F3A] mb-1.5">${escapeHtml(doc.title)}</h3>
                    <p class="text-sm text-slate-600 leading-relaxed">${escapeHtml(doc.summary || '')}</p>
                  </div>
                  <div class="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span class="font-mono-tabular">FY ${escapeHtml(doc.fiscal_year)} · ${formatDate(doc.updated_at)}</span>
                    <button type="button" data-inspect-pub="${escapeHtml(doc.doc_id)}" class="font-semibold text-[#16468A] hover:underline">
                      Read Record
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

    container.querySelector('#pubSearchInput')?.addEventListener('input', (e) => {
      search = e.target.value;
      render();
      const el = container.querySelector('#pubSearchInput');
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
    container.querySelectorAll('[data-inspect-pub]').forEach((btn) => {
      btn.addEventListener('click', () => openDocumentInspector(btn.getAttribute('data-inspect-pub')));
    });
  }

  try {
    await loadPublic();
  } catch (err) {
    container.innerHTML = `<div class="civic-card p-6 text-sm text-[#9F1239]">${escapeHtml(err.message)}</div>`;
  }
}
