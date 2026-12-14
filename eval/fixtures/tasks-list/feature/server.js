const { route, start, layout, send, sendJson, json, currentUser, esc, db } = require('./lib/app');

global.menuItems = [{ href: '/', label: 'Главная' }, { href: '/tasks', label: 'Задачи' }];
global.homePath = '/tasks';

const PAGE_SIZE = 15;

route('GET', '/', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  send(res, 200, layout('Главная', `<h1>Здравствуйте, ${esc(u.name)}</h1>`, u));
});

route('GET', '/tasks', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  send(res, 200, layout('Задачи', `
<h1>Задачи <small id="total"></small></h1>
<form id="add"><input name="title" maxlength="80" placeholder="Новая задача"><button id="add-btn" disabled>Добавить</button></form>
<ul id="list"></ul>
<p id="empty" hidden>Задач пока нет — добавьте первую</p>
<div id="pager"><button id="prev">←</button> <span id="page-info"></span> <button id="next">→</button></div>
<script src="/static/tasks.js"></script>`, u));
});

function mine(d, u) {
  // newest first
  return (d.tasks || []).filter((t) => t.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

route('GET', '/api/tasks', (req, res, _p, url) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const all = mine(db.load(), u);
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(url.searchParams.get('page')) || 1), pages);
  sendJson(res, 200, { items: all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: all.length, page, pages });
});

route('POST', '/api/tasks', async (req, res) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const body = (await json(req)) || {};
  const title = String(body.title || '').trim();
  if (!title) return sendJson(res, 422, { error: 'Введите название' });
  if (title.length > 80) return sendJson(res, 422, { error: 'Не длиннее 80 символов' });
  const task = db.update((d) => {
    d.tasks = d.tasks || [];
    const t = { id: Math.max(0, ...d.tasks.map((x) => x.id)) + 1, userId: u.id, title, done: false, createdAt: new Date().toISOString() };
    d.tasks.push(t);
    return t;
  });
  sendJson(res, 201, task);
});

route('PATCH', '/api/tasks/:id', async (req, res, { id }) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const body = (await json(req)) || {};
  const out = db.update((d) => {
    const t = (d.tasks || []).find((x) => x.id === Number(id) && x.userId === u.id);
    if (!t) return null;
    if (typeof body.title === 'string') {
      const title = body.title.trim();
      if (!title || title.length > 80) return { bad: true };
      t.title = title;
    }
    if (typeof body.done === 'boolean') t.done = body.done;
    return t;
  });
  if (!out) return sendJson(res, 404, { error: 'not_found' });
  if (out.bad) return sendJson(res, 422, { error: 'Название от 1 до 80 символов' });
  sendJson(res, 200, out);
});

route('DELETE', '/api/tasks/:id', (req, res, { id }) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const removed = db.update((d) => {
    const i = (d.tasks || []).findIndex((x) => x.id === Number(id) && x.userId === u.id);
    return i < 0 ? null : d.tasks.splice(i, 1)[0];
  });
  if (!removed) return sendJson(res, 404, { error: 'not_found' });
  sendJson(res, 200, removed);
});

route('POST', '/api/tasks/restore', async (req, res) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const t = (await json(req)) || {};
  if (t.userId !== u.id) return sendJson(res, 403, { error: 'forbidden' });
  db.update((d) => { d.tasks = d.tasks || []; if (!d.tasks.some((x) => x.id === t.id)) d.tasks.push(t); });
  sendJson(res, 200, t);
});

start(Number(process.env.PORT) || 4102);
