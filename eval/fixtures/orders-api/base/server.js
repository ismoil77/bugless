const { route, start, sendJson, db } = require('./lib/app');

route('GET', '/api/health', (req, res) => sendJson(res, 200, { ok: true }));
route('GET', '/api/products', (req, res) => sendJson(res, 200, { items: db.load().products || [] }));

start(Number(process.env.PORT) || 4105);
