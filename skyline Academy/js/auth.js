/**
 * Authentication logic for email/password, Google sign-in, password reset,
 * and role-aware demo mode.
 */
import { APP_CONFIG, CLASS_LEVELS, SUBJECTS } from './config.js';
import { getFirebaseServices } from './firebase-init.js';
import { escapeHtml, getCurrentUser, isValidEmail, routeAfterAuth, setCurrentUser, showToast } from './utils.js';

const MIN_PASSWORD_LENGTH = 6;

/**
 * Initializes login/register forms.
 */
export function initAuthPage() {
  try {
    populateClassAndSubjectOptions();
    bindRoleSelection();
    bindLoginForm();
    bindRegisterForm();
    bindPasswordReset();
    bindLogoutButtons();
    hydrateExistingSession();
  } catch (error) {
    console.error('Auth initialization failed:', error);
  }
}

/** Populates class and subject selects. */
function populateClassAndSubjectOptions() {
  document.querySelectorAll('[data-class-options]').forEach((select) => {
    select.innerHTML = CLASS_LEVELS.map((level) => `<option value="${level}">${level.replaceAll('_', ' ')}</option>`).join('');
  });
  document.querySelectorAll('[data-subject-options]').forEach((select) => {
    select.innerHTML = SUBJECTS.map((subject) => `<option value="${subject}">${subject}</option>`).join('');
  });
}

/** Binds role tabs and admin code visibility. */
function bindRoleSelection() {
  document.querySelectorAll('[name="role"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      const role = document.querySelector('[name="role"]:checked')?.value;
      document.querySelectorAll('[data-admin-code-panel]').forEach((panel) => panel.classList.toggle('is-visible', role === 'admin' || role === 'teacher'));
      document.querySelectorAll('[data-role-copy]').forEach((node) => {
        node.textContent = role === 'admin'
          ? 'Admin CMS tools will be shown after validating your special code.'
          : role === 'teacher'
            ? 'Teacher view includes lesson review and correction tools.'
            : 'Student dashboard will focus on study progress and GCE preparation.';
      });
    });
  });
}

/** Binds login form submission. */
function bindLoginForm() {
  const form = document.querySelector('[data-login-form]');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const formData = new FormData(form);
      const email = String(formData.get('email') || '').trim();
      const password = String(formData.get('password') || '');
      const role = String(formData.get('role') || 'student');
      const code = String(formData.get('specialCode') || '').trim();
      validateAuthPayload({ email, password, role, code, mode: 'login' });

      const services = await getFirebaseServices();
      if (services) {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js');
        await signInWithEmailAndPassword(services.auth, email, password);
      }

      const profile = buildLocalProfile({ email, role, firstName: role === 'admin' ? 'Admin' : role === 'teacher' ? 'Teacher' : 'Student', lastName: 'User' });
      setCurrentUser(profile);
      showToast(`Welcome back, ${profile.firstName}.`, 'success');
      routeAfterAuth(role);
    } catch (error) {
      showToast(error.message || 'Login failed. Please check your details.', 'danger');
    }
  });
}

/** Binds registration form submission. */
function bindRegisterForm() {
  const form = document.querySelector('[data-register-form]');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const formData = new FormData(form);
      const payload = {
        firstName: escapeHtml(formData.get('firstName')),
        lastName: escapeHtml(formData.get('lastName')),
        email: String(formData.get('email') || '').trim(),
        password: String(formData.get('password') || ''),
        role: String(formData.get('role') || 'student'),
        code: String(formData.get('specialCode') || '').trim(),
        currentClass: String(formData.get('currentClass') || 'FORM_1'),
        subject: String(formData.get('subject') || 'Mathematics'),
      };
      validateAuthPayload({ ...payload, mode: 'register' });

      const services = await getFirebaseServices();
      if (services) {
        const { createUserWithEmailAndPassword, sendEmailVerification } = await import('https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js');
        const credential = await createUserWithEmailAndPassword(services.auth, payload.email, payload.password);
        await sendEmailVerification(credential.user);
      }

      const profile = buildLocalProfile(payload);
      setCurrentUser(profile);
      showToast('Account created. Verify your email when Firebase is connected.', 'success');
      routeAfterAuth(payload.role);
    } catch (error) {
      showToast(error.message || 'Registration failed.', 'danger');
    }
  });
}

/** Binds password reset links. */
function bindPasswordReset() {
  document.querySelectorAll('[data-reset-password]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        const email = window.prompt('Enter your email address for password reset:');
        if (!email || !isValidEmail(email)) throw new Error('Enter a valid email address.');
        const services = await getFirebaseServices();
        if (services) {
          const { sendPasswordResetEmail } = await import('https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js');
          await sendPasswordResetEmail(services.auth, email);
        }
        showToast('Password reset instructions sent if the account exists.', 'success');
      } catch (error) {
        showToast(error.message || 'Could not send reset email.', 'danger');
      }
    });
  });
}

/** Binds logout buttons anywhere on a page. */
export function bindLogoutButtons() {
  document.querySelectorAll('[data-logout]').forEach((button) => {
    button.addEventListener('click', () => {
      setCurrentUser(null);
      showToast('You have been logged out.', 'success');
      window.setTimeout(() => { window.location.href = '../index.html'; }, 500);
    });
  });
}

/** Shows session information where requested. */
function hydrateExistingSession() {
  const user = getCurrentUser();
  document.querySelectorAll('[data-current-user]').forEach((node) => {
    node.textContent = user ? `${user.firstName} ${user.lastName} (${user.role})` : 'Guest';
  });
  document.querySelectorAll('[data-profile-initials]').forEach((node) => {
    node.textContent = user?.avatarInitials || 'SA';
  });
}

/**
 * Validates authentication payloads.
 * @param {object} payload
 */
function validateAuthPayload(payload) {
  if (!isValidEmail(payload.email)) throw new Error('Use a valid email address.');
  if (!payload.password || payload.password.length < MIN_PASSWORD_LENGTH) throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  if (!['student', 'admin', 'teacher'].includes(payload.role)) throw new Error('Choose Student, Admin, or Teacher.');
  if (payload.role === 'admin' && payload.code !== APP_CONFIG.adminInviteCode) throw new Error('Invalid admin special code.');
  if (payload.role === 'teacher' && payload.code !== APP_CONFIG.teacherInviteCode) throw new Error('Invalid teacher special code.');
  if (payload.mode === 'register' && (!payload.firstName || !payload.lastName)) throw new Error('Enter your first and last name.');
}

/**
 * Builds local demo profile.
 * @param {object} payload
 * @returns {object}
 */
function buildLocalProfile(payload) {
  const isExamClass = ['FORM_5', 'LOWER_SIXTH', 'UPPER_SIXTH'].includes(payload.currentClass);
  return {
    uid: `local_${payload.email}`,
    email: payload.email,
    role: payload.role,
    firstName: payload.firstName || 'Student',
    lastName: payload.lastName || 'User',
    currentClass: payload.currentClass || 'FORM_5',
    isExamClass,
    subjects: [payload.subject || 'Mathematics'],
    avatarInitials: `${(payload.firstName || 'S')[0]}${(payload.lastName || 'A')[0]}`.toUpperCase(),
    createdAt: new Date().toISOString(),
    isActive: true,
    streakDays: 3,
    totalStudyTime: 185,
  };
}

initAuthPage();
