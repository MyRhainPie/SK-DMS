// Pure relational state, RBAC hierarchy & compliance engine for SK Barangay Pugaan DMS
// Shared between unit tests and the browser application

export const ROLE_PERMISSIONS = {
  SKTreasurer: {
    user_id: 'USR-TREAS',
    username: 'paco',
    full_name: 'Hon. Paco',
    role: 'SKTreasurer',
    account_status: 'Active',
    label: 'SK Treasurer (Preparer)',
    actorGroup: 'Preparer — Financial & Budget Specialist',
    domainFocus: ['DT-FIN', 'DT-ABYIP', 'DT-RES'],
    domainFocusLabel: 'Financial/Liquidation Reports, ABYIP, and Budget Resolutions',
    // Base User capabilities (inherited by all 4 roles)
    canLogin: true,
    canVerifyAccountStatus: true,
    canViewNotifications: true,
    canSearchAndRetrieve: true,
    canTrackStatus: true,
    // Preparer lifecycle capabilities (Step 1-4 & Step 6-8)
    canCreate: true,
    canEditDraft: true,
    canSubmitForReview: true,
    canUploadRevision: true,
    canUploadSignedCopy: true,
    // ReviewManagement capabilities (Strictly false for Preparers)
    canReviewApprove: false,
    canConfirmPhysicalSignature: false,
    // SystemAdmin capabilities
    canManageChecklists: false,
    canManageUsers: false,
    canDelete: false,
    methods: [
      'selectDocumentType()',
      'getRequirements()',
      'uploadDocument()',
      'checkCompleteness()',
      'submitForReview()',
      'uploadRevisedDocuments()',
      'resubmitForReview()',
      'uploadFinalSignedCopy()'
    ]
  },
  SKOfficer: {
    user_id: 'USR-OFF',
    username: 'sumo',
    full_name: 'Hon. Sumo',
    role: 'SKOfficer',
    account_status: 'Active',
    label: 'SK Officer (Preparer)',
    actorGroup: 'Preparer — Secretary / Kagawad Record Handler',
    domainFocus: ['DT-RES', 'DT-MIN', 'DT-CBYDP', 'DT-PROP', 'DT-COMM'],
    domainFocusLabel: 'SK Resolutions, Minutes, CBYDP, Project Proposals & Communications',
    // Base User capabilities
    canLogin: true,
    canVerifyAccountStatus: true,
    canViewNotifications: true,
    canSearchAndRetrieve: true,
    canTrackStatus: true,
    // Preparer lifecycle capabilities (Step 1-4 & Step 6-8)
    canCreate: true,
    canEditDraft: true,
    canSubmitForReview: true,
    canUploadRevision: true,
    canUploadSignedCopy: true,
    // ReviewManagement capabilities (Strictly false for Preparers)
    canReviewApprove: false,
    canConfirmPhysicalSignature: false,
    // SystemAdmin capabilities
    canManageChecklists: false,
    canManageUsers: false,
    canDelete: false,
    methods: [
      'selectDocumentType()',
      'getRequirements()',
      'uploadDocument()',
      'checkCompleteness()',
      'submitForReview()',
      'uploadRevisedDocuments()',
      'resubmitForReview()',
      'uploadFinalSignedCopy()'
    ]
  },
  SKReviewer: {
    user_id: 'USR-CHAIR',
    username: 'delacruz',
    full_name: 'Hon. Dela Cruz',
    role: 'SKReviewer',
    account_status: 'Active',
    label: 'SK Reviewer / Chairperson',
    actorGroup: 'Approving Officer — SK Chairperson',
    domainFocus: ['ALL'],
    domainFocusLabel: 'Council-Wide Review, Revision Requests, Approval & Physical Signature Attestation',
    // Base User capabilities (Upgraded full repository read/search/track access)
    canLogin: true,
    canVerifyAccountStatus: true,
    canViewNotifications: true,
    canSearchAndRetrieve: true,
    canTrackStatus: true,
    // Preparer lifecycle capabilities (Strictly false: Separation of Duties)
    canCreate: false,
    canEditDraft: false,
    canSubmitForReview: false,
    canUploadRevision: false,
    canUploadSignedCopy: false,
    // Exclusive ReviewManagement controller capabilities
    canReviewApprove: true,
    canConfirmPhysicalSignature: true,
    // SystemAdmin capabilities
    canManageChecklists: false,
    canManageUsers: false,
    canDelete: false,
    methods: [
      'openSubmission()',
      'reviewDocuments()',
      'requestRevision(documentID, remarks)',
      'approveDocument(documentID)',
      'confirmPhysicalSignature(documentID)'
    ]
  },
  SystemAdmin: {
    user_id: 'USR-ADMIN',
    username: 'borromeo',
    full_name: 'Hon. Borromeo',
    role: 'SystemAdmin',
    account_status: 'Active',
    label: 'System Administrator',
    actorGroup: 'System Administrator — Level 0 DFD & Class Entity',
    domainFocus: ['ADMIN'],
    domainFocusLabel: 'Checklist Schema Configuration, User Account Management & Repository Governance',
    // Base User capabilities
    canLogin: true,
    canVerifyAccountStatus: true,
    canViewNotifications: true,
    canSearchAndRetrieve: true,
    canTrackStatus: true,
    // Preparer lifecycle capabilities (Strictly false: Separation of Duties)
    canCreate: false,
    canEditDraft: false,
    canSubmitForReview: false,
    canUploadRevision: false,
    canUploadSignedCopy: false,
    // ReviewManagement capabilities (Strictly false: Exclusive to SKReviewer)
    canReviewApprove: false,
    canConfirmPhysicalSignature: false,
    // Exclusive SystemAdmin capabilities
    canManageChecklists: true,
    canManageUsers: true,
    canDelete: true,
    methods: [
      'manageDocumentTypes()',
      'manageRequirements()',
      'manageUsers()',
      'deleteDocumentRecord()'
    ]
  }
};

