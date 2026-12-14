const DAY = 24 * 60 * 60 * 1000;
const MAX_DAYS = 31;

// from/to are 'YYYY-MM-DD'. Returns { error } or { rows }.
function select(orders, from, to) {
  if (!from || !to) return { error: 'dates_required' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return { error: 'bad_date' };
  if (from > to) return { error: 'from_after_to' };
  const days = (Date.parse(to) - Date.parse(from)) / DAY + 1;
  if (days > MAX_DAYS) return { error: 'range_too_long' };
  const rows = orders.filter((o) => o.date >= from && o.date < to).sort((a, b) => (a.date + a.no).localeCompare(b.date + b.no));
  return { rows };
}

const ruDate = (d) => d.split('-').reverse().join('.');
const cell = (v) => (/[";\r\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v));

function csv(rows) {
  const lines = [['Дата', 'Номер', 'Клиент', 'Сумма'], ...rows.map((o) => [ruDate(o.date), o.no, o.client, o.sum])];
  return '﻿' + lines.map((l) => l.map(cell).join(';')).join('\r\n') + '\r\n';
}

module.exports = { select, csv, ruDate, MAX_DAYS };
