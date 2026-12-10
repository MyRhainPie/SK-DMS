// Decoupled Client Auth Guard & Role-Based Access Controller
// Session tokens are held strictly in JavaScript memory (never localStorage or sessionStorage).

export const ROLES = Object.freeze({
  ADMIN: 'Admin',
  OFFICER: 'Officer',
  CITIZEN: 'Citizen',
});

export const ROUTE_ACCESS = Object.freeze({
  '/login': ['*'],
  '/dashboard': [ROLES.ADMIN, ROLES.OFFICER, ROLES.CITIZEN],
  '/documents': [ROLES.ADMIN, ROLES.OFFICER],
  '/review-queue': [ROLES.ADMIN, ROLES.OFFICER],
  '/studio': [ROLES.ADMIN, ROLES.OFFICER],
  '/checklists': [ROLES.ADMIN, ROLES.OFFICER],
  '/transmittal': [ROLES.ADMIN, ROLES.OFFICER],
  '/my-requests': [ROLES.CITIZEN],
  '/transparency': [ROLES.CITIZEN, ROLES.OFFICER, ROLES.ADMIN],
  '/users': [ROLES.ADMIN],
  '/audit-logs': [ROLES.ADMIN],
});

const NAV_CATALOG = [
  { path: '/dashboard', label: 'Dashboard', icon: 'home', group: 'Workspace', roles: [ROLES.ADMIN, ROLES.OFFICER, ROLES.CITIZEN] },
  { path: '/documents', label: 'Document Registry', icon: 'folder', group: 'Workspace', roles: [ROLES.ADMIN, ROLES.OFFICER] },
  { path: '/review-queue', label: 'Review Queue', icon: 'checkSquare', group: 'Workspace', roles: [ROLES.ADMIN, ROLES.OFFICER] },
  { path: '/studio', label: 'Document Studio', icon: 'fileEdit', group: 'Workspace', roles: [ROLES.ADMIN, ROLES.OFFICER] },
  { path: '/my-requests', label: 'My Requests', icon: 'inbox', group: 'Youth Portal', roles: [ROLES.CITIZEN] },
  { path: '/transparency', label: 'Public Resolutions', icon: 'globe', group: 'Youth Portal', roles: [ROLES.CITIZEN, ROLES.OFFICER, ROLES.ADMIN] },
  { path: '/checklists', label: 'Requirements', icon: 'listChecks', group: 'Compliance', roles: [ROLES.ADMIN, ROLES.OFFICER] },
  { path: '/transmittal', label: 'Transmittal Log', icon: 'send', group: 'Compliance', roles: [ROLES.ADMIN, ROLES.OFFICER] },
  { path: '/users', label: 'User Accounts', icon: 'users', group: 'Administration', roles: [ROLES.ADMIN] },
  { path: '/audit-logs', label: 'Audit Logs', icon: 'shield', group: 'Administration', roles: [ROLES.ADMIN] },
];

let sessionState = {
  token: null,
  user: null,
  permissions: [],
  routes: [],
};

let onUnauthorizedCallback = null;

export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn;
}

export function getSession() {
  return sessionState;
}

export function isAuthenticated() {
  return Boolean(sessionState.token && sessionState.user);
}

export function setSession({ token, user, permissions = [], routes = [] }) {
  sessionState = {
    token,
    user,
    permissions: Array.isArray(permissions) ? permissions : [],
    routes: Array.isArray(routes) ? routes : [],
  };
}

export function clearSession() {
  sessionState = {
    token: null,
    user: null,
    permissions: [],
    routes: [],
  };
}

export function hasPermission(perm) {
  return sessionState.permissions.includes(perm);
}

export function normalizePath(pathname) {
  if (!pathname || pathname === '/') return '/dashboard';
  const clean = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  return clean === '/' ? '/dashboard' : clean;
}

export function canAccessRoute(role, pathname) {
  const route = normalizePath(pathname);
  const allowed = ROUTE_ACCESS[route];
  if (!allowed) return false;
  if (allowed.includes('*')) return true;
  if (!role) return false;
  return allowed.includes(role);
}

export function getNavGroupsForRole(role) {
  if (!role) return [];
  const items = NAV_CATALOG.filter((item) => item.roles.includes(role));
  const grouped = new Map();
  for (const item of items) {
    const groupName =
      item.path === '/transparency' && role !== ROLES.CITIZEN ? 'Compliance' : item.group;
    if (!grouped.has(groupName)) grouped.set(groupName, []);
    grouped.get(groupName).push(item);
  }
  return Array.from(grouped.entries()).map(([group, navItems]) => ({
    group,
    items: navItems,
  }));
}

export function getRoleBadgeClass(role) {
  if (role === ROLES.ADMIN) return 'role-tag-admin';
  if (role === ROLES.OFFICER) return 'role-tag-officer';
  return 'role-tag-citizen';
}

export async function apiFetch(path, options = {}) {
  const headers = {
    Accept: 'application/json',
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  if (sessionState.token && !options.skipAuth) {
    headers.Authorization = `Bearer ${sessionState.token}`;
  }

  const response = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (response.status === 401 && !options.skipAuth) {
    clearSession();
    if (typeof onUnauthorizedCallback === 'function') {
      onUnauthorizedCallback();
    }
  }

  if (!response.ok) {
    const err = new Error(data?.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.code = data?.code || 'HTTP_ERROR';
    err.data = data;
    throw err;
  }

  return data;
}

export async function logoutSession() {
  if (sessionState.token) {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local memory state even if token already expired
    }
  }
  clearSession();
}
