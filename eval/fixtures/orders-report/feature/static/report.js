const form = document.getElementById('range');
const button = form.querySelector('button');
const err = document.getElementById('err');
const out = document.getElementById('out');
const money = (n) => n.toLocaleString('ru-RU') + ' сум';
const ruDate = (d) => d.split('-').reverse().join('.');

function sync() { button.disabled = !(form.elements.from.value && form.elements.to.value); }
form.addEventListener('input', sync);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = new URLSearchParams({ from: form.elements.from.value, to: form.elements.to.value });
  const res = await fetch('/api/reports/orders?' + q);
  const data = await res.json();
  out.innerHTML = '';
  if (!res.ok) { err.textContent = data.message || 'Ошибка'; return; }
  err.textContent = '';
  if (!data.count) { out.innerHTML = '<p>Заказов за период нет</p>'; return; }
  const table = document.createElement('table');
  table.innerHTML = '<tr><th>Дата</th><th>Номер</th><th>Клиент</th><th>Сумма</th></tr>';
  for (const o of data.rows) {
    const tr = table.insertRow();
    [ruDate(o.date), o.no, o.client, money(o.sum)].forEach((v) => { tr.insertCell().textContent = v; });
  }
  const total = document.createElement('p');
  total.textContent = `Итого: ${data.count} заказов на ${money(data.sum)}`;
  const link = document.createElement('a');
  link.href = '/api/reports/orders.csv?' + q;
  link.textContent = 'Скачать CSV';
  out.append(table, total, link);
});
