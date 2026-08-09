/** AI tutor chat interface. Backend API should rate-limit real model calls. */
import { APP_CONFIG, STORAGE_KEYS } from './config.js';
import { getCurrentUser, readStore, showToast, writeStore, escapeHtml } from './utils.js';

let messages = readStore(STORAGE_KEYS.aiMessages, []);

/** Initializes AI tutor. */
export function initAiTutor() {
  try {
    renderMessages();
    document.querySelector('[data-ai-form]')?.addEventListener('submit', handleMessage);
  } catch (error) {
    console.error('AI tutor failed:', error);
  }
}

/** Handles chat submission. @param {SubmitEvent} event */
async function handleMessage(event) {
  event.preventDefault();
  try {
    const form = event.currentTarget;
    const data = new FormData(form);
    const prompt = String(data.get('message') || '').trim();
    const subject = String(data.get('subject') || 'Mathematics');
    if (prompt.length < 3) throw new Error('Ask a complete question.');
    const todayCount = messages.filter((item) => item.date === new Date().toDateString() && item.role === 'user').length;
    if (todayCount >= APP_CONFIG.aiDailyMessageLimit) throw new Error('Daily AI tutor limit reached. Try again tomorrow.');
    messages.push({ role: 'user', text: prompt, subject, date: new Date().toDateString() });
    renderMessages();
    form.reset();
    await respondWithDemoTutor(prompt, subject);
  } catch (error) {
    showToast(error.message || 'AI tutor failed.', 'danger');
  }
}

/**
 * Returns a safe demo response. Production should call a Cloud Function.
 * @param {string} prompt
 * @param {string} subject
 */
async function respondWithDemoTutor(prompt, subject) {
  const user = getCurrentUser() || { currentClass: 'FORM_5' };
  await new Promise((resolve) => setTimeout(resolve, 500));
  messages.push({
    role: 'assistant',
    subject,
    date: new Date().toDateString(),
    text: `For ${subject} at ${String(user.currentClass).replaceAll('_', ' ')}, first identify the formula or rule, substitute known values, and write each step clearly. Your question was: "${prompt}". Try solving a similar GCE past question after reading the explanation.`,
  });
  writeStore(STORAGE_KEYS.aiMessages, messages.slice(-30));
  renderMessages();
}

/** Renders messages. */
function renderMessages() {
  const mount = document.querySelector('[data-ai-messages]');
  if (!mount) return;
  mount.innerHTML = messages.length ? messages.map((message) => `
    <article class="card" style="margin-bottom:1rem; ${message.role === 'assistant' ? 'background:#f1f7ff' : ''}">
      <span class="badge ${message.role === 'assistant' ? 'badge--primary' : 'badge--accent'}">${message.role}</span>
      <p>${escapeHtml(message.text)}</p>
      <button class="btn btn--small btn--ghost" type="button" data-copy-message="${escapeHtml(message.text)}">Copy</button>
    </article>`).join('') : '<div class="empty-state">Ask the AI Tutor a question about a subject, topic, or GCE solution.</div>';
  document.querySelectorAll('[data-copy-message]').forEach((button) => button.addEventListener('click', async () => {
    await navigator.clipboard.writeText(button.dataset.copyMessage || '');
    showToast('Response copied.', 'success');
  }));
}

initAiTutor();
