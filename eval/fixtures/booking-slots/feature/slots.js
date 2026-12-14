// Slot grid: the next 7 days from today, 09:00–17:30 every 30 minutes, no slots at lunch (13:00–14:00).
// A slot id is "YYYY-MM-DDTHH:MM" in the server's local time.
const CAPACITY = 2;
const DAYS = 7;
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const MON = ['янв.', 'февр.', 'мар.', 'апр.', 'мая', 'июн.', 'июл.', 'авг.', 'сент.', 'окт.', 'нояб.', 'дек.'];

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayLabel = (d) => `${WD[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`;

function times() {
  const out = [];
  for (let m = 9 * 60; m <= 17 * 60 + 30; m += 30) {
    if (m >= 13 * 60 && m < 14 * 60) continue;
    out.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
  }
  return out;
}

function parse(id) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(String(id || ''));
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return ymd(d) === `${m[1]}-${m[2]}-${m[3]}` ? d : null;
}
const start = (id) => parse(id).getTime();
const label = (id) => { const d = parse(id); return `${id.slice(11)}, ${dayLabel(d)}`; };

// The days shown on the page, from "now": [{ date, label, slots: [id] }]. Today's past slots are left out.
function days(now) {
  const t0 = new Date(now);
  const out = [];
  for (let i = 0; i < DAYS; i++) {
    const d = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + i);
    const date = ymd(d);
    const slots = times().map((t) => `${date}T${t}`).filter((id) => start(id) > now);
    out.push({ date, label: dayLabel(d), slots });
  }
  return out;
}

// Is it a slot of the grid that has not started yet?
function check(id, now) {
  const d = parse(id);
  if (!d || !times().includes(id.slice(11))) return 'Нет такого времени';
  if (d.getTime() <= now) return 'Это время уже прошло';
  if (!days(now).some((day) => day.date === id.slice(0, 10))) return 'Нет такого времени';
  return null;
}

module.exports = { CAPACITY, days, check, start, label, ymd, times };
