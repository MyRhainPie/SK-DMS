import {
  apiFetch,
  canAccessRoute,
  getNavGroupsForRole,
  getRoleBadgeClass,
  getSession,
  isAuthenticated,
  logoutSession,
  normalizePath,
  setUnauthorizedHandler,
} from './auth-guard.mjs';
import {
  getSidebarCollapsed,
  getTheme,
  initTheme,
  setSidebarCollapsed,
  toggleTheme,
} from './ui-preferences.mjs';
import {
  closeAllOverlays,
  escapeHtml,
  icon,
  initOverlayDismissal,
  showToast,
} from './ui-utils.mjs';
import { renderAuthView } from './views/auth-view.mjs';
import { renderDashboardView } from './views/dashboard-view.mjs';
import {
  openDocumentInspector,
  openNewDocumentModal,
  renderDocumentsView,
} from './views/documents-view.mjs';
import { renderReviewQueueView } from './views/review-view.mjs';
import { renderStudioView } from './views/studio-view.mjs';
import {
  openNewCitizenRequestModal,
  renderMyRequestsView,
  renderTransparencyView,
} from './views/citizen-view.mjs';
import {
  renderAuditLogsView,
  renderChecklistsView,
  renderTransmittalView,
  renderUsersView,
} from './views/admin-view.mjs';
import { renderUnauthorizedView } from './views/unauthorized-view.mjs';

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard',
  '/documents': 'Document Registry',
  '/review-queue': 'Review Queue',
  '/studio': 'Document Studio',
  '/checklists': 'Compliance Requirements',
  '/transmittal': 'Transmittal Logbook',
  '/my-requests': 'My Requests',
  '/transparency': 'Public Resolutions',
  '/users': 'User Accounts',
  '/audit-logs': 'Audit Logs',
};

let sidebarCollapsed = getSidebarCollapsed();
let mobileSidebarOpen = false;
let currentRoute = normalizePath(window.location.pathname);

function getAppRoot() {
  return document.getElementById('appRoot');
}

function renderThemeIcon(theme) {
  return theme === 'dark' ? icon('sun', 'w-4 h-4') : icon('moon', 'w-4 h-4');
}

function getThemeAriaLabel(theme) {
  return theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
}

export function navigate(targetPath, { replace = false } = {}) {
  const normalized = normalizePath(targetPath);
  mobileSidebarOpen = false;
  closeAllOverlays();
  if (replace) {
    window.history.replaceState({}, '', normalized);
  } else if (window.location.pathname !== normalized) {
    window.history.pushState({}, '', normalized);
  }
  currentRoute = normalized;
  renderApp();
}

async function handleLogout() {
  closeAllOverlays();
  await logoutSession();
  showToast('Signed out securely.', 'info');
  navigate('/login', { replace: true });
}

