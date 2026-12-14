const { route, start, layout, send, sendJson, json, currentUser, esc, db } = require('./lib/app');
const { products, MAX_QTY } = require('./catalog');
const { totals, checkPromo } = require('./cart');

global.menuItems = [{ href: '/', label: 'Главная' }, { href: '/cart', label: 'Корзина' }];

route('GET', '/', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  send(res, 200, layout('Главная', `<h1>Здравствуйте, ${esc(u.name)}</h1>`, u));
});

route('GET', '/cart', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  send(res, 200, layout('Корзина', `<h1>Корзина</h1>
<div id="cart"></div>
<div id="summary">
  <form id="promo"><label>Промокод <input name="code" autocomplete="off"></label><button disabled>Применить</button></form>
  <p id="promo-msg"></p>
  <table class="totals">
    <tr><td>Товары</td><td id="subtotal"></td></tr>
    <tr id="discount-row"><td>Скидка <span id="promo-code"></span> <button type="button" id="promo-remove">Убрать</button></td><td id="discount"></td></tr>
    <tr><td>Доставка</td><td id="delivery"></td></tr>
    <tr><th>Итого</th><th id="total"></th></tr>
  </table>
</div>
<script src="/static/cart.js"></script>`, u));
});

const cartOf = (d, uid) => { d.carts = d.carts || {}; d.carts[uid] = d.carts[uid] || { items: {}, promo: null }; return d.carts[uid]; };
const today = () => new Date().toISOString().slice(0, 10);

// After a change the MINUS5000-like promo may no longer fit: drop it and tell the page.
function recheck(cart) {
  if (!cart.promo) return null;
  if (!Object.keys(cart.items).length) { cart.promo = null; return null; }
  const err = checkPromo(cart.promo, totals({ items: cart.items }).subtotal, today());
  if (err === 'min_sum') { const code = cart.promo; cart.promo = null; return { notice: 'promo_removed', code }; }
  return null;
}

route('GET', '/api/cart', (req, res) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  sendJson(res, 200, totals(db.update((d) => cartOf(d, u.id))));
});

route('POST', '/api/cart/items', async (req, res) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const body = await json(req);
  if (!body) return sendJson(res, 400, { error: 'bad_json' });
  const { sku, qty } = body;
  if (!products.some((p) => p.sku === sku)) return sendJson(res, 404, { error: 'unknown_sku' });
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return sendJson(res, 422, { error: 'bad_qty' });
  let extra = null;
  const cart = db.update((d) => { const c = cartOf(d, u.id); c.items[sku] = qty; extra = recheck(c); return c; });
  sendJson(res, 200, { ...totals(cart), ...extra });
});

route('DELETE', '/api/cart/items/:sku', (req, res, { sku }) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  let extra = null;
  const cart = db.update((d) => { const c = cartOf(d, u.id); delete c.items[sku]; extra = recheck(c); return c; });
  sendJson(res, 200, { ...totals(cart), ...extra });
});

route('POST', '/api/cart/promo', async (req, res) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const body = (await json(req)) || {};
  const code = String(body.code || '').trim().toUpperCase();
  if (!code) return sendJson(res, 422, { error: 'empty' });
  const cart = db.load().carts?.[u.id] || { items: {} };
  const err = checkPromo(code, totals(cart).subtotal, today());
  if (err) return sendJson(res, 422, { error: err });
  const saved = db.update((d) => { const c = cartOf(d, u.id); c.promo = code; return c; });
  sendJson(res, 200, totals(saved));
});

route('DELETE', '/api/cart/promo', (req, res) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const saved = db.update((d) => { const c = cartOf(d, u.id); c.promo = null; return c; });
  sendJson(res, 200, totals(saved));
});

start(Number(process.env.PORT) || 4109);
