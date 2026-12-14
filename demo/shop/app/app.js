#!/usr/bin/env node
// Demo shop for trying the shared run and "take the stand": a list of orders with a total and a form to add one.
// Data: PostgreSQL when DATABASE_URL is set (the taken stand), otherwise in memory from seed.json (your computer).
// Two bugs are planted on purpose:
//   1. the total skips the newest order;
//   2. an order with amount 0 (or a negative one) is accepted.
const http = require('node:http');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 3100;
const seed = require('./seed.json');

function memoryStore() {
  const rows = seed.orders.map((o) => ({ ...o }));
  return {
    list: async () => rows.slice().sort((a, b) => b.id - a.id),
    add: async (customer, amount) => rows.push({ id: Math.max(0, ...rows.map((r) => r.id)) + 1, customer, amount }),
  };
}

function pgStore(url) {
  // node-postgres: in the portable stand it comes with the stand (BUGLESS_PG), in a container from npm.
  const { Pool } = require(process.env.BUGLESS_PG ? path.resolve(process.env.BUGLESS_PG) : 'pg');
  const pool = new Pool({ connectionString: url });
  return {
    list: async () => (await pool.query('SELECT id, customer, amount FROM orders ORDER BY id DESC')).rows.map((r) => ({ ...r, amount: Number(r.amount) })),
    add: async (customer, amount) => pool.query('INSERT INTO orders (customer, amount) VALUES ($1, $2)', [customer, amount]),
  };
}

const store = process.env.DATABASE_URL ? pgStore(process.env.DATABASE_URL) : memoryStore();
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const money = (n) => n.toLocaleString('ru-RU') + ' сум';

const page = (title, body) => `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${title}</title><style>body{font:16px system-ui;max-width:40rem;margin:2rem auto;padding:0 1rem}table{width:100%;border-collapse:collapse}
td,th{padding:.4rem;border-bottom:1px solid #ddd;text-align:left}.total{font-weight:700;font-size:1.2rem;margin:1rem 0}
input{font:inherit;padding:.3rem;margin:.2rem 0;width:100%}button{font:inherit;padding:.4rem 1rem}.err{color:#b00}</style>
<h1>${title}</h1>${body}</html>`;

async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET' && url.pathname === '/') {
    const orders = await store.list();
    const total = orders.slice(1).reduce((s, o) => s + o.amount, 0); // BUG 1: skips the newest order
    const rows = orders.map((o) => `<tr><td>${o.id}</td><td>${esc(o.customer)}</td><td>${money(o.amount)}</td></tr>`).join('');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(page('Заказы', `<p><a href="/new">+ Новый заказ</a></p><div class="total">Итого: ${money(total)}</div>
<table><tr><th>№</th><th>Клиент</th><th>Сумма</th></tr>${rows}</table>`));
  }
  if (url.pathname === '/new') {
    let error = '';
    if (req.method === 'POST') {
      let body = '';
      for await (const c of req) body += c;
      const f = new URLSearchParams(body);
      const customer = (f.get('customer') || '').trim();
      const amount = Number(f.get('amount'));
      if (!customer) error = 'Укажите клиента';
      else if (!Number.isFinite(amount)) error = 'Сумма должна быть числом'; // BUG 2: 0 and negative amounts pass
      else {
        await store.add(customer, amount);
        res.writeHead(303, { Location: '/' });
        return res.end();
      }
    }
    res.writeHead(error ? 400 : 200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(page('Новый заказ', `${error ? `<p class="err">${error}</p>` : ''}<form method="post">
<label>Клиент<input name="customer" autofocus></label><label>Сумма, сум<input name="amount" inputmode="numeric"></label>
<button>Сохранить</button> <a href="/">Отмена</a></form>`));
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('not found');
}

http.createServer((req, res) => handle(req, res).catch((e) => {
  console.error(e);
  res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('500: ' + e.message);
})).listen(PORT, process.env.HOST || '127.0.0.1', () => console.log(`shop: http://127.0.0.1:${PORT}/ (${process.env.DATABASE_URL ? 'PostgreSQL' : 'in memory'})`));
