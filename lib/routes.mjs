import express from 'express';
import {
  createAuthMiddleware,
  hashPassword,
  signToken,
  toPublicUser,
  verifyPassword,
} from './auth.mjs';
import {
  getAllowedRoutesForRole,
  isValidRole,
  ROLE_PERMISSIONS,
  ROLES,
} from './rbac.mjs';
import {
  sanitizePlainText,
  sanitizeStudioHtml,
  sanitizeUsername,
} from './sanitize.mjs';
import { addAuditLog, applyBootstrapPassword } from './store.mjs';

const VALID_STATUSES = [
  'Draft',
  'Under Review',
  'Returned for Revision',
  'Approved',
  'Archived',
  'Submitted to DILG/LYDO',
];

function enrichDocument(store, doc) {
  const uploader = store.users.find((u) => u.user_id === doc.uploaded_by);
  const type = store.document_types.find((t) => t.type_id === doc.type_id);
  const docReviews = store.reviews
    .filter((r) => r.doc_id === doc.doc_id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const typeReqs = store.requirements.filter((r) => r.type_id === doc.type_id);
  const mandatoryReqs = typeReqs.filter((r) => r.is_mandatory);
  const attachedIds = new Set((doc.attachments || []).map((a) => a.req_id));
  const metCount = mandatoryReqs.filter((r) => attachedIds.has(r.req_id)).length;

  return {
    ...doc,
    type_name: type ? type.type_name : doc.type_id,
    audience: type ? type.audience : 'official',
    uploader_name: uploader ? uploader.full_name : 'Unknown User',
    uploader_role: uploader ? uploader.role : 'Citizen',
    mandatory_total: mandatoryReqs.length,
    mandatory_met: metCount,
    reviews: docReviews,
  };
}

export function createApiRouter(store) {
  const router = express.Router();
  const { requireAuth, requireRole } = createAuthMiddleware(store);

  // Health check
  router.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'sk-pugaan-dms' });
  });

  // First-run bootstrap status (returns role/username hints only, never passwords)
  router.get('/auth/bootstrap-status', (_req, res) => {
    res.status(200).json({
      needsAdminSetup: !store.bootstrapClaimed,
      seededAccounts: store.users.slice(0, 5).map((u) => ({
        username: u.username,
        full_name: u.full_name,
        role: u.role,
        title: u.title,
      })),
    });
  });

  // First-run role password claim (locked once claimed)
  router.post('/auth/bootstrap', (req, res) => {
    if (store.bootstrapClaimed) {
      return res.status(409).json({
        error: 'Initial workspace access has already been configured.',
        code: 'ALREADY_CONFIGURED',
      });
    }
    const adminPassword =
      typeof req.body?.admin_password === 'string'
        ? req.body.admin_password
        : typeof req.body?.password === 'string'
        ? req.body.password
        : '';
    const officerPassword =
      typeof req.body?.officer_password === 'string' && req.body.officer_password.length > 0
        ? req.body.officer_password
        : adminPassword;
    const citizenPassword =
      typeof req.body?.citizen_password === 'string' && req.body.citizen_password.length > 0
        ? req.body.citizen_password
        : adminPassword;

    if (
      adminPassword.length < 8 ||
      officerPassword.length < 8 ||
      citizenPassword.length < 8
    ) {
      return res.status(400).json({
        error: 'Each role password must be at least 8 characters long.',
        code: 'WEAK_PASSWORD',
      });
    }

    applyBootstrapPassword(store, {
      adminPassword,
      officerPassword,
      citizenPassword,
    });
    const admin = store.users.find((u) => u.role === ROLES.ADMIN && u.account_status === 'Active');
    addAuditLog(store, {
      actor: admin,
      action: 'ADMIN_BOOTSTRAP',
      target: 'AUTH',
      detail: 'Configured initial scrypt-hashed per-role access credentials for SK Pugaan DMS.',
    });
    const { token, exp } = signToken(admin);
    return res.status(200).json({
      token,
      exp,
      user: toPublicUser(admin),
      permissions: ROLE_PERMISSIONS[admin.role],
      routes: getAllowedRoutesForRole(admin.role),
    });
  });

  // Login
  router.post('/auth/login', (req, res) => {
    if (!store.bootstrapClaimed) {
      return res.status(409).json({
        error: 'Complete the first-run Admin setup before signing in.',
        code: 'SETUP_REQUIRED',
      });
    }
    const username = sanitizeUsername(req.body?.username);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }
    const user = store.users.find((u) => u.username === username);
    if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid username or password.', code: 'INVALID_CREDENTIALS' });
    }
    if (user.account_status !== 'Active') {
      return res.status(403).json({
        error: 'This account is currently suspended. Contact the SK System Administrator.',
        code: 'ACCOUNT_SUSPENDED',
      });
    }
    const { token, exp } = signToken(user);
    addAuditLog(store, {
      actor: user,
      action: 'LOGIN',
      target: user.username,
      detail: `${user.full_name} (${user.role}) signed in.`,
    });
    return res.status(200).json({
      token,
      exp,
      user: toPublicUser(user),
      permissions: ROLE_PERMISSIONS[user.role],
      routes: getAllowedRoutesForRole(user.role),
    });
  });

  // Citizen Self-Registration (strictly assigns Citizen role)
  router.post('/auth/register', (req, res) => {
    if (!store.bootstrapClaimed) {
      return res.status(409).json({
        error: 'Workspace setup must be completed by the Administrator first.',
        code: 'SETUP_REQUIRED',
      });
    }
    const fullName = sanitizePlainText(req.body?.full_name, 80);
    const username = sanitizeUsername(req.body?.username);
    const email = sanitizePlainText(req.body?.email, 120);
    const purok = sanitizePlainText(req.body?.purok, 40) || 'Barangay Pugaan';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    }
    if (username.length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 letters or numbers.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    if (store.users.some((u) => u.username === username)) {
      return res.status(409).json({ error: 'That username is already taken.' });
    }

    const newUser = {
      user_id: `USR-${String(store.counters.user++).padStart(3, '0')}`,
      full_name: fullName,
      username,
      role: ROLES.CITIZEN, // Always Citizen on public registration
      title: `KK Youth Member — ${purok}`,
      email: email || `${username}@youth.pugaan.ph`,
      account_status: 'Active',
      password_hash: hashPassword(password),
      created_at: new Date().toISOString(),
    };
    store.users.push(newUser);
    addAuditLog(store, {
      actor: newUser,
      action: 'CITIZEN_REGISTERED',
      target: newUser.user_id,
      detail: `Registered new Citizen account (${newUser.username}).`,
    });

    const { token, exp } = signToken(newUser);
    return res.status(201).json({
      token,
      exp,
      user: toPublicUser(newUser),
      permissions: ROLE_PERMISSIONS[newUser.role],
      routes: getAllowedRoutesForRole(newUser.role),
    });
  });

  // Logout (revokes current Bearer token)
  router.post('/auth/logout', requireAuth, (req, res) => {
    if (req.tokenJti) {
      store.revokedTokens.add(req.tokenJti);
    }
    addAuditLog(store, {
      actor: req.user,
      action: 'LOGOUT',
      target: req.user.username,
      detail: `${req.user.full_name} signed out.`,
    });
    return res.status(200).json({ ok: true });
  });

  // Current Session Profile
  router.get('/auth/me', requireAuth, (req, res) => {
    return res.status(200).json({
      user: req.user,
      permissions: ROLE_PERMISSIONS[req.user.role],
      routes: getAllowedRoutesForRole(req.user.role),
    });
  });

  // Dashboard Summary (strictly scoped by role)
  router.get('/dashboard', requireAuth, (req, res) => {
    if (req.user.role === ROLES.CITIZEN) {
      const ownDocs = store.documents
        .filter((d) => d.uploaded_by === req.user.user_id)
        .map((d) => enrichDocument(store, d));
      const publicResolutions = store.documents
        .filter((d) => d.is_public && ['Approved', 'Archived', 'Submitted to DILG/LYDO'].includes(d.status))
        .map((d) => enrichDocument(store, d));
      return res.status(200).json({
        role: ROLES.CITIZEN,
        metrics: {
          total_requests: ownDocs.length,
          under_review: ownDocs.filter((d) => d.status === 'Under Review').length,
          approved: ownDocs.filter((d) => ['Approved', 'Archived'].includes(d.status)).length,
          public_resolutions: publicResolutions.length,
        },
        my_requests: ownDocs.slice(0, 6),
        public_resolutions: publicResolutions.slice(0, 5),
      });
    }

    const allDocs = store.documents.map((d) => enrichDocument(store, d));
    const pendingReview = allDocs.filter((d) => d.status === 'Under Review');
    const returnedRevision = allDocs.filter((d) => d.status === 'Returned for Revision');
    const approvedReady = allDocs.filter((d) => d.status === 'Approved');
    const transmitted = allDocs.filter((d) => ['Archived', 'Submitted to DILG/LYDO'].includes(d.status));
    const citizenRequests = allDocs.filter((d) => d.type_id === 'TYPE-CIT');

    return res.status(200).json({
      role: req.user.role,
      metrics: {
        total_documents: allDocs.length,
        awaiting_review: pendingReview.length,
        needs_revision: returnedRevision.length,
        approved_or_archived: approvedReady.length + transmitted.length,
        citizen_requests: citizenRequests.length,
        active_users: req.user.role === ROLES.ADMIN
          ? store.users.filter((u) => u.account_status === 'Active').length
          : undefined,
      },
      priority_queue: [...pendingReview, ...returnedRevision].slice(0, 8),
      recent_documents: [...allDocs]
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .slice(0, 6),
    });
  });

  // List Documents (RBAC + Citizen ownership enforcement)
  router.get('/documents', requireAuth, (req, res) => {
    const scope = sanitizePlainText(req.query.scope, 20);
    const search = sanitizePlainText(req.query.search, 100).toLowerCase();
    const statusFilter = sanitizePlainText(req.query.status, 40);
    const typeFilter = sanitizePlainText(req.query.type_id, 30);

    let list = store.documents;

    if (req.user.role === ROLES.CITIZEN) {
      if (scope === 'public') {
        list = list.filter(
          (d) => d.is_public && ['Approved', 'Archived', 'Submitted to DILG/LYDO'].includes(d.status)
        );
      } else {
        list = list.filter((d) => d.uploaded_by === req.user.user_id);
      }
    } else if (scope === 'public') {
      list = list.filter(
        (d) => d.is_public && ['Approved', 'Archived', 'Submitted to DILG/LYDO'].includes(d.status)
      );
    } else if (scope === 'review') {
      list = list.filter((d) =>
        ['Under Review', 'Returned for Revision', 'Approved'].includes(d.status)
      );
    }

    if (statusFilter && statusFilter !== 'ALL') {
      list = list.filter((d) => d.status === statusFilter);
    }
    if (typeFilter && typeFilter !== 'ALL') {
      list = list.filter((d) => d.type_id === typeFilter);
    }

    let enriched = list.map((d) => enrichDocument(store, d));
    if (search) {
      enriched = enriched.filter(
        (d) =>
          d.title.toLowerCase().includes(search) ||
          d.ref_no.toLowerCase().includes(search) ||
          d.doc_id.toLowerCase().includes(search) ||
          d.uploader_name.toLowerCase().includes(search) ||
          d.type_name.toLowerCase().includes(search)
      );
    }

    enriched.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    return res.status(200).json({ documents: enriched });
  });

  // Single Document Details (strict Citizen ownership / public check)
  router.get('/documents/:id', requireAuth, (req, res) => {
    const doc = store.documents.find((d) => d.doc_id === req.params.id);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found.' });
    }
    if (req.user.role === ROLES.CITIZEN) {
      const isOwn = doc.uploaded_by === req.user.user_id;
      const isPublicApproved =
        doc.is_public && ['Approved', 'Archived', 'Submitted to DILG/LYDO'].includes(doc.status);
      if (!isOwn && !isPublicApproved) {
        return res.status(403).json({
          error: 'You are not authorized to inspect this document.',
          code: 'FORBIDDEN',
        });
      }
    }
    return res.status(200).json({ document: enrichDocument(store, doc) });
  });

  // Create Document / Citizen Request
  router.post('/documents', requireAuth, (req, res) => {
    const title = sanitizePlainText(req.body?.title, 180);
    const summary = sanitizePlainText(req.body?.summary, 1000);
    const fiscalYear = sanitizePlainText(req.body?.fiscal_year, 10) || '2026';
    let typeId = sanitizePlainText(req.body?.type_id, 24);
    let requestedStatus = sanitizePlainText(req.body?.status, 30) || 'Draft';
    let isPublic = Boolean(req.body?.is_public);

    if (title.length < 3) {
      return res.status(400).json({ error: 'Document title must be at least 3 characters.' });
    }

    if (req.user.role === ROLES.CITIZEN) {
      if (typeId && typeId !== 'TYPE-CIT') {
        return res.status(403).json({
          error: 'Citizens may only submit Youth Assistance or Certificate Requests.',
          code: 'FORBIDDEN',
        });
      }
      typeId = 'TYPE-CIT';
      requestedStatus = requestedStatus === 'Draft' ? 'Draft' : 'Under Review';
      isPublic = false;
    } else {
      if (!store.document_types.some((t) => t.type_id === typeId)) {
        return res.status(400).json({ error: 'Valid document category is required.' });
      }
      if (!['Draft', 'Under Review'].includes(requestedStatus)) {
        requestedStatus = 'Draft';
      }
    }

    const rawAttachments = Array.isArray(req.body?.attachments) ? req.body.attachments : [];
    const attachments = rawAttachments
      .filter((a) => a && typeof a.req_id === 'string' && typeof a.file_name === 'string')
      .map((a) => ({
        req_id: sanitizePlainText(a.req_id, 24),
        file_name: sanitizePlainText(a.file_name, 180),
        file_size: sanitizePlainText(a.file_size, 32) || 'Uploaded',
        uploaded_at: new Date().toISOString().slice(0, 10),
      }));

    if (requestedStatus === 'Under Review') {
      const mandatoryReqs = store.requirements.filter(
        (r) => r.type_id === typeId && r.is_mandatory
      );
      const attachedSet = new Set(attachments.map((a) => a.req_id));
      const missing = mandatoryReqs.filter((r) => !attachedSet.has(r.req_id));
      const hasStudioDraft = typeof req.body?.studio_html === 'string' && req.body.studio_html.trim().length > 20;
      if (missing.length > 0 && !hasStudioDraft) {
        return res.status(400).json({
          error: `Missing required attachments: ${missing.map((m) => m.requirement_name).join(', ')}`,
          code: 'MISSING_REQUIREMENTS',
        });
      }
    }

    const num = store.counters.doc++;
    const prefixMap = {
      'TYPE-RES': 'RES',
      'TYPE-ABYIP': 'ABYIP',
      'TYPE-FIN': 'FIN',
      'TYPE-MIN': 'MIN',
      'TYPE-PRJ': 'PRJ',
      'TYPE-COM': 'COM',
      'TYPE-CIT': 'CIT',
    };
    const refNo =
      sanitizePlainText(req.body?.ref_no, 40) ||
      `${prefixMap[typeId] || 'DOC'}-${fiscalYear}-${String(num).padStart(3, '0')}`;

    const now = new Date().toISOString();
    const doc = {
      doc_id: `SK-${fiscalYear}-${String(num).padStart(3, '0')}`,
      ref_no: refNo,
      title,
      type_id: typeId,
      fiscal_year: fiscalYear,
      status: requestedStatus,
      is_public: req.user.role === ROLES.CITIZEN ? false : isPublic,
      uploaded_by: req.user.user_id,
      assigned_reviewer: 'USR-002',
      summary,
      attachments,
      studio_html: sanitizeStudioHtml(req.body?.studio_html || ''),
      created_at: now,
      updated_at: now,
    };

    store.documents.unshift(doc);
    addAuditLog(store, {
      actor: req.user,
      action: requestedStatus === 'Under Review' ? 'DOC_SUBMITTED' : 'DOC_DRAFT_CREATED',
      target: doc.doc_id,
      detail: `${req.user.full_name} logged "${doc.title}" (${doc.status}).`,
    });

    return res.status(201).json({ document: enrichDocument(store, doc) });
  });

  // Update / Resubmit Document
  router.put('/documents/:id', requireAuth, (req, res) => {
    const doc = store.documents.find((d) => d.doc_id === req.params.id);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    if (req.user.role === ROLES.CITIZEN) {
      if (doc.uploaded_by !== req.user.user_id) {
        return res.status(403).json({ error: 'You may only update your own requests.', code: 'FORBIDDEN' });
      }
      if (!['Draft', 'Returned for Revision'].includes(doc.status)) {
        return res.status(400).json({ error: 'Only Draft or Returned requests can be edited.' });
      }
    }

    if (typeof req.body?.title === 'string' && req.body.title.trim().length >= 3) {
      doc.title = sanitizePlainText(req.body.title, 180);
    }
    if (typeof req.body?.summary === 'string') {
      doc.summary = sanitizePlainText(req.body.summary, 1000);
    }
    if (typeof req.body?.studio_html === 'string' && req.user.role !== ROLES.CITIZEN) {
      doc.studio_html = sanitizeStudioHtml(req.body.studio_html);
    }
    if (typeof req.body?.is_public === 'boolean' && req.user.role !== ROLES.CITIZEN) {
      doc.is_public = req.body.is_public;
    }
    if (Array.isArray(req.body?.attachments)) {
      doc.attachments = req.body.attachments
        .filter((a) => a && typeof a.req_id === 'string' && typeof a.file_name === 'string')
        .map((a) => ({
          req_id: sanitizePlainText(a.req_id, 24),
          file_name: sanitizePlainText(a.file_name, 180),
          file_size: sanitizePlainText(a.file_size, 32) || 'Uploaded',
          uploaded_at: new Date().toISOString().slice(0, 10),
        }));
    }
    if (typeof req.body?.status === 'string' && VALID_STATUSES.includes(req.body.status)) {
      if (req.user.role === ROLES.CITIZEN) {
        if (['Draft', 'Under Review'].includes(req.body.status)) {
          doc.status = req.body.status;
        }
      } else {
        doc.status = req.body.status;
      }
    }

    doc.updated_at = new Date().toISOString();
    addAuditLog(store, {
      actor: req.user,
      action: 'DOC_UPDATED',
      target: doc.doc_id,
      detail: `${req.user.full_name} updated "${doc.title}" (Status: ${doc.status}).`,
    });

    return res.status(200).json({ document: enrichDocument(store, doc) });
  });

  // Delete Document (Admin only, or Citizen deleting own Draft)
  router.delete('/documents/:id', requireAuth, (req, res) => {
    const idx = store.documents.findIndex((d) => d.doc_id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Document not found.' });
    }
    const doc = store.documents[idx];
    const citizenOwnDraft =
      req.user.role === ROLES.CITIZEN &&
      doc.uploaded_by === req.user.user_id &&
      doc.status === 'Draft';

    if (req.user.role !== ROLES.ADMIN && !citizenOwnDraft) {
      return res.status(403).json({
        error: 'Only System Administrators may delete submitted records.',
        code: 'FORBIDDEN',
      });
    }

    store.documents.splice(idx, 1);
    addAuditLog(store, {
      actor: req.user,
      action: 'DOC_DELETED',
      target: doc.doc_id,
      detail: `${req.user.full_name} removed "${doc.title}".`,
    });
    return res.status(200).json({ ok: true, deleted_id: doc.doc_id });
  });

  // Review Decision (Admin & Officer ONLY)
  router.post('/documents/:id/review', requireAuth, requireRole(ROLES.ADMIN, ROLES.OFFICER), (req, res) => {
    const doc = store.documents.find((d) => d.doc_id === req.params.id);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found.' });
    }
    const decision = sanitizePlainText(req.body?.decision, 40);
    const remarks = sanitizePlainText(req.body?.remarks, 800);

    if (!['Approved', 'Returned for Revision'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be Approved or Returned for Revision.' });
    }
    if (decision === 'Returned for Revision' && remarks.length < 5) {
      return res.status(400).json({
        error: 'Detailed revision remarks (at least 5 characters) are required when returning a document.',
      });
    }

    doc.status = decision;
    if (decision === 'Approved' && typeof req.body?.is_public === 'boolean') {
      doc.is_public = req.body.is_public;
    }
    doc.updated_at = new Date().toISOString();

    const review = {
      review_id: `REV-${String(store.counters.rev++).padStart(3, '0')}`,
      doc_id: doc.doc_id,
      reviewer_id: req.user.user_id,
      reviewer_name: req.user.full_name,
      decision,
      remarks: remarks || 'Reviewed and approved for official SK records.',
      created_at: doc.updated_at,
    };
    store.reviews.unshift(review);

    addAuditLog(store, {
      actor: req.user,
      action: decision === 'Approved' ? 'DOC_APPROVED' : 'DOC_REVISION_REQUESTED',
      target: doc.doc_id,
      detail: `${req.user.full_name} marked "${doc.title}" as ${decision}.`,
    });

    return res.status(200).json({ document: enrichDocument(store, doc), review });
  });

  // Wet-Signed Archival / DILG Transmittal (Admin & Officer ONLY)
  router.post('/documents/:id/archive', requireAuth, requireRole(ROLES.ADMIN, ROLES.OFFICER), (req, res) => {
    const doc = store.documents.find((d) => d.doc_id === req.params.id);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found.' });
    }
    const targetStatus =
      req.body?.status === 'Submitted to DILG/LYDO' ? 'Submitted to DILG/LYDO' : 'Archived';
    doc.status = targetStatus;
    if (typeof req.body?.is_public === 'boolean') {
      doc.is_public = req.body.is_public;
    }
    const wetSignFile = sanitizePlainText(req.body?.file_name, 160);
    if (wetSignFile) {
      doc.attachments.push({
        req_id: 'WET-SIGNED',
        file_name: wetSignFile,
        file_size: sanitizePlainText(req.body?.file_size, 32) || 'Signed Copy',
        uploaded_at: new Date().toISOString().slice(0, 10),
      });
    }
    doc.updated_at = new Date().toISOString();

    addAuditLog(store, {
      actor: req.user,
      action: 'DOC_ARCHIVED',
      target: doc.doc_id,
      detail: `${req.user.full_name} moved "${doc.title}" to ${targetStatus}.`,
    });

    return res.status(200).json({ document: enrichDocument(store, doc) });
  });

  // Compliance Checklists (Read: All authenticated; Manage: Admin ONLY)
  router.get('/checklists', requireAuth, (req, res) => {
    if (req.user.role === ROLES.CITIZEN) {
      return res.status(200).json({
        document_types: store.document_types.filter((t) => t.type_id === 'TYPE-CIT'),
        requirements: store.requirements.filter((r) => r.type_id === 'TYPE-CIT'),
      });
    }
    return res.status(200).json({
      document_types: store.document_types,
      requirements: store.requirements,
    });
  });

  router.post('/checklists', requireAuth, requireRole(ROLES.ADMIN), (req, res) => {
    const typeId = sanitizePlainText(req.body?.type_id, 24);
    const requirementName = sanitizePlainText(req.body?.requirement_name, 160);
    const acceptedFormats = sanitizePlainText(req.body?.accepted_formats, 60) || '.PDF, .DOCX';
    const isMandatory = req.body?.is_mandatory !== false;

    if (!store.document_types.some((t) => t.type_id === typeId)) {
      return res.status(400).json({ error: 'Valid document category is required.' });
    }
    if (requirementName.length < 3) {
      return res.status(400).json({ error: 'Requirement name must be at least 3 characters.' });
    }

    const reqItem = {
      req_id: `REQ-${String(store.counters.req++).padStart(2, '0')}`,
      type_id: typeId,
      requirement_name: requirementName,
      accepted_formats: acceptedFormats,
      is_mandatory: isMandatory,
    };
    store.requirements.push(reqItem);
    addAuditLog(store, {
      actor: req.user,
      action: 'CHECKLIST_ADDED',
      target: reqItem.req_id,
      detail: `Added requirement "${reqItem.requirement_name}" to ${typeId}.`,
    });
    return res.status(201).json({ requirement: reqItem });
  });

  router.delete('/checklists/:reqId', requireAuth, requireRole(ROLES.ADMIN), (req, res) => {
    const idx = store.requirements.findIndex((r) => r.req_id === req.params.reqId);
    if (idx === -1) {
      return res.status(404).json({ error: 'Checklist requirement not found.' });
    }
    const [removed] = store.requirements.splice(idx, 1);
    addAuditLog(store, {
      actor: req.user,
      action: 'CHECKLIST_REMOVED',
      target: removed.req_id,
      detail: `Removed requirement "${removed.requirement_name}".`,
    });
    return res.status(200).json({ ok: true, deleted_id: removed.req_id });
  });

  // Official Transmittal Logbook (Admin & Officer ONLY)
  router.get('/transmittal', requireAuth, requireRole(ROLES.ADMIN, ROLES.OFFICER), (_req, res) => {
    const records = store.documents
      .filter((d) => ['Approved', 'Archived', 'Submitted to DILG/LYDO'].includes(d.status))
      .map((d) => enrichDocument(store, d))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    return res.status(200).json({ records });
  });

  // User Management (Admin ONLY)
  router.get('/users', requireAuth, requireRole(ROLES.ADMIN), (_req, res) => {
    return res.status(200).json({
      users: store.users.map(toPublicUser),
    });
  });

  router.post('/users', requireAuth, requireRole(ROLES.ADMIN), (req, res) => {
    const fullName = sanitizePlainText(req.body?.full_name, 80);
    const username = sanitizeUsername(req.body?.username);
    const role = sanitizePlainText(req.body?.role, 20);
    const title = sanitizePlainText(req.body?.title, 80) || `${role} — SK Pugaan`;
    const email = sanitizePlainText(req.body?.email, 120) || `${username}@skpugaan.gov.ph`;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Full name is required.' });
    }
    if (username.length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters.' });
    }
    if (!isValidRole(role)) {
      return res.status(400).json({ error: 'Role must be Admin, Officer, or Citizen.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Temporary password must be at least 8 characters.' });
    }
    if (store.users.some((u) => u.username === username)) {
      return res.status(409).json({ error: 'Username already exists.' });
    }

    const user = {
      user_id: `USR-${String(store.counters.user++).padStart(3, '0')}`,
      full_name: fullName,
      username,
      role,
      title,
      email,
      account_status: 'Active',
      password_hash: hashPassword(password),
      created_at: new Date().toISOString(),
    };
    store.users.push(user);
    addAuditLog(store, {
      actor: req.user,
      action: 'USER_CREATED',
      target: user.user_id,
      detail: `Created account ${user.username} (${user.role}).`,
    });
    return res.status(201).json({ user: toPublicUser(user) });
  });

  router.patch('/users/:id', requireAuth, requireRole(ROLES.ADMIN), (req, res) => {
    const user = store.users.find((u) => u.user_id === req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    if (typeof req.body?.account_status === 'string') {
      const nextStatus = req.body.account_status === 'Suspended' ? 'Suspended' : 'Active';
      if (user.user_id === req.user.user_id && nextStatus === 'Suspended') {
        return res.status(400).json({ error: 'You cannot suspend your own active Admin account.' });
      }
      user.account_status = nextStatus;
    }

    if (typeof req.body?.role === 'string' && isValidRole(req.body.role)) {
      if (user.user_id === req.user.user_id && req.body.role !== ROLES.ADMIN) {
        return res.status(400).json({ error: 'You cannot demote your own active Admin account.' });
      }
      user.role = req.body.role;
    }

    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      user.title = sanitizePlainText(req.body.title, 80);
    }

    if (typeof req.body?.password === 'string' && req.body.password.length > 0) {
      if (req.body.password.length < 8) {
        return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      }
      user.password_hash = hashPassword(req.body.password);
    }

    addAuditLog(store, {
      actor: req.user,
      action: 'USER_UPDATED',
      target: user.user_id,
      detail: `Updated ${user.username}: role=${user.role}, status=${user.account_status}.`,
    });

    return res.status(200).json({ user: toPublicUser(user) });
  });

  // Audit Logs (Admin ONLY)
  router.get('/audit-logs', requireAuth, requireRole(ROLES.ADMIN), (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 250);
    return res.status(200).json({
      logs: store.audit_logs.slice(0, limit),
    });
  });

  // Unknown API route -> 404 JSON
  router.use((_req, res) => {
    return res.status(404).json({ error: 'API endpoint not found.' });
  });

  return router;
}
