/**
 * Firestore data access layer with local demo fallback.
 */
import { STORAGE_KEYS } from './config.js';
import { escapeHtml, makeId, readStore, writeStore } from './utils.js';

const DEMO_DB_KEY = 'skyline.demoDb.v1';

const demoData = {
  lessons: [
    { id: 'lesson_quad', title: 'Quadratic Equations', subject: 'Mathematics', classLevel: 'FORM_4', topic: 'Algebra', published: true, content: 'Learn factorisation, completing the square, and the quadratic formula with GCE-style worked examples.' },
    { id: 'lesson_newton', title: 'Newtonian Mechanics', subject: 'Physics', classLevel: 'UPPER_SIXTH', topic: 'Mechanics', published: true, content: 'Understand force, acceleration, momentum, and energy conservation.' },
    { id: 'lesson_organic', title: 'Organic Chemistry Basics', subject: 'Chemistry', classLevel: 'LOWER_SIXTH', topic: 'Hydrocarbons', published: true, content: 'Functional groups, naming rules, reactions, and lab safety.' },
  ],
  questions: [
    { id: 'q_math_2023_1', examType: 'GCE_O_LEVEL', subject: 'Mathematics', year: 2023, paper: 'Paper 1', question: 'Solve for x: 2x + 5 = 13', choices: ['x = 4', 'x = 5', 'x = 6', 'x = 9'], correctAnswer: 0, explanation: 'Subtract 5 from both sides to get 2x = 8. Divide by 2, so x = 4.', tags: ['algebra', 'equations'], classLevel: 'FORM_5', published: true },
    { id: 'q_phy_2022_1', examType: 'GCE_A_LEVEL', subject: 'Physics', year: 2022, paper: 'Paper 2', question: 'Which quantity is conserved in an elastic collision?', choices: ['Kinetic energy only', 'Momentum only', 'Both momentum and kinetic energy', 'Neither'], correctAnswer: 2, explanation: 'In an elastic collision, total momentum and total kinetic energy are conserved.', tags: ['mechanics'], classLevel: 'UPPER_SIXTH', published: true },
    { id: 'q_bio_2021_1', examType: 'GCE_O_LEVEL', subject: 'Biology', year: 2021, paper: 'Paper 1', question: 'What is the site of photosynthesis in a plant cell?', choices: ['Mitochondrion', 'Chloroplast', 'Nucleus', 'Ribosome'], correctAnswer: 1, explanation: 'Chloroplasts contain chlorophyll for trapping light energy.', tags: ['plants'], classLevel: 'FORM_5', published: true },
  ],
  products: [
    { id: 'prod_math_digital', title: 'GCE O Level Mathematics Past Questions Pack', type: 'digital', category: 'past_questions_pack', subject: 'Mathematics', classLevel: 'FORM_5', price: 3500, stock: null, description: 'PDF pack with answers and detailed corrections from 2014-2025.', imageUrls: [], fileUrl: 'digital/math-o-level-pack.pdf', published: true },
    { id: 'prod_physics_book', title: 'Physics Upper Sixth Revision Textbook', type: 'physical', category: 'textbook', subject: 'Physics', classLevel: 'UPPER_SIXTH', price: 6500, stock: 12, description: 'Printed revision guide with diagrams, worked examples, and exam tips.', imageUrls: [], fileUrl: null, published: true },
    { id: 'prod_chem_digital', title: 'A Level Chemistry Formula Sheets', type: 'digital', category: 'textbook', subject: 'Chemistry', classLevel: 'UPPER_SIXTH', price: 2500, stock: null, description: 'Protected digital download after full payment confirmation.', imageUrls: [], fileUrl: 'digital/chemistry-formulas.pdf', published: true },
    { id: 'prod_english_book', title: 'English Language Essay Mastery Workbook', type: 'physical', category: 'textbook', subject: 'English Language', classLevel: 'FORM_5', price: 4500, stock: 6, description: 'Physical workbook for summaries, composition, grammar and comprehension.', imageUrls: [], fileUrl: null, published: true },
  ],
  orders: [],
  payments: [],
  entitlements: [],
  attempts: [],
  studySessions: [],
  weaknesses: [],
  flashcardDecks: [
    { id: 'deck_physics', userId: 'demo', title: 'Physics Formulas', subject: 'Physics', cardCount: 2, createdAt: new Date().toISOString(), cards: [
      { id: 'card_newton', front: 'What is Newton\'s Second Law?', back: 'Force equals mass times acceleration: F = ma.', difficulty: 2, interval: 1, nextReview: new Date().toISOString(), reviewCount: 0 },
      { id: 'card_ohm', front: 'State Ohm\'s Law.', back: 'V = IR, where V is voltage, I is current, and R is resistance.', difficulty: 2, interval: 1, nextReview: new Date().toISOString(), reviewCount: 0 },
    ] },
  ],
};

/**
 * Seeds local demo data once.
 */
export function seedDemoData() {
  try {
    if (readStore(STORAGE_KEYS.seed, false)) return;
    writeStore(DEMO_DB_KEY, demoData);
    writeStore(STORAGE_KEYS.seed, true);
  } catch (error) {
    console.error('Unable to seed demo data:', error);
  }
}

