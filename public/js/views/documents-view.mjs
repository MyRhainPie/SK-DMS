import { apiFetch, getSession, ROLES } from '../auth-guard.mjs';
import {
  closeAllOverlays,
  escapeHtml,
  formatDate,
  formatDateTime,
  formatFileSize,
  icon,
  openDrawer,
  openModal,
  printHtmlSurface,
  renderEmptyState,
  renderTableSkeleton,
  sanitizeHtmlClient,
  showToast,
  statusTagClass,
} from '../ui-utils.mjs';

export async function renderDocumentsView(container, { onMutated }) {
  let state = {
    documents: [],
    documentTypes: [],
    requirements: [],
    search: '',
    status: 'ALL',
    typeId: 'ALL',
  };

  container.innerHTML = renderTableSkeleton(5);

  async function loadData() {
    const [docsRes, checkRes] = await Promise.all([
      apiFetch('/api/documents'),
      apiFetch('/api/checklists'),
    ]);
    state.documents = docsRes.documents || [];
    state.documentTypes = checkRes.document_types || [];
    state.requirements = checkRes.requirements || [];
    render();
  }

  function getFiltered() {
    const q = state.search.trim().toLowerCase();
    return state.documents.filter((doc) => {
      if (state.status !== 'ALL' && doc.status !== state.status) return false;
      if (state.typeId !== 'ALL' && doc.type_id !== state.typeId) return false;
      if (q) {
        const hay = `${doc.ref_no} ${doc.doc_id} ${doc.title} ${doc.uploader_name} ${doc.type_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function render() {
    const rows = getFiltered();
    container.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 class="font-display text-2xl font-bold text-[#0B1F3A]">Document Registry</h2>
            <p class="text-sm text-slate-600 mt-1">Search, inspect, and manage Barangay Pugaan SK records and citizen requests.</p>
          </div>
          <button type="button" id="openNewDocBtn" class="btn-primary">
            ${icon('plus', 'w-4 h-4')}
            <span>Log Official Document</span>
          </button>
        </div>

        <!-- Compact Single-Row Filter Bar -->
        <div class="civic-card p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div class="relative flex-1">
            <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon('search', 'w-4 h-4')}</span>
            <input
              id="docSearchInput"
              type="search"
              value="${escapeHtml(state.search)}"
              placeholder="Search reference no., title, or preparer..."
              class="civic-input pl-9"
            />
          </div>
          <div class="grid grid-cols-2 sm:flex items-center gap-2.5">
            <select id="docTypeFilter" class="civic-select md:w-48" aria-label="Filter by category">
              <option value="ALL">All Categories</option>
              ${state.documentTypes
                .map(
                  (t) =>
                    `<option value="${escapeHtml(t.type_id)}" ${state.typeId === t.type_id ? 'selected' : ''}>${escapeHtml(t.type_name)}</option>`
                )
                .join('')}
            </select>
            <select id="docStatusFilter" class="civic-select md:w-44" aria-label="Filter by status">
              <option value="ALL">All Statuses</option>
              ${['Draft', 'Under Review', 'Returned for Revision', 'Approved', 'Archived', 'Submitted to DILG/LYDO']
                .map((s) => `<option value="${s}" ${state.status === s ? 'selected' : ''}>${s}</option>`)
                .join('')}
            </select>
          </div>
        </div>

        <!-- Registry Table -->
        <div class="civic-card overflow-hidden">
          ${
            rows.length === 0
              ? renderEmptyState({
                  iconName: 'folder',
                  title: 'No matching documents found',
                  description: 'Adjust your search or category filters, or log a new official SK Barangay Pugaan document.',
                })
              : `
            <div class="overflow-x-auto">
              <table class="civic-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Document</th>
                    <th>Preparer</th>
                    <th>Attachments</th>
                    <th>Status</th>
                    <th class="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows
                    .map(
                      (doc) => `
                    <tr>
                      <td class="font-mono-tabular text-xs font-medium text-slate-700 whitespace-nowrap">${escapeHtml(doc.ref_no)}</td>
                      <td>
                        <p class="font-medium text-slate-900">${escapeHtml(doc.title)}</p>
                        <p class="text-xs text-slate-500">${escapeHtml(doc.type_name)} · FY ${escapeHtml(doc.fiscal_year)} · ${formatDate(doc.updated_at)}</p>
                      </td>
                      <td class="text-sm text-slate-700 whitespace-nowrap">${escapeHtml(doc.uploader_name)}</td>
                      <td class="font-mono-tabular text-xs text-slate-600 whitespace-nowrap">${doc.mandatory_met}/${doc.mandatory_total} required</td>
                      <td><span class="${statusTagClass(doc.status)}">${escapeHtml(doc.status)}</span></td>
                      <td class="text-right">
                        <button type="button" data-inspect-doc="${escapeHtml(doc.doc_id)}" class="btn-secondary text-xs py-1.5 px-3">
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
        </div>
      </div>
    `;

    container.querySelector('#docSearchInput')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      render();
      const input = container.querySelector('#docSearchInput');
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    });
    container.querySelector('#docTypeFilter')?.addEventListener('change', (e) => {
      state.typeId = e.target.value;
      render();
    });
    container.querySelector('#docStatusFilter')?.addEventListener('change', (e) => {
      state.status = e.target.value;
      render();
    });
    container.querySelector('#openNewDocBtn')?.addEventListener('click', () => {
      openNewDocumentModal({
        documentTypes: state.documentTypes.filter((t) => t.audience === 'official'),
        requirements: state.requirements,
        onSaved: async () => {
          await loadData();
          if (onMutated) onMutated();
        },
      });
    });
    container.querySelectorAll('[data-inspect-doc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openDocumentInspector(btn.getAttribute('data-inspect-doc'), {
          onUpdated: async () => {
            await loadData();
            if (onMutated) onMutated();
          },
        });
      });
    });
  }

  try {
    await loadData();
  } catch (err) {
    container.innerHTML = `<div class="civic-card p-6 text-sm text-[#9F1239]">${escapeHtml(err.message)}</div>`;
  }
}

