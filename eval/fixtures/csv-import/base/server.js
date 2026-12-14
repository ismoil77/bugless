const { route, start, layout, send, currentUser, esc, db } = require('./lib/app');

global.menuItems = [{ href: '/contacts', label: 'Контакты' }];
global.homePath = '/contacts';

route('GET', '/contacts', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  const rows = (db.load().contacts || []).map((c) => `<tr><td>${esc(c.name)}</td><td>${esc(c.email)}</td><td>${esc(c.phone || '—')}</td></tr>`).join('');
  send(res, 200, layout('Контакты', `<h1>Контакты</h1><table><tr><th>Имя</th><th>Email</th><th>Телефон</th></tr>${rows}</table>`, u));
});

start(Number(process.env.PORT) || 4103);
