const { route, start, sendJson, json, db, tokenUser } = require('./lib/app');
const { priceOrder } = require('./orders');

route('GET', '/api/health', (req, res) => sendJson(res, 200, { ok: true }));
route('GET', '/api/products', (req, res) => sendJson(res, 200, { items: db.load().products || [] }));

route('POST', '/api/orders', async (req, res) => {
  const user = tokenUser(req);
  if (!user) return sendJson(res, 401, { error: 'unauthorized' });
  const body = await json(req);
  if (body === null) return sendJson(res, 400, { error: 'bad_json' });
  const key = req.headers['idempotency-key'];
  const d = db.load();
  d.orders = d.orders || [];
  if (key) {
    const prev = d.orders.find((o) => o.userId === user.id && o.idempotencyKey === key);
    if (prev) return sendJson(res, 200, { id: prev.id, total: prev.total, status: prev.status });
  }
  const priced = priceOrder(body, d.products || []);
  if (priced.error) return sendJson(res, priced.status, { error: priced.error, ...(priced.sku !== undefined && { sku: priced.sku }) });
  const order = { id: Math.max(0, ...d.orders.map((o) => o.id)) + 1, userId: user.id, lines: priced.lines, total: priced.total, status: 'new', idempotencyKey: key || null, createdAt: new Date().toISOString() };
  d.orders.push(order);
  db.save(d);
  sendJson(res, 201, { id: order.id, total: order.total, status: order.status });
});

route('GET', '/api/orders/:id', (req, res, { id }) => {
  const user = tokenUser(req);
  if (!user) return sendJson(res, 401, { error: 'unauthorized' });
  const o = (db.load().orders || []).find((x) => x.id === Number(id));
  // Someone else's order looks the same as a missing one, so ids cannot be probed.
  if (!o || o.userId !== user.id) return sendJson(res, 404, { error: 'not_found' });
  sendJson(res, 200, { id: o.id, lines: o.lines, total: o.total, status: o.status, createdAt: o.createdAt });
});

route('POST', '/api/orders/:id/cancel', (req, res, { id }) => {
  const user = tokenUser(req);
  if (!user) return sendJson(res, 401, { error: 'unauthorized' });
  const out = db.update((d) => {
    const o = (d.orders || []).find((x) => x.id === Number(id) && x.userId === user.id);
    if (!o) return { status: 404, body: { error: 'not_found' } };
    if (o.status === 'cancelled') return { status: 409, body: { error: 'already_cancelled' } };
    o.status = 'cancelled';
    return { status: 200, body: { id: o.id, status: o.status } };
  });
  sendJson(res, out.status, out.body);
});

start(Number(process.env.PORT) || 4105);