export async function openDocumentInspector(docId, { onUpdated } = {}) {
  const { user } = getSession();
  openDrawer(`<div class="p-8 text-sm text-slate-500">Loading document details...</div>`);

  let doc;
  let requirements = [];
  try {
    const [docRes, checkRes] = await Promise.all([
      apiFetch(`/api/documents/${encodeURIComponent(docId)}`),
      apiFetch('/api/checklists'),
    ]);
    doc = docRes.document;
    requirements = (checkRes.requirements || []).filter((r) => r.type_id === doc.type_id);
  } catch (err) {
    closeAllOverlays();
    showToast(err.message, 'error');
    return;
  }

  let activeTab = 'overview';
  const canReview = user.role === ROLES.ADMIN || user.role === ROLES.OFFICER;
  const canDelete =
    user.role === ROLES.ADMIN ||
    (user.role === ROLES.CITIZEN && doc.uploaded_by === user.user_id && doc.status === 'Draft');

  function renderDrawer(panel) {
    const tabs = [
      { id: 'overview', label: 'Overview' },
      { id: 'attachments', label: `Files (${(doc.attachments || []).length})` },
      { id: 'history', label: `History (${(doc.reviews || []).length})` },
    ];
    if (canReview || canDelete) {
      tabs.push({ id: 'actions', label: 'Actions' });
    }

    panel.innerHTML = `
      <div class="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-white">
        <div class="min-w-0">
          <div class="flex items-center gap-2 mb-1">
            <span class="font-mono-tabular text-xs font-semibold text-slate-600">${escapeHtml(doc.ref_no)}</span>
            <span class="${statusTagClass(doc.status)}">${escapeHtml(doc.status)}</span>
          </div>
          <h3 class="font-display text-lg font-bold text-[#0B1F3A] leading-snug">${escapeHtml(doc.title)}</h3>
        </div>
        <button type="button" id="closeDrawerBtn" class="btn-ghost p-1.5" aria-label="Close inspector">
          ${icon('x', 'w-5 h-5')}
        </button>
      </div>

      <div class="px-6 border-b border-slate-200 flex items-center gap-5 bg-[#F8FAFC]">
        ${tabs
          .map(
            (t) => `
          <button
            type="button"
            data-drawer-tab="${t.id}"
            class="py-3 text-xs font-semibold uppercase tracking-wide border-b-2 transition-colors ${
              activeTab === t.id
                ? 'border-[#0B1F3A] text-[#0B1F3A]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }"
          >${escapeHtml(t.label)}</button>
        `
          )
          .join('')}
      </div>

      <div class="flex-1 overflow-y-auto p-6 space-y-5">
        ${
          activeTab === 'overview'
            ? renderOverviewTab(doc)
            : activeTab === 'attachments'
            ? renderAttachmentsTab(doc, requirements)
            : activeTab === 'history'
            ? renderHistoryTab(doc)
            : renderActionsTab(doc, { canReview, canDelete, isAdmin: user.role === ROLES.ADMIN })
        }
      </div>
    `;

    panel.querySelector('#closeDrawerBtn')?.addEventListener('click', closeAllOverlays);
    panel.querySelectorAll('[data-drawer-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-drawer-tab');
        renderDrawer(panel);
      });
    });

    panel.querySelector('#printStudioDocBtn')?.addEventListener('click', () => {
      if (doc.studio_html) {
        printHtmlSurface(`<div class="studio-paper">${sanitizeHtmlClient(doc.studio_html)}</div>`);
      }
    });

    panel.querySelector('#approveDocBtn')?.addEventListener('click', async () => {
      const remarks = panel.querySelector('#reviewRemarksInput')?.value.trim() || '';
      const isPublic = panel.querySelector('#publishPublicCheckbox')?.checked ?? doc.is_public;
      try {
        const res = await apiFetch(`/api/documents/${encodeURIComponent(doc.doc_id)}/review`, {
          method: 'POST',
          body: { decision: 'Approved', remarks, is_public: isPublic },
        });
        doc = res.document;
        showToast('Document approved.', 'success');
        activeTab = 'history';
        renderDrawer(panel);
        if (onUpdated) onUpdated();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    panel.querySelector('#returnDocBtn')?.addEventListener('click', async () => {
      const remarks = panel.querySelector('#reviewRemarksInput')?.value.trim() || '';
      if (remarks.length < 5) {
        showToast('Enter revision remarks (at least 5 characters) before returning.', 'error');
        return;
      }
      try {
        const res = await apiFetch(`/api/documents/${encodeURIComponent(doc.doc_id)}/review`, {
          method: 'POST',
          body: { decision: 'Returned for Revision', remarks },
        });
        doc = res.document;
        showToast('Returned to preparer for revision.', 'success');
        activeTab = 'history';
        renderDrawer(panel);
        if (onUpdated) onUpdated();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    panel.querySelector('#archiveDocBtn')?.addEventListener('click', async () => {
      const status = panel.querySelector('#archiveTargetSelect')?.value || 'Archived';
      const fileName = panel.querySelector('#wetSignedFileName')?.value.trim() || '';
      try {
        const res = await apiFetch(`/api/documents/${encodeURIComponent(doc.doc_id)}/archive`, {
          method: 'POST',
          body: { status, file_name: fileName },
        });
        doc = res.document;
        showToast(`Document marked as ${status}.`, 'success');
        activeTab = 'overview';
        renderDrawer(panel);
        if (onUpdated) onUpdated();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    panel.querySelector('#deleteDocBtn')?.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/documents/${encodeURIComponent(doc.doc_id)}`, {
          method: 'DELETE',
        });
        closeAllOverlays();
        showToast('Record removed from registry.', 'success');
        if (onUpdated) onUpdated();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  openDrawer('', renderDrawer);
}

function renderOverviewTab(doc) {
  return `
    <dl class="grid grid-cols-2 gap-4 text-sm border-b border-slate-200 pb-5">
      <div>
        <dt class="text-xs text-slate-500">Document ID</dt>
        <dd class="font-mono-tabular font-medium text-slate-900 mt-0.5">${escapeHtml(doc.doc_id)}</dd>
      </div>
      <div>
        <dt class="text-xs text-slate-500">Category</dt>
        <dd class="font-medium text-slate-900 mt-0.5">${escapeHtml(doc.type_name)}</dd>
      </div>
      <div>
        <dt class="text-xs text-slate-500">Submitted By</dt>
        <dd class="font-medium text-slate-900 mt-0.5">${escapeHtml(doc.uploader_name)}</dd>
      </div>
      <div>
        <dt class="text-xs text-slate-500">Last Updated</dt>
        <dd class="font-mono-tabular text-slate-900 mt-0.5">${formatDateTime(doc.updated_at)}</dd>
      </div>
      <div>
        <dt class="text-xs text-slate-500">Fiscal Year</dt>
        <dd class="font-mono-tabular text-slate-900 mt-0.5">FY ${escapeHtml(doc.fiscal_year)}</dd>
      </div>
      <div>
        <dt class="text-xs text-slate-500">Public Transparency</dt>
        <dd class="text-slate-900 mt-0.5">${doc.is_public ? 'Published to Citizens' : 'Internal Record'}</dd>
      </div>
    </dl>

    <div>
      <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Summary</h4>
      <p class="text-sm text-slate-700 leading-relaxed">${escapeHtml(doc.summary || 'No summary provided.')}</p>
    </div>

    ${
      doc.studio_html
        ? `
      <div class="pt-4 border-t border-slate-200">
        <div class="flex items-center justify-between mb-3">
          <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Document Studio Draft</h4>
          <button type="button" id="printStudioDocBtn" class="btn-secondary text-xs py-1.5 px-3">
            ${icon('printer', 'w-3.5 h-3.5')}
            <span>Print Copy</span>
          </button>
        </div>
        <div class="rounded-md border border-slate-200 bg-slate-50 p-4 max-h-64 overflow-y-auto text-sm">
          ${sanitizeHtmlClient(doc.studio_html)}
        </div>
      </div>
    `
        : ''
    }
  `;
}

function renderAttachmentsTab(doc, requirements) {
  const attachedMap = new Map((doc.attachments || []).map((a) => [a.req_id, a]));
  const extraAttachments = (doc.attachments || []).filter(
    (a) => !requirements.some((r) => r.req_id === a.req_id)
  );

  return `
    <div class="space-y-3">
      <p class="text-xs text-slate-500">Required documents for ${escapeHtml(doc.type_name)}:</p>
      ${requirements
        .map((req) => {
          const att = attachedMap.get(req.req_id);
          return `
          <div class="p-3.5 rounded-md border ${att ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-white'}">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="text-sm font-medium text-slate-900">${escapeHtml(req.requirement_name)}</p>
                <p class="text-xs text-slate-500 font-mono-tabular mt-0.5">${escapeHtml(req.accepted_formats)}</p>
              </div>
              <span class="status-tag ${att ? 'status-approved' : 'status-draft'}">${att ? 'Attached' : 'Missing'}</span>
            </div>
            ${
              att
                ? `<p class="text-xs font-mono-tabular text-slate-700 mt-2">${escapeHtml(att.file_name)} · ${escapeHtml(att.file_size)}</p>`
                : ''
            }
          </div>
        `;
        })
        .join('')}

      ${
        extraAttachments.length > 0
          ? `
        <div class="pt-3 border-t border-slate-200">
          <p class="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Additional / Signed Copies</p>
          ${extraAttachments
            .map(
              (att) => `
            <div class="p-3 rounded-md border border-slate-200 flex items-center justify-between text-xs">
              <span class="font-mono-tabular text-slate-800">${escapeHtml(att.file_name)}</span>
              <span class="text-slate-500">${escapeHtml(att.file_size)}</span>
            </div>
          `
            )
            .join('')}
        </div>
      `
          : ''
      }
    </div>
  `;
}

function renderHistoryTab(doc) {
  if (!doc.reviews || doc.reviews.length === 0) {
    return `<p class="text-sm text-slate-500 py-6 text-center">No chairperson review decisions logged yet.</p>`;
  }
  return `
    <div class="space-y-3">
      ${doc.reviews
        .map(
          (rev) => `
        <div class="p-4 rounded-md border border-slate-200 bg-white">
          <div class="flex items-center justify-between gap-3 mb-2">
            <span class="text-sm font-semibold text-slate-900">${escapeHtml(rev.reviewer_name)}</span>
            <span class="${statusTagClass(rev.decision)}">${escapeHtml(rev.decision)}</span>
          </div>
          <p class="text-sm text-slate-700">${escapeHtml(rev.remarks)}</p>
          <p class="text-xs font-mono-tabular text-slate-500 mt-2">${formatDateTime(rev.created_at)}</p>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

function renderActionsTab(doc, { canReview, canDelete }) {
  return `
    <div class="space-y-6">
      ${
        canReview
          ? `
        <div class="space-y-3">
          <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-600">Review Decision</h4>
          <textarea
            id="reviewRemarksInput"
            rows="3"
            placeholder="Enter review notes or required revisions..."
            class="civic-textarea"
          ></textarea>
          <label class="flex items-center gap-2 text-xs text-slate-700">
            <input id="publishPublicCheckbox" type="checkbox" ${doc.is_public ? 'checked' : ''} class="rounded border-slate-300" />
            <span>Publish to Public Transparency Portal once approved</span>
          </label>
          <div class="flex flex-wrap gap-2.5 pt-1">
            <button type="button" id="approveDocBtn" class="btn-primary">
              ${icon('check', 'w-4 h-4')}
              <span>Approve Submission</span>
            </button>
            <button type="button" id="returnDocBtn" class="btn-secondary">
              Return for Revision
            </button>
          </div>
        </div>

        <div class="pt-5 border-t border-slate-200 space-y-3">
          <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-600">Wet-Signed Archival &amp; DILG Transmittal</h4>
          <div class="grid sm:grid-cols-2 gap-3">
            <select id="archiveTargetSelect" class="civic-select">
              <option value="Archived">Archive Wet-Signed Copy</option>
              <option value="Submitted to DILG/LYDO">Transmit to DILG / LYDO</option>
            </select>
            <input id="wetSignedFileName" type="text" placeholder="Signed scan filename (optional)" class="civic-input" />
          </div>
          <button type="button" id="archiveDocBtn" class="btn-secondary">
            ${icon('send', 'w-4 h-4')}
            <span>Update Archival Status</span>
          </button>
        </div>
      `
          : ''
      }

      ${
        canDelete
          ? `
        <div class="pt-5 border-t border-slate-200">
          <h4 class="text-xs font-semibold uppercase tracking-wide text-[#9F1239] mb-2">Remove Record</h4>
          <p class="text-xs text-slate-600 mb-3">Permanently delete this record from the Barangay Pugaan SK registry.</p>
          <button type="button" id="deleteDocBtn" class="btn-danger">
            ${icon('trash', 'w-4 h-4')}
            <span>Delete Record</span>
          </button>
        </div>
      `
          : ''
      }
    </div>
  `;
}

export function openNewDocumentModal({ documentTypes, requirements, onSaved }) {
  const defaultType = documentTypes[0]?.type_id || 'TYPE-RES';
  let selectedTypeId = defaultType;
  let attachmentsMap = new Map();

  function renderModal(container) {
    const typeReqs = requirements.filter((r) => r.type_id === selectedTypeId);
    const titleVal = container.querySelector('#newDocTitle')?.value || '';
    const refVal = container.querySelector('#newDocRef')?.value || '';
    const summaryVal = container.querySelector('#newDocSummary')?.value || '';
    const isPublicVal = container.querySelector('#newDocPublic')?.checked || false;

    container.innerHTML = `
      <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="font-display text-lg font-bold text-[#0B1F3A]">Log New Official SK Document</h3>
          <p class="text-xs text-slate-500 mt-0.5">Attach each mandatory category file to submit directly for review.</p>
        </div>
        <button type="button" id="closeModalBtn" class="btn-ghost p-1.5" aria-label="Close modal">
          ${icon('x', 'w-5 h-5')}
        </button>
      </div>

      <form id="newDocumentForm" class="flex-1 overflow-y-auto p-6 space-y-5">
        <div class="grid sm:grid-cols-2 gap-4">
          <div>
            <label for="newDocCategory" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">
              Document Category <span class="text-[#BE123C]">*</span>
            </label>
            <select id="newDocCategory" class="civic-select" required>
              ${documentTypes
                .map(
                  (t) =>
                    `<option value="${escapeHtml(t.type_id)}" ${t.type_id === selectedTypeId ? 'selected' : ''}>${escapeHtml(t.type_name)}</option>`
                )
                .join('')}
            </select>
          </div>
          <div>
            <label for="newDocRef" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">
              Reference / Resolution No.
            </label>
            <input id="newDocRef" type="text" value="${escapeHtml(refVal)}" placeholder="Auto-generated if blank" class="civic-input font-mono-tabular" />
          </div>
        </div>

        <div>
          <label for="newDocTitle" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">
            Official Document Title <span class="text-[#BE123C]">*</span>
          </label>
          <input id="newDocTitle" type="text" required minlength="3" value="${escapeHtml(titleVal)}" placeholder="e.g. SK Resolution No. 006-2026: Youth Sports Equipment Procurement" class="civic-input" />
        </div>

        <div>
          <label for="newDocSummary" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">
            Brief Description
          </label>
          <textarea id="newDocSummary" rows="2" placeholder="Concise purpose, scope, or fiscal allocation..." class="civic-textarea">${escapeHtml(summaryVal)}</textarea>
        </div>

        <!-- Dedicated Category-Specific Required File Upload Slots -->
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold uppercase tracking-wide text-slate-700">Required Supporting Files</span>
            <span id="slotCounter" class="font-mono-tabular text-xs text-slate-500"></span>
          </div>
          <div class="space-y-2.5">
            ${typeReqs
              .map((req) => {
                const att = attachmentsMap.get(req.req_id);
                return `
                <div class="p-3.5 rounded-md border ${att ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-[#F8FAFC]'} flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div class="min-w-0">
                    <p class="text-sm font-medium text-slate-900">
                      ${escapeHtml(req.requirement_name)}
                      ${req.is_mandatory ? '<span class="text-[#BE123C]">*</span>' : ''}
                    </p>
                    ${
                      att
                        ? `<p class="text-xs text-[#065F46] font-mono-tabular mt-0.5 flex items-center gap-1.5">${icon('check', 'w-3.5 h-3.5')} ${escapeHtml(att.file_name)} (${escapeHtml(att.file_size)})</p>`
                        : `<p class="text-xs text-slate-500 font-mono-tabular mt-0.5">Accepted: ${escapeHtml(req.accepted_formats)}</p>`
                    }
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <label class="btn-secondary text-xs py-1.5 px-3 cursor-pointer">
                      ${icon('upload', 'w-3.5 h-3.5')}
                      <span>${att ? 'Replace' : 'Attach File'}</span>
                      <input type="file" data-req-upload="${escapeHtml(req.req_id)}" class="sr-only" />
                    </label>
                    ${
                      att
                        ? `<button type="button" data-req-remove="${escapeHtml(req.req_id)}" class="btn-ghost text-xs text-[#BE123C]">Remove</button>`
                        : ''
                    }
                  </div>
                </div>
              `;
              })
              .join('')}
          </div>
        </div>

        <label class="flex items-center gap-2 text-xs text-slate-700">
          <input id="newDocPublic" type="checkbox" ${isPublicVal ? 'checked' : ''} class="rounded border-slate-300" />
          <span>Mark eligible for Public Transparency once approved</span>
        </label>

        <div class="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2.5">
          <button type="button" id="saveDraftDocBtn" class="btn-secondary">Save as Draft</button>
          <button type="submit" id="submitReviewDocBtn" class="btn-primary">Submit for Review</button>
        </div>
      </form>
    `;

    function updateSubmitState() {
      const titleOk = (container.querySelector('#newDocTitle')?.value || '').trim().length >= 3;
      const mandatoryReqs = typeReqs.filter((r) => r.is_mandatory);
      const metCount = mandatoryReqs.filter((r) => attachmentsMap.has(r.req_id)).length;
      const counter = container.querySelector('#slotCounter');
      if (counter) {
        counter.textContent = `${metCount}/${mandatoryReqs.length} mandatory attached`;
      }
      const submitBtn = container.querySelector('#submitReviewDocBtn');
      if (submitBtn) {
        submitBtn.disabled = !(titleOk && metCount === mandatoryReqs.length);
      }
    }

    updateSubmitState();

    container.querySelector('#closeModalBtn')?.addEventListener('click', closeAllOverlays);
    container.querySelector('#newDocTitle')?.addEventListener('input', updateSubmitState);
    container.querySelector('#newDocCategory')?.addEventListener('change', (e) => {
      selectedTypeId = e.target.value;
      attachmentsMap = new Map();
      renderModal(container);
    });

    container.querySelectorAll('[data-req-upload]').forEach((input) => {
      input.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reqId = input.getAttribute('data-req-upload');
        attachmentsMap.set(reqId, {
          req_id: reqId,
          file_name: file.name,
          file_size: formatFileSize(file.size),
        });
        renderModal(container);
      });
    });

    container.querySelectorAll('[data-req-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        attachmentsMap.delete(btn.getAttribute('data-req-remove'));
        renderModal(container);
      });
    });

    async function saveDoc(status) {
      const payload = {
        type_id: selectedTypeId,
        ref_no: container.querySelector('#newDocRef').value.trim(),
        title: container.querySelector('#newDocTitle').value.trim(),
        summary: container.querySelector('#newDocSummary').value.trim(),
        is_public: container.querySelector('#newDocPublic').checked,
        status,
        attachments: Array.from(attachmentsMap.values()),
      };
      if (payload.title.length < 3) {
        showToast('Document title must be at least 3 characters.', 'error');
        return;
      }
      try {
        await apiFetch('/api/documents', { method: 'POST', body: payload });
        closeAllOverlays();
        showToast(
          status === 'Under Review' ? 'Document submitted for review.' : 'Draft saved to registry.',
          'success'
        );
        if (onSaved) await onSaved();
      } catch (err) {
        showToast(err.message, 'error');
      }
    }

    container.querySelector('#saveDraftDocBtn')?.addEventListener('click', () => saveDoc('Draft'));
    container.querySelector('#newDocumentForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      saveDoc('Under Review');
    });
  }

  openModal('', renderModal);
}
