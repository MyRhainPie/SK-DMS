import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROLE_PERMISSIONS,
  authorizeRoleAction,
  computeDocumentCompleteness,
  enforceCompletenessGatekeeper,
  validateSubmissionReadiness,
  transitionWorkflowState
} from '../public/dms-core.mjs';

const sampleReqs = [
  { requirement_id: 'R1', document_type_id: 'DT-RES', requirement_name: 'Session Attendance Sheet', is_mandatory: true },
  { requirement_id: 'R2', document_type_id: 'DT-RES', requirement_name: 'Minutes of Session', is_mandatory: true },
  { requirement_id: 'R3', document_type_id: 'DT-RES', requirement_name: 'Signed Resolution Draft', is_mandatory: true },
  { requirement_id: 'R4', document_type_id: 'DT-RES', requirement_name: 'Optional Annex Photo', is_mandatory: false }
];

test('computeDocumentCompleteness calculates mandatory percentage accurately', () => {
  const partialAttachments = [
    { document_id: 'D1', requirement_id: 'R1', file_name: 'attendance.pdf' },
    { document_id: 'D1', requirement_id: 'R2', file_name: 'minutes.pdf' }
  ];
  const res1 = computeDocumentCompleteness('DT-RES', sampleReqs, partialAttachments, 'D1');
  assert.equal(res1.mandatoryTotal, 3);
  assert.equal(res1.mandatorySatisfied, 2);
  assert.equal(res1.isMandatoryComplete, false);
  assert.equal(res1.percentage, 67);

  const fullAttachments = [
    ...partialAttachments,
    { document_id: 'D1', requirement_id: 'R3', file_name: 'draft.pdf' }
  ];
  const res2 = computeDocumentCompleteness('DT-RES', sampleReqs, fullAttachments, 'D1');
  assert.equal(res2.mandatorySatisfied, 3);
  assert.equal(res2.isMandatoryComplete, true);
  assert.equal(res2.percentage, 100);
});

test('enforceCompletenessGatekeeper blocks For Review when mandatory files are missing', () => {
  const gated = enforceCompletenessGatekeeper('For Review', false);
  assert.equal(gated.allowedStatus, 'Draft');
  assert.equal(gated.gated, true);

  const allowed = enforceCompletenessGatekeeper('For Review', true);
  assert.equal(allowed.allowedStatus, 'For Review');
  assert.equal(allowed.gated, false);
});

test('transitionWorkflowState enforces revision remarks, version increments, physical signature attestation, and wet-signed archival', () => {
  const doc = {
    document_id: 'DOC-2026-005',
    ref_no: 'SK-PROP-2026-005',
    status: 'For Review',
    current_version: 1,
    uploaded_by: 'USR-OFF'
  };

  assert.throws(() => {
    transitionWorkflowState(doc, 'REQUEST_REVISION', { remarks: '   ', role: 'SKReviewer' });
  }, /Revision remarks are mandatory/);

  // SKTreasurer must be blocked from approving or requesting revisions
  assert.throws(() => {
    transitionWorkflowState(doc, 'APPROVE', { role: 'SKTreasurer' });
  }, /Only SK Reviewer/);

  // SKReviewer must be blocked from uploading revised preparer files
  assert.throws(() => {
    transitionWorkflowState(doc, 'UPLOAD_REVISION', { role: 'SKReviewer' });
  }, /Separation of Duties/);

  const revResult = transitionWorkflowState(doc, 'REQUEST_REVISION', {
    remarks: 'Attach CENRO Iligan bamboo site endorsement.',
    reviewer_id: 'USR-CHAIR',
    role: 'SKReviewer'
  });
  assert.equal(revResult.nextStatus, 'For Revision');
  assert.equal(revResult.reviewEntry.review_status, 'For Revision');

  const uploadRev = transitionWorkflowState(
    { ...doc, status: revResult.nextStatus, current_version: 1 },
    'UPLOAD_REVISION',
    { remarks: 'Added CENRO endorsement scan.', role: 'SKOfficer' }
  );
  assert.equal(uploadRev.nextStatus, 'For Review');
  assert.equal(uploadRev.nextVersion, 2);
  assert.equal(uploadRev.versionEntry.version_number, '2.0');

  const approved = transitionWorkflowState(
    { ...doc, status: 'For Review', current_version: 2 },
    'APPROVE',
    { remarks: 'Complete and verified.', role: 'SKReviewer' }
  );
  assert.equal(approved.nextStatus, 'Approved');

  const sigConfirmed = transitionWorkflowState(
    { ...doc, status: 'Approved', current_version: 2 },
    'CONFIRM_PHYSICAL_SIGNATURE',
    { role: 'SKReviewer' }
  );
  assert.equal(sigConfirmed.physicalSignatureConfirmed, true);

  assert.throws(() => {
    transitionWorkflowState({ ...doc, status: 'Draft' }, 'ARCHIVE_SIGNED', { signed_file: 'signed.pdf', role: 'SKTreasurer' });
  }, /must be Approved/);

  const archived = transitionWorkflowState(
    { ...doc, status: 'Approved', current_version: 2 },
    'ARCHIVE_SIGNED',
    { signed_file: 'SK-PROP-2026-005_WetSigned.pdf', role: 'SKTreasurer' }
  );
  assert.equal(archived.nextStatus, 'Archived');
  assert.equal(archived.signedCopyFile, 'SK-PROP-2026-005_WetSigned.pdf');
});