export function authorizeRoleAction(role, action) {
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) {
    return { allowed: false, reason: `Unknown role: ${role}` };
  }

  switch (action) {
    case 'SEARCH_AND_RETRIEVE':
    case 'TRACK_STATUS':
    case 'VIEW_NOTIFICATIONS':
      return { allowed: Boolean(perms.canSearchAndRetrieve), reason: null };
    case 'CREATE_SUBMISSION':
    case 'EDIT_DRAFT':
    case 'SUBMIT_FOR_REVIEW':
      return perms.canCreate
        ? { allowed: true, reason: null }
        : {
            allowed: false,
            reason: `Separation of Duties: ${perms.label} cannot upload initial drafts or modify preparer files.`
          };
    case 'UPLOAD_REVISION':
      return perms.canUploadRevision
        ? { allowed: true, reason: null }
        : {
            allowed: false,
            reason: `Separation of Duties: Only Preparers (SK Treasurer / SK Officer) can upload revised document versions.`
          };
    case 'APPROVE':
    case 'REQUEST_REVISION':
      return perms.canReviewApprove
        ? { allowed: true, reason: null }
        : {
            allowed: false,
            reason: `Access Denied: Only SK Reviewer / Chairperson can approve submissions or request revisions.`
          };
    case 'CONFIRM_PHYSICAL_SIGNATURE':
      return perms.canConfirmPhysicalSignature
        ? { allowed: true, reason: null }
        : {
            allowed: false,
            reason: `Access Denied: Only SK Reviewer / Chairperson can confirm physical wet signature execution.`
          };
    case 'ARCHIVE_SIGNED':
      return perms.canUploadSignedCopy
        ? { allowed: true, reason: null }
        : {
            allowed: false,
            reason: `Access Denied: Only Preparers (SK Treasurer / SK Officer) can upload the final wet-signed PDF scan for archival.`
          };
    case 'MANAGE_CHECKLISTS':
    case 'MANAGE_USERS':
    case 'DELETE_RECORD':
      return perms.canManageChecklists
        ? { allowed: true, reason: null }
        : {
            allowed: false,
            reason: `Access Denied: Only System Administrator can modify requirement checklists, user accounts, or delete records.`
          };
    default:
      return { allowed: false, reason: `Unrecognized RBAC action: ${action}` };
  }
}

export function computeDocumentCompleteness(docTypeId, requirementsList, docRequirementsList, documentId) {
  const typeReqs = requirementsList.filter(r => r.document_type_id === docTypeId);
  const mandatoryReqs = typeReqs.filter(r => r.is_mandatory);
  const attachedForDoc = docRequirementsList.filter(
    dr => dr.document_id === documentId && dr.file_name && dr.file_name.trim().length > 0
  );

  const attachedReqIds = new Set(attachedForDoc.map(dr => dr.requirement_id));
  const mandatorySatisfied = mandatoryReqs.filter(r => attachedReqIds.has(r.requirement_id)).length;
  const totalSatisfied = typeReqs.filter(r => attachedReqIds.has(r.requirement_id)).length;

  const isMandatoryComplete = mandatorySatisfied >= mandatoryReqs.length;
  const percentage = mandatoryReqs.length === 0
    ? 100
    : Math.round((mandatorySatisfied / mandatoryReqs.length) * 100);

  return {
    mandatoryTotal: mandatoryReqs.length,
    mandatorySatisfied,
    totalReqs: typeReqs.length,
    totalSatisfied,
    isMandatoryComplete,
    percentage
  };
}

export function enforceCompletenessGatekeeper(requestedStatus, isMandatoryComplete) {
  if (!isMandatoryComplete && requestedStatus !== 'Draft') {
    return {
      allowedStatus: 'Draft',
      gated: true,
      reason: 'Mandatory DILG/LYDO requirements are incomplete. Saved as Draft.'
    };
  }
  return {
    allowedStatus: requestedStatus,
    gated: false,
    reason: null
  };
}

