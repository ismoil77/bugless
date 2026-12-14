const { route, start, layout, send, sendJson, json, currentUser, esc, db } = require('./lib/app');
const { totals, validate } = require('./calc');

global.menuItems = [{ href: '/', label: 'Главная' }, { href: '/invoices', label: 'Счета' }];

const money = (t) => (t / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' сум';
const STATUS = { draft: 'Черновик', issued: 'Выставлен' };
const canEdit = (u) => u.role === 'accountant';
const page = (req, res) => { const u = currentUser(req); if (!u) send(res, 302, '', 'text/plain', { Location: '/login' }); return u; };
const api = (req, res) => { const u = currentUser(req); if (!u) sendJson(res, 401, { error: 'unauthorized' }); return u; };
const find = (d, id) => (d.invoices || []).find((i) => i.id === Number(id));

route('GET', '/', (req, res) => {
  const u = page(req, res); if (!u) return;
  send(res, 200, layout('Главная', `<h1>Здравствуйте, ${esc(u.name)}</h1>`, u));
});

route('GET', '/invoices', (req, res) => {
  const u = page(req, res); if (!u) return;
  const list = db.load().invoices || [];
  const rows = list.map((i) => `<tr><td><a href="/invoices/${i.id}">${esc(i.number || 'Без номера')}</a></td><td>${esc(i.client)}</td><td>${money(totals(i).total)}</td><td>${STATUS[i.status]}</td></tr>`).join('');
  const add = canEdit(u) ? '<form method="post" action="/invoices/new"><button>Новый счёт</button></form>' : '';
  send(res, 200, layout('Счета', `<h1>Счета</h1>${add}<table><tr><th>Номер</th><th>Клиент</th><th>Итого</th><th>Статус</th></tr>${rows}</table>`, u));
});

route('POST', '/invoices/new', (req, res) => {
  const u = page(req, res); if (!u) return;
  if (!canEdit(u)) return send(res, 403, layout('Нет доступа', '<h1>Нет доступа</h1>', u));
  const today = new Date().toISOString().slice(0, 10);
  const id = db.update((d) => {
    d.invoices = d.invoices || [];
    const id = Math.max(0, ...d.invoices.map((i) => i.id)) + 1;
    d.invoices.push({ id, number: null, status: 'draft', client: '', due: today, discount: 0, lines: [{ desc: '', qty: 1, price: 0, vat: 12 }] });
    return id;
  });
  send(res, 302, '', 'text/plain', { Location: `/invoices/${id}` });
});

route('GET', '/invoices/:id', (req, res, { id }) => {
  const u = page(req, res); if (!u) return;
  const inv = find(db.load(), id);
  if (!inv) return send(res, 404, layout('Не найдено', '<h1>Счёт не найден</h1>', u));
  send(res, 200, layout('Счёт', `<h1 id="title"></h1>
<p>Статус: <b id="status"></b></p>
<p id="readonly" hidden>Только просмотр</p>
<form id="inv" novalidate>
  <label>Клиент <input name="client" maxlength="120"></label><span class="error" data-for="client"></span>
  <label>Срок оплаты <input name="due" type="date"></label><span class="error" data-for="due"></span>
  <table id="lines"><tr><th>Позиция</th><th>Кол-во</th><th>Цена, сум</th><th>НДС</th><th>Сумма</th><th></th></tr></table>
  <span class="error" data-for="lines"></span>
  <button type="button" id="add">Добавить строку</button> <small id="add-hint" hidden>Не больше 20 строк</small>
  <label>Скидка, % <input name="discount" type="number" min="0" max="50" value="0"></label><span class="error" data-for="discount"></span>
  <table class="totals">
    <tr><td>Сумма</td><td id="subtotal"></td></tr>
    <tr><td>Скидка</td><td id="discount"></td></tr>
    <tr><td>НДС</td><td id="vat"></td></tr>
    <tr><th>Итого</th><th id="total"></th></tr>
  </table>
  <button id="save" disabled>Сохранить</button>
  <button type="button" id="issue">Выставить</button> <small id="issue-hint" hidden>Сначала сохраните</small>
</form>
<script>window.INVOICE_ID = ${inv.id}; window.CAN_EDIT = ${canEdit(u)};</script>
<script src="/static/invoice.js"></script>`, u));
});

route('GET', '/api/invoices/:id', (req, res, { id }) => {
  const u = api(req, res); if (!u) return;
  const inv = find(db.load(), id);
  if (!inv) return sendJson(res, 404, { error: 'not_found' });
  sendJson(res, 200, { ...inv, ...totals(inv) });
});

route('PUT', '/api/invoices/:id', async (req, res, { id }) => {
  const u = api(req, res); if (!u) return;
  if (!canEdit(u)) return sendJson(res, 403, { error: 'forbidden' });
  const body = await json(req);
  if (!body) return sendJson(res, 400, { error: 'bad_json' });
  const cur = find(db.load(), id);
  if (!cur) return sendJson(res, 404, { error: 'not_found' });
  if (cur.status !== 'draft') return sendJson(res, 409, { error: 'issued' });
  const next = { client: String(body.client || '').trim(), due: body.due, discount: body.discount, lines: body.lines };
  const errors = validate(next);
  if (Object.keys(errors).length) return sendJson(res, 422, { error: 'invalid', errors });
  const saved = db.update((d) => Object.assign(find(d, id), next));
  sendJson(res, 200, { ...saved, ...totals(saved) });
});

route('POST', '/api/invoices/:id/issue', (req, res, { id }) => {
  const u = api(req, res); if (!u) return;
  const cur = find(db.load(), id);
  if (!cur) return sendJson(res, 404, { error: 'not_found' });
  if (cur.status !== 'draft') return sendJson(res, 409, { error: 'issued' });
  if (Object.keys(validate(cur)).length) return sendJson(res, 422, { error: 'invalid' });
  const saved = db.update((d) => {
    d.lastNumber = (d.lastNumber || 0) + 1;
    const inv = find(d, id);
    inv.status = 'issued';
    inv.number = `INV-${new Date().getFullYear()}-${String(d.lastNumber).padStart(4, '0')}`;
    return inv;
  });
  sendJson(res, 200, { ...saved, ...totals(saved) });
});

start(Number(process.env.PORT) || 4112);
