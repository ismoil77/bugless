// Time zone helpers. Reminders are stored in UTC; the page works in the user's zone.
const ZONES = { 'Asia/Tashkent': 'Ташкент (UTC+5)', 'Europe/Moscow': 'Москва (UTC+3)' };
const OFFSET_MIN = { 'Asia/Tashkent': 300, 'Europe/Moscow': 180 };

// "2026-12-20T09:30" in zone → Date (UTC)
function fromLocal(value, tz) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value || '');
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - OFFSET_MIN[tz] * 60000);
}

// Date → { day: "2026-12-20", time: "09:30" } in zone
function toLocal(date, tz) {
  const s = new Date(date.getTime() + OFFSET_MIN[tz] * 60000).toISOString();
  return { day: s.slice(0, 10), time: s.slice(11, 16) };
}

function group(date, now, tz) {
  const d = toLocal(date, tz).day;
  const today = toLocal(now, tz).day;
  const tomorrow = toLocal(new Date(now.getTime() + 86400000), tz).day;
  return d === today ? 'Сегодня' : d === tomorrow ? 'Завтра' : 'Позже';
}

module.exports = { ZONES, fromLocal, toLocal, group };