export function validateSubmissionReadiness({ fields = {}, requirements = [], attachedFiles = {} }) {
  const requiredFieldKeys = [
    'ref_no',
    'title',
    'committee',
    'fiscal_year',
    'date_submitted',
    'author_name',
    'description'
  ];

  const missingFields = requiredFieldKeys.filter((key) => {
    const val = fields[key];
    return val === undefined || val === null || String(val).trim().length === 0;
  });

  const mandatoryReqs = requirements.filter((r) => r.is_mandatory);
  const missingFiles = mandatoryReqs.filter((r) => {
    const att = attachedFiles[r.requirement_id];
    return !(att && typeof att.file_name === 'string' && att.file_name.trim().length > 0);
  });

  const allTextFieldsValid = missingFields.length === 0;
  const allMandatoryFilesAttached = missingFiles.length === 0;
  const attachedMandatoryCount = mandatoryReqs.length - missingFiles.length;
  const percentage = mandatoryReqs.length === 0
    ? 100
    : Math.round((attachedMandatoryCount / mandatoryReqs.length) * 100);

  return {
    allTextFieldsValid,
    allMandatoryFilesAttached,
    canSubmitForReview: allTextFieldsValid && allMandatoryFilesAttached,
    canSaveAsDraft: true,
    missingFields,
    missingFiles: missingFiles.map((r) => r.requirement_id),
    mandatoryTotal: mandatoryReqs.length,
    attachedMandatoryCount,
    percentage
  };
}

export function transitionWorkflowState(doc, action, payload = {}) {
  const currentVersion = Number(doc.current_version || 1);

  if (payload.role) {
    const auth = authorizeRoleAction(payload.role, action);
    if (!auth.allowed) {
      throw new Error(auth.reason);
    }
  }

  if (action === 'REQUEST_REVISION') {
    const remarks = (payload.remarks || '').trim();
    if (!remarks) {
      throw new Error('Revision remarks are mandatory when requesting a revision.');
    }
    return {
      nextStatus: 'For Revision',
      nextVersion: currentVersion,
      reviewEntry: {
        review_id: `REV-${Date.now()}`,
        document_id: doc.document_id,
        reviewer_id: payload.reviewer_id || 'USR-CHAIR',
        review_status: 'For Revision',
        remarks,
        review_date: payload.date || '2026-11-17'
      }
    };
  }

  if (action === 'UPLOAD_REVISION') {
    const nextVersion = currentVersion + 1;
    return {
      nextStatus: 'For Review',
      nextVersion,
      versionEntry: {
        version_id: `VER-${Date.now()}`,
        document_id: doc.document_id,
        version_number: `${nextVersion}.0`,
        file_path: payload.file_path || `${doc.ref_no}_v${nextVersion}.pdf`,
        file_size: payload.file_size || '1.15 MB',
        revision_remarks: payload.remarks || `Uploaded revised v${nextVersion}.0 addressing reviewer remarks.`,
        uploaded_by: payload.uploaded_by || doc.uploaded_by,
        uploaded_at: payload.date || '2026-11-17'
      }
    };
  }

  if (action === 'APPROVE') {
    return {
      nextStatus: 'Approved',
      nextVersion: currentVersion,
      reviewEntry: {
        review_id: `REV-${Date.now()}`,
        document_id: doc.document_id,
        reviewer_id: payload.reviewer_id || 'USR-CHAIR',
        review_status: 'Approved',
        remarks: (payload.remarks || '').trim() || 'Verified compliant with DILG/LYDO requirements. Approved for physical wet signature.',
        review_date: payload.date || '2026-11-17'
      }
    };
  }

  if (action === 'CONFIRM_PHYSICAL_SIGNATURE') {
    if (doc.status !== 'Approved' && doc.status !== 'Submitted to DILG/LYDO' && doc.status !== 'Archived') {
      throw new Error('Document must be Approved before confirming physical wet signature.');
    }
    return {
      nextStatus: doc.status,
      nextVersion: currentVersion,
      physicalSignatureConfirmed: true,
      reviewEntry: {
        review_id: `REV-${Date.now()}`,
        document_id: doc.document_id,
        reviewer_id: payload.reviewer_id || 'USR-CHAIR',
        review_status: 'Physical Signature Confirmed',
        remarks: (payload.remarks || '').trim() || 'Physical wet signature attested by SK Chairperson. Cleared for final signed PDF scan upload by Preparer.',
        review_date: payload.date || '2026-11-17'
      }
    };
  }

  if (action === 'ARCHIVE_SIGNED') {
    if (doc.status !== 'Approved' && doc.status !== 'Submitted to DILG/LYDO') {
      throw new Error('Document must be Approved before uploading wet-signed final archive copy.');
    }
    const signedFile = (payload.signed_file || '').trim();
    if (!signedFile) {
      throw new Error('Wet-signed PDF file name is required to complete archival.');
    }
    return {
      nextStatus: 'Archived',
      nextVersion: currentVersion,
      signedCopyFile: signedFile
    };
  }

  throw new Error(`Unsupported workflow action: ${action}`);
}

