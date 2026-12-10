import { hashPassword } from './auth.mjs';
import { ROLES } from './rbac.mjs';

export function createStore(options = {}) {
  const nowIso = '2026-04-12T08:00:00.000Z';

  const users = [
    {
      user_id: 'USR-001',
      full_name: 'Hon. Borromeo',
      username: 'borromeo',
      role: ROLES.ADMIN,
      title: 'System Administrator — SK Pugaan',
      email: 'borromeo@skpugaan.gov.ph',
      account_status: 'Active',
      password_hash: null,
      created_at: '2026-01-05T08:00:00.000Z',
    },
    {
      user_id: 'USR-002',
      full_name: 'Hon. Dela Cruz',
      username: 'delacruz',
      role: ROLES.OFFICER,
      title: 'SK Chairperson',
      email: 'delacruz@skpugaan.gov.ph',
      account_status: 'Active',
      password_hash: null,
      created_at: '2026-01-05T08:05:00.000Z',
    },
    {
      user_id: 'USR-003',
      full_name: 'Hon. Paco',
      username: 'paco',
      role: ROLES.OFFICER,
      title: 'SK Treasurer',
      email: 'paco@skpugaan.gov.ph',
      account_status: 'Active',
      password_hash: null,
      created_at: '2026-01-05T08:10:00.000Z',
    },
    {
      user_id: 'USR-004',
      full_name: 'Hon. Sumo',
      username: 'sumo',
      role: ROLES.OFFICER,
      title: 'SK Secretary / Kagawad',
      email: 'sumo@skpugaan.gov.ph',
      account_status: 'Active',
      password_hash: null,
      created_at: '2026-01-05T08:15:00.000Z',
    },
    {
      user_id: 'USR-005',
      full_name: 'Maria Santos',
      username: 'msantos',
      role: ROLES.CITIZEN,
      title: 'KK Youth Member — Purok 3',
      email: 'maria.santos@youth.pugaan.ph',
      account_status: 'Active',
      password_hash: null,
      created_at: '2026-02-14T09:00:00.000Z',
    },
    {
      user_id: 'USR-006',
      full_name: 'Carlos Mendoza',
      username: 'cmendoza',
      role: ROLES.CITIZEN,
      title: 'KK Youth Member — Purok 5',
      email: 'carlos.mendoza@youth.pugaan.ph',
      account_status: 'Active',
      password_hash: null,
      created_at: '2026-02-18T11:30:00.000Z',
    },
  ];

  const document_types = [
    {
      type_id: 'TYPE-RES',
      type_name: 'SK Resolution',
      audience: 'official',
      description: 'Official legislative resolutions adopted by the SK Council of Barangay Pugaan.',
    },
    {
      type_id: 'TYPE-ABYIP',
      type_name: 'ABYIP / CBYDP Plan',
      audience: 'official',
      description: 'Annual Barangay Youth Investment Program and 3-Year Youth Development Plan.',
    },
    {
      type_id: 'TYPE-FIN',
      type_name: 'Financial / Liquidation Report',
      audience: 'official',
      description: 'Quarterly disbursement vouchers, cashbooks, and COA/DILG liquidation packages.',
    },
    {
      type_id: 'TYPE-MIN',
      type_name: 'Minutes of SK Session',
      audience: 'official',
      description: 'Official minutes and attendance rosters of Regular and Special SK Sessions.',
    },
    {
      type_id: 'TYPE-PRJ',
      type_name: 'Project Proposal / Activity Design',
      audience: 'official',
      description: 'Youth event proposals, sports clinic budgets, and scholarship activity designs.',
    },
    {
      type_id: 'TYPE-COM',
      type_name: 'Official Communication',
      audience: 'official',
      description: 'Incoming and outgoing memoranda with LYDO, DILG Iligan, and Barangay Council.',
    },
    {
      type_id: 'TYPE-CIT',
      type_name: 'Youth Assistance / Certificate Request',
      audience: 'citizen',
      description: 'Citizen-submitted requests for KK certification, educational endorsements, or facility use.',
    },
  ];

  const requirements = [
    {
      req_id: 'REQ-01',
      type_id: 'TYPE-RES',
      requirement_name: 'Draft Resolution with Official SK Pugaan Header',
      accepted_formats: '.PDF, .DOCX',
      is_mandatory: true,
    },
    {
      req_id: 'REQ-02',
      type_id: 'TYPE-RES',
      requirement_name: 'Attendance Sheet of Regular/Special SK Session',
      accepted_formats: '.PDF, .JPG, .PNG',
      is_mandatory: true,
    },
    {
      req_id: 'REQ-03',
      type_id: 'TYPE-RES',
      requirement_name: 'Minutes of Session Adopting the Resolution',
      accepted_formats: '.PDF, .DOCX',
      is_mandatory: true,
    },
    {
      req_id: 'REQ-04',
      type_id: 'TYPE-ABYIP',
      requirement_name: 'Accomplished ABYIP / CBYDP Matrix (DILG Format)',
      accepted_formats: '.PDF, .XLSX',
      is_mandatory: true,
    },
    {
      req_id: 'REQ-05',
      type_id: 'TYPE-ABYIP',
      requirement_name: 'KK Assembly Consultation Attendance & Photo Proof',
      accepted_formats: '.PDF, .JPG, .PNG',
      is_mandatory: true,
    },
    {
      req_id: 'REQ-06',
      type_id: 'TYPE-FIN',
      requirement_name: 'Summary of Receipts & Disbursement Vouchers',
      accepted_formats: '.PDF, .XLSX',
      is_mandatory: true,
    },
    {
      req_id: 'REQ-07',
      type_id: 'TYPE-FIN',
      requirement_name: 'Scanned Official Receipts & Canvass Quotations',
      accepted_formats: '.PDF, .JPG, .PNG',
      is_mandatory: true,
    },
    {
      req_id: 'REQ-08',
      type_id: 'TYPE-MIN',
      requirement_name: 'Transcribed Minutes Signed by SK Secretary',
      accepted_formats: '.PDF, .DOCX',
      is_mandatory: true,
    },
    {
      req_id: 'REQ-09',
      type_id: 'TYPE-MIN',
      requirement_name: 'Signed Council Attendance Sheet',
      accepted_formats: '.PDF, .JPG, .PNG',
      is_mandatory: true,
    },
    {
      req_id: 'REQ-10',
      type_id: 'TYPE-PRJ',
      requirement_name: 'Activity Design & Line-Item Budget Breakdown',
      accepted_formats: '.PDF, .DOCX',
      is_mandatory: true,
    },
    {
      req_id: 'REQ-11',
      type_id: 'TYPE-COM',
      requirement_name: 'Signed Transmittal / Memorandum Copy',
      accepted_formats: '.PDF, .JPG',
      is_mandatory: true,
    },
    {
      req_id: 'REQ-12',
      type_id: 'TYPE-CIT',
      requirement_name: 'Barangay Residency / KK Membership Proof or Valid ID',
      accepted_formats: '.PDF, .JPG, .PNG',
      is_mandatory: true,
    },
  ];

  const documents = [
    {
      doc_id: 'SK-2026-001',
      ref_no: 'RES-2026-004',
      title: 'SK Resolution No. 004-2026: Youth Digital Literacy & Scholarship Grant',
      type_id: 'TYPE-RES',
      fiscal_year: '2026',
      status: 'Approved',
      is_public: true,
      uploaded_by: 'USR-004',
      assigned_reviewer: 'USR-002',
      summary: 'Allocates PHP 120,000 from FY 2026 SK Fund for Barangay Pugaan senior high and college ICT stipends.',
      attachments: [
        { req_id: 'REQ-01', file_name: 'SK_Res_004_2026_Scholarship.pdf', file_size: '412 KB', uploaded_at: '2026-03-18' },
        { req_id: 'REQ-02', file_name: 'Session_Attendance_Mar15.pdf', file_size: '286 KB', uploaded_at: '2026-03-18' },
        { req_id: 'REQ-03', file_name: 'Minutes_Regular_Session_05.pdf', file_size: '340 KB', uploaded_at: '2026-03-18' },
      ],
      studio_html: '',
      created_at: '2026-03-18T09:15:00.000Z',
      updated_at: '2026-03-22T14:20:00.000Z',
    },
    {
      doc_id: 'SK-2026-002',
      ref_no: 'FIN-2026-Q1',
      title: 'Q1 2026 Financial & Disbursement Liquidation Report',
      type_id: 'TYPE-FIN',
      fiscal_year: '2026',
      status: 'Under Review',
      is_public: false,
      uploaded_by: 'USR-003',
      assigned_reviewer: 'USR-002',
      summary: 'Complete Q1 cashbook reconciliation, official receipts, and purchase orders for youth leadership camp.',
      attachments: [
        { req_id: 'REQ-06', file_name: 'Q1_2026_Cashbook_Summary.xlsx', file_size: '198 KB', uploaded_at: '2026-04-08' },
        { req_id: 'REQ-07', file_name: 'Q1_Official_Receipts_Bundle.pdf', file_size: '1.8 MB', uploaded_at: '2026-04-08' },
      ],
      studio_html: '',
      created_at: '2026-04-08T10:30:00.000Z',
      updated_at: '2026-04-08T10:30:00.000Z',
    },
    {
      doc_id: 'SK-2026-003',
      ref_no: 'ABYIP-2026-SUP1',
      title: 'Supplemental ABYIP FY 2026 — Disaster Resilience & First Aid Kits',
      type_id: 'TYPE-ABYIP',
      fiscal_year: '2026',
      status: 'Returned for Revision',
      is_public: false,
      uploaded_by: 'USR-003',
      assigned_reviewer: 'USR-002',
      summary: 'Supplemental investment realignment for purok youth DRRM emergency kits and training workshops.',
      attachments: [
        { req_id: 'REQ-04', file_name: 'Supplemental_ABYIP_Matrix_v1.pdf', file_size: '520 KB', uploaded_at: '2026-04-02' },
        { req_id: 'REQ-05', file_name: 'KK_Consultation_Attendance.pdf', file_size: '615 KB', uploaded_at: '2026-04-02' },
      ],
      studio_html: '',
      created_at: '2026-04-02T13:00:00.000Z',
      updated_at: '2026-04-05T16:40:00.000Z',
    },
    {
      doc_id: 'SK-2026-004',
      ref_no: 'RES-2026-002',
      title: 'SK Resolution No. 002-2026: Barangay Pugaan Inter-Purok Sports League',
      type_id: 'TYPE-RES',
      fiscal_year: '2026',
      status: 'Submitted to DILG/LYDO',
      is_public: true,
      uploaded_by: 'USR-004',
      assigned_reviewer: 'USR-002',
      summary: 'Wet-signed and transmitted resolution authorizing summer basketball and volleyball leagues across Puroks 1–7.',
      attachments: [
        { req_id: 'REQ-01', file_name: 'SK_Res_002_2026_WetSigned.pdf', file_size: '980 KB', uploaded_at: '2026-02-20' },
        { req_id: 'REQ-02', file_name: 'Attendance_Feb16_Session.pdf', file_size: '244 KB', uploaded_at: '2026-02-20' },
        { req_id: 'REQ-03', file_name: 'Minutes_Feb16_Adopted.pdf', file_size: '310 KB', uploaded_at: '2026-02-20' },
      ],
      studio_html: '',
      created_at: '2026-02-20T08:45:00.000Z',
      updated_at: '2026-03-01T11:10:00.000Z',
    },
    {
      doc_id: 'SK-2026-005',
      ref_no: 'PRJ-2026-009',
      title: 'Activity Design: Pugaan Youth Mental Health & Wellness Forum',
      type_id: 'TYPE-PRJ',
      fiscal_year: '2026',
      status: 'Under Review',
      is_public: false,
      uploaded_by: 'USR-004',
      assigned_reviewer: 'USR-002',
      summary: 'Half-day youth mental health seminar with Iligan City Health Office speakers at Pugaan Covered Court.',
      attachments: [
        { req_id: 'REQ-10', file_name: 'Mental_Health_Forum_Proposal.pdf', file_size: '375 KB', uploaded_at: '2026-04-10' },
      ],
      studio_html: '',
      created_at: '2026-04-10T14:15:00.000Z',
      updated_at: '2026-04-10T14:15:00.000Z',
    },
    {
      doc_id: 'SK-2026-006',
      ref_no: 'CIT-2026-011',
      title: 'Educational Assistance Endorsement — 2nd Semester SY 2025-2026',
      type_id: 'TYPE-CIT',
      fiscal_year: '2026',
      status: 'Under Review',
      is_public: false,
      uploaded_by: 'USR-005',
      assigned_reviewer: 'USR-002',
      summary: 'Requesting SK endorsement letter for Iligan City youth educational stipend renewal (BS Education, Purok 3).',
      attachments: [
        { req_id: 'REQ-12', file_name: 'MariaSantos_SchoolID_Residency.pdf', file_size: '442 KB', uploaded_at: '2026-04-09' },
      ],
      studio_html: '',
      created_at: '2026-04-09T11:20:00.000Z',
      updated_at: '2026-04-09T11:20:00.000Z',
    },
    {
      doc_id: 'SK-2026-007',
      ref_no: 'CIT-2026-008',
      title: 'KK Youth Organization Accreditation Certificate (Purok 3 Eco-Youth)',
      type_id: 'TYPE-CIT',
      fiscal_year: '2026',
      status: 'Approved',
      is_public: false,
      uploaded_by: 'USR-005',
      assigned_reviewer: 'USR-002',
      summary: 'Annual recognition certificate for Purok 3 Eco-Youth Volunteers participating in Pugaan river clean-up.',
      attachments: [
        { req_id: 'REQ-12', file_name: 'EcoYouth_Member_Roster_ID.pdf', file_size: '518 KB', uploaded_at: '2026-03-25' },
      ],
      studio_html: '',
      created_at: '2026-03-25T15:00:00.000Z',
      updated_at: '2026-03-29T10:05:00.000Z',
    },
    {
      doc_id: 'SK-2026-008',
      ref_no: 'CIT-2026-014',
      title: 'Covered Court & Sports Equipment Borrowing Request (Purok 5)',
      type_id: 'TYPE-CIT',
      fiscal_year: '2026',
      status: 'Under Review',
      is_public: false,
      uploaded_by: 'USR-006',
      assigned_reviewer: 'USR-002',
      summary: 'Request to borrow volleyball net and scoreboard for Purok 5 weekend youth scrimmage.',
      attachments: [
        { req_id: 'REQ-12', file_name: 'CarlosMendoza_KK_ID.jpg', file_size: '290 KB', uploaded_at: '2026-04-11' },
      ],
      studio_html: '',
      created_at: '2026-04-11T09:10:00.000Z',
      updated_at: '2026-04-11T09:10:00.000Z',
    },
  ];

  const reviews = [
    {
      review_id: 'REV-001',
      doc_id: 'SK-2026-001',
      reviewer_id: 'USR-002',
      reviewer_name: 'Hon. Dela Cruz',
      decision: 'Approved',
      remarks: 'Verified complete session attendance and budget alignment with FY 2026 ABYIP. Cleared for wet-signature archival.',
      created_at: '2026-03-22T14:20:00.000Z',
    },
    {
      review_id: 'REV-002',
      doc_id: 'SK-2026-003',
      reviewer_id: 'USR-002',
      reviewer_name: 'Hon. Dela Cruz',
      decision: 'Returned for Revision',
      remarks: 'Please update the PPA code on Row 4 to match the DILG-LYDO 2026 Supplemental ABYIP template and attach the updated cost estimate.',
      created_at: '2026-04-05T16:40:00.000Z',
    },
    {
      review_id: 'REV-003',
      doc_id: 'SK-2026-007',
      reviewer_id: 'USR-002',
      reviewer_name: 'Hon. Dela Cruz',
      decision: 'Approved',
      remarks: 'Accreditation endorsed. Certificate ready for pickup at the SK Barangay Pugaan Hall.',
      created_at: '2026-03-29T10:05:00.000Z',
    },
  ];

  const audit_logs = [
    {
      log_id: 'AUD-1001',
      actor_id: 'USR-001',
      actor_name: 'Hon. Borromeo',
      actor_role: ROLES.ADMIN,
      action: 'SYSTEM_SEED',
      target: 'SK-Pugaan-DMS',
      detail: 'Initialized Barangay Pugaan SK Document Management Registry (FY 2026).',
      created_at: '2026-01-05T08:00:00.000Z',
    },
    {
      log_id: 'AUD-1002',
      actor_id: 'USR-002',
      actor_name: 'Hon. Dela Cruz',
      actor_role: ROLES.OFFICER,
      action: 'DOC_APPROVED',
      target: 'SK-2026-001',
      detail: 'Approved SK Resolution No. 004-2026: Youth Digital Literacy & Scholarship Grant.',
      created_at: '2026-03-22T14:20:00.000Z',
    },
    {
      log_id: 'AUD-1003',
      actor_id: 'USR-002',
      actor_name: 'Hon. Dela Cruz',
      actor_role: ROLES.OFFICER,
      action: 'DOC_REVISION_REQUESTED',
      target: 'SK-2026-003',
      detail: 'Returned Supplemental ABYIP FY 2026 for PPA code correction.',
      created_at: '2026-04-05T16:40:00.000Z',
    },
    {
      log_id: 'AUD-1004',
      actor_id: 'USR-003',
      actor_name: 'Hon. Paco',
      actor_role: ROLES.OFFICER,
      action: 'DOC_SUBMITTED',
      target: 'SK-2026-002',
      detail: 'Submitted Q1 2026 Financial & Disbursement Liquidation Report for Chairperson review.',
      created_at: '2026-04-08T10:30:00.000Z',
    },
  ];

  const store = {
    users,
    document_types,
    requirements,
    documents,
    reviews,
    audit_logs,
    revokedTokens: new Set(),
    bootstrapClaimed: false,
    counters: {
      doc: 9,
      user: 7,
      req: 13,
      rev: 4,
      aud: 1005,
    },
    createdAt: nowIso,
  };

  const adminEnv =
    options.initialPassword !== undefined
      ? options.initialPassword
      : options.rolePasswords?.admin !== undefined
      ? options.rolePasswords.admin
      : process.env.ADMIN_INITIAL_PASSWORD;
  const officerEnv =
    options.rolePasswords?.officer !== undefined
      ? options.rolePasswords.officer
      : process.env.OFFICER_INITIAL_PASSWORD;
  const citizenEnv =
    options.rolePasswords?.citizen !== undefined
      ? options.rolePasswords.citizen
      : process.env.CITIZEN_INITIAL_PASSWORD;

  if (typeof adminEnv === 'string' && adminEnv.trim().length >= 8) {
    const adminPass = adminEnv.trim();
    const officerPass =
      typeof officerEnv === 'string' && officerEnv.trim().length >= 8
        ? officerEnv.trim()
        : adminPass;
    const citizenPass =
      typeof citizenEnv === 'string' && citizenEnv.trim().length >= 8
        ? citizenEnv.trim()
        : adminPass;

    applyBootstrapPassword(store, {
      adminPassword: adminPass,
      officerPassword: officerPass,
      citizenPassword: citizenPass,
    });
  }

  return store;
}

