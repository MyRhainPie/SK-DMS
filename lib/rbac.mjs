export const ROLES = Object.freeze({
  ADMIN: 'Admin',
  OFFICER: 'Officer',
  CITIZEN: 'Citizen',
});

export const VALID_ROLES = Object.freeze([ROLES.ADMIN, ROLES.OFFICER, ROLES.CITIZEN]);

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

export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.ADMIN]: Object.freeze([
    'dashboard:view',
    'documents:read_all',
    'documents:create',
    'documents:update_all',
    'documents:delete',
    'documents:review',
    'documents:archive',
    'studio:use',
    'checklists:read',
    'checklists:manage',
    'transmittal:read',
    'users:manage',
    'audit:read',
    'transparency:read',
  ]),
  [ROLES.OFFICER]: Object.freeze([
    'dashboard:view',
    'documents:read_all',
    'documents:create',
    'documents:update_all',
    'documents:review',
    'documents:archive',
    'studio:use',
    'checklists:read',
    'transmittal:read',
    'transparency:read',
  ]),
  [ROLES.CITIZEN]: Object.freeze([
    'dashboard:view',
    'requests:read_own',
    'requests:create_own',
    'requests:update_own',
    'transparency:read',
  ]),
});

export function isValidRole(role) {
  return VALID_ROLES.includes(role);
}

export function normalizeRoute(pathname) {
  if (!pathname || pathname === '/') return '/dashboard';
  const clean = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  return clean === '/' ? '/dashboard' : clean;
}

export function canAccessRoute(role, pathname) {
  const route = normalizeRoute(pathname);
  const allowed = ROUTE_ACCESS[route];
  if (!allowed) return false;
  if (allowed.includes('*')) return true;
  if (!role) return false;
  return allowed.includes(role);
}

export function hasPermission(role, permission) {
  const perms = ROLE_PERMISSIONS[role];
  return Array.isArray(perms) && perms.includes(permission);
}

export function getHomeRoute(role) {
  if (!role) return '/login';
  return '/dashboard';
}

export function getAllowedRoutesForRole(role) {
  return Object.entries(ROUTE_ACCESS)
    .filter(([, roles]) => roles.includes('*') || roles.includes(role))
    .map(([route]) => route);
}
