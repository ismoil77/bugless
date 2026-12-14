// Invoice editor page. Totals are recomputed here on every change (same formulas as calc.js).
const $ = (id) => document.getElementById(id);
const form = $('inv');
const MAX_LINES = 20;
let inv = null;
let dirty = false;

const money = (t) => (t / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' сум';
const today = () => new Date().toISOString().slice(0, 10);

function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), 3000);
}

function parsePrice(s) {
  const t = String(s).trim();
  if (!/^\d+([.,]\d{1,2})?$/.test(t)) return NaN;
  return Math.round(Number(t.replace(',', '.')) * 100);
}

function totals(v) {
  const lines = v.lines.map((l) => { const sum = (l.qty || 0) * (l.price || 0); return { sum, vatSum: Math.round((sum * l.vat) / 100) }; });
  const subtotal = lines.reduce((a, l) => a + l.sum, 0);
  const discount = Math.round((subtotal * (v.discount || 0)) / 100);
  const vat = lines.reduce((a, l) => a + l.vatSum, 0);
  return { lines, subtotal, discount, vat, total: subtotal - discount + vat };
}

function setDirty(v) {
  dirty = v;
  $('save').disabled = !v;
  $('issue').disabled = v;
  $('issue-hint').hidden = !v;
}

function showErrors(errors) {
  form.querySelectorAll('.error').forEach((el) => { el.textContent = errors[el.dataset.for] || ''; });
}

function renderTotals() {
  const t = totals(inv);
  [...$('lines').rows].slice(1).forEach((tr, i) => { tr.cells[4].textContent = money(t.lines[i].sum); });
  $('subtotal').textContent = money(t.subtotal);
  $('discount').textContent = t.discount ? '−' + money(t.discount) : '—';
  $('vat').textContent = money(t.vat);
  $('total').textContent = money(t.total);
}

function renderLines() {
  const table = $('lines');
  while (table.rows.length > 1) table.deleteRow(1);
  inv.lines.forEach((l, i) => {
    const tr = table.insertRow();
    tr.innerHTML = `<td><input name="desc" maxlength="200"><span class="error" data-for="desc${i}"></span></td>
<td><input name="qty" type="number" min="1" max="999"><span class="error" data-for="qty${i}"></span></td>
<td><input name="price" inputmode="decimal"><span class="error" data-for="price${i}"></span></td>
<td><select name="vat"><option value="12">12%</option><option value="0">0%</option></select></td>
<td></td><td><button type="button">Удалить</button></td>`;
    const [desc, qty, price] = tr.querySelectorAll('input');
    const vat = tr.querySelector('select');
    const del = tr.querySelector('button');
    desc.value = l.desc;
    qty.value = l.qty;
    price.value = l.price ? (l.price / 100).toFixed(2).replace('.', ',') : '';
    vat.value = String(l.vat);
    desc.addEventListener('input', () => { l.desc = desc.value; setDirty(true); });
    qty.addEventListener('input', () => { l.qty = Number(qty.value); renderTotals(); setDirty(true); });
    price.addEventListener('input', () => { l.price = parsePrice(price.value); renderTotals(); setDirty(true); });
    vat.addEventListener('change', () => { l.vat = Number(vat.value); renderTotals(); setDirty(true); });
    del.disabled = inv.lines.length === 1;
    del.addEventListener('click', () => { inv.lines.splice(i, 1); renderLines(); setDirty(true); });
  });
  $('add').disabled = inv.lines.length >= MAX_LINES;
  $('add-hint').hidden = inv.lines.length < MAX_LINES;
  renderTotals();
}

function render() {
  const issued = inv.status === 'issued';
  $('title').textContent = issued ? `Счёт ${inv.number}` : 'Черновик счёта';
  $('status').textContent = issued ? 'Выставлен' : 'Черновик';
  form.elements.client.value = inv.client;
  form.elements.due.value = inv.due;
  form.elements.discount.value = inv.discount;
  renderLines();
  const locked = issued || !window.CAN_EDIT;
  $('readonly').hidden = window.CAN_EDIT || issued;
  form.querySelectorAll('input, select').forEach((el) => { el.disabled = locked; });
  form.querySelectorAll('#lines button').forEach((el) => { el.hidden = locked; });
  ['add', 'save', 'issue'].forEach((id) => { $(id).hidden = locked; });
  $('add-hint').hidden = locked || inv.lines.length < MAX_LINES;
  setDirty(false);
}

form.elements.client.addEventListener('input', () => { inv.client = form.elements.client.value; setDirty(true); });
form.elements.due.addEventListener('input', () => { inv.due = form.elements.due.value; setDirty(true); });
form.elements.discount.addEventListener('input', () => { inv.discount = Number(form.elements.discount.value); renderTotals(); setDirty(true); });
$('add').addEventListener('click', () => { inv.lines.push({ desc: '', qty: 1, price: 0, vat: 12 }); renderLines(); setDirty(true); });

function check() {
  const e = {};
  if (!inv.client.trim()) e.client = 'Укажите клиента';
  if (!inv.due || inv.due < today()) e.due = 'Срок оплаты не раньше сегодняшнего дня';
  if (!Number.isInteger(inv.discount) || inv.discount < 0 || inv.discount > 50) e.discount = 'Скидка от 0 до 50%';
  inv.lines.forEach((l, i) => {
    if (!l.desc.trim()) e[`desc${i}`] = 'Опишите позицию';
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 999) e[`qty${i}`] = 'Количество от 1 до 999';
    if (!Number.isInteger(l.price) || l.price <= 0) e[`price${i}`] = 'Цена больше нуля, не больше двух знаков после запятой';
  });
  return e;
}

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const e = check();
  showErrors(e);
  if (Object.keys(e).length) return;
  $('save').disabled = true;
  const res = await fetch('/api/invoices/' + window.INVOICE_ID, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client: inv.client, due: inv.due, discount: inv.discount, lines: inv.lines }) });
  const body = await res.json();
  if (res.status === 409) { toast('Счёт уже выставлен, изменения не сохранены'); return load(); }
  if (res.status === 403) { toast('Нет прав на изменение'); return; }
  if (!res.ok) { showErrors(body.errors || {}); $('save').disabled = false; return; }
  inv = body;
  render();
  toast('Черновик сохранён');
});

$('issue').addEventListener('click', async () => {
  if (!confirm('Выставить счёт? После этого его нельзя изменить.')) return;
  const res = await fetch(`/api/invoices/${window.INVOICE_ID}/issue`, { method: 'POST' });
  const body = await res.json();
  if (res.status === 422) return toast('Заполните счёт полностью и сохраните');
  if (!res.ok) return toast('Счёт уже выставлен');
  inv = body;
  render();
});

window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

async function load() { inv = await (await fetch('/api/invoices/' + window.INVOICE_ID)).json(); render(); }
load();
