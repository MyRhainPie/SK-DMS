import { apiFetch } from '../auth-guard.mjs';
import { escapeHtml, icon, printHtmlSurface, sanitizeHtmlClient, showToast } from '../ui-utils.mjs';

const OFFICIAL_HEADER = `
  <div style="text-align:center;border-bottom:2px solid #0B1F3A;padding-bottom:12px;margin-bottom:20px;">
    <p style="margin:0;font-size:12px;letter-spacing:0.06em;">REPUBLIC OF THE PHILIPPINES</p>
    <p style="margin:2px 0;font-size:12px;">City of Iligan · Barangay Pugaan</p>
    <h2 style="margin:6px 0 2px;font-size:16px;font-weight:bold;text-transform:uppercase;">OFFICE OF THE SANGGUNIANG KABATAAN</h2>
  </div>
`;

const TEMPLATES = {
  resolution: {
    label: 'SK Resolution',
    type_id: 'TYPE-RES',
    title: 'SK Resolution No. 005-2026: Youth Development Program',
    html: `${OFFICIAL_HEADER}
      <p style="text-align:center;font-weight:bold;margin:14px 0;">SK RESOLUTION NO. 005, SERIES OF 2026</p>
      <p style="text-align:center;font-weight:bold;margin-bottom:18px;">A RESOLUTION APPROVING THE BARANGAY PUGAAN YOUTH SKILLS &amp; LEADERSHIP WORKSHOP FOR FY 2026</p>
      <p><strong>WHEREAS,</strong> Republic Act No. 10742, otherwise known as the Sangguniang Kabataan Reform Act of 2015, mandates the SK Council to initiate programs promoting youth welfare and civic participation;</p>
      <p><strong>WHEREAS,</strong> the Approved Annual Barangay Youth Investment Program (ABYIP) for FY 2026 provides budget allocation for youth capacity-building activities;</p>
      <p><strong>NOW THEREFORE,</strong> on motion of Hon. Sumo, duly seconded by Hon. Paco, be it resolved as it is hereby resolved to approve the implementation of the Barangay Pugaan Youth Skills &amp; Leadership Workshop.</p>
      <p style="margin-top:32px;"><strong>APPROVED:</strong> ___________________________<br/>Hon. Dela Cruz, SK Chairperson · Barangay Pugaan, Iligan City</p>
    `,
  },
  annual_budget: {
    label: 'Annual Budget (ABYIP)',
    type_id: 'TYPE-ABYIP',
    title: 'FY 2026 Annual Barangay Youth Investment Program Draft',
    html: `${OFFICIAL_HEADER}
      <h3 style="text-align:center;margin:12px 0;">ANNUAL BARANGAY YOUTH INVESTMENT PROGRAM (ABYIP) — FY 2026</h3>
      <table>
        <thead>
          <tr><th>Center of Participation</th><th>Program / Project</th><th>Expected Result</th><th>Budget (PHP)</th></tr>
        </thead>
        <tbody>
          <tr><td>Education</td><td>Digital Literacy &amp; Scholarship Aid</td><td>40 youth scholars supported</td><td>120,000.00</td></tr>
          <tr><td>Health &amp; Wellness</td><td>Youth Mental Health Forum</td><td>150 KK attendees</td><td>35,000.00</td></tr>
          <tr><td>Active Citizenship</td><td>Leadership &amp; DRRM Training</td><td>7 purok youth teams</td><td>45,000.00</td></tr>
        </tbody>
      </table>
      <p style="margin-top:24px;">Prepared by: <strong>Hon. Paco</strong>, SK Treasurer · Noted by: <strong>Hon. Dela Cruz</strong>, SK Chairperson</p>
    `,
  },
  quarterly_budget: {
    label: 'Quarterly Financial Report',
    type_id: 'TYPE-FIN',
    title: 'Q2 2026 SK Financial & Liquidation Summary',
    html: `${OFFICIAL_HEADER}
      <h3 style="text-align:center;margin:12px 0;">QUARTERLY STATEMENT OF RECEIPTS &amp; DISBURSEMENTS</h3>
      <p><strong>Period Covered:</strong> April 1 – June 30, 2026 · <strong>Barangay Pugaan, Iligan City</strong></p>
      <table>
        <thead>
          <tr><th>Date</th><th>Voucher / OR No.</th><th>Particulars</th><th>Amount (PHP)</th></tr>
        </thead>
        <tbody>
          <tr><td>2026-04-12</td><td>DV-2026-014</td><td>Supplies for Youth Forum</td><td>14,500.00</td></tr>
          <tr><td>2026-04-20</td><td>DV-2026-015</td><td>ICT Training Venue &amp; Meals</td><td>22,000.00</td></tr>
        </tbody>
      </table>
      <p style="margin-top:24px;">Certified Correct: <strong>Hon. Paco</strong>, SK Treasurer</p>
    `,
  },
  general: {
    label: 'Official Memorandum',
    type_id: 'TYPE-COM',
    title: 'SK Memorandum: Regular Council Session Notice',
    html: `${OFFICIAL_HEADER}
      <p><strong>MEMORANDUM NO. 2026-08</strong></p>
      <p><strong>TO:</strong> All Sangguniang Kabataan Council Members, Barangay Pugaan<br/>
      <strong>FROM:</strong> Office of the SK Chairperson<br/>
      <strong>SUBJECT:</strong> Notice of Regular Monthly SK Council Session</p>
      <p style="margin-top:16px;">Please be advised that the Regular Monthly Session of the Sangguniang Kabataan of Barangay Pugaan will convene on Saturday at 9:00 AM at the Barangay Pugaan Session Hall.</p>
    `,
  },
  blank: {
    label: 'Blank Official Sheet',
    type_id: 'TYPE-RES',
    title: 'Untitled SK Barangay Pugaan Document',
    html: `${OFFICIAL_HEADER}<p>Begin drafting your official Barangay Pugaan SK document here...</p>`,
  },
};

