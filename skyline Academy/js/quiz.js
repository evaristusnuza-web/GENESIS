/** Quiz practice engine. */
import { APP_CONFIG } from './config.js';
import { getQuestions, saveAttempt } from './firestore.js';
import { escapeHtml, getCurrentUser, showToast } from './utils.js';

let quiz = [];
let current = 0;
let answers = new Map();
let secondsLeft = 15 * 60;
let timerId = null;

/** Initializes quiz page. */
export function initQuiz() {
  try {
    document.querySelector('[data-start-quiz]')?.addEventListener('click', startQuiz);
    document.querySelector('[data-prev-question]')?.addEventListener('click', () => moveQuestion(-1));
    document.querySelector('[data-next-question]')?.addEventListener('click', () => moveQuestion(1));
    document.querySelector('[data-submit-quiz]')?.addEventListener('click', submitQuiz);
  } catch (error) {
    console.error('Quiz init failed:', error);
  }
}

/** Starts quiz with filters. */
async function startQuiz() {
  try {
    const filters = {
      subject: document.querySelector('[name="subject"]')?.value || 'all',
      examType: document.querySelector('[name="examType"]')?.value || 'all',
      classLevel: document.querySelector('[name="classLevel"]')?.value || 'all',
    };
    quiz = (await getQuestions(filters)).slice(0, APP_CONFIG.maxQuizQuestions);
    if (!quiz.length) throw new Error('No questions available for those filters.');
    current = 0;
    answers = new Map();
    secondsLeft = 15 * 60;
    document.querySelector('[data-quiz-area]')?.classList.remove('hidden');
    renderQuestion();
    startTimer();
  } catch (error) {
    showToast(error.message || 'Could not start quiz.', 'danger');
  }
}

/** Renders current question. */
function renderQuestion() {
  const mount = document.querySelector('[data-question-card]');
  if (!mount) return;
  const item = quiz[current];
  mount.innerHTML = `
    <p class="badge badge--primary">Question ${current + 1} of ${quiz.length}</p>
    <h2>${escapeHtml(item.question)}</h2>
    <div class="option-list">
      ${item.choices.map((choice, index) => `<button class="option-card ${answers.get(item.id) === index ? 'is-selected' : ''}" type="button" data-choice="${index}"><strong>${String.fromCharCode(65 + index)}.</strong> ${escapeHtml(choice)}</button>`).join('')}
    </div>`;
  mount.querySelectorAll('[data-choice]').forEach((button) => {
    button.addEventListener('click', () => {
      answers.set(item.id, Number(button.dataset.choice));
      renderQuestion();
    });
  });
}

/** @param {number} step */
function moveQuestion(step) {
  current = Math.max(0, Math.min(quiz.length - 1, current + step));
  renderQuestion();
}

/** Starts timer. */
function startTimer() {
  clearInterval(timerId);
  timerId = setInterval(() => {
    secondsLeft -= 1;
    const node = document.querySelector('[data-timer]');
    if (node) node.textContent = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;
    if (secondsLeft <= 0) submitQuiz();
  }, 1000);
}

/** Submits quiz and displays results. */
async function submitQuiz() {
  try {
    clearInterval(timerId);
    const user = getCurrentUser() || { uid: 'demo' };
    let correct = 0;
    for (const item of quiz) {
      const chosenAnswer = answers.get(item.id);
      const isCorrect = chosenAnswer === item.correctAnswer;
      if (isCorrect) correct += 1;
      await saveAttempt({ userId: user.uid, questionId: item.id, subject: item.subject, chosenAnswer, isCorrect, score: isCorrect ? 1 : 0 });
    }
    const mount = document.querySelector('[data-results]');
    if (!mount) return;
    mount.classList.remove('hidden');
    mount.innerHTML = `<h2>Your score: ${correct}/${quiz.length}</h2><p class="muted">Review the explanations below.</p>${quiz.map((item) => `<div class="card"><strong>${escapeHtml(item.question)}</strong><p>${escapeHtml(item.explanation)}</p></div>`).join('')}`;
    showToast('Quiz submitted and saved to your attempts.', 'success');
  } catch (error) {
    showToast(error.message || 'Submit failed.', 'danger');
  }
}

initQuiz();