export function applyBootstrapPassword(store, passwordOrMap) {
  const map =
    typeof passwordOrMap === 'string'
      ? {
          adminPassword: passwordOrMap,
          officerPassword: passwordOrMap,
          citizenPassword: passwordOrMap,
        }
      : {
          adminPassword: passwordOrMap.adminPassword,
          officerPassword: passwordOrMap.officerPassword || passwordOrMap.adminPassword,
          citizenPassword: passwordOrMap.citizenPassword || passwordOrMap.adminPassword,
        };

  for (const user of store.users) {
    if (!user.password_hash) {
      const rolePassword =
        user.role === ROLES.ADMIN
          ? map.adminPassword
          : user.role === ROLES.OFFICER
          ? map.officerPassword
          : map.citizenPassword;
      user.password_hash = hashPassword(rolePassword);
    }
  }
  store.bootstrapClaimed = true;
}

export function addAuditLog(store, { actor, action, target, detail }) {
  const entry = {
    log_id: `AUD-${store.counters.aud++}`,
    actor_id: actor?.user_id || 'SYSTEM',
    actor_name: actor?.full_name || 'System',
    actor_role: actor?.role || 'System',
    action,
    target,
    detail,
    created_at: new Date().toISOString(),
  };
  store.audit_logs.unshift(entry);
  if (store.audit_logs.length > 500) {
    store.audit_logs.length = 500;
  }
  return entry;
}
