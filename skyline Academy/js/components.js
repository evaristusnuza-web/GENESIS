/**
 * Reusable interface components: navigation, footer, modals, auth gates.
 */
import { APP_CONFIG } from './config.js';
import { enhanceButtonEffects, getCurrentUser, getInitials, showToast } from './utils.js';
import { seedDemoData } from './firestore.js';

const rootPrefix = getRootPrefix();
const navItems = [
  { label: 'Dashboard', href: `${rootPrefix}pages/dashboard.html`, page: 'dashboard' },
  { label: 'Resources', href: `${rootPrefix}pages/resources.html`, page: 'resources' },
  { label: 'Store', href: `${rootPrefix}pages/shop.html`, page: 'shop' },
  { label: 'Flashcards', href: `${rootPrefix}pages/flashcards.html`, page: 'flashcards' },
  { label: 'Quiz', href: `${rootPrefix}pages/quiz.html`, page: 'quiz' },
  { label: 'Tracker', href: `${rootPrefix}pages/tracker.html`, page: 'tracker' },
  { label: 'AI Tutor', href: `${rootPrefix}pages/ai-tutor.html`, page: 'ai-tutor' },
];

/**
 * Initializes common UI components.
 */
export function initComponents() {
  try {
    seedDemoData();
    renderHeader();
    renderFooter();
    enhanceButtonEffects();
    protectAdminPages();
    bindModalControls();
    window.SkylineToast = showToast;
  } catch (error) {
    console.error('Component initialization failed:', error);
  }
}

/**
 * Renders the site header into data-header placeholders.
 */
export function renderHeader() {
  const mount = document.querySelector('[data-header]');
  if (!mount) return;
  const currentPage = document.body.dataset.page || '';
  const user = getCurrentUser();
  const isAdmin = user?.role === 'admin';
  const extra = isAdmin ? `<li><a class="nav-link ${currentPage.startsWith('admin') ? 'is-active' : ''}" href="${rootPrefix}pages/admin/dashboard.html">Admin</a></li>` : '';
  mount.innerHTML = `
    <a class="skip-link" href="#main-content">Skip to content</a>
    <header class="site-header" aria-label="Main header">
      <div class="container site-header__inner">
        <a class="brand" href="${rootPrefix}index.html" aria-label="${APP_CONFIG.appName} home">
          <span class="brand__mark">SA</span>
          <span class="brand__name">${APP_CONFIG.appName}</span>
        </a>
        <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="main-navigation">Menu</button>
        <nav aria-label="Primary navigation">
          <ul class="nav-list" id="main-navigation">
            ${navItems.map((item) => `<li><a class="nav-link ${currentPage === item.page ? 'is-active' : ''}" href="${item.href}">${item.label}</a></li>`).join('')}
            ${extra}
          </ul>
        </nav>
        <a class="user-chip" href="${user ? `${rootPrefix}pages/profile.html` : `${rootPrefix}pages/login.html`}">
          <span class="user-chip__initials">${getInitials(user)}</span>
          <span>${user ? user.firstName || 'Profile' : 'Login'}</span>
        </a>
      </div>
    </header>`;

  const toggle = mount.querySelector('.nav-toggle');
  const nav = mount.querySelector('.nav-list');
  toggle?.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(isOpen));
  });
}

/**
 * Renders the site footer into data-footer placeholders.
 */
export function renderFooter() {
  const mount = document.querySelector('[data-footer]');
  if (!mount) return;
  mount.innerHTML = `
    <footer class="site-footer">
      <div class="container site-footer__grid">
        <div>
          <a class="brand" href="${rootPrefix}index.html"><span class="brand__mark">SA</span><span class="brand__name">${APP_CONFIG.appName}</span></a>
          <p>Intelligent learning, secure commerce, and GCE preparation for Cameroonian students from Form 1 to Upper Sixth.</p>
        </div>
        <div><h3>Learn</h3><ul><li><a href="${rootPrefix}pages/resources.html">Past Questions</a></li><li><a href="${rootPrefix}pages/quiz.html">Quiz Practice</a></li><li><a href="${rootPrefix}pages/flashcards.html">Flashcards</a></li></ul></div>
        <div><h3>Platform</h3><ul><li><a href="${rootPrefix}pages/shop.html">Store</a></li><li><a href="${rootPrefix}pages/tracker.html">Study Tracker</a></li><li><a href="${rootPrefix}pages/ai-tutor.html">AI Tutor</a></li></ul></div>
        <div><h3>Security</h3><ul><li>Protected downloads</li><li>Campay MoMo/Orange</li><li>Admin-only publishing</li></ul></div>
      </div>
    </footer>`;
}

/**
 * Opens a modal by id.
 * @param {string} modalId
 */
export function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.add('is-open');
}

/**
 * Closes a modal by id.
 * @param {string} modalId
 */
export function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.remove('is-open');
}

/**
 * Binds buttons using data-modal-open and data-modal-close.
 */
function bindModalControls() {
  document.addEventListener('click', (event) => {
    const open = event.target.closest('[data-modal-open]');
    const close = event.target.closest('[data-modal-close]');
    if (open) openModal(open.dataset.modalOpen);
    if (close) closeModal(close.dataset.modalClose);
    if (event.target.classList.contains('modal-backdrop')) event.target.classList.remove('is-open');
  });
}

/**
 * Prevents non-admin demo users from viewing admin CMS pages.
 */
function protectAdminPages() {
  if (!document.body.dataset.page?.startsWith('admin')) return;
  const user = getCurrentUser();
  if (user?.role !== 'admin') {
    showToast('Admin access requires login with the special admin code.', 'warning');
    const loginPath = rootPrefix === '../../' ? '../login.html' : `${rootPrefix}pages/login.html`;
    window.setTimeout(() => { window.location.href = loginPath; }, 900);
  }
}

/**
 * Computes relative path prefix for root, pages, and nested admin pages.
 * @returns {string}
 */
function getRootPrefix() {
  const path = window.location.pathname;
  if (path.includes('/pages/admin/')) return '../../';
  if (path.includes('/pages/')) return '../';
  return './';
}

initComponents();
