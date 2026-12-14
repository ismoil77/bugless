const { route, start, layout, send, sendJson, json, currentUser, esc, db } = require('./lib/app');

const EDIT_MINUTES = 15;
const MAX_LEN = 500;
global.menuItems = [{ href: '/', label: 'Главная' }];

route('GET', '/', (req, res) => {
  const u = currentUser(req);
  const a = (db.load().articles || [])[0];
  send(res, 200, layout('Главная', `<h1>Блог</h1><p><a href="/article/${a.id}">${esc(a.title)}</a></p>`, u));
});

const canEdit = (c, u) => !!u && c.userId === u.id && Date.now() - Date.parse(c.createdAt) < EDIT_MINUTES * 60000;
const canDelete = (c, u) => !!u && (c.userId === u.id || u.role === 'admin');

function view(c, u, users) {
  const author = users.find((x) => x.id === c.userId);
  return { id: c.id, author: author ? author.name : '—', text: c.text, createdAt: c.createdAt, edited: !!c.editedAt, canEdit: canEdit(c, u), canDelete: canDelete(c, u) };
}

route('GET', '/article/:id', (req, res, { id }) => {
  const u = currentUser(req);
  const d = db.load();
  const a = (d.articles || []).find((x) => x.id === Number(id));
  if (!a) return send(res, 404, layout('Не найдено', '<h1>Статья не найдена</h1>', u));
  const list = (d.comments || []).filter((c) => c.articleId === a.id).map((c) => view(c, u, d.users));
  const form = u
    ? `<form id="new"><textarea name="text" maxlength="${MAX_LEN}" rows="3"></textarea><div><span id="count">0/${MAX_LEN}</span> <button disabled>Отправить</button></div></form>`
    : '<p><a href="/login">Войдите, чтобы комментировать</a></p>';
  send(res, 200, layout(a.title, `<article><h1>${esc(a.title)}</h1><p>${esc(a.body)}</p></article>
<section data-article="${a.id}"><h2>Комментарии (<span id="total">${list.length}</span>)</h2><ul id="comments"></ul>${form}</section>
<script>window.COMMENTS = ${JSON.stringify(list).replace(/</g, '\\u003c')};</script>
<script src="/static/comments.js"></script>`, u));
});

function clean(text) {
  const t = String(text ?? '').trim();
  if (!t) return { error: 'empty' };
  if (t.length > MAX_LEN) return { error: 'too_long' };
  return { text: t };
}

route('POST', '/api/articles/:id/comments', async (req, res, { id }) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const c = clean(((await json(req)) || {}).text);
  if (c.error) return sendJson(res, 422, c);
  const d = db.load();
  const comment = { id: Math.max(0, ...(d.comments || []).map((x) => x.id)) + 1, articleId: Number(id), userId: u.id, text: c.text, createdAt: new Date().toISOString(), editedAt: null };
  d.comments = [...(d.comments || []), comment];
  db.save(d);
  sendJson(res, 201, view(comment, u, d.users));
});

route('PUT', '/api/comments/:id', async (req, res, { id }) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const d = db.load();
  const comment = (d.comments || []).find((x) => x.id === Number(id));
  if (!comment) return sendJson(res, 404, { error: 'not_found' });
  if (comment.userId !== u.id) return sendJson(res, 403, { error: 'forbidden' });
  if (!canEdit(comment, u)) return sendJson(res, 403, { error: 'edit_window_closed' });
  const c = clean(((await json(req)) || {}).text);
  if (c.error) return sendJson(res, 422, c);
  comment.text = c.text;
  comment.editedAt = new Date().toISOString();
  db.save(d);
  sendJson(res, 200, view(comment, u, d.users));
});

route('DELETE', '/api/comments/:id', (req, res, { id }) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const d = db.load();
  const comment = (d.comments || []).find((x) => x.id === Number(id));
  if (!comment) return sendJson(res, 404, { error: 'not_found' });
  if (!canDelete(comment, u)) return sendJson(res, 403, { error: 'forbidden' });
  d.comments = d.comments.filter((x) => x !== comment);
  db.save(d);
  sendJson(res, 200, { ok: true });
});

start(Number(process.env.PORT) || 4111);