export function renderStudioView(container, { onMutated, navigate }) {
  let currentTemplateKey = 'resolution';
  const tpl = TEMPLATES[currentTemplateKey];

  container.innerHTML = `
    <div class="space-y-5">
      <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 class="font-display text-2xl font-bold text-[#0B1F3A]">Document Studio</h2>
          <p class="text-sm text-slate-600 mt-1">Draft official Barangay Pugaan SK documents on standardized A4 stationery and file directly to the registry.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" id="studioPrintBtn" class="btn-secondary">
            ${icon('printer', 'w-4 h-4')}
            <span>Print / PDF</span>
          </button>
          <button type="button" id="studioSaveDraftBtn" class="btn-secondary">Save Draft</button>
          <button type="button" id="studioSubmitBtn" class="btn-primary">Submit for Review</button>
        </div>
      </div>

      <!-- Template & Metadata Bar -->
      <div class="civic-card p-4 grid md:grid-cols-12 gap-3 items-end">
        <div class="md:col-span-3">
          <label for="studioTemplateSelect" class="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">Template</label>
          <select id="studioTemplateSelect" class="civic-select">
            ${Object.entries(TEMPLATES)
              .map(([k, v]) => `<option value="${k}" ${k === currentTemplateKey ? 'selected' : ''}>${escapeHtml(v.label)}</option>`)
              .join('')}
          </select>
        </div>
        <div class="md:col-span-6">
          <label for="studioDocTitle" class="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">Document Title</label>
          <input id="studioDocTitle" type="text" value="${escapeHtml(tpl.title)}" class="civic-input" />
        </div>
        <div class="md:col-span-3">
          <label for="studioDocType" class="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">Registry Category</label>
          <select id="studioDocType" class="civic-select">
            <option value="TYPE-RES" selected>SK Resolution</option>
            <option value="TYPE-ABYIP">ABYIP / CBYDP Plan</option>
            <option value="TYPE-FIN">Financial / Liquidation</option>
            <option value="TYPE-MIN">Minutes of SK Session</option>
            <option value="TYPE-PRJ">Project Proposal</option>
            <option value="TYPE-COM">Official Communication</option>
          </select>
        </div>
      </div>

      <!-- Compact Formatting Toolbar + A4 Surface -->
      <div class="civic-card overflow-hidden">
        <div class="px-4 py-2.5 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center gap-1.5">
          <button type="button" data-exec="bold" class="btn-ghost text-xs font-bold px-2.5" title="Bold">B</button>
          <button type="button" data-exec="italic" class="btn-ghost text-xs italic px-2.5" title="Italic">I</button>
          <button type="button" data-exec="underline" class="btn-ghost text-xs underline px-2.5" title="Underline">U</button>
          <span class="w-px h-4 bg-slate-300 mx-1"></span>
          <button type="button" data-exec="insertUnorderedList" class="btn-ghost text-xs px-2.5">Bullets</button>
          <button type="button" data-exec="insertOrderedList" class="btn-ghost text-xs px-2.5">Numbered</button>
          <span class="w-px h-4 bg-slate-300 mx-1"></span>
          <button type="button" data-exec="justifyLeft" class="btn-ghost text-xs px-2.5">Left</button>
          <button type="button" data-exec="justifyCenter" class="btn-ghost text-xs px-2.5">Center</button>
        </div>

        <div class="p-4 sm:p-8 bg-slate-100 overflow-x-auto">
          <div
            id="studioEditor"
            class="studio-paper"
            contenteditable="true"
            role="textbox"
            aria-multiline="true"
            aria-label="Official SK document editor"
          >${sanitizeHtmlClient(tpl.html)}</div>
        </div>
      </div>
    </div>
  `;

  const editor = container.querySelector('#studioEditor');
  const titleInput = container.querySelector('#studioDocTitle');
  const typeSelect = container.querySelector('#studioDocType');

  container.querySelector('#studioTemplateSelect')?.addEventListener('change', (e) => {
    const key = e.target.value;
    const chosen = TEMPLATES[key];
    if (!chosen) return;
    currentTemplateKey = key;
    titleInput.value = chosen.title;
    typeSelect.value = chosen.type_id;
    editor.innerHTML = sanitizeHtmlClient(chosen.html);
  });

  container.querySelectorAll('[data-exec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editor.focus();
      document.execCommand(btn.getAttribute('data-exec'), false, null);
    });
  });

  container.querySelector('#studioPrintBtn')?.addEventListener('click', () => {
    const clean = sanitizeHtmlClient(editor.innerHTML);
    printHtmlSurface(`<div class="studio-paper">${clean}</div>`);
  });

  async function persistStudioDoc(status) {
    const title = titleInput.value.trim();
    if (title.length < 3) {
      showToast('Enter a document title (at least 3 characters).', 'error');
      return;
    }
    const cleanHtml = sanitizeHtmlClient(editor.innerHTML);
    try {
      await apiFetch('/api/documents', {
        method: 'POST',
        body: {
          type_id: typeSelect.value,
          title,
          summary: 'Drafted in SK Barangay Pugaan Document Studio.',
          status,
          studio_html: cleanHtml,
          attachments: [
            {
              req_id: 'STUDIO-DRAFT',
              file_name: `${title.slice(0, 40).replace(/[^a-z0-9]+/gi, '_')}.html`,
              file_size: 'Studio Draft',
            },
          ],
        },
      });
      showToast(
        status === 'Under Review' ? 'Studio document submitted for review.' : 'Studio draft saved.',
        'success'
      );
      if (onMutated) onMutated();
      navigate('/documents');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  container.querySelector('#studioSaveDraftBtn')?.addEventListener('click', () => persistStudioDoc('Draft'));
  container.querySelector('#studioSubmitBtn')?.addEventListener('click', () => persistStudioDoc('Under Review'));
}
