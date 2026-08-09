/** Simple AI Coach analytics from attempts and study sessions. */
import { getDemoDb } from './firestore.js';

/**
 * Calculates success rate by subject and weak areas under 60%.
 * @returns {Array<object>}
 */
export function calculateWeaknesses() {
  try {
    const db = getDemoDb();
    const grouped = db.attempts.reduce((map, attempt) => {
      const subject = attempt.subject || 'General';
      map[subject] = map[subject] || { total: 0, correct: 0 };
      map[subject].total += 1;
      if (attempt.isCorrect) map[subject].correct += 1;
      return map;
    }, {});
    return Object.entries(grouped)
      .map(([subject, stats]) => ({ subject, successRate: stats.total ? stats.correct / stats.total : 0 }))
      .filter((entry) => entry.successRate < 0.6);
  } catch (error) {
    console.error('Coach calculation failed:', error);
    return [];
  }
}

/** Renders coach widgets when present. */
export function renderCoachWidgets() {
  const mount = document.querySelector('[data-coach-weaknesses]');
  if (!mount) return;
  const weaknesses = calculateWeaknesses();
  mount.innerHTML = weaknesses.length
    ? weaknesses.map((entry) => `<li class="goal-item"><span>${entry.subject}</span><span class="badge badge--danger">${Math.round(entry.successRate * 100)}%</span></li>`).join('')
    : '<li class="goal-item"><span>No weakness detected yet. Take a quiz to generate insights.</span><span class="badge badge--success">Ready</span></li>';
}

renderCoachWidgets();
