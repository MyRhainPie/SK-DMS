import { apiFetch, setSession } from '../auth-guard.mjs';
import { getTheme, toggleTheme } from '../ui-preferences.mjs';
import { escapeHtml, icon, showToast } from '../ui-utils.mjs';

export async function renderAuthView(root, { onAuthenticated }) {
  let status = { needsAdminSetup: false, seededAccounts: [] };
  try {
    status = await apiFetch('/api/auth/bootstrap-status', { skipAuth: true });
  } catch {
    status = { needsAdminSetup: false, seededAccounts: [] };
  }

  let activeTab = 'login';

  function render() {
    root.innerHTML = `
      <div class="min-h-[calc(100vh-3px)] grid lg:grid-cols-12 bg-[#F6F8FB]">
        <!-- Left Civic Identity Panel -->
        <section class="lg:col-span-5 bg-[#0B1F3A] text-white p-8 lg:p-12 flex flex-col justify-between">
          <div>
            <div class="flex items-center gap-3.5 mb-10">
              <div class="w-11 h-11 rounded-md bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 36 36" class="w-7 h-7" fill="none" aria-hidden="true">
                  <circle cx="18" cy="18" r="15" stroke="#F8FAFC" stroke-width="1.8"/>
                  <path d="M18 7.5 21 15h7.5l-6 4.4 2.3 7.3L18 22.2l-6.8 4.5 2.3-7.3-6-4.4H15z" fill="#EAB308"/>
                </svg>
              </div>
              <div>
                <p class="text-[11px] uppercase tracking-[0.14em] text-slate-300 font-semibold">Republic of the Philippines</p>
                <p class="text-sm font-semibold text-white">Barangay Pugaan · Iligan City</p>
              </div>
            </div>

            <h1 class="font-display text-3xl lg:text-[2.1rem] font-bold leading-tight text-white mb-4">
              Sangguniang Kabataan Document Registry
            </h1>
            <p class="text-sm text-slate-300 leading-relaxed max-w-md mb-8">
              Official digital portal for SK resolutions, annual youth budgets, financial liquidations, and KK youth requests.
            </p>

            <ul class="space-y-3 text-sm text-slate-200 max-w-md">
              <li class="flex items-start gap-2.5">
                <span class="mt-0.5 text-[#EAB308]">${icon('check', 'w-4 h-4')}</span>
                <span>Role-protected workflows for Administrators, SK Officers, and Citizens.</span>
              </li>
              <li class="flex items-start gap-2.5">
                <span class="mt-0.5 text-[#EAB308]">${icon('check', 'w-4 h-4')}</span>
                <span>Standardized DILG/LYDO compliance checklists and wet-signature archival.</span>
              </li>
              <li class="flex items-start gap-2.5">
                <span class="mt-0.5 text-[#EAB308]">${icon('check', 'w-4 h-4')}</span>
                <span>Public transparency access to approved Barangay Pugaan SK resolutions.</span>
              </li>
            </ul>
          </div>

          <div class="pt-8 mt-8 border-t border-white/15 flex items-center justify-between text-xs text-slate-400">
            <span>SK Barangay Pugaan · FY 2026</span>
            <span class="font-mono-tabular">eGovPH Civic Standard</span>
          </div>
        </section>

        <!-- Right Authentication Surface -->
        <section class="lg:col-span-7 relative flex items-center justify-center p-6 sm:p-10">
          <button
            type="button"
            id="authThemeToggleBtn"
            class="icon-btn absolute top-4 right-4 sm:top-6 sm:right-6"
            aria-label="${getTheme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}"
            title="${getTheme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}"
          >
            ${getTheme() === 'dark' ? icon('sun', 'w-4 h-4') : icon('moon', 'w-4 h-4')}
          </button>
          <div class="w-full max-w-md">
            ${
              status.needsAdminSetup
                ? renderBootstrapCard()
                : renderLoginOrRegisterCard(activeTab, status.seededAccounts)
            }
          </div>
        </section>
      </div>
    `;

    bindEvents();
  }

  function generateRolePassword(prefix) {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(8);
    window.crypto.getRandomValues(bytes);
    let partA = '';
    let partB = '';
    for (let i = 0; i < 4; i++) partA += alphabet[bytes[i] % alphabet.length];
    for (let i = 4; i < 8; i++) partB += alphabet[bytes[i] % alphabet.length];
    return `${prefix}-${partA}-${partB}`;
  }

  function renderBootstrapCard() {
    return `
      <div class="civic-card civic-callout-gold p-7 sm:p-8">
        <div class="flex items-center justify-between gap-2 mb-2">
          <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B47B12]">
            ${icon('lock', 'w-3.5 h-3.5')}
            <span>Initial Setup Required</span>
          </div>
          <button type="button" id="generateRolePasswordsBtn" class="btn-secondary text-xs py-1 px-2.5">
            Generate All
          </button>
        </div>
        <h2 class="font-display text-2xl font-bold text-[#0B1F3A] mb-2">
          Set Passwords for All Roles
        </h2>
        <p class="text-sm text-slate-600 mb-5">
          Choose or generate separate passwords (minimum 8 characters each) to activate the seeded Admin, Officer, and Citizen accounts.
        </p>

        <form id="bootstrapForm" class="space-y-4">
          <div>
            <label for="bootstrapAdminPassword" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
              Admin Password <span class="font-mono-tabular font-normal text-slate-500 normal-case">(borromeo)</span>
            </label>
            <input
              id="bootstrapAdminPassword"
              name="admin_password"
              type="password"
              required
              minlength="8"
              autocomplete="new-password"
              placeholder="At least 8 characters"
              class="civic-input font-mono-tabular"
            />
          </div>
          <div>
            <label for="bootstrapOfficerPassword" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
              Officer Password <span class="font-mono-tabular font-normal text-slate-500 normal-case">(delacruz, paco, sumo)</span>
            </label>
            <input
              id="bootstrapOfficerPassword"
              name="officer_password"
              type="password"
              required
              minlength="8"
              autocomplete="new-password"
              placeholder="At least 8 characters"
              class="civic-input font-mono-tabular"
            />
          </div>
          <div>
            <label for="bootstrapCitizenPassword" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
              Citizen Password <span class="font-mono-tabular font-normal text-slate-500 normal-case">(msantos, cmendoza)</span>
            </label>
            <input
              id="bootstrapCitizenPassword"
              name="citizen_password"
              type="password"
              required
              minlength="8"
              autocomplete="new-password"
              placeholder="At least 8 characters"
              class="civic-input font-mono-tabular"
            />
          </div>

          <div class="flex items-center justify-between gap-2 text-xs">
            <label class="flex items-center gap-2 text-slate-600 cursor-pointer">
              <input id="toggleShowSetupPasswords" type="checkbox" class="rounded border-slate-300" />
              <span>Show passwords</span>
            </label>
            <button type="button" id="copyRolePasswordsBtn" class="font-semibold text-[#16468A] hover:underline">
              Copy credentials
            </button>
          </div>

          <div id="authError" class="hidden rounded-md bg-[#FFF1F2] border border-[#FECDD3] px-3.5 py-2.5 text-sm text-[#9F1239]"></div>

          <button type="submit" id="bootstrapSubmitBtn" class="btn-primary w-full py-2.5">
            Activate All Roles &amp; Sign In as Admin
          </button>
        </form>

        <p class="mt-4 text-xs text-slate-500">
          Each password is hashed with <span class="font-mono-tabular">scrypt</span> on the server. Save your passwords before activating, or configure <span class="font-mono-tabular">ADMIN_INITIAL_PASSWORD</span>, <span class="font-mono-tabular">OFFICER_INITIAL_PASSWORD</span>, and <span class="font-mono-tabular">CITIZEN_INITIAL_PASSWORD</span> in Secrets.
        </p>
      </div>
    `;
  }

  function renderLoginOrRegisterCard(tab, accounts) {
    return `
      <div class="civic-card p-7 sm:p-8">
        <div class="flex border-b border-slate-200 mb-6" role="tablist">
          <button
            type="button"
            data-auth-tab="login"
            role="tab"
            aria-selected="${tab === 'login'}"
            class="flex-1 pb-3 text-sm font-semibold border-b-2 transition-colors ${
              tab === 'login'
                ? 'border-[#0B1F3A] text-[#0B1F3A]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }"
          >
            Sign In
          </button>
          <button
            type="button"
            data-auth-tab="register"
            role="tab"
            aria-selected="${tab === 'register'}"
            class="flex-1 pb-3 text-sm font-semibold border-b-2 transition-colors ${
              tab === 'register'
                ? 'border-[#0B1F3A] text-[#0B1F3A]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }"
          >
            Citizen Registration
          </button>
        </div>

        ${
          tab === 'login'
            ? `
          <h2 class="font-display text-xl font-bold text-[#0B1F3A] mb-1">Portal Sign In</h2>
          <p class="text-sm text-slate-600 mb-5">Enter your Barangay Pugaan SK credentials to continue.</p>

          <form id="loginForm" class="space-y-4">
            <div>
              <label for="loginUsername" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">Username</label>
              <input id="loginUsername" name="username" type="text" required autocomplete="username" placeholder="e.g. borromeo, delacruz, msantos" class="civic-input" />
            </div>
            <div>
              <label for="loginPassword" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">Password</label>
              <input id="loginPassword" name="password" type="password" required autocomplete="current-password" placeholder="Enter your password" class="civic-input" />
            </div>

            <div id="authError" class="hidden rounded-md bg-[#FFF1F2] border border-[#FECDD3] px-3.5 py-2.5 text-sm text-[#9F1239]"></div>

            <button type="submit" id="loginSubmitBtn" class="btn-primary w-full py-2.5">
              Sign In
            </button>
          </form>

          ${
            accounts.length > 0
              ? `
            <details class="civic-accordion mt-6 pt-5 border-t border-slate-200">
              <summary class="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-600 hover:text-[#0B1F3A]">
                <span>Role Directory (Usernames)</span>
                ${icon('chevronDown', 'w-4 h-4')}
              </summary>
              <div class="mt-3 space-y-2">
                ${accounts
                  .map(
                    (a) => `
                  <button
                    type="button"
                    data-fill-username="${escapeHtml(a.username)}"
                    class="w-full flex items-center justify-between text-left px-3 py-2 rounded-md border border-slate-200 hover:bg-slate-50 transition-colors"
                  >
                    <div>
                      <p class="text-xs font-semibold text-slate-900">${escapeHtml(a.full_name)}</p>
                      <p class="text-[11px] text-slate-500 font-mono-tabular">${escapeHtml(a.username)} · ${escapeHtml(a.title)}</p>
                    </div>
                    <span class="status-tag ${
                      a.role === 'Admin'
                        ? 'role-tag-admin'
                        : a.role === 'Officer'
                        ? 'role-tag-officer'
                        : 'role-tag-citizen'
                    }">${escapeHtml(a.role)}</span>
                  </button>
                `
                  )
                  .join('')}
              </div>
            </details>
          `
              : ''
          }
        `
            : `
          <h2 class="font-display text-xl font-bold text-[#0B1F3A] mb-1">Youth / Citizen Account</h2>
          <p class="text-sm text-slate-600 mb-5">Register to submit assistance requests and track your own application status.</p>

          <form id="registerForm" class="space-y-4">
            <div>
              <label for="regFullName" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">Full Name</label>
              <input id="regFullName" name="full_name" type="text" required minlength="2" placeholder="Juan Dela Cruz" class="civic-input" />
            </div>
            <div class="grid sm:grid-cols-2 gap-3">
              <div>
                <label for="regUsername" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">Username</label>
                <input id="regUsername" name="username" type="text" required minlength="3" placeholder="jdelacruz" class="civic-input" />
              </div>
              <div>
                <label for="regPurok" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">Purok</label>
                <select id="regPurok" name="purok" class="civic-select">
                  <option value="Purok 1">Purok 1</option>
                  <option value="Purok 2">Purok 2</option>
                  <option value="Purok 3">Purok 3</option>
                  <option value="Purok 4">Purok 4</option>
                  <option value="Purok 5">Purok 5</option>
                  <option value="Purok 6">Purok 6</option>
                  <option value="Purok 7">Purok 7</option>
                </select>
              </div>
            </div>
            <div>
              <label for="regEmail" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">Email Address (Optional)</label>
              <input id="regEmail" name="email" type="email" placeholder="name@example.com" class="civic-input" />
            </div>
            <div>
              <label for="regPassword" class="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">Password</label>
              <input id="regPassword" name="password" type="password" required minlength="8" autocomplete="new-password" placeholder="Minimum 8 characters" class="civic-input" />
            </div>

            <div id="authError" class="hidden rounded-md bg-[#FFF1F2] border border-[#FECDD3] px-3.5 py-2.5 text-sm text-[#9F1239]"></div>

            <button type="submit" id="registerSubmitBtn" class="btn-primary w-full py-2.5">
              Create Citizen Account
            </button>
          </form>
        `
        }
      </div>
    `;
  }

  function showAuthError(msg) {
    const box = root.querySelector('#authError');
    if (!box) return;
    box.textContent = msg;
    box.classList.remove('hidden');
  }

  function bindEvents() {
    const authThemeBtn = root.querySelector('#authThemeToggleBtn');
    authThemeBtn?.addEventListener('click', () => {
      const next = toggleTheme();
      const label = next === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
      authThemeBtn.innerHTML = next === 'dark' ? icon('sun', 'w-4 h-4') : icon('moon', 'w-4 h-4');
      authThemeBtn.setAttribute('aria-label', label);
      authThemeBtn.setAttribute('title', label);
    });

    root.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-auth-tab');
        render();
      });
    });

    root.querySelectorAll('[data-fill-username]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = root.querySelector('#loginUsername');
        const pwInput = root.querySelector('#loginPassword');
        if (input) {
          input.value = btn.getAttribute('data-fill-username') || '';
          if (pwInput) pwInput.focus();
        }
      });
    });

    const bootstrapForm = root.querySelector('#bootstrapForm');
    if (bootstrapForm) {
      const adminInput = root.querySelector('#bootstrapAdminPassword');
      const officerInput = root.querySelector('#bootstrapOfficerPassword');
      const citizenInput = root.querySelector('#bootstrapCitizenPassword');
      const showToggle = root.querySelector('#toggleShowSetupPasswords');

      const setVisibility = (visible) => {
        const nextType = visible ? 'text' : 'password';
        if (adminInput) adminInput.type = nextType;
        if (officerInput) officerInput.type = nextType;
        if (citizenInput) citizenInput.type = nextType;
      };

      showToggle?.addEventListener('change', (e) => {
        setVisibility(Boolean(e.target.checked));
      });

      root.querySelector('#generateRolePasswordsBtn')?.addEventListener('click', () => {
        adminInput.value = generateRolePassword('Admin');
        officerInput.value = generateRolePassword('Officer');
        citizenInput.value = generateRolePassword('Citizen');
        if (showToggle) showToggle.checked = true;
        setVisibility(true);
        showToast('Generated unique strong passwords for Admin, Officer, and Citizen.', 'info');
      });

      root.querySelector('#copyRolePasswordsBtn')?.addEventListener('click', async () => {
        const summary = [
          `Admin (borromeo): ${adminInput.value || '(not set)'}`,
          `Officer (delacruz, paco, sumo): ${officerInput.value || '(not set)'}`,
          `Citizen (msantos, cmendoza): ${citizenInput.value || '(not set)'}`,
        ].join('\n');
        try {
          await navigator.clipboard.writeText(summary);
          showToast('Role credentials copied to clipboard.', 'success');
        } catch {
          showToast('Copy manually from the visible password fields.', 'info');
        }
      });

      bootstrapForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const admin_password = adminInput.value;
        const officer_password = officerInput.value;
        const citizen_password = citizenInput.value;
        if (
          admin_password.length < 8 ||
          officer_password.length < 8 ||
          citizen_password.length < 8
        ) {
          showAuthError('All three role passwords must be at least 8 characters long.');
          return;
        }
        const btn = root.querySelector('#bootstrapSubmitBtn');
        btn.disabled = true;
        try {
          const data = await apiFetch('/api/auth/bootstrap', {
            method: 'POST',
            skipAuth: true,
            body: { admin_password, officer_password, citizen_password },
          });
          setSession(data);
          showToast('All role passwords activated. Signed in as Hon. Borromeo (Admin).', 'success');
          onAuthenticated();
        } catch (err) {
          showAuthError(err.message);
          btn.disabled = false;
        }
      });
    }

    const loginForm = root.querySelector('#loginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = root.querySelector('#loginUsername').value.trim();
        const password = root.querySelector('#loginPassword').value;
        const btn = root.querySelector('#loginSubmitBtn');
        btn.disabled = true;
        try {
          const data = await apiFetch('/api/auth/login', {
            method: 'POST',
            skipAuth: true,
            body: { username, password },
          });
          setSession(data);
          showToast(`Welcome, ${data.user.full_name}`, 'success');
          onAuthenticated();
        } catch (err) {
          showAuthError(err.message);
          btn.disabled = false;
        }
      });
    }

    const registerForm = root.querySelector('#registerForm');
    if (registerForm) {
      registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
          full_name: root.querySelector('#regFullName').value.trim(),
          username: root.querySelector('#regUsername').value.trim(),
          purok: root.querySelector('#regPurok').value,
          email: root.querySelector('#regEmail').value.trim(),
          password: root.querySelector('#regPassword').value,
        };
        const btn = root.querySelector('#registerSubmitBtn');
        btn.disabled = true;
        try {
          const data = await apiFetch('/api/auth/register', {
            method: 'POST',
            skipAuth: true,
            body: payload,
          });
          setSession(data);
          showToast('Citizen account created and signed in.', 'success');
          onAuthenticated();
        } catch (err) {
          showAuthError(err.message);
          btn.disabled = false;
        }
      });
    }
  }

  render();
}
