// Progress rules: statuses, review dates and what goes on the Today card. No screen or storage code here.
export const GAPS = [2, 7, 14, 30, 60];
export const MAX_REVIEWS = 1;
export const STATUSES = ['new', 'learning', 'complete'];
export const STATUS_NAMES = { new: 'New', learning: 'Working on it', complete: 'Got it' };

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toDate = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (key, n) => { const d = toDate(key); d.setDate(d.getDate() + n); return dayKey(d); };
export const dayNumber = (key) => Math.round(toDate(key).getTime() / 86400000);

export const statusOf = (item) => (item && item.status) || 'new';

export function setStatus(item, status, today, bpm = null) {
  const next = { ...item, status };
  delete next.due; delete next.gap;
  if (status === 'complete') {
    next.gap = 0; next.due = addDays(today, GAPS[0]);
    next.completed = { date: today, bpm };
    if (bpm && (!next.best || bpm > next.best.bpm)) next.best = { bpm, date: today };
  }
  return next;
}
export function answerReview(item, answer, today) {
  const next = { ...item, reviewed: today };
  if (answer === 'rusty') { next.gap = 0; next.status = 'learning'; }
  if (answer === 'easy') { next.gap = Math.min((item.gap || 0) + 1, GAPS.length - 1); next.status = 'complete'; }
  if (answer === 'ok') next.gap = item.gap || 0;
  next.due = addDays(today, GAPS[next.gap]);
  return next;
}
export const isDue = (item, today) => !!(item && item.due && item.due <= today);

// Oldest first, never more than one in a day. The rest simply wait.
export function reviewsToday(items, today) {
  const done = Object.values(items).filter((i) => i.reviewed === today).length;
  return Object.entries(items).filter(([, i]) => isDue(i, today))
    .sort(([a, x], [b, y]) => (x.due < y.due ? -1 : x.due > y.due ? 1 : a < b ? -1 : 1))
    .slice(0, Math.max(0, MAX_REVIEWS - done)).map(([id]) => id);
}
