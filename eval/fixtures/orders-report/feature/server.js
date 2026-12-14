const { route, start, layout, send, sendJson, currentUser, esc, db } = require('./lib/app');
const { select, csv } = require('./report');

const canReport = (u) => u.role === 'manager' || u.role === 'admin';
global.menuItems = [{ href: '/', label: 'Главная' }, { href: '/reports', label: 'Отчёт по заказам', show: canReport }];

route('GET', '/', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  send(res, 200, layout('Главная', `<h1>Здравствуйте, ${esc(u.name)}</h1>`, u));
});

route('GET', '/reports', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  if (!canReport(u)) return send(res, 403, layout('Нет доступа', '<h1>Нет доступа</h1><p>Отчёт доступен менеджерам.</p>', u));
  send(res, 200, layout('Отчёт по заказам', `<h1>Отчёт по заказам</h1>
<form id="range"><label>С <input type="date" name="from"></label><label>По <input type="date" name="to"></label><button disabled>Показать</button></form>
<p id="err" class="error"></p>
<div id="out"></div>
<script src="/static/report.js"></script>`, u));
});

const MESSAGES = {
  dates_required: 'Укажите обе даты',
  bad_date: 'Неверная дата',
  from_after_to: 'Дата «С» позже даты «По»',
  range_too_long: 'Период не больше 31 дня',
};

function guard(req, res) {
  const u = currentUser(req);
  if (!u) { sendJson(res, 401, { error: 'unauthorized' }); return null; }
  if (!canReport(u)) { sendJson(res, 403, { error: 'forbidden' }); return null; }
  return u;
}

route('GET', '/api/reports/orders', (req, res, params, url) => {
  if (!guard(req, res)) return;
  const r = select(db.load().orders || [], url.searchParams.get('from'), url.searchParams.get('to'));
  if (r.error) return sendJson(res, 422, { error: r.error, message: MESSAGES[r.error] });
  sendJson(res, 200, { rows: r.rows, count: r.rows.length, sum: r.rows.reduce((s, o) => s + o.sum, 0) });
});

route('GET', '/api/reports/orders.csv', (req, res, params, url) => {
  if (!guard(req, res)) return;
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to');
  const r = select(db.load().orders || [], from, to);
  if (r.error) return sendJson(res, 422, { error: r.error, message: MESSAGES[r.error] });
  send(res, 200, csv(r.rows), 'text/csv; charset=utf-8', { 'Content-Disposition': `attachment; filename="orders_${from}_${to}.csv"` });
});

start(Number(process.env.PORT) || 4110);
