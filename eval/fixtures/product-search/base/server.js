const { route, start, layout, send, esc } = require('./lib/app');
const catalog = require('./catalog');

global.menuItems = [{ href: '/products', label: 'Каталог' }];

route('GET', '/products', (req, res) => {
  const items = catalog.map((p) => `<li>${esc(p.name)}</li>`).join('');
  send(res, 200, layout('Каталог', `<h1>Каталог</h1><ul>${items}</ul>`));
});

start(Number(process.env.PORT) || 4104);
