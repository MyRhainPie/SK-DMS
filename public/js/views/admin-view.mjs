import { apiFetch, getRoleBadgeClass, getSession, ROLES } from '../auth-guard.mjs';
import {
  closeAllOverlays,
  escapeHtml,
  formatDate,
  formatDateTime,
  icon,
  openModal,
  printHtmlSurface,
  showToast,
  statusTagClass,
} from '../ui-utils.mjs';

export async function renderUsersView(container) {
  const { user: currentUser } = getSession();
  container.innerHTML = `<div class="py-12 text-center text-sm text-slate-500">Loading user directory...</div>`;

  let users = [];
  async function loadUsers() {
    const res = await apiFetch('/api/users');
    users = res.users || [];
    render();
  }

  function render() {
    container.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 class="font-display text-2xl font-bold text-[#0B1F3A]">User Account Management</h2>
            <p class="text-sm text-slate-600 mt-1">Manage Administrator, SK Officer, and Citizen access rights for Barangay Pugaan.</p>
          </div>
          <button type="button" id="addUserBtn" class="btn-primary">
            ${icon('plus', 'w-4 h-4')}
            <span>Add User Account</span>
          </button>
        </div>

        <div class="civic-card overflow-hidden">
          <div class="overflow-x-auto">
            <table class="civic-table">
              <thead>
                <tr>
                  <th>Name &amp; Designation</th>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th class="text-right">Access Control</th>
                </tr>
              </thead>
              <tbody>
                ${users
                  .map((u) => {
                    const isSelf = u.user_id === currentUser.user_id;
                    return `
                    <tr>
                      <td>
                        <p class="font-medium text-slate-900">${escapeHtml(u.full_name)}</p>
                        <p class="text-xs text-slate-500">${escapeHtml(u.title)} · ${escapeHtml(u.email)}</p>
                      </td>
                      <td class="font-mono-tabular text-xs text-slate-700">${escapeHtml(u.username)}</td>
                      <td>
                        ${
                          isSelf
                            ? `<span class="status-tag ${getRoleBadgeClass(u.role)}">${escapeHtml(u.role)}</span>`
                            : `
                          <select data-user-role="${escapeHtml(u.user_id)}" class="civic-select py-1 text-xs w-28" aria-label="Role for ${escapeHtml(u.username)}">
                            ${[ROLES.ADMIN, ROLES.OFFICER, ROLES.CITIZEN]
                              .map((r) => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${r}</option>`)
                              .join('')}
                          </select>
                        `
                        }
                      </td>
                      <td><span class="${statusTagClass(u.account_status)}">${escapeHtml(u.account_status)}</span></td>
                      <td class="text-right">
                        <div class="inline-flex items-center gap-2">
                          <button
                            type="button"
                            data-reset-pw="${escapeHtml(u.user_id)}"
                            data-reset-name="${escapeHtml(u.full_name)}"
                            data-reset-username="${escapeHtml(u.username)}"
                            class="btn-secondary text-xs py-1.5 px-2.5"
                          >
                            Set Password
                          </button>
                          ${
                            isSelf
                              ? ''
                              : `
                            <button
                              type="button"
                              data-toggle-status="${escapeHtml(u.user_id)}"
                              data-next-status="${u.account_status === 'Active' ? 'Suspended' : 'Active'}"
                              class="btn-secondary text-xs py-1.5 px-2.5"
                            >
                              ${u.account_status === 'Active' ? 'Suspend' : 'Reactivate'}
                            </button>
                          `
                          }
                        </div>
                      </td>
                    </tr>
                  `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#addUserBtn')?.addEventListener('click', () => {
      openCreateUserModal(loadUsers);
    });

    container.querySelectorAll('[data-reset-pw]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openResetPasswordModal({
          userId: btn.getAttribute('data-reset-pw'),
          fullName: btn.getAttribute('data-reset-name'),
          username: btn.getAttribute('data-reset-username'),
        });
      });
    });

    container.querySelectorAll('[data-user-role]').forEach((select) => {
      select.addEventListener('change', async (e) => {
        const id = select.getAttribute('data-user-role');
        try {
          await apiFetch(`/api/users/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: { role: e.target.value },
          });
          showToast('User role updated.', 'success');
          await loadUsers();
        } catch (err) {
          showToast(err.message, 'error');
          await loadUsers();
        }
      });
    });

    container.querySelectorAll('[data-toggle-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-toggle-status');
        const nextStatus = btn.getAttribute('data-next-status');
        try {
          await apiFetch(`/api/users/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: { account_status: nextStatus },
          });
          showToast(`Account marked as ${nextStatus}.`, 'success');
          await loadUsers();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  function openResetPasswordModal({ userId, fullName, username }) {
    openModal(
      `
        <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 class="font-display text-lg font-bold text-[#0B1F3A]">Set Account Password</h3>
            <p class="text-xs text-slate-500 mt-0.5">${escapeHtml(fullName)} (<span class="font-mono-tabular">${escapeHtml(username)}</span>)</p>
          </div>
          <button type="button" id="closeModalBtn" class="btn-ghost p-1.5" aria-label="Close modal">${icon('x', 'w-5 h-5')}</button>
        </div>
        <form id="resetPwForm" class="p-6 space-y-4">
          <div>
            <div class="flex items-center justify-between mb-1">
              <label for="resetPwInput" class="block text-xs font-semibold uppercase tracking-wide text-slate-700">New Password *</label>
              <button type="button" id="genSinglePwBtn" class="text-xs font-semibold text-[#16468A] hover:underline">Generate Strong</button>
            </div>
            <input id="resetPwInput" type="text" required minlength="8" class="civic-input font-mono-tabular" placeholder="Minimum 8 characters" />
          </div>
          <div class="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <button type="button" id="cancelResetBtn" class="btn-secondary">Cancel</button>
            <button type="submit" class="btn-primary">Save Password</button>
          </div>
        </form>
      `,
      (el) => {
        el.querySelector('#closeModalBtn')?.addEventListener('click', closeAllOverlays);
        el.querySelector('#cancelResetBtn')?.addEventListener('click', closeAllOverlays);
        el.querySelector('#genSinglePwBtn')?.addEventListener('click', () => {
          const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
          const bytes = new Uint8Array(8);
          window.crypto.getRandomValues(bytes);
          let a = '';
          let b = '';
          for (let i = 0; i < 4; i++) a += alphabet[bytes[i] % alphabet.length];
          for (let i = 4; i < 8; i++) b += alphabet[bytes[i] % alphabet.length];
          el.querySelector('#resetPwInput').value = `SK-${a}-${b}`;
        });
        el.querySelector('#resetPwForm')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          const password = el.querySelector('#resetPwInput').value;
          try {
            await apiFetch(`/api/users/${encodeURIComponent(userId)}`, {
              method: 'PATCH',
              body: { password },
            });
            closeAllOverlays();
            showToast(`Password updated for ${username}.`, 'success');
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }
    );
  }

  try {
    await loadUsers();
  } catch (err) {
    container.innerHTML = `<div class="civic-card p-6 text-sm text-[#9F1239]">${escapeHtml(err.message)}</div>`;
  }
}

function openCreateUserModal(onCreated) {
  openModal(
    `
      <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <h3 class="font-display text-lg font-bold text-[#0B1F3A]">Create User Account</h3>
        <button type="button" id="closeModalBtn" class="btn-ghost p-1.5" aria-label="Close modal">${icon('x', 'w-5 h-5')}</button>
      </div>
      <form id="createUserForm" class="p-6 space-y-4">
        <div class="grid sm:grid-cols-2 gap-4">
          <div>
            <label for="cuFullName" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">Full Name *</label>
            <input id="cuFullName" type="text" required minlength="2" class="civic-input" placeholder="Hon. Reyes" />
          </div>
          <div>
            <label for="cuUsername" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">Username *</label>
            <input id="cuUsername" type="text" required minlength="3" class="civic-input font-mono-tabular" placeholder="reyes" />
          </div>
        </div>
        <div class="grid sm:grid-cols-2 gap-4">
          <div>
            <label for="cuRole" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">Role *</label>
            <select id="cuRole" class="civic-select">
              <option value="Officer">Officer</option>
              <option value="Admin">Admin</option>
              <option value="Citizen">Citizen</option>
            </select>
          </div>
          <div>
            <label for="cuTitle" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">Designation</label>
            <input id="cuTitle" type="text" class="civic-input" placeholder="SK Kagawad" />
          </div>
        </div>
        <div>
          <label for="cuPassword" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">Initial Password *</label>
          <input id="cuPassword" type="password" required minlength="8" class="civic-input" placeholder="Minimum 8 characters" />
        </div>
        <div class="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
          <button type="button" id="cancelUserBtn" class="btn-secondary">Cancel</button>
          <button type="submit" class="btn-primary">Create Account</button>
        </div>
      </form>
    `,
    (el) => {
      el.querySelector('#closeModalBtn')?.addEventListener('click', closeAllOverlays);
      el.querySelector('#cancelUserBtn')?.addEventListener('click', closeAllOverlays);
      el.querySelector('#createUserForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await apiFetch('/api/users', {
            method: 'POST',
            body: {
              full_name: el.querySelector('#cuFullName').value.trim(),
              username: el.querySelector('#cuUsername').value.trim(),
              role: el.querySelector('#cuRole').value,
              title: el.querySelector('#cuTitle').value.trim(),
              password: el.querySelector('#cuPassword').value,
            },
          });
          closeAllOverlays();
          showToast('New user account created.', 'success');
          if (onCreated) await onCreated();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

export async function renderChecklistsView(container) {
  const { user } = getSession();
  const isAdmin = user.role === ROLES.ADMIN;

  container.innerHTML = `<div class="py-12 text-center text-sm text-slate-500">Loading compliance checklists...</div>`;

  let types = [];
  let requirements = [];

  async function loadData() {
    const res = await apiFetch('/api/checklists');
    types = res.document_types || [];
    requirements = res.requirements || [];
    render();
  }

  function render() {
    container.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 class="font-display text-2xl font-bold text-[#0B1F3A]">Compliance Requirements</h2>
            <p class="text-sm text-slate-600 mt-1">
              ${
                isAdmin
                  ? 'Configure mandatory attachments required per document category before submission.'
                  : 'Standardized DILG/LYDO supporting file requirements per document category (read-only).'
              }
            </p>
          </div>
          ${
            isAdmin
              ? `<button type="button" id="addReqBtn" class="btn-primary">${icon('plus', 'w-4 h-4')}<span>Add Requirement</span></button>`
              : ''
          }
        </div>

        <div class="space-y-3">
          ${types
            .map((t, idx) => {
              const items = requirements.filter((r) => r.type_id === t.type_id);
              return `
              <details class="civic-card civic-accordion overflow-hidden" ${idx < 2 ? 'open' : ''}>
                <summary class="px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50">
                  <div>
                    <h3 class="font-display text-base font-bold text-[#0B1F3A]">${escapeHtml(t.type_name)}</h3>
                    <p class="text-xs text-slate-500 mt-0.5">${escapeHtml(t.description)}</p>
                  </div>
                  <div class="flex items-center gap-3 shrink-0">
                    <span class="font-mono-tabular text-xs font-medium text-slate-600">${items.length} required</span>
                    ${icon('chevronDown', 'w-4 h-4 text-slate-400')}
                  </div>
                </summary>
                <div class="border-t border-slate-200 divide-y divide-slate-100">
                  ${
                    items.length === 0
                      ? `<p class="px-5 py-4 text-sm text-slate-500">No mandatory attachments defined.</p>`
                      : items
                          .map(
                            (r) => `
                        <div class="px-5 py-3 flex items-center justify-between gap-4">
                          <div>
                            <p class="text-sm font-medium text-slate-900">${escapeHtml(r.requirement_name)}</p>
                            <p class="text-xs font-mono-tabular text-slate-500">${escapeHtml(r.req_id)} · Formats: ${escapeHtml(r.accepted_formats)}</p>
                          </div>
                          ${
                            isAdmin
                              ? `<button type="button" data-del-req="${escapeHtml(r.req_id)}" class="btn-ghost text-xs text-[#BE123C]">Remove</button>`
                              : `<span class="text-xs font-medium text-slate-500">Mandatory</span>`
                          }
                        </div>
                      `
                          )
                          .join('')
                  }
                </div>
              </details>
            `;
            })
            .join('')}
        </div>
      </div>
    `;

    container.querySelector('#addReqBtn')?.addEventListener('click', () => {
      openModal(
        `
          <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 class="font-display text-lg font-bold text-[#0B1F3A]">Add Compliance Requirement</h3>
            <button type="button" id="closeModalBtn" class="btn-ghost p-1.5" aria-label="Close modal">${icon('x', 'w-5 h-5')}</button>
          </div>
          <form id="addReqForm" class="p-6 space-y-4">
            <div>
              <label for="arType" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">Document Category</label>
              <select id="arType" class="civic-select">
                ${types.map((t) => `<option value="${escapeHtml(t.type_id)}">${escapeHtml(t.type_name)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label for="arName" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">Requirement Title *</label>
              <input id="arName" type="text" required minlength="3" class="civic-input" placeholder="e.g. Barangay Treasurer Certification of Funds" />
            </div>
            <div>
              <label for="arFormats" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">Accepted Formats</label>
              <input id="arFormats" type="text" value=".PDF, .JPG, .PNG" class="civic-input font-mono-tabular" />
            </div>
            <div class="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
              <button type="button" id="cancelReqBtn" class="btn-secondary">Cancel</button>
              <button type="submit" class="btn-primary">Add Requirement</button>
            </div>
          </form>
        `,
        (el) => {
          el.querySelector('#closeModalBtn')?.addEventListener('click', closeAllOverlays);
          el.querySelector('#cancelReqBtn')?.addEventListener('click', closeAllOverlays);
          el.querySelector('#addReqForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
              await apiFetch('/api/checklists', {
                method: 'POST',
                body: {
                  type_id: el.querySelector('#arType').value,
                  requirement_name: el.querySelector('#arName').value.trim(),
                  accepted_formats: el.querySelector('#arFormats').value.trim(),
                },
              });
              closeAllOverlays();
              showToast('Checklist requirement added.', 'success');
              await loadData();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }
      );
    });

    container.querySelectorAll('[data-del-req]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const reqId = btn.getAttribute('data-del-req');
        try {
          await apiFetch(`/api/checklists/${encodeURIComponent(reqId)}`, { method: 'DELETE' });
          showToast('Requirement removed.', 'success');
          await loadData();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  try {
    await loadData();
  } catch (err) {
    container.innerHTML = `<div class="civic-card p-6 text-sm text-[#9F1239]">${escapeHtml(err.message)}</div>`;
  }
}

export async function renderAuditLogsView(container) {
  container.innerHTML = `<div class="py-12 text-center text-sm text-slate-500">Loading system audit trail...</div>`;

  try {
    const res = await apiFetch('/api/audit-logs?limit=150');
    const logs = res.logs || [];

    container.innerHTML = `
      <div class="space-y-5">
        <div>
          <h2 class="font-display text-2xl font-bold text-[#0B1F3A]">System Audit Logs</h2>
          <p class="text-sm text-slate-600 mt-1">Immutable record of authentication, document reviews, and administrative actions.</p>
        </div>

        <div class="civic-card overflow-hidden">
          <div class="overflow-x-auto">
            <table class="civic-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Actor</th>
                  <th>Event</th>
                  <th>Target</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                ${logs
                  .map(
                    (log) => `
                  <tr>
                    <td class="font-mono-tabular text-xs text-slate-600 whitespace-nowrap">${formatDateTime(log.created_at)}</td>
                    <td class="whitespace-nowrap">
                      <span class="text-sm font-medium text-slate-900">${escapeHtml(log.actor_name)}</span>
                      <span class="text-xs text-slate-500 ml-1">(${escapeHtml(log.actor_role)})</span>
                    </td>
                    <td class="font-mono-tabular text-xs font-semibold text-[#0B1F3A] whitespace-nowrap">${escapeHtml(log.action)}</td>
                    <td class="font-mono-tabular text-xs text-slate-600 whitespace-nowrap">${escapeHtml(log.target)}</td>
                    <td class="text-sm text-slate-700">${escapeHtml(log.detail)}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div class="civic-card p-6 text-sm text-[#9F1239]">${escapeHtml(err.message)}</div>`;
  }
}

export async function renderTransmittalView(container) {
  container.innerHTML = `<div class="py-12 text-center text-sm text-slate-500">Loading official transmittal log...</div>`;

  try {
    const res = await apiFetch('/api/transmittal');
    const records = res.records || [];

    container.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 class="font-display text-2xl font-bold text-[#0B1F3A]">Official Transmittal Logbook</h2>
            <p class="text-sm text-slate-600 mt-1">Cleared SK Barangay Pugaan records for DILG, LYDO, and Barangay Council transmittal.</p>
          </div>
          <div class="flex items-center gap-2.5">
            <button type="button" id="exportCsvBtn" class="btn-secondary">
              ${icon('download', 'w-4 h-4')}
              <span>Export CSV</span>
            </button>
            <button type="button" id="printLogBtn" class="btn-primary">
              ${icon('printer', 'w-4 h-4')}
              <span>Print Sheet</span>
            </button>
          </div>
        </div>

        <div class="civic-card overflow-hidden">
          ${
            records.length === 0
              ? `<div class="p-10 text-center text-sm text-slate-500">No approved or archived records available yet.</div>`
              : `
            <div class="overflow-x-auto">
              <table class="civic-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Document Title</th>
                    <th>Category</th>
                    <th>Prepared By</th>
                    <th>Status</th>
                    <th>Date Cleared</th>
                  </tr>
                </thead>
                <tbody>
                  ${records
                    .map(
                      (r) => `
                    <tr>
                      <td class="font-mono-tabular text-xs font-medium text-slate-700 whitespace-nowrap">${escapeHtml(r.ref_no)}</td>
                      <td class="font-medium text-slate-900">${escapeHtml(r.title)}</td>
                      <td class="text-sm text-slate-600 whitespace-nowrap">${escapeHtml(r.type_name)}</td>
                      <td class="text-sm text-slate-700 whitespace-nowrap">${escapeHtml(r.uploader_name)}</td>
                      <td><span class="${statusTagClass(r.status)}">${escapeHtml(r.status)}</span></td>
                      <td class="font-mono-tabular text-xs text-slate-600 whitespace-nowrap">${formatDate(r.updated_at)}</td>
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

    container.querySelector('#exportCsvBtn')?.addEventListener('click', () => {
      const headers = ['Ref No', 'Doc ID', 'Title', 'Category', 'Prepared By', 'Status', 'Updated'];
      const rows = records.map((r) =>
        [r.ref_no, r.doc_id, r.title, r.type_name, r.uploader_name, r.status, formatDate(r.updated_at)]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',')
      );
      const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'SK_Pugaan_Transmittal_Logbook.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Transmittal CSV downloaded.', 'success');
    });

    container.querySelector('#printLogBtn')?.addEventListener('click', () => {
      const tableHtml = `
        <div class="studio-paper">
          <div style="text-align:center;border-bottom:2px solid #0B1F3A;padding-bottom:10px;margin-bottom:16px;">
            <p style="margin:0;font-size:11px;">REPUBLIC OF THE PHILIPPINES · CITY OF ILIGAN · BARANGAY PUGAAN</p>
            <h2 style="margin:4px 0 0;font-size:16px;">OFFICIAL SK DOCUMENT TRANSMITTAL LOGBOOK</h2>
          </div>
          <table>
            <thead>
              <tr><th>Ref No.</th><th>Document Title</th><th>Category</th><th>Status</th><th>Date</th></tr>
            </thead>
            <tbody>
              ${records
                .map(
                  (r) =>
                    `<tr><td>${escapeHtml(r.ref_no)}</td><td>${escapeHtml(r.title)}</td><td>${escapeHtml(r.type_name)}</td><td>${escapeHtml(r.status)}</td><td>${formatDate(r.updated_at)}</td></tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
      printHtmlSurface(tableHtml);
    });
  } catch (err) {
    container.innerHTML = `<div class="civic-card p-6 text-sm text-[#9F1239]">${escapeHtml(err.message)}</div>`;
  }
}
