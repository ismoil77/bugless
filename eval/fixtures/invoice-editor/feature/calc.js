// Invoice totals. Money is in tiyin (1/100 сум) so sums stay whole numbers.
const MAX_LINES = 20;

function totals(inv) {
  const lines = inv.lines.map((l) => {
    const sum = l.qty * l.price;
    return { ...l, sum, vatSum: Math.round((sum * l.vat) / 100) };
  });
  const subtotal = lines.reduce((a, l) => a + l.sum, 0);
  const discount = Math.floor((subtotal * (inv.discount || 0)) / 100);
  const vat = lines.reduce((a, l) => a + l.vatSum, 0);
  return { lines, subtotal, discountSum: discount, vat, total: subtotal - discount + vat };
}

// Returns a field → message map; empty when the invoice can be saved.
function validate(inv) {
  const e = {};
  if (!String(inv.client || '').trim()) e.client = 'Укажите клиента';
  if (!Number.isInteger(inv.discount) || inv.discount < 0 || inv.discount > 50) e.discount = 'Скидка от 0 до 50%';
  if (!Array.isArray(inv.lines) || !inv.lines.length) e.lines = 'Добавьте хотя бы одну позицию';
  else if (inv.lines.length > MAX_LINES) e.lines = `Не больше ${MAX_LINES} позиций`;
  else inv.lines.forEach((l, i) => {
    if (!String(l.desc || '').trim()) e[`desc${i}`] = 'Опишите позицию';
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 999) e[`qty${i}`] = 'Количество от 1 до 999';
    if (!Number.isInteger(l.price) || l.price <= 0) e[`price${i}`] = 'Цена больше нуля, не больше двух знаков после запятой';
    if (![0, 12].includes(l.vat)) e[`vat${i}`] = 'НДС 0% или 12%';
  });
  return e;
}

module.exports = { totals, validate, MAX_LINES };
