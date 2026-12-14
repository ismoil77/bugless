const { route, start, layout, send, currentUser, esc } = require('./lib/app');

global.menuItems = [{ href: '/', label: 'Главная' }];

route('GET', '/', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  send(res, 200, layout('Главная', `<h1>Здравствуйте, ${esc(u.name)}</h1><p>Ваша роль: ${esc(u.role)}</p>`, u));
});

start(Number(process.env.PORT) || 4106);
