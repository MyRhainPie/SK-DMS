export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHtmlClient(html) {
  if (typeof html !== 'string') return '';
  const template = document.createElement('template');
  template.innerHTML = html;
  const blocked = template.content.querySelectorAll(
    'script, style, iframe, object, embed, form, input, textarea, button, link, meta, base'
  );
  blocked.forEach((node) => node.remove());

  const all = template.content.querySelectorAll('*');
  all.forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
      } else if (
        (name === 'href' || name === 'src' || name === 'xlink:href') &&
        (val.startsWith('javascript:') || val.startsWith('vbscript:') || val.startsWith('data:'))
      ) {
        el.removeAttribute(attr.name);
      }
    }
  });
  return template.innerHTML;
}

export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatFileSize(bytes) {
  if (!bytes || Number.isNaN(bytes)) return 'Attached';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function statusTagClass(status) {
  switch (status) {
    case 'Under Review':
      return 'status-tag status-review';
    case 'Returned for Revision':
      return 'status-tag status-revision';
    case 'Approved':
      return 'status-tag status-approved';
    case 'Archived':
    case 'Submitted to DILG/LYDO':
      return 'status-tag status-archived';
    case 'Suspended':
      return 'status-tag status-suspended';
    case 'Active':
      return 'status-tag status-approved';
    default:
      return 'status-tag status-draft';
  }
}

export function icon(name, className = 'w-4 h-4 shrink-0') {
  const paths = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-6h5v6"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    checkSquare: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m9 12 2 2 4-4"/>',
    fileEdit: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    listChecks: '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    logOut: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    alert: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    chevronDown: '<polyline points="6 9 12 15 18 9"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    panelLeft: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="${className}" aria-hidden="true">${paths[name] || ''}</svg>`;
}

export function showToast(message, variant = 'info') {
  const region = document.getElementById('toastRegion');
  if (!region) return;
  const el = document.createElement('div');
  const styles = {
    success: 'bg-[#0B1F3A] text-white border-[#1E3A5F]',
    error: 'bg-[#9F1239] text-white border-[#BE123C]',
    info: 'bg-slate-900 text-white border-slate-700',
  };
  el.className = `pointer-events-auto flex items-center justify-between gap-3 rounded-md border px-4 py-3 text-sm shadow-lg ${styles[variant] || styles.info}`;
  el.innerHTML = `<span>${escapeHtml(message)}</span>`;
  region.appendChild(el);
  window.setTimeout(() => {
    el.remove();
  }, 3800);
}

export function openModal(html, bindFn) {
  const backdrop = document.getElementById('modalBackdrop');
  const content = document.getElementById('modalContent');
  if (!backdrop || !content) return;
  content.innerHTML = html;
  backdrop.classList.remove('overlay-hidden');
  if (typeof bindFn === 'function') bindFn(content);
}

export function openDrawer(html, bindFn) {
  const backdrop = document.getElementById('drawerBackdrop');
  const panel = document.getElementById('drawerPanel');
  if (!backdrop || !panel) return;
  panel.innerHTML = html;
  backdrop.classList.remove('overlay-hidden');
  panel.classList.remove('overlay-hidden');
  if (typeof bindFn === 'function') bindFn(panel);
}

export function closeAllOverlays() {
  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalContent = document.getElementById('modalContent');
  const drawerBackdrop = document.getElementById('drawerBackdrop');
  const drawerPanel = document.getElementById('drawerPanel');
  if (modalBackdrop) modalBackdrop.classList.add('overlay-hidden');
  if (modalContent) modalContent.innerHTML = '';
  if (drawerBackdrop) drawerBackdrop.classList.add('overlay-hidden');
  if (drawerPanel) {
    drawerPanel.classList.add('overlay-hidden');
    drawerPanel.innerHTML = '';
  }
}

export function initOverlayDismissal() {
  const modalBackdrop = document.getElementById('modalBackdrop');
  const drawerBackdrop = document.getElementById('drawerBackdrop');

  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeAllOverlays();
    });
  }
  if (drawerBackdrop) {
    drawerBackdrop.addEventListener('click', () => closeAllOverlays());
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllOverlays();
  });
}

export function printHtmlSurface(html) {
  const surface = document.getElementById('activePrintSurface');
  if (!surface) return;
  surface.innerHTML = html;
  window.print();
}

export function renderDashboardSkeleton() {
  return `
    <div class="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div class="flex items-end justify-between gap-4">
        <div class="space-y-2">
          <div class="skeleton-block h-7 w-52 rounded-md"></div>
          <div class="skeleton-block h-4 w-80 max-w-full rounded-md"></div>
        </div>
        <div class="skeleton-block h-10 w-36 rounded-md hidden sm:block"></div>
      </div>
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        ${Array.from({ length: 4 })
          .map(
            () => `
          <div class="civic-card p-5 space-y-3">
            <div class="skeleton-block h-3.5 w-24 rounded"></div>
            <div class="skeleton-block h-7 w-14 rounded"></div>
          </div>
        `
          )
          .join('')}
      </div>
      <div class="civic-card overflow-hidden">
        <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div class="skeleton-block h-5 w-44 rounded"></div>
          <div class="skeleton-block h-4 w-24 rounded"></div>
        </div>
        <div class="divide-y divide-slate-100">
          ${Array.from({ length: 4 })
            .map(
              () => `
            <div class="px-6 py-4 flex items-center justify-between gap-4">
              <div class="space-y-2 flex-1">
                <div class="skeleton-block h-4 w-2/3 rounded"></div>
                <div class="skeleton-block h-3 w-1/3 rounded"></div>
              </div>
              <div class="skeleton-block h-6 w-24 rounded-full"></div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderTableSkeleton(rows = 5) {
  return `
    <div class="space-y-6" aria-busy="true" aria-label="Loading records">
      <div class="flex items-end justify-between gap-4">
        <div class="space-y-2">
          <div class="skeleton-block h-7 w-48 rounded-md"></div>
          <div class="skeleton-block h-4 w-72 max-w-full rounded-md"></div>
        </div>
        <div class="skeleton-block h-10 w-40 rounded-md hidden sm:block"></div>
      </div>
      <div class="civic-card overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-200 flex gap-3">
          <div class="skeleton-block h-9 flex-1 rounded-md"></div>
          <div class="skeleton-block h-9 w-36 rounded-md hidden sm:block"></div>
        </div>
        <div class="divide-y divide-slate-100">
          ${Array.from({ length: rows })
            .map(
              () => `
            <div class="px-5 py-4 flex items-center justify-between gap-6">
              <div class="skeleton-block h-4 w-24 rounded hidden sm:block"></div>
              <div class="space-y-2 flex-1">
                <div class="skeleton-block h-4 w-3/4 rounded"></div>
                <div class="skeleton-block h-3 w-1/2 rounded"></div>
              </div>
              <div class="skeleton-block h-6 w-24 rounded-full"></div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderCardsSkeleton(count = 4) {
  return `
    <div class="space-y-6" aria-busy="true" aria-label="Loading cards">
      <div class="space-y-2">
        <div class="skeleton-block h-7 w-56 rounded-md"></div>
        <div class="skeleton-block h-4 w-80 max-w-full rounded-md"></div>
      </div>
      <div class="grid md:grid-cols-2 gap-4">
        ${Array.from({ length: count })
          .map(
            () => `
          <div class="civic-card p-6 space-y-3">
            <div class="flex items-center justify-between">
              <div class="skeleton-block h-3.5 w-24 rounded"></div>
              <div class="skeleton-block h-5 w-20 rounded-full"></div>
            </div>
            <div class="skeleton-block h-5 w-5/6 rounded"></div>
            <div class="skeleton-block h-4 w-full rounded"></div>
            <div class="skeleton-block h-4 w-2/3 rounded"></div>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;
}

export function renderEmptyState({ iconName = 'folder', title, description, actionId = '', actionLabel = '' }) {
  return `
    <div class="civic-empty-state">
      <div class="civic-empty-icon">
        ${icon(iconName, 'w-5 h-5')}
      </div>
      <div class="space-y-1 max-w-sm">
        <p class="font-display text-sm font-semibold text-slate-900">${escapeHtml(title)}</p>
        ${description ? `<p class="text-xs text-slate-500 leading-relaxed">${escapeHtml(description)}</p>` : ''}
      </div>
      ${
        actionId && actionLabel
          ? `<button type="button" id="${escapeHtml(actionId)}" class="btn-primary text-xs mt-1">${icon('plus', 'w-3.5 h-3.5')}<span>${escapeHtml(actionLabel)}</span></button>`
          : ''
      }
    </div>
  `;
}