async function renderApp() {
  const root = getAppRoot();
  if (!root) return;

  const requestedRoute = normalizePath(window.location.pathname);
  currentRoute = requestedRoute;

  // Guest guard: unauthenticated users are always redirected to /login
  if (!isAuthenticated()) {
    if (requestedRoute !== '/login') {
      window.history.replaceState({}, '', '/login');
      currentRoute = '/login';
    }
    await renderAuthView(root, {
      onAuthenticated: () => {
        navigate('/dashboard', { replace: true });
      },
    });
    return;
  }

  // Authenticated user hitting /login -> redirect to /dashboard
  if (requestedRoute === '/login') {
    window.history.replaceState({}, '', '/dashboard');
    currentRoute = '/dashboard';
  }

  const { user } = getSession();
  const allowed = canAccessRoute(user.role, currentRoute);
  const navGroups = getNavGroupsForRole(user.role);
  const pageTitle = allowed ? ROUTE_TITLES[currentRoute] || 'SK Pugaan Registry' : 'Access Restricted';
  const currentTheme = getTheme();

  root.innerHTML = `
    <div class="min-h-[calc(100vh-3px)] flex bg-[#F6F8FB]">
      <!-- Mobile Slide-Over Drawer Backdrop -->
      <div
        id="mobileNavBackdrop"
        class="${mobileSidebarOpen ? '' : 'hidden'} fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-[1px] lg:hidden transition-opacity duration-200"
        aria-hidden="true"
      ></div>

      <!-- Collapsible Left Workspace Sidebar Shell (250ms ease-in-out slide) -->
      <div id="sidebarShell" class="workspace-sidebar-shell ${sidebarCollapsed ? 'is-collapsed' : ''}">
        <aside
          id="appSidebar"
          class="workspace-sidebar ${mobileSidebarOpen ? 'is-mobile-open' : ''}"
          aria-label="Primary navigation"
        >
          <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <button type="button" data-nav="/dashboard" class="flex items-center gap-3 text-left min-w-0">
              <div class="w-9 h-9 rounded-md bg-[#0B1F3A] text-white flex items-center justify-center shrink-0 border border-[#D99B16]/40">
                <svg viewBox="0 0 36 36" class="w-5 h-5" fill="none" aria-hidden="true">
                  <circle cx="18" cy="18" r="14" stroke="#F8FAFC" stroke-width="2"/>
                  <path d="M18 8 20.6 15h7.2l-5.8 4.2 2.2 7-6.2-4.4-6.2 4.4 2.2-7-5.8-4.2h7.2z" fill="#EAB308"/>
                </svg>
              </div>
              <div class="min-w-0">
                <p class="font-display text-sm font-bold text-[#0B1F3A] truncate">SK Pugaan DMS</p>
                <p class="text-[11px] text-slate-500 truncate">Barangay Pugaan · Iligan</p>
              </div>
            </button>
            <button type="button" id="closeMobileNavBtn" class="btn-ghost p-1 lg:hidden" aria-label="Close navigation menu">
              ${icon('x', 'w-5 h-5')}
            </button>
          </div>

          <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-5">
            ${navGroups
              .map(
                (group) => `
              <div>
                <p class="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  ${escapeHtml(group.group)}
                </p>
                <div class="space-y-1">
                  ${group.items
                    .map(
                      (item) => `
                    <button
                      type="button"
                      data-nav="${escapeHtml(item.path)}"
                      class="nav-link ${currentRoute === item.path ? 'is-active' : ''}"
                      aria-current="${currentRoute === item.path ? 'page' : 'false'}"
                    >
                      ${icon(item.icon, 'w-4 h-4 shrink-0')}
                      <span class="truncate">${escapeHtml(item.label)}</span>
                    </button>
                  `
                    )
                    .join('')}
                </div>
              </div>
            `
              )
              .join('')}
          </nav>

          <!-- Sidebar Profile Summary & Restrained Crimson Logout -->
          <div class="p-3.5 border-t border-slate-200 bg-[#F8FAFC]">
            <div class="flex items-center justify-between gap-2 mb-2.5">
              <div class="min-w-0">
                <p class="text-xs font-semibold text-slate-900 truncate">${escapeHtml(user.full_name)}</p>
                <p class="text-[11px] text-slate-500 truncate">${escapeHtml(user.title || user.username)}</p>
              </div>
              <span class="status-tag ${getRoleBadgeClass(user.role)}">${escapeHtml(user.role)}</span>
            </div>
            <button type="button" data-logout class="btn-logout w-full text-xs py-1.5">
              ${icon('logOut', 'w-3.5 h-3.5')}
              <span>Sign Out</span>
            </button>
          </div>
        </aside>
      </div>

      <!-- Main Column (expands smoothly when sidebar collapses) -->
      <div class="flex-1 min-w-0 flex flex-col">
        <!-- Persistent Sticky Top Bar -->
        <header class="sticky top-[3px] z-20 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button
              type="button"
              id="sidebarToggleBtn"
              class="icon-btn shrink-0"
              aria-label="Toggle workspace sidebar"
              aria-controls="appSidebar"
              aria-expanded="${!sidebarCollapsed}"
              title="Toggle workspace sidebar"
            >
              ${icon('panelLeft', 'w-4 h-4')}
            </button>
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-xs font-medium text-slate-400 hidden sm:inline">SK Pugaan</span>
              <span class="text-slate-300 hidden sm:inline">/</span>
              <h1 class="font-display text-sm sm:text-base font-bold text-[#0B1F3A] truncate">${escapeHtml(pageTitle)}</h1>
            </div>
          </div>

          <div class="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              id="themeToggleBtn"
              class="icon-btn"
              aria-label="${getThemeAriaLabel(currentTheme)}"
              title="${getThemeAriaLabel(currentTheme)}"
            >
              ${renderThemeIcon(currentTheme)}
            </button>
            <div class="hidden sm:flex items-center gap-2 text-right pl-1">
              <span class="text-xs font-semibold text-slate-800">${escapeHtml(user.full_name)}</span>
              <span class="status-tag ${getRoleBadgeClass(user.role)}">${escapeHtml(user.role)}</span>
            </div>
            <button type="button" data-logout id="headerLogoutBtn" class="btn-logout text-xs py-1.5 px-3">
              ${icon('logOut', 'w-3.5 h-3.5')}
              <span>Logout</span>
            </button>
          </div>
        </header>

        <!-- Primary View Viewport -->
        <main id="viewViewport" class="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8"></main>
      </div>
    </div>
  `;

  // Bind shell navigation & logout
  root.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.getAttribute('data-nav')));
  });
  root.querySelectorAll('[data-logout]').forEach((btn) => {
    btn.addEventListener('click', handleLogout);
  });

  // Bind responsive collapsible sidebar toggle (desktop slide-collapse + mobile drawer)
  const sidebarShell = root.querySelector('#sidebarShell');
  const appSidebar = root.querySelector('#appSidebar');
  const mobileBackdrop = root.querySelector('#mobileNavBackdrop');
  const sidebarToggleBtn = root.querySelector('#sidebarToggleBtn');

  const closeMobileNav = () => {
    mobileSidebarOpen = false;
    appSidebar?.classList.remove('is-mobile-open');
    mobileBackdrop?.classList.add('hidden');
    if (window.innerWidth < 1024) {
      sidebarToggleBtn?.setAttribute('aria-expanded', 'false');
    }
  };

  sidebarToggleBtn?.addEventListener('click', () => {
    if (window.innerWidth >= 1024) {
      sidebarCollapsed = !sidebarCollapsed;
      setSidebarCollapsed(sidebarCollapsed);
      sidebarShell?.classList.toggle('is-collapsed', sidebarCollapsed);
      sidebarToggleBtn.setAttribute('aria-expanded', String(!sidebarCollapsed));
    } else {
      mobileSidebarOpen = !mobileSidebarOpen;
      appSidebar?.classList.toggle('is-mobile-open', mobileSidebarOpen);
      mobileBackdrop?.classList.toggle('hidden', !mobileSidebarOpen);
      sidebarToggleBtn.setAttribute('aria-expanded', String(mobileSidebarOpen));
    }
  });

  root.querySelector('#closeMobileNavBtn')?.addEventListener('click', closeMobileNav);
  mobileBackdrop?.addEventListener('click', closeMobileNav);

  // Bind persistent Light / Dark theme toggle
  const themeToggleBtn = root.querySelector('#themeToggleBtn');
  themeToggleBtn?.addEventListener('click', () => {
    const nextTheme = toggleTheme();
    themeToggleBtn.innerHTML = renderThemeIcon(nextTheme);
    const label = getThemeAriaLabel(nextTheme);
    themeToggleBtn.setAttribute('aria-label', label);
    themeToggleBtn.setAttribute('title', label);
  });

  // Render active view inside viewport
  const viewport = root.querySelector('#viewViewport');
  if (!viewport) return;

  if (!allowed) {
    renderUnauthorizedView(viewport, { route: currentRoute, user, navigate });
    return;
  }

  const refreshView = () => renderApp();

  switch (currentRoute) {
    case '/dashboard':
      await renderDashboardView(viewport, {
        navigate,
        openInspector: (docId) => openDocumentInspector(docId, { onUpdated: refreshView }),
        openNewRequestModal: () => openNewCitizenRequestModal({ onSaved: refreshView }),
        openNewDocModal: async () => {
          const checkRes = await apiFetch('/api/checklists');
          openNewDocumentModal({
            documentTypes: (checkRes.document_types || []).filter((t) => t.audience === 'official'),
            requirements: checkRes.requirements || [],
            onSaved: refreshView,
          });
        },
      });
      break;
    case '/documents':
      await renderDocumentsView(viewport, { onMutated: () => {} });
      break;
    case '/review-queue':
      await renderReviewQueueView(viewport, { onMutated: () => {} });
      break;
    case '/studio':
      renderStudioView(viewport, { onMutated: () => {}, navigate });
      break;
    case '/my-requests':
      await renderMyRequestsView(viewport, { onMutated: () => {} });
      break;
    case '/transparency':
      await renderTransparencyView(viewport);
      break;
    case '/checklists':
      await renderChecklistsView(viewport);
      break;
    case '/transmittal':
      await renderTransmittalView(viewport);
      break;
    case '/users':
      await renderUsersView(viewport);
      break;
    case '/audit-logs':
      await renderAuditLogsView(viewport);
      break;
    default:
      renderUnauthorizedView(viewport, { route: currentRoute, user, navigate });
  }
}

// Initialize theme, overlay dismissal, and auth lifecycle handlers
initTheme();
initOverlayDismissal();
setUnauthorizedHandler(() => {
  showToast('Your session expired. Please sign in again.', 'info');
  navigate('/login', { replace: true });
});

window.addEventListener('popstate', () => {
  closeAllOverlays();
  renderApp();
});

// Expose a minimal test hook for route testing without exposing secrets
window.__skDmsNavigate = (path) => navigate(path);

renderApp();