/**
 * Reads the local demo database.
 * @returns {object}
 */
export function getDemoDb() {
  seedDemoData();
  return readStore(DEMO_DB_KEY, demoData);
}

/**
 * Writes the local demo database.
 * @param {object} db
 */
export function setDemoDb(db) {
  writeStore(DEMO_DB_KEY, db);
}

/**
 * Gets published lessons.
 * @param {object} filters
 * @returns {Promise<Array<object>>}
 */
export async function getLessons(filters = {}) {
  try {
    const db = getDemoDb();
    return db.lessons.filter((lesson) => matchesFilters(lesson, filters));
  } catch (error) {
    console.error('Failed to get lessons:', error);
    return [];
  }
}

/**
 * Gets questions for resources or quizzes.
 * @param {object} filters
 * @returns {Promise<Array<object>>}
 */
export async function getQuestions(filters = {}) {
  try {
    const db = getDemoDb();
    return db.questions.filter((question) => matchesFilters(question, filters));
  } catch (error) {
    console.error('Failed to get questions:', error);
    return [];
  }
}

/**
 * Gets products.
 * @param {object} filters
 * @returns {Promise<Array<object>>}
 */
export async function getProducts(filters = {}) {
  try {
    const db = getDemoDb();
    return db.products.filter((product) => matchesFilters(product, filters));
  } catch (error) {
    console.error('Failed to get products:', error);
    return [];
  }
}

/**
 * Gets one product by id.
 * @param {string} productId
 * @returns {Promise<object|null>}
 */
export async function getProductById(productId) {
  try {
    if (!productId) return null;
    return getDemoDb().products.find((product) => product.id === productId) ?? null;
  } catch (error) {
    console.error('Failed to get product:', error);
    return null;
  }
}

/**
 * Adds or updates a collection item in demo CMS.
 * @param {string} collection
 * @param {object} payload
 * @returns {Promise<object>}
 */
export async function upsertItem(collection, payload) {
  try {
    if (!collection || typeof payload !== 'object') throw new Error('Invalid CMS payload.');
    const db = getDemoDb();
    const item = { ...payload, id: payload.id || makeId(collection), updatedAt: new Date().toISOString() };
    const list = db[collection] || [];
    const index = list.findIndex((entry) => entry.id === item.id);
    if (index >= 0) list[index] = item;
    else list.unshift(item);
    db[collection] = list;
    setDemoDb(db);
    return item;
  } catch (error) {
    console.error('Failed to save item:', error);
    throw error;
  }
}

/**
 * Creates a demo order. Production order creation must happen in Cloud Functions.
 * @param {object} order
 * @returns {Promise<object>}
 */
export async function createDemoOrder(order) {
  try {
    const db = getDemoDb();
    const newOrder = { ...order, id: makeId('order'), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    db.orders.unshift(newOrder);
    setDemoDb(db);
    return newOrder;
  } catch (error) {
    console.error('Failed to create demo order:', error);
    throw error;
  }
}

/**
 * Records quiz attempt.
 * @param {object} attempt
 * @returns {Promise<object>}
 */
export async function saveAttempt(attempt) {
  try {
    const db = getDemoDb();
    const safeAttempt = { ...attempt, id: makeId('attempt'), timestamp: new Date().toISOString() };
    db.attempts.unshift(safeAttempt);
    setDemoDb(db);
    return safeAttempt;
  } catch (error) {
    console.error('Failed to save attempt:', error);
    throw error;
  }
}

/**
 * Saves a study session.
 * @param {object} session
 * @returns {Promise<object>}
 */
export async function saveStudySession(session) {
  try {
    const db = getDemoDb();
    const safeSession = { ...session, id: makeId('session'), date: new Date().toISOString() };
    db.studySessions.unshift(safeSession);
    setDemoDb(db);
    return safeSession;
  } catch (error) {
    console.error('Failed to save session:', error);
    throw error;
  }
}

/**
 * Retrieves flashcard decks.
 * @param {string} userId
 * @returns {Promise<Array<object>>}
 */
export async function getFlashcardDecks(userId = 'demo') {
  try {
    const db = getDemoDb();
    return db.flashcardDecks.filter((deck) => deck.userId === userId || deck.userId === 'demo');
  } catch (error) {
    console.error('Failed to get decks:', error);
    return [];
  }
}

/**
 * Saves a deck with cards.
 * @param {object} deck
 * @returns {Promise<object>}
 */
export async function saveFlashcardDeck(deck) {
  try {
    return upsertItem('flashcardDecks', {
      ...deck,
      title: escapeHtml(deck.title),
      cardCount: Array.isArray(deck.cards) ? deck.cards.length : 0,
    });
  } catch (error) {
    console.error('Failed to save deck:', error);
    throw error;
  }
}

/**
 * Filters records against exact, non-empty filter values.
 * @param {object} item
 * @param {object} filters
 * @returns {boolean}
 */
function matchesFilters(item, filters) {
  return Object.entries(filters).every(([key, value]) => {
    if (!value || value === 'all') return true;
    if (key === 'search') {
      const haystack = Object.values(item).join(' ').toLowerCase();
      return haystack.includes(String(value).toLowerCase());
    }
    return String(item[key]) === String(value);
  });
}
