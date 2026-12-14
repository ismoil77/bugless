const { route, start, layout, send, sendJson, json, currentUser, esc, db } = require('./lib/app');
const { ZONES, fromLocal, toLocal, group } = require('./time');

global.menuItems = [{ href: '/', label: 'Главная' }, { href: '/reminders', label: 'Напоминания' }];
const YEAR = 365 * 86400000;

route('GET', '/', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  send(res, 200, layout('Главная', `<h1>Здравствуйте, ${esc(u.name)}</h1>`, u));
});

route('GET', '/reminders', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  const zones = Object.entries(ZONES).map(([v, l]) => `<option value="${v}"${v === u.tz ? ' selected' : ''}>${l}</option>`).join('');
  send(res, 200, layout('Напоминания', `
<h1>Напоминания</h1>
<label>Часовой пояс <select id="tz">${zones}</select></label>
<form id="add">
  <input name="title" placeholder="О чём напомнить" maxlength="100">
  <input name="at" type="datetime-local">
  <button>Добавить</button>
  <div class="error" id="err"></div>
</form>
<div id="groups"></div>
<p id="empty" hidden>Напоминаний нет</p>
<script src="/static/reminders.js"></script>`, u));
});

function list(u) {
  const d = db.load();
  const tz = d.users.find((x) => x.id === u.id).tz;
  const now = new Date();
  const items = (d.reminders || []).filter((r) => r.userId === u.id).sort((a, b) => a.at.localeCompare(b.at))
    .map((r) => { const at = new Date(r.at); return { id: r.id, title: r.title, ...toLocal(at, tz), group: group(at, now, tz) }; });
  return { tz, items };
}

route('GET', '/api/reminders', (req, res) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  sendJson(res, 200, list(u));
});

route('POST', '/api/reminders', async (req, res) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const body = (await json(req)) || {};
  const title = String(body.title || '').trim();
  if (!title) return sendJson(res, 422, { error: 'Напишите, о чём напомнить' });
  const tz = db.load().users.find((x) => x.id === u.id).tz;
  const at = fromLocal(body.at, tz);
  if (!at) return sendJson(res, 422, { error: 'Выберите дату и время' });
  const now = Date.now();
  if (at.getTime() <= now) return sendJson(res, 422, { error: 'Нельзя выбрать прошедшее время' });
  if (at.getTime() - now > YEAR) return sendJson(res, 422, { error: 'Не позже чем через год' });
  db.update((d) => { d.reminders = d.reminders || []; d.reminders.push({ id: Math.max(0, ...d.reminders.map((r) => r.id)) + 1, userId: u.id, title, at: at.toISOString() }); });
  sendJson(res, 201, list(u));
});

route('DELETE', '/api/reminders/:id', (req, res, { id }) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  db.update((d) => { d.reminders = (d.reminders || []).filter((r) => !(r.id === Number(id) && r.userId === u.id)); });
  sendJson(res, 200, list(u));
});

route('PUT', '/api/me/tz', async (req, res) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const { tz } = (await json(req)) || {};
  if (!ZONES[tz]) return sendJson(res, 422, { error: 'bad_tz' });
  db.update((d) => { d.users.find((x) => x.id === u.id).tz = tz; });
  sendJson(res, 200, list(u));
});

start(Number(process.env.PORT) || 4108);
