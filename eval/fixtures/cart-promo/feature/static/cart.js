const money = (n) => n.toLocaleString('ru-RU') + ' сум';
const ERRORS = {
  bad_code: 'Такого промокода нет',
  expired: 'Срок действия промокода истёк',
  min_sum: 'Промокод действует от 20 000 сум',
  bad_qty: 'Можно от 1 до 10 штук',
};
const $ = (id) => document.getElementById(id);
const form = $('promo');
const input = form.elements.code;
const button = form.querySelector('button');

function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), 3000);
}

function render(c) {
  const box = $('cart');
  if (!c.lines.length) {
    box.innerHTML = '<p>Корзина пуста</p>';
    $('summary').hidden = true;
    return;
  }
  $('summary').hidden = false;
  box.innerHTML = '<table><tr><th>Товар</th><th>Цена</th><th>Количество</th><th>Сумма</th><th></th></tr></table>';
  const table = box.querySelector('table');
  for (const l of c.lines) {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td></td><td></td><td><input type="number" min="1" max="10"></td><td></td><td><button>Удалить</button></td>';
    tr.cells[0].textContent = l.name;
    tr.cells[1].textContent = money(l.price);
    const qty = tr.querySelector('input');
    qty.value = l.qty;
    tr.cells[3].textContent = money(l.sum);
    qty.addEventListener('change', () => change(l.sku, Number(qty.value), l.qty));
    tr.querySelector('button').addEventListener('click', () => remove(l.sku));
    table.append(tr);
  }
  $('subtotal').textContent = money(c.subtotal);
  $('discount-row').hidden = !c.promo;
  $('promo-code').textContent = c.promo ? `(${c.promo})` : '';
  $('discount').textContent = '−' + money(c.discount);
  $('delivery').textContent = c.delivery ? money(c.delivery) : 'Бесплатно';
  $('total').textContent = money(c.total);
}

function after(c) {
  if (c.notice === 'promo_removed') toast(`Промокод ${c.code} снят: сумма заказа меньше 20 000 сум`);
  render(c);
}

async function load() { render(await (await fetch('/api/cart')).json()); }

async function change(sku, qty, old) {
  const res = await fetch('/api/cart/items', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sku, qty }) });
  const c = await res.json();
  if (!res.ok) { toast(ERRORS[c.error] || 'Ошибка'); return load(); }
  after(c);
}

async function remove(sku) {
  after(await (await fetch('/api/cart/items/' + encodeURIComponent(sku), { method: 'DELETE' })).json());
}

input.addEventListener('input', () => { button.disabled = !input.value.trim(); });
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  button.disabled = true;
  const res = await fetch('/api/cart/promo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: input.value }) });
  const c = await res.json();
  button.disabled = false;
  if (!res.ok) { $('promo-msg').className = 'error'; $('promo-msg').textContent = ERRORS[c.error] || 'Ошибка'; return; }
  $('promo-msg').className = '';
  $('promo-msg').textContent = 'Промокод применён';
  input.value = '';
  button.disabled = true;
  render(c);
});
$('promo-remove').addEventListener('click', async () => {
  $('promo-msg').textContent = '';
  render(await (await fetch('/api/cart/promo', { method: 'DELETE' })).json());
});

load();
