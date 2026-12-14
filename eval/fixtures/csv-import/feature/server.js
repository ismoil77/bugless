const { route, start, layout, send, sendJson, currentUser, esc, db, readBody } = require('./lib/app');
const { parseCsv } = require('./import');

global.menuItems = [{ href: '/contacts', label: 'Контакты' }, { href: '/contacts/import', label: 'Импорт' }];
global.homePath = '/contacts';

const MAX_BYTES = 1024 * 1024;

route('GET', '/contacts', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  const rows = (db.load().contacts || []).map((c) => `<tr><td>${esc(c.name)}</td><td>${esc(c.email)}</td><td>${esc(c.phone || '—')}</td></tr>`).join('');
  send(res, 200, layout('Контакты', `<h1>Контакты</h1><table><tr><th>Имя</th><th>Email</th><th>Телефон</th></tr>${rows}</table>`, u));
});

route('GET', '/contacts/import', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  send(res, 200, layout('Импорт контактов', `
<h1>Импорт контактов из CSV</h1>
<p>Файл .csv до 1 МБ, разделитель — запятая. Первая строка: <code>name,email,phone</code> (phone можно не указывать).</p>
<input type="file" id="file" accept=".csv">
<button id="go" disabled>Загрузить</button>
<div id="result"></div>
<script src="/static/import.js"></script>`, u));
});

route('POST', '/api/contacts/import', async (req, res, _p, url) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const filename = url.searchParams.get('filename') || '';
  if (!/\.csv$/i.test(filename)) return sendJson(res, 422, { error: 'Нужен файл .csv' });
  if (Number(req.headers['content-length'] || 0) > MAX_BYTES) return sendJson(res, 413, { error: 'Файл больше 1 МБ' });
  const buf = await readBody(req, MAX_BYTES);
  const d = db.load();
  d.contacts = d.contacts || [];
  const out = parseCsv(buf.toString('utf8'), d.contacts.map((c) => c.email.toLowerCase()));
  if (out.fatal) return sendJson(res, 422, { error: out.fatal });
  let id = Math.max(0, ...d.contacts.map((c) => c.id));
  for (const c of out.ok) d.contacts.push({ id: ++id, ...c });
  db.save(d);
  sendJson(res, 200, { imported: out.ok.length, skipped: out.skipped });
});

start(Number(process.env.PORT) || 4103);
