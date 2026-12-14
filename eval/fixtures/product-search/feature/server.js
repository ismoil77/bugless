const { route, start, layout, send, sendJson } = require('./lib/app');
const catalog = require('./catalog');
const { search, CATEGORIES } = require('./search');

global.menuItems = [{ href: '/products', label: 'Каталог' }];

route('GET', '/products', (req, res) => {
  const options = Object.entries(CATEGORIES).map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  send(res, 200, layout('Каталог', `
<h1>Каталог</h1>
<div class="filters">
  <input id="q" type="search" placeholder="Поиск по названию" autocomplete="off">
  <select id="cat"><option value="">Все категории</option>${options}</select>
  <label><input type="checkbox" id="stock"> Только в наличии</label>
  <button id="reset" hidden>Сбросить</button>
</div>
<p id="hint"></p>
<p id="count"></p>
<ul id="results"></ul>
<script src="/static/search.js"></script>`));
});

route('GET', '/api/products', (req, res, _p, url) => {
  const q = url.searchParams.get('q') || '';
  const items = search(catalog, { q, cat: url.searchParams.get('cat') || '', stock: url.searchParams.get('stock') === '1' });
  sendJson(res, 200, { items });
});

start(Number(process.env.PORT) || 4104);