test('Unified 4-Role RBAC hierarchy enforces strict Separation of Duties and Base User inheritance', () => {
  // All 4 roles inherit Base User attributes and read-only search/tracking/notifications
  for (const roleKey of ['SKTreasurer', 'SKOfficer', 'SKReviewer', 'SystemAdmin']) {
    const actor = ROLE_PERMISSIONS[roleKey];
    assert.ok(actor.user_id);
    assert.ok(actor.full_name);
    assert.ok(actor.username);
    assert.equal(actor.role, roleKey);
    assert.equal(actor.account_status, 'Active');
    assert.equal(actor.canLogin, true);
    assert.equal(actor.canVerifyAccountStatus, true);
    assert.equal(actor.canViewNotifications, true);
    assert.equal(actor.canSearchAndRetrieve, true);
    assert.equal(actor.canTrackStatus, true);
  }

  // Verify updated officer names across all 4 roles
  assert.equal(ROLE_PERMISSIONS.SKTreasurer.full_name, 'Hon. Paco');
  assert.equal(ROLE_PERMISSIONS.SKOfficer.full_name, 'Hon. Sumo');
  assert.equal(ROLE_PERMISSIONS.SKReviewer.full_name, 'Hon. Dela Cruz');
  assert.equal(ROLE_PERMISSIONS.SystemAdmin.full_name, 'Hon. Borromeo');

  // SKTreasurer & SKOfficer: Full Preparer lifecycle, NO review/approval or admin checklists
  for (const preparerRole of ['SKTreasurer', 'SKOfficer']) {
    const p = ROLE_PERMISSIONS[preparerRole];
    assert.equal(p.canCreate, true);
    assert.equal(p.canEditDraft, true);
    assert.equal(p.canSubmitForReview, true);
    assert.equal(p.canUploadRevision, true);
    assert.equal(p.canUploadSignedCopy, true);
    assert.equal(p.canReviewApprove, false);
    assert.equal(p.canConfirmPhysicalSignature, false);
    assert.equal(p.canManageChecklists, false);
    assert.equal(p.canDelete, false);
  }

  // SKReviewer: Exclusive ReviewManagement access, NO draft upload/revision upload/admin checklists
  const reviewer = ROLE_PERMISSIONS.SKReviewer;
  assert.equal(reviewer.canReviewApprove, true);
  assert.equal(reviewer.canConfirmPhysicalSignature, true);
  assert.equal(reviewer.canCreate, false);
  assert.equal(reviewer.canEditDraft, false);
  assert.equal(reviewer.canSubmitForReview, false);
  assert.equal(reviewer.canUploadRevision, false);
  assert.equal(reviewer.canUploadSignedCopy, false);
  assert.equal(reviewer.canManageChecklists, false);
  assert.equal(reviewer.canDelete, false);

  // SystemAdmin: Exclusive checklist & user governance, NO preparer uploads or review approvals
  const admin = ROLE_PERMISSIONS.SystemAdmin;
  assert.equal(admin.canManageChecklists, true);
  assert.equal(admin.canManageUsers, true);
  assert.equal(admin.canDelete, true);
  assert.equal(admin.canCreate, false);
  assert.equal(admin.canUploadRevision, false);
  assert.equal(admin.canReviewApprove, false);

  // Verify authorizeRoleAction helper
  assert.equal(authorizeRoleAction('SKTreasurer', 'APPROVE').allowed, false);
  assert.equal(authorizeRoleAction('SKOfficer', 'REQUEST_REVISION').allowed, false);
  assert.equal(authorizeRoleAction('SKReviewer', 'CREATE_SUBMISSION').allowed, false);
  assert.equal(authorizeRoleAction('SKReviewer', 'UPLOAD_REVISION').allowed, false);
  assert.equal(authorizeRoleAction('SKReviewer', 'APPROVE').allowed, true);
  assert.equal(authorizeRoleAction('SKReviewer', 'CONFIRM_PHYSICAL_SIGNATURE').allowed, true);
  assert.equal(authorizeRoleAction('SystemAdmin', 'MANAGE_CHECKLISTS').allowed, true);
});

