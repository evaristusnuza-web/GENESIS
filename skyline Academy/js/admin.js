/** Admin CMS for lessons, questions, products, and orders. */
import { SUBJECTS, CLASS_LEVELS } from './config.js';
import { getDemoDb, upsertItem } from './firestore.js';
import { uploadProductAsset } from './storage.js';
import { escapeHtml, makeId, showToast } from './utils.js';

/** Initializes admin dashboard or editor page. */
export function initAdmin() {
  try {
    populateAdminSelects();
    renderAdminStats();
    bindCmsForms();
    renderAdminTables();
    bindRichTextButtons();
  } catch (error) {
    console.error('Admin init failed:', error);
  }
}

/** Populates selects. */
function populateAdminSelects() {
  document.querySelectorAll('[data-admin-subjects]').forEach((select) => { select.innerHTML = SUBJECTS.map((item) => `<option value="${item}">${item}</option>`).join(''); });
  document.querySelectorAll('[data-admin-classes]').forEach((select) => { select.innerHTML = CLASS_LEVELS.map((item) => `<option value="${item}">${item.replaceAll('_', ' ')}</option>`).join(''); });
}

/** Renders overview statistics. */
function renderAdminStats() {
  const db = getDemoDb();
  setText('[data-stat-lessons]', db.lessons.length);
  setText('[data-stat-questions]', db.questions.length);
  setText('[data-stat-products]', db.products.length);
  setText('[data-stat-orders]', db.orders.length);
}

/** Binds create/edit forms. */
function bindCmsForms() {
  document.querySelector('[data-lesson-form]')?.addEventListener('submit', async (event) => saveCmsForm(event, 'lessons'));
  document.querySelector('[data-question-form]')?.addEventListener('submit', async (event) => saveCmsForm(event, 'questions'));
  document.querySelector('[data-product-form]')?.addEventListener('submit', async (event) => saveProduct(event));
  document.querySelector('[data-csv-import]')?.addEventListener('change', importCsvQuestions);
}

/**
 * Saves simple CMS forms.
 * @param {SubmitEvent} event
 * @param {string} collection
 */
async function saveCmsForm(event, collection) {
  event.preventDefault();
  try {
    const data = new FormData(event.currentTarget);
    const payload = Object.fromEntries(data.entries());
    if (collection === 'questions') {
      payload.choices = [payload.choiceA, payload.choiceB, payload.choiceC, payload.choiceD];
      payload.correctAnswer = Number(payload.correctAnswer);
      payload.tags = String(payload.tags || '').split(',').map((tag) => tag.trim()).filter(Boolean);
    }
    payload.id = payload.id || makeId(collection);
    payload.published = data.get('published') === 'on';
    await upsertItem(collection, payload);
    showToast('Saved successfully.', 'success');
    event.currentTarget.reset();
    renderAdminTables();
    renderAdminStats();
  } catch (error) {
    showToast(error.message || 'Save failed.', 'danger');
  }
}

/** @param {SubmitEvent} event */
async function saveProduct(event) {
  event.preventDefault();
  try {
    const data = new FormData(event.currentTarget);
    const imageFile = data.get('image');
    const digitalFile = data.get('digitalFile');
    const imageUrl = imageFile?.size ? await uploadProductAsset(imageFile, 'image') : '';
    const fileUrl = digitalFile?.size ? await uploadProductAsset(digitalFile, 'digital') : '';
    const payload = {
      id: data.get('id') || makeId('products'),
      title: data.get('title'),
      type: data.get('type'),
      category: data.get('category'),
      subject: data.get('subject'),
      classLevel: data.get('classLevel'),
      price: Number(data.get('price')),
      stock: data.get('type') === 'digital' ? null : Number(data.get('stock') || 0),
      description: data.get('description'),
      imageUrls: imageUrl ? [imageUrl] : [],
      fileUrl,
      published: data.get('published') === 'on',
      createdAt: new Date().toISOString(),
    };
    await upsertItem('products', payload);
    showToast('Product saved.', 'success');
    event.currentTarget.reset();
    renderAdminTables();
  } catch (error) {
    showToast(error.message || 'Product save failed.', 'danger');
  }
}

/** Renders admin tables depending on page markers. */
function renderAdminTables() {
  const db = getDemoDb();
  renderRows('[data-lessons-table]', db.lessons, ['title', 'subject', 'classLevel', 'published']);
  renderRows('[data-questions-table]', db.questions, ['examType', 'subject', 'year', 'paper']);
  renderRows('[data-products-table]', db.products, ['title', 'type', 'price', 'stock']);
  renderRows('[data-orders-table]', db.orders, ['id', 'paymentStatus', 'fulfillmentStatus', 'total']);
  const lowStock = document.querySelector('[data-low-stock]');
  if (lowStock) lowStock.innerHTML = db.products.filter((item) => item.type === 'physical' && Number(item.stock) <= 10).map((item) => `<li class="goal-item"><span>${escapeHtml(item.title)}</span><span class="low-stock">${item.stock} left</span></li>`).join('') || '<li class="goal-item">No low-stock products.</li>';
}

/** @param {string} selector @param {Array<object>} rows @param {Array<string>} columns */
function renderRows(selector, rows, columns) {
  const table = document.querySelector(selector);
  if (!table) return;
  table.innerHTML = rows.map((row) => `<tr>${columns.map((column) => `<td>${escapeHtml(row[column])}</td>`).join('')}<td><button class="btn btn--small btn--ghost" type="button">Edit</button></td></tr>`).join('') || '<tr><td colspan="6">No records yet.</td></tr>';
}

/** @param {string} selector @param {string|number} value */
function setText(selector, value) {
  const node = document.querySelector(selector);
  if (node) node.textContent = value;
}

/** Adds simple rich-text actions. */
function bindRichTextButtons() {
  document.querySelectorAll('[data-format]').forEach((button) => button.addEventListener('click', () => document.execCommand(button.dataset.format, false, null)));
}

/** Imports CSV question rows. @param {Event} event */
async function importCsvQuestions(event) {
  try {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = text.split('\n').slice(1).filter(Boolean);
    for (const row of rows) {
      const [examType, subject, year, paper, question, choiceA, choiceB, choiceC, choiceD, correctAnswer] = row.split(',');
      await upsertItem('questions', { id: makeId('questions'), examType, subject, year: Number(year), paper, question, choices: [choiceA, choiceB, choiceC, choiceD], correctAnswer: Number(correctAnswer), published: false });
    }
    showToast(`${rows.length} questions imported. Review before publishing.`, 'success');
    renderAdminTables();
  } catch (error) {
    showToast(error.message || 'CSV import failed.', 'danger');
  }
}

initAdmin();
