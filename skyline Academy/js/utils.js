/**
 * Utility helpers for SKYLINE ACADEMY.
 */
import { APP_CONFIG, STORAGE_KEYS } from './config.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CAMEROON_PHONE_PATTERN = /^(\+?237)?[2368]\d{8}$/;

/**
 * Escapes unsafe characters before inserting text into HTML strings.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

/**
 * Safely parses JSON with fallback.
 * @param {string|null} raw
 * @param {unknown} fallback
 * @returns {unknown}
 */
export function parseJson(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    console.warn('JSON parse failed:', error);
    return fallback;
  }
}

/**
 * Reads localStorage with fallback.
 * @param {string} key
 * @param {unknown} fallback
 * @returns {unknown}
 */
export function readStore(key, fallback = null) {
  try {
    return parseJson(localStorage.getItem(key), fallback);
  } catch (error) {
    console.error('Unable to read localStorage:', error);
    return fallback;
  }
}

/**
 * Writes JSON data to localStorage.
 * @param {string} key
 * @param {unknown} value
 */
export function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error('Unable to write localStorage:', error);
  }
}

/**
 * Removes data from localStorage.
 * @param {string} key
 */
export function removeStore(key) {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    console.error('Unable to remove localStorage key:', error);
  }
}

/**
 * Formats XAF prices.
 * @param {number} amount
 * @returns {string}
 */
export function formatCurrency(amount) {
  const safeAmount = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return new Intl.NumberFormat('fr-CM', {
    style: 'currency',
    currency: APP_CONFIG.currency,
    maximumFractionDigits: 0,
  }).format(safeAmount);
}

/**
 * Validates an email address.
 * @param {string} email
 * @returns {boolean}
 */
export function isValidEmail(email) {
  return EMAIL_PATTERN.test(String(email).trim());
}

/**
 * Validates Cameroon phone numbers for MoMo/Orange Money.
 * @param {string} phone
 * @returns {boolean}
 */
export function isValidCameroonPhone(phone) {
  return CAMEROON_PHONE_PATTERN.test(String(phone).replaceAll(' ', '').trim());
}

/**
 * Gets current local user used by demo mode and page personalization.
 * @returns {object|null}
 */
export function getCurrentUser() {
  return readStore(STORAGE_KEYS.currentUser, null);
}

/**
 * Persists current user session in demo mode.
 * @param {object|null} user
 */
export function setCurrentUser(user) {
  if (!user) {
    removeStore(STORAGE_KEYS.currentUser);
    return;
  }
  writeStore(STORAGE_KEYS.currentUser, user);
}

/**
 * Returns initials. Defaults to user's requested initials-style profile.
 * @param {object|string|null} source
 * @returns {string}
 */
export function getInitials(source) {
  if (!source) return APP_CONFIG.defaultAvatarInitials;
  if (typeof source === 'string') return source.slice(0, 2).toUpperCase();
  const first = source.firstName?.[0] ?? 'S';
  const last = source.lastName?.[0] ?? 'A';
  return `${first}${last}`.toUpperCase();
}

/**
 * Shows a temporary toast message.
 * @param {string} message
 * @param {'info'|'success'|'danger'|'warning'} type
 */
export function showToast(message, type = 'info') {
  const region = document.querySelector('[data-toast-region]') || createToastRegion();
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  if (type === 'danger') toast.style.background = 'var(--color-danger)';
  if (type === 'success') toast.style.background = 'var(--color-emerald)';
  if (type === 'warning') {
    toast.style.background = 'var(--color-warning)';
    toast.style.color = '#221604';
  }
  region.appendChild(toast);
  window.setTimeout(() => toast.remove(), 4200);
}

/**
 * Creates a toast region if one is not present.
 * @returns {HTMLElement}
 */
function createToastRegion() {
  const region = document.createElement('div');
  region.className = 'toast-region';
  region.setAttribute('data-toast-region', 'true');
  document.body.appendChild(region);
  return region;
}

/**
 * Debounces a function.
 * @param {Function} callback
 * @param {number} wait
 * @returns {Function}
 */
export function debounce(callback, wait = 250) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => callback(...args), wait);
  };
}

/**
 * Generates a browser-safe id.
 * @param {string} prefix
 * @returns {string}
 */
export function makeId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

/**
 * Redirects based on selected role.
 * @param {'student'|'admin'|'teacher'|'parent'} role
 */
export function routeAfterAuth(role) {
  if (role === 'admin') window.location.href = './admin/dashboard.html';
  else window.location.href = './dashboard.html';
}

/**
 * Adds animated click feedback to all buttons.
 */
export function enhanceButtonEffects() {
  document.addEventListener('pointerdown', (event) => {
    const button = event.target.closest('.btn');
    if (!button) return;
    button.classList.add('is-clicking');
    window.setTimeout(() => button.classList.remove('is-clicking'), 170);
  });
}
