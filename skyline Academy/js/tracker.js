/** Study activity timer and visual tracker. */
import { saveStudySession } from './firestore.js';
import { getCurrentUser, showToast } from './utils.js';

let timerId = null;
let elapsed = 0;

/** Initializes tracker. */
export function initTracker() {
  try {
    renderCharts();
    document.querySelector('[data-start-timer]')?.addEventListener('click', startTimer);
    document.querySelector('[data-stop-timer]')?.addEventListener('click', stopTimer);
  } catch (error) {
    console.error('Tracker failed:', error);
  }
}

/** Starts timer. */
function startTimer() {
  if (timerId) return;
  timerId = setInterval(() => {
    elapsed += 1;
    renderTime();
  }, 1000);
  showToast('Study timer started.', 'success');
}

/** Stops timer and saves session. */
async function stopTimer() {
  try {
    clearInterval(timerId);
    timerId = null;
    const minutes = Math.max(1, Math.round(elapsed / 60));
    const user = getCurrentUser() || { uid: 'demo' };
    await saveStudySession({ userId: user.uid, subject: document.querySelector('[name="subject"]')?.value || 'Mathematics', activityType: document.querySelector('[name="activityType"]')?.value || 'reading', duration: minutes });
    elapsed = 0;
    renderTime();
    renderCharts();
    showToast(`Saved ${minutes} minute study session.`, 'success');
  } catch (error) {
    showToast(error.message || 'Timer save failed.', 'danger');
  }
}

/** Renders time. */
function renderTime() {
  const node = document.querySelector('[data-timer-display]');
  if (!node) return;
  const hours = Math.floor(elapsed / 3600);
  const minutes = Math.floor((elapsed % 3600) / 60);
  const seconds = elapsed % 60;
  node.textContent = [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
}

/** Renders demo chart/calendar. */
function renderCharts() {
  const chart = document.querySelector('[data-week-chart]');
  if (chart) chart.innerHTML = [35, 60, 28, 80, 45, 72, 50].map((height) => `<div class="chart-bar" style="height:${height}%" title="${height} minutes"></div>`).join('');
  const calendar = document.querySelector('[data-streak-calendar]');
  if (calendar) calendar.innerHTML = Array.from({ length: 28 }, (_, index) => `<div class="calendar-day ${index % 3 !== 0 ? 'is-active' : ''}">${index + 1}</div>`).join('');
}

initTracker();
