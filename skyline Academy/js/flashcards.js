/** Flashcards with a simple spaced repetition system. */
import { getFlashcardDecks, saveFlashcardDeck } from './firestore.js';
import { escapeHtml, getCurrentUser, makeId, showToast } from './utils.js';

let decks = [];
let activeDeck = null;
let activeIndex = 0;

/** Initializes flashcards page. */
export async function initFlashcards() {
  try {
    const user = getCurrentUser() || { uid: 'demo' };
    decks = await getFlashcardDecks(user.uid);
    renderDecks();
    bindDeckForm(user.uid);
    bindCardForm();
    bindReviewButtons();
  } catch (error) {
    console.error('Flashcards failed:', error);
  }
}

/** Renders deck cards. */
function renderDecks() {
  const mount = document.querySelector('[data-deck-grid]');
  if (!mount) return;
  mount.innerHTML = decks.map((deck) => `
    <article class="card">
      <span class="badge badge--primary">${escapeHtml(deck.subject)}</span>
      <h3>${escapeHtml(deck.title)}</h3>
      <p class="muted">${deck.cardCount || deck.cards?.length || 0} cards • due today</p>
      <button class="btn btn--small" type="button" data-open-deck="${deck.id}">Review deck</button>
    </article>`).join('');
  document.querySelectorAll('[data-open-deck]').forEach((button) => {
    button.addEventListener('click', () => {
      activeDeck = decks.find((deck) => deck.id === button.dataset.openDeck);
      activeIndex = 0;
      renderActiveCard();
    });
  });
}

/** @param {string} userId */
function bindDeckForm(userId) {
  const form = document.querySelector('[data-deck-form]');
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const data = new FormData(form);
      const deck = { id: makeId('deck'), userId, title: data.get('title'), subject: data.get('subject'), cards: [], createdAt: new Date().toISOString() };
      await saveFlashcardDeck(deck);
      decks.unshift(deck);
      renderDecks();
      form.reset();
      document.getElementById('deck-modal')?.classList.remove('is-open');
      showToast('Deck created.', 'success');
    } catch (error) {
      showToast(error.message || 'Could not create deck.', 'danger');
    }
  });
}

/** Binds add-card form. */
function bindCardForm() {
  const form = document.querySelector('[data-card-form]');
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      if (!activeDeck) throw new Error('Open a deck before adding cards.');
      const data = new FormData(form);
      activeDeck.cards = activeDeck.cards || [];
      activeDeck.cards.push({ id: makeId('card'), front: data.get('front'), back: data.get('back'), difficulty: 2, interval: 1, nextReview: new Date().toISOString(), reviewCount: 0 });
      activeDeck.cardCount = activeDeck.cards.length;
      await saveFlashcardDeck(activeDeck);
      renderDecks();
      renderActiveCard();
      form.reset();
      showToast('Card added.', 'success');
    } catch (error) {
      showToast(error.message || 'Could not add card.', 'danger');
    }
  });
}

/** Renders active card. */
function renderActiveCard() {
  const stage = document.querySelector('[data-flashcard-stage]');
  if (!stage || !activeDeck) return;
  const cards = activeDeck.cards || [];
  const card = cards[activeIndex];
  document.querySelector('[data-active-deck-title]').textContent = activeDeck.title;
  if (!card) {
    stage.innerHTML = '<div class="empty-state">No cards in this deck. Add one below.</div>';
    return;
  }
  stage.innerHTML = `
    <div class="flashcard" data-flashcard>
      <div class="flashcard__face flashcard__front">${escapeHtml(card.front)}</div>
      <div class="flashcard__face flashcard__back">${escapeHtml(card.back)}</div>
    </div>`;
  stage.querySelector('[data-flashcard]')?.addEventListener('click', (event) => event.currentTarget.classList.toggle('is-flipped'));
  const progress = document.querySelector('[data-card-progress]');
  if (progress) progress.textContent = `${activeIndex + 1} / ${cards.length}`;
}

/** Binds SRS buttons. */
function bindReviewButtons() {
  document.querySelectorAll('[data-review-rating]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        if (!activeDeck?.cards?.[activeIndex]) throw new Error('Open a deck first.');
        updateCardSchedule(activeDeck.cards[activeIndex], Number(button.dataset.reviewRating));
        activeIndex = (activeIndex + 1) % activeDeck.cards.length;
        await saveFlashcardDeck(activeDeck);
        renderActiveCard();
      } catch (error) {
        showToast(error.message || 'Review failed.', 'danger');
      }
    });
  });
}

/**
 * Applies a lightweight SRS interval update.
 * @param {object} card
 * @param {number} rating
 */
function updateCardSchedule(card, rating) {
  const multiplier = [0.5, 1, 2, 3][Math.max(0, Math.min(3, rating))];
  card.reviewCount = Number(card.reviewCount || 0) + 1;
  card.difficulty = Math.max(1, Math.min(5, Number(card.difficulty || 2) + (rating < 2 ? 1 : -0.25)));
  card.interval = Math.max(1, Math.round(Number(card.interval || 1) * multiplier));
  const next = new Date();
  next.setDate(next.getDate() + card.interval);
  card.nextReview = next.toISOString();
}

initFlashcards();