test('validateSubmissionReadiness requires all required text fields AND all mandatory upload slots for review submission while keeping Draft always enabled', () => {
  const validFields = {
    ref_no: 'SK-RES-2026-009',
    title: 'Youth Literacy Caravan Resolution',
    committee: 'Education',
    fiscal_year: '2026',
    date_submitted: '2026-11-26',
    author_name: 'Hon. Sumo (SKOfficer)',
    description: 'Authorizes the youth literacy caravan across Barangay Pugaan.'
  };

  // Missing files, valid text fields -> Draft allowed, Submit blocked
  const missingFilesRes = validateSubmissionReadiness({
    fields: validFields,
    requirements: sampleReqs,
    attachedFiles: {
      R1: { file_name: 'attendance.pdf', file_size: '240 KB' }
    }
  });
  assert.equal(missingFilesRes.allTextFieldsValid, true);
  assert.equal(missingFilesRes.allMandatoryFilesAttached, false);
  assert.equal(missingFilesRes.canSubmitForReview, false);
  assert.equal(missingFilesRes.canSaveAsDraft, true);
  assert.deepEqual(missingFilesRes.missingFiles, ['R2', 'R3']);

  // All mandatory files attached, missing title -> Draft allowed, Submit blocked
  const missingTitleRes = validateSubmissionReadiness({
    fields: { ...validFields, title: '   ' },
    requirements: sampleReqs,
    attachedFiles: {
      R1: { file_name: 'attendance.pdf', file_size: '240 KB' },
      R2: { file_name: 'minutes.pdf', file_size: '310 KB' },
      R3: { file_name: 'draft.docx', file_size: '185 KB' }
    }
  });
  assert.equal(missingTitleRes.allTextFieldsValid, false);
  assert.equal(missingTitleRes.allMandatoryFilesAttached, true);
  assert.equal(missingTitleRes.canSubmitForReview, false);
  assert.equal(missingTitleRes.canSaveAsDraft, true);
  assert.deepEqual(missingTitleRes.missingFields, ['title']);

  // All required text fields AND all mandatory files attached (optional R4 omitted) -> Submit enabled!
  const readyRes = validateSubmissionReadiness({
    fields: validFields,
    requirements: sampleReqs,
    attachedFiles: {
      R1: { file_name: 'attendance.pdf', file_size: '240 KB' },
      R2: { file_name: 'minutes.pdf', file_size: '310 KB' },
      R3: { file_name: 'draft.docx', file_size: '185 KB' }
    }
  });
  assert.equal(readyRes.allTextFieldsValid, true);
  assert.equal(readyRes.allMandatoryFilesAttached, true);
  assert.equal(readyRes.canSubmitForReview, true);
  assert.equal(readyRes.attachedMandatoryCount, 3);
  assert.equal(readyRes.mandatoryTotal, 3);
  assert.equal(readyRes.percentage, 100);
});


