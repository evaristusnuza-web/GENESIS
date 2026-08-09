/** Dashboard personalization and analytics. */
import { getCurrentUser } from './utils.js';
import { getDemoDb } from './firestore.js';

/** Initializes dashboard widgets. */
export function initDashboard() {
  try {
    const user = getCurrentUser() || { firstName: 'Scholar', currentClass: 'FORM_5', streakDays: 0, totalStudyTime: 0, subjects: ['Mathematics'] };
    document.querySelectorAll('[data-user-name]').forEach((node) => { node.textContent = user.firstName; });
    document.querySelectorAll('[data-user-class]').forEach((node) => { node.textContent = String(user.currentClass).replaceAll('_', ' '); });
    setText('[data-streak-days]', user.streakDays || 0);
    setText('[data-study-time]', `${user.totalStudyTime || 0} min`);
    renderActivities();
    renderRecommendations(user);
    document.querySelector('[data-teacher-tools]')?.classList.toggle('hidden', user.role !== 'teacher');
  } catch (error) {
    console.error('Dashboard failed:', error);
  }
}

/** @param {string} selector @param {string|number} value */
function setText(selector, value) {
  const node = document.querySelector(selector);
  if (node) node.textContent = value;
}

/** Renders recent activity from local attempts and sessions. */
function renderActivities() {
  const mount = document.querySelector('[data-activity-list]');
  if (!mount) return;
  const db = getDemoDb();
  const activities = [
    ...db.attempts.slice(0, 3).map((item) => ({ label: 'Quiz attempt', detail: `${item.subject || 'Practice'} • ${item.isCorrect ? 'Correct' : 'Review needed'}` })),
    ...db.studySessions.slice(0, 3).map((item) => ({ label: 'Study session', detail: `${item.subject} • ${item.duration} minutes` })),
  ].slice(0, 5);
  mount.innerHTML = activities.length ? activities.map((activity) => `
    <li class="activity-item"><span><strong>${activity.label}</strong><br><span class="muted">${activity.detail}</span></span><span class="badge badge--success">Today</span></li>`).join('') :
    '<li class="activity-item"><span><strong>No activity yet</strong><br><span class="muted">Start a quiz or timer to build momentum.</span></span></li>';
}

/**
 * Renders AI Coach style recommendations.
 * @param {object} user
 */
function renderRecommendations(user) {
  const mount = document.querySelector('[data-recommendations]');
  if (!mount) return;
  const subject = user.subjects?.[0] || 'Mathematics';
  const recommendations = [
    `Practice 10 ${subject} past questions before 7 PM.`,
    'Review flashcards due today to protect your study streak.',
    'Use the tracker for one focused 45-minute session.',
  ];
  mount.innerHTML = recommendations.map((text, index) => `
    <li class="recommendation-item"><span>${text}</span><span class="badge ${index === 0 ? 'badge--accent' : 'badge--primary'}">Coach</span></li>`).join('');
}

initDashboard();
