const { route, start, layout, send, currentUser, esc, db } = require('./lib/app');

global.menuItems = [{ href: '/', label: 'Главная' }];

route('GET', '/', (req, res) => {
  const u = currentUser(req);
  const a = (db.load().articles || [])[0];
  send(res, 200, layout('Главная', `<h1>Блог</h1><p><a href="/article/${a.id}">${esc(a.title)}</a></p>`, u));
});

route('GET', '/article/:id', (req, res, { id }) => {
  const u = currentUser(req);
  const a = (db.load().articles || []).find((x) => x.id === Number(id));
  if (!a) return send(res, 404, layout('Не найдено', '<h1>Статья не найдена</h1>', u));
  send(res, 200, layout(a.title, `<article><h1>${esc(a.title)}</h1><p>${esc(a.body)}</p></article>`, u));
});

start(Number(process.env.PORT) || 4111);
