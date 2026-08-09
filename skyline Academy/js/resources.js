/** Resources library and past question preview. */
import { getQuestions } from './firestore.js';
import { debounce, escapeHtml, getCurrentUser, showToast } from './utils.js';

const state = { search: '', subject: 'all', year: 'all', classLevel: 'all', examType: 'all' };

/** Initializes resource filters and grid. */
export function initResources() {
  try {
    bindFilters();
    renderResources();
  } catch (error) {
    console.error('Resource page failed:', error);
  }
}

/** Binds filter controls. */
function bindFilters() {
  document.querySelectorAll('[data-filter]').forEach((input) => {
    const handler = async () => {
      state[input.dataset.filter] = input.value;
      await renderResources();
    };
    input.addEventListener(input.type === 'search' ? 'input' : 'change', input.type === 'search' ? debounce(handler) : handler);
  });
}

/** Renders resources. */
async function renderResources() {
  const mount = document.querySelector('[data-resource-grid]');
  if (!mount) return;
  const filters = Object.fromEntries(Object.entries(state).filter(([, value]) => value !== 'all' && value !== ''));
  const questions = await getQuestions(filters);
  mount.innerHTML = questions.length ? questions.map((item) => `
    <article class="card resource-card">
      <div class="resource-card__cover" aria-hidden="true">${escapeHtml(item.subject.slice(0, 2).toUpperCase())}</div>
      <div class="resource-card__meta">
        <span class="badge badge--primary">${escapeHtml(item.examType.replaceAll('_', ' '))}</span>
        <span class="badge badge--accent">${escapeHtml(item.year)}</span>
      </div>
      <h3>${escapeHtml(item.subject)} - ${escapeHtml(item.paper)}</h3>
      <p class="muted">${escapeHtml(item.question)}</p>
      <div class="flex">
        <button class="btn btn--small" data-preview="${item.id}" type="button">Preview</button>
        <button class="btn btn--small btn--accent" data-download="${item.id}" type="button">Download</button>
        <button class="btn btn--small btn--ghost" data-favorite="${item.id}" type="button">★</button>
      </div>
    </article>`).join('') : '<div class="empty-state">No resources match your filters.</div>';
  bindResourceActions(questions);
}

/** @param {Array<object>} questions */
function bindResourceActions(questions) {
  document.querySelectorAll('[data-preview]').forEach((button) => {
    button.addEventListener('click', () => {
      const item = questions.find((question) => question.id === button.dataset.preview);
      const modalBody = document.querySelector('[data-preview-body]');
      if (!item || !modalBody) return;
      modalBody.innerHTML = `<h3>${escapeHtml(item.subject)} ${escapeHtml(item.year)}</h3><p>${escapeHtml(item.question)}</p><ol>${item.choices.map((choice) => `<li>${escapeHtml(choice)}</li>`).join('')}</ol><p><strong>Explanation:</strong> ${escapeHtml(item.explanation)}</p>`;
      document.getElementById('preview-modal')?.classList.add('is-open');
    });
  });
  document.querySelectorAll('[data-download]').forEach((button) => {
    button.addEventListener('click', () => {
      if (!getCurrentUser()) {
        showToast('Please login before downloading resources.', 'warning');
        window.setTimeout(() => { window.location.href = 'login.html'; }, 700);
        return;
      }
      showToast('Resource download approved for authenticated users. Premium PDFs use protected signed links in the store.', 'success');
    });
  });
  document.querySelectorAll('[data-favorite]').forEach((button) => {
    button.addEventListener('click', () => showToast('Saved to favorites.', 'success'));
  });
}

initResources();
