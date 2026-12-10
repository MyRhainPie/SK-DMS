import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server.js';
import { hashPassword, verifyPassword } from '../lib/auth.mjs';
import { canAccessRoute, ROLES } from '../lib/rbac.mjs';
import { sanitizeStudioHtml } from '../lib/sanitize.mjs';
import { parseSidebarCollapsed, resolveInitialTheme } from '../public/js/ui-preferences.mjs';

function startServer(options = {}) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(createApp(options));
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('Failed to bind ephemeral port'));
        return;
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${address.port}` });
    });
    server.on('error', reject);
  });
}

async function jsonReq(baseUrl, path, { method = 'GET', token, body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('scrypt password hashing verifies matching passwords and rejects mismatches', () => {
  const h1 = hashPassword('PugaanTest#2026');
  const h2 = hashPassword('PugaanTest#2026');
  assert.notEqual(h1, h2, 'each hash must use a unique random salt');
  assert.equal(verifyPassword('PugaanTest#2026', h1), true);
  assert.equal(verifyPassword('WrongPass#2026', h1), false);
});

test('sanitizeStudioHtml strips scripts, iframes, inline event handlers, and javascript URLs', () => {
  const dirty = `
    <h2>Official Header</h2>
    <script>alert('xss')</script>
    <iframe src="https://evil.example"></iframe>
    <p onclick="steal()">Resolution text</p>
    <a href="javascript:alert(1)">Link</a>
  `;
  const clean = sanitizeStudioHtml(dirty);
  assert.doesNotMatch(clean, /<script/i);
  assert.doesNotMatch(clean, /<iframe/i);
  assert.doesNotMatch(clean, /onclick/i);
  assert.doesNotMatch(clean, /javascript:/i);
  assert.match(clean, /Official Header/);
  assert.match(clean, /Resolution text/);
});

test('canAccessRoute enforces strict Admin, Officer, and Citizen route matrix', () => {
  assert.equal(canAccessRoute(ROLES.ADMIN, '/users'), true);
  assert.equal(canAccessRoute(ROLES.ADMIN, '/audit-logs'), true);
  assert.equal(canAccessRoute(ROLES.OFFICER, '/review-queue'), true);
  assert.equal(canAccessRoute(ROLES.OFFICER, '/studio'), true);
  assert.equal(canAccessRoute(ROLES.OFFICER, '/users'), false);
  assert.equal(canAccessRoute(ROLES.OFFICER, '/audit-logs'), false);
  assert.equal(canAccessRoute(ROLES.CITIZEN, '/my-requests'), true);
  assert.equal(canAccessRoute(ROLES.CITIZEN, '/transparency'), true);
  assert.equal(canAccessRoute(ROLES.CITIZEN, '/review-queue'), false);
  assert.equal(canAccessRoute(ROLES.CITIZEN, '/documents'), false);
  assert.equal(canAccessRoute(ROLES.CITIZEN, '/users'), false);
  assert.equal(canAccessRoute(null, '/dashboard'), false);
});

test('First-run bootstrap claims distinct per-role passwords once and locks subsequent claims with 409', async () => {
  const { server, baseUrl } = await startServer({ initialPassword: '' });
  try {
    const status1 = await jsonReq(baseUrl, '/api/auth/bootstrap-status');
    assert.equal(status1.status, 200);
    assert.equal(status1.data.needsAdminSetup, true);

    const claim1 = await jsonReq(baseUrl, '/api/auth/bootstrap', {
      method: 'POST',
      body: {
        admin_password: 'AdminRole#2026',
        officer_password: 'OfficerRole#2026',
        citizen_password: 'CitizenRole#2026',
      },
    });
    assert.equal(claim1.status, 200);
    assert.equal(claim1.data.user.role, 'Admin');
    assert.equal(claim1.data.user.username, 'borromeo');
    assert.ok(claim1.data.token);

    // Officer cannot log in with Admin password, succeeds with Officer password
    const badOfficer = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'delacruz', password: 'AdminRole#2026' },
    });
    assert.equal(badOfficer.status, 401);

    const okOfficer = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'delacruz', password: 'OfficerRole#2026' },
    });
    assert.equal(okOfficer.status, 200);
    assert.equal(okOfficer.data.user.role, 'Officer');

    // Citizen succeeds with Citizen password
    const okCitizen = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'msantos', password: 'CitizenRole#2026' },
    });
    assert.equal(okCitizen.status, 200);
    assert.equal(okCitizen.data.user.role, 'Citizen');

    const claim2 = await jsonReq(baseUrl, '/api/auth/bootstrap', {
      method: 'POST',
      body: { password: 'HijackAttempt#2026' },
    });
    assert.equal(claim2.status, 409);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Full RBAC API lifecycle: Admin, Officer, Citizen ownership isolation, and Logout revocation', async () => {
  const testPass = 'CivicSuiteTest#2026';
  const { server, baseUrl } = await startServer({ initialPassword: testPass });

  try {
    // 1. Unauthenticated access must fail with 401
    const guestDash = await jsonReq(baseUrl, '/api/dashboard');
    assert.equal(guestDash.status, 401);

    // 2. Admin login & full CRUD/Users/Audit access
    const adminLogin = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'borromeo', password: testPass },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, 'Admin');
    const adminToken = adminLogin.data.token;

    const usersRes = await jsonReq(baseUrl, '/api/users', { token: adminToken });
    assert.equal(usersRes.status, 200);
    assert.ok(usersRes.data.users.length >= 5);
    assert.equal(usersRes.data.users[0].password_hash, undefined, 'password hashes must never leak');

    const auditRes = await jsonReq(baseUrl, '/api/audit-logs', { token: adminToken });
    assert.equal(auditRes.status, 200);
    assert.ok(auditRes.data.logs.length >= 1);

    // 3. Officer login: can review & view transmittal, blocked (403) from Users, Audit Logs, Checklist mutation, Delete
    const officerLogin = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'delacruz', password: testPass },
    });
    assert.equal(officerLogin.status, 200);
    assert.equal(officerLogin.data.user.role, 'Officer');
    const officerToken = officerLogin.data.token;

    const officerUsers = await jsonReq(baseUrl, '/api/users', { token: officerToken });
    assert.equal(officerUsers.status, 403);

    const officerAudit = await jsonReq(baseUrl, '/api/audit-logs', { token: officerToken });
    assert.equal(officerAudit.status, 403);

    const officerChecklistAdd = await jsonReq(baseUrl, '/api/checklists', {
      method: 'POST',
      token: officerToken,
      body: { type_id: 'TYPE-RES', requirement_name: 'Unauthorized Edit' },
    });
    assert.equal(officerChecklistAdd.status, 403);

    const officerReview = await jsonReq(baseUrl, '/api/documents/SK-2026-002/review', {
      method: 'POST',
      token: officerToken,
      body: { decision: 'Approved', remarks: 'Liquidation verified.' },
    });
    assert.equal(officerReview.status, 200);
    assert.equal(officerReview.data.document.status, 'Approved');

    const officerDelete = await jsonReq(baseUrl, '/api/documents/SK-2026-002', {
      method: 'DELETE',
      token: officerToken,
    });
    assert.equal(officerDelete.status, 403);

    // 4. Citizen login: can ONLY see own requests + public resolutions; 403 on Carlos Mendoza's private request & internal docs
    const citizenLogin = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'msantos', password: testPass },
    });
    assert.equal(citizenLogin.status, 200);
    assert.equal(citizenLogin.data.user.role, 'Citizen');
    const citizenToken = citizenLogin.data.token;

    const myDocs = await jsonReq(baseUrl, '/api/documents', { token: citizenToken });
    assert.equal(myDocs.status, 200);
    assert.ok(myDocs.data.documents.every((d) => d.uploaded_by === 'USR-005'));

    // Cannot view Carlos Mendoza's private request (SK-2026-008)
    const otherCitizenDoc = await jsonReq(baseUrl, '/api/documents/SK-2026-008', {
      token: citizenToken,
    });
    assert.equal(otherCitizenDoc.status, 403);

    // Can view public approved resolution (SK-2026-001)
    const publicDoc = await jsonReq(baseUrl, '/api/documents/SK-2026-001', {
      token: citizenToken,
    });
    assert.equal(publicDoc.status, 200);

    // Cannot forge official SK Resolution
    const forgedOfficial = await jsonReq(baseUrl, '/api/documents', {
      method: 'POST',
      token: citizenToken,
      body: { type_id: 'TYPE-RES', title: 'Forged Resolution', status: 'Under Review' },
    });
    assert.equal(forgedOfficial.status, 403);

    // Can submit own youth request
    const citCreate = await jsonReq(baseUrl, '/api/documents', {
      method: 'POST',
      token: citizenToken,
      body: {
        type_id: 'TYPE-CIT',
        title: 'KK Youth Leadership Training Certificate',
        summary: 'Purok 3 attendee requesting completion certificate.',
        status: 'Under Review',
        attachments: [{ req_id: 'REQ-12', file_name: 'residency_id.pdf', file_size: '210 KB' }],
      },
    });
    assert.equal(citCreate.status, 201);
    assert.equal(citCreate.data.document.uploaded_by, 'USR-005');

    // Cannot review or access transmittal
    const citReview = await jsonReq(baseUrl, '/api/documents/SK-2026-005/review', {
      method: 'POST',
      token: citizenToken,
      body: { decision: 'Approved', remarks: 'Trying to approve' },
    });
    assert.equal(citReview.status, 403);

    // 5. Public registration ignores role spoofing and assigns Citizen
    const reg = await jsonReq(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        full_name: 'Ana Villanueva',
        username: 'avillanueva',
        role: 'Admin', // Must be ignored
        password: 'NewCitizen#2026',
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.role, 'Citizen');

    // 6. Logout revokes Bearer token immediately
    const logoutRes = await jsonReq(baseUrl, '/api/auth/logout', {
      method: 'POST',
      token: citizenToken,
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await jsonReq(baseUrl, '/api/auth/me', { token: citizenToken });
    assert.equal(afterLogout.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('UI preferences resolve system theme fallback, manual overrides, and sidebar persistence', () => {
  assert.equal(resolveInitialTheme(null, true), 'dark');
  assert.equal(resolveInitialTheme(null, false), 'light');
  assert.equal(resolveInitialTheme('dark', false), 'dark');
  assert.equal(resolveInitialTheme('light', true), 'light');
  assert.equal(resolveInitialTheme('invalid', true), 'dark');

  assert.equal(parseSidebarCollapsed('true'), true);
  assert.equal(parseSidebarCollapsed('false'), false);
  assert.equal(parseSidebarCollapsed(null), false);
});

